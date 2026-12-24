/**
 * Inventario multi-zona, Almacén Don Marco (`stock_almacen`) y Kardex inmutable (`kardex_inventario`).
 */
import { esNuevo } from '../sede.js'
import { insumoNuevo } from '../data/adaptarNuevo.js'
import { buildAuditMeta, store } from './db.js'
import { CATEGORIA_COMPRA_INTERNA, ZONAS, ZONAS_TIENDA } from './catalogos.js'
import { ahoraISO, hoyISO, round2, round3 } from './format.js'

// En Nuevo Chimbote ambas zonas comparten la colección insumos y el campo stock.
export const subscribeZona = (zona, cb) =>
  store.subscribe(esNuevo ? 'insumos' : zona, [], rows => {
    const items = esNuevo ? rows.map(insumoNuevo).filter(s => s.zona === zona) : rows
    cb(items.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')))
  })

export async function leerInsumo(tx, zona, id) {
  const item = await tx.get(esNuevo ? 'insumos' : zona, id)
  return item && esNuevo ? insumoNuevo(item) : item
}

export function guardarSaldo(tx, zona, id, cantidad, updatedAt, extras = {}) {
  const saldo = esNuevo ? { stock: cantidad } : { cantidad }
  tx.set(esNuevo ? 'insumos' : zona, id, { ...extras, ...saldo, updatedAt }, { merge: true })
}

export const subscribeTrasladosDia = (fecha, cb) => store.subscribe('traslados', [['fecha', '==', fecha]], cb)

/**
 * Suscribe a `kardex_inventario` y unifica registros previos de `movimientos_inventario`.
 */
export function subscribeKardexInventario(cb) {
  let kardexRows = []
  let legacyRows = []

  const emit = () => {
    const map = new Map()
    for (const r of legacyRows) {
      map.set(r.id, {
        ...r,
        nombre: r.nombre || r.nombreProducto || r.productoId,
        zonaOrigen: r.zonaOrigen || r.origen || '—',
        zonaDestino: r.zonaDestino || r.destino || '—',
        cantidadAnterior: r.cantidadAnterior ?? null,
        cantidadMovida: r.cantidadMovida ?? r.cantidad ?? 0,
        cantidadNueva: r.cantidadNueva ?? null,
        costoUnitario: r.costoUnitario ?? 0,
        costoTotal: r.costoTotal ?? 0,
      })
    }
    for (const k of kardexRows) {
      map.set(k.id, {
        ...k,
        nombre: k.nombre || k.nombreProducto || k.productoId,
        nombreProducto: k.nombreProducto || k.nombre || k.productoId,
        zonaOrigen: k.zonaOrigen || k.origen || '—',
        zonaDestino: k.zonaDestino || k.destino || '—',
        cantidadMovida: k.cantidadMovida ?? k.cantidad ?? k.cantidadMovimiento ?? 0,
        cantidadAnterior: k.cantidadAnterior ?? k.stockAnterior,
        cantidadNueva: k.cantidadNueva ?? k.stockNuevo,
      })
    }
    const list = Array.from(map.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || ''),
    )
    cb(list)
  }

  const u1 = store.subscribe('kardex_inventario', [], (rows) => {
    kardexRows = rows
    emit()
  })
  const u2 = store.subscribe('movimientos_inventario', [], (rows) => {
    legacyRows = rows
    emit()
  })
  return () => {
    u1()
    u2()
  }
}

export const subscribeMovimientosInventario = subscribeKardexInventario

/**
 * "Traslado desde Almacén Don Marco a Tienda/Cocina" (Transacción atómica en Firestore):
 *  1. Descuenta del `stock_almacen` de Don Marco.
 *  2. Suma al `stock_cocina` o Piso correspondiente (`stock_piso1`, `stock_piso2`).
 *  3. Registra en `historial_caja` (y `movimientos_caja`) un EGRESO automático:
 *     `categoria: "COMPRA INSUMOS ALMACÉN DON MARCO"`, restando ese efectivo de la gaveta de Piso 1.
 *  4. Registra cada ítem en `kardex_inventario` con `cantidadAnterior`, `cantidadMovida`, `cantidadNueva`,
 *     `costoUnitario` y `costoTotal`.
 */
export async function trasladoATienda({
  destino,
  lineas,
  montoPagadoCaja,
  operador,
  operadorId,
  estacion,
  nota = '',
}) {
  if (!ZONAS_TIENDA.includes(destino)) throw new Error('Selecciona una zona destino válida.')
  const consolidado = {}
  for (const l of lineas) {
    const q = Number(l.cantidad)
    if (!l.itemId || !(q > 0)) throw new Error('Cada línea requiere insumo y cantidad mayor a 0.')
    consolidado[l.itemId] = round3((consolidado[l.itemId] || 0) + q)
  }
  const ids = Object.keys(consolidado)
  if (!ids.length) throw new Error('Agrega al menos un insumo al traslado.')

  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })

  return store.atomic(async (tx) => {
    // ---------- LECTURAS ----------
    const origen = {}
    const dest = {}
    for (const id of ids) {
      origen[id] = await tx.get('stock_almacen', id)
      dest[id] = await tx.get(destino, id)
    }

    // ---------- VALIDACIÓN ----------
    for (const id of ids) {
      const o = origen[id]
      if (!o) throw new Error(`El insumo ${id} no existe en el Almacén Don Marco.`)
      if (o.cantidad < consolidado[id]) {
        throw new Error(`Stock insuficiente de ${o.nombre} en Almacén: disponible ${o.cantidad} ${o.unidad}.`)
      }
    }

    // ---------- ESCRITURAS ----------
    const now = ahoraISO()
    const detalle = ids.map((id) => {
      const o = origen[id]
      const q = consolidado[id]
      const d = dest[id]
      const cantAnteriorOrigen = round3(o.cantidad || 0)
      const cantNuevaOrigen = round3(cantAnteriorOrigen - q)
      const cantAnteriorDestino = round3(d?.cantidad || 0)
      const cantNuevaDestino = round3(cantAnteriorDestino + q)
      const costoUnit = Number(o.costoUnitario || 0)
      const subtotal = round2(q * costoUnit)

      tx.set('stock_almacen', id, { cantidad: cantNuevaOrigen, updatedAt: now }, { merge: true })
      tx.set(
        destino,
        id,
        d
          ? { cantidad: cantNuevaDestino, updatedAt: now }
          : {
              nombre: o.nombre,
              unidad: o.unidad,
              costoUnitario: costoUnit,
              minimo: o.minimo || 2,
              categoriaInsumo: o.categoriaInsumo || 'General',
              cantidad: cantNuevaDestino,
              updatedAt: now,
            },
        { merge: true },
      )

      const motivoKardex = nota
        ? `Traslado Almacén Don Marco → ${ZONAS[destino]} (${nota})`
        : `Traslado Almacén Don Marco → ${ZONAS[destino]}`

      // Registro inmutable en `kardex_inventario`
      tx.create('kardex_inventario', {
        ...audit,
        productoId: id,
        nombre: o.nombre,
        nombreProducto: o.nombre,
        unidad: o.unidad,
        tipo: 'TRASLADO_ALMACEN',
        zonaOrigen: 'stock_almacen',
        zonaDestino: destino,
        cantidadAnterior: cantAnteriorOrigen,
        cantidadMovida: q,
        cantidadNueva: cantNuevaOrigen,
        cantidadAnteriorDestino: cantAnteriorDestino,
        cantidadNuevaDestino: cantNuevaDestino,
        costoUnitario: costoUnit,
        costoTotal: subtotal,
        motivo: motivoKardex,
      })

      return {
        itemId: id,
        nombre: o.nombre,
        unidad: o.unidad,
        cantidad: q,
        cantidadAnterior: cantAnteriorOrigen,
        cantidadNueva: cantNuevaOrigen,
        costoUnitario: costoUnit,
        subtotal,
      }
    })

    const costoCalculado = round2(detalle.reduce((s, d) => s + d.subtotal, 0))
    const costoTotal =
      montoPagadoCaja !== undefined && montoPagadoCaja !== '' && Number(montoPagadoCaja) >= 0
        ? round2(Number(montoPagadoCaja))
        : costoCalculado

    const resumenItems = detalle.map((d) => `${d.cantidad} ${d.unidad} ${d.nombre}`).join(', ')
    const justificacionTexto = `Compra interna de insumos desde Almacén → ${ZONAS[destino]}: ${resumenItems}${nota ? ` · ${nota}` : ''}`

    const trasladoId = tx.create('traslados', {
      ...audit,
      origen: 'stock_almacen',
      destino,
      items: detalle,
      costoSugerido: costoCalculado,
      costoTotal,
      nota,
      egresoId: null,
    })

    const codigoComprobante = `ALM-${trasladoId.slice(-5).toUpperCase()}`
    const egresoPayload = {
      ...audit,
      tipo: 'EGRESO',
      tipoEvento: 'COMPRA_ALMACEN',
      categoria: CATEGORIA_COMPRA_INTERNA, // "COMPRA INSUMOS ALMACÉN DON MARCO"
      monto: costoTotal,
      metodo: 'EFECTIVO',
      comprobante: codigoComprobante,
      justificacion: justificacionTexto,
      detalle: 'Compra interna de insumos desde Almacén Don Marco',
      origen: 'TRASLADO_ALMACEN',
      caja: 'CAJA_P1',
      trasladoId,
    }

    // Egreso en `movimientos_caja` y en `historial_caja`
    const egresoId = tx.create('movimientos_caja', egresoPayload)
    tx.create('historial_caja', {
      ...egresoPayload,
      egresoId,
    })

    tx.set('traslados', trasladoId, { egresoId }, { merge: true })
    return { trasladoId, egresoId, costoTotal, detalle }
  })
}

/**
 * Registra Merma de Cocina ('MERMA_COCINA') o Ajuste Inicial / Abastecimiento ('AJUSTE_INICIAL')
 * en `kardex_inventario`.
 */
export async function registrarAjusteInventario({
  zona = 'stock_almacen',
  itemId,
  modo = 'SUMAR', // 'SUMAR' -> AJUSTE_INICIAL | 'RESTAR' -> MERMA_COCINA
  cantidad,
  costoUnitario,
  motivo = 'Abastecimiento de almacén',
  operador,
  operadorId,
  estacion,
}) {
  const q = round3(Number(cantidad))
  if (!itemId || !(q > 0)) throw new Error('Selecciona el insumo e ingresa una cantidad mayor a 0.')
  if (!motivo || motivo.trim().length < 3) throw new Error('Indica el motivo obligatorio del ajuste o merma.')

  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })

  return store.atomic(async (tx) => {
    const item = await leerInsumo(tx, zona, itemId)
    if (!item) throw new Error('Insumo no encontrado en la zona seleccionada.')
    const now = ahoraISO()
    const cantAnterior = round3(item.cantidad || 0)
    const delta = modo === 'RESTAR' ? -q : q
    const cantNueva = round3(cantAnterior + delta)
    if (cantNueva < 0) {
      throw new Error(`El ajuste dejaría el stock de ${item.nombre} en negativo (${cantNueva}).`)
    }

    const costoUnit = Number(costoUnitario) > 0 ? round2(Number(costoUnitario)) : Number(item.costoUnitario || 0)
    const costoTot = round2(q * costoUnit)
    const tipoKardex = modo === 'RESTAR' ? 'MERMA_COCINA' : 'AJUSTE_INICIAL'

    guardarSaldo(tx, zona, itemId, cantNueva, now, { costoUnitario: costoUnit })

    tx.create('kardex_inventario', {
      ...audit,
      productoId: itemId,
      nombre: item.nombre,
      nombreProducto: item.nombre,
      unidad: item.unidad,
      tipo: tipoKardex,
      zonaOrigen: modo === 'RESTAR' ? zona : 'PROVEEDOR_EXTERNO',
      zonaDestino: modo === 'RESTAR' ? 'MERMA / BAJA' : zona,
      cantidadAnterior: cantAnterior,
      cantidadMovida: q,
      cantidadNueva: cantNueva,
      costoUnitario: costoUnit,
      costoTotal: costoTot,
      motivo: `${modo === 'RESTAR' ? 'Merma/Baja' : 'Ajuste/Abastecimiento'}: ${motivo.trim()}`,
    })
  })
}

export async function ingresoAlmacen({
  itemId,
  cantidad,
  costoUnitario,
  operador,
  operadorId,
  estacion,
  motivo = 'Abastecimiento Almacén Don Marco',
}) {
  return registrarAjusteInventario({
    zona: 'stock_almacen',
    itemId,
    modo: 'SUMAR',
    cantidad,
    costoUnitario,
    motivo,
    operador,
    operadorId,
    estacion,
  })
}

/** Exporta el Kardex de Inventario a CSV compatible con Microsoft Excel (UTF-8 con BOM). */
export function exportarMovimientosCSV(movimientos = [], nombreArchivo = `kardex_inventario_${hoyISO()}.csv`) {
  const headers = [
    'Fecha',
    'Hora',
    'Tipo Kardex',
    'Producto / Insumo',
    'Zona Origen',
    'Zona Destino',
    'Stock Anterior',
    'Cant. Movida',
    'Stock Nuevo',
    'Unidad',
    'Costo Unit. (S/)',
    'Costo Total (S/)',
    'Usuario',
    'Estación',
    'Motivo',
  ]
  const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`

  const rows = movimientos.map((m) => {
    const dt = m.createdAt || m.timestampISO || ''
    const fecha = m.fecha || (dt ? dt.slice(0, 10) : '')
    const hora = dt ? new Date(dt).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''
    return [
      fecha,
      hora,
      m.tipo,
      m.nombre || m.nombreProducto || m.productoId,
      ZONAS[m.zonaOrigen || m.origen] || m.zonaOrigen || m.origen,
      ZONAS[m.zonaDestino || m.destino] || m.zonaDestino || m.destino,
      m.cantidadAnterior ?? '—',
      m.cantidadMovida ?? m.cantidad ?? 0,
      m.cantidadNueva ?? '—',
      m.unidad || 'und',
      Number(m.costoUnitario || 0).toFixed(2),
      Number(m.costoTotal || 0).toFixed(2),
      m.usuarioNombre || m.usuario,
      m.estacionId || m.estacion || 'CAJA_P1',
      m.motivo,
    ]
      .map(esc)
      .join(',')
  })

  const csvContent = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', nombreArchivo)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
