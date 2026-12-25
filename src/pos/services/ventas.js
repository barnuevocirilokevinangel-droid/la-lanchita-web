import { cartaPublica, leerCarta } from '../../carta.js'
/**
 * Mesas, comandas, pre-cuentas, cambio de mesa, anulaciones, envío SUNAT (Nubefact)
 * y cobro blindado con trazabilidad en `historial_ventas`, `historial_caja` y `kardex_inventario`.
 */
import { esNuevo, sede } from '../sede.js'
import { combinarMesas, mesasBase } from '../data/mesas.js'
import { productoNuevo, ventaNuevo, pagos as medios } from '../data/adaptarNuevo.js'
import { guardarSaldo, leerInsumo } from './inventario.js'
import { buildAuditMeta, store } from './db.js'
import { SERIES_SUNAT, ZONA_BAR_PISO } from './catalogos.js'
import { ahoraISO, round2, round3 } from './format.js'
import { calcularDesgloseIGV, construirPayloadNubefact, emitirComprobanteNubefact } from './sunatService.js'

/** Candado en memoria para impedir cobros duplicados por doble clic concurrente. */
const mesasEnProcesoCobro = new Set()

export const subscribeMesas = cb =>
  store.subscribe('mesas', [], rows => cb(combinarMesas(rows)))

const productosActivos = rows => {
  const activos = rows.filter(p => p.activo !== false)
  return esNuevo ? activos.map(productoNuevo) : activos
}
export const listarProductos = async () => productosActivos(await store.list('productos'))
export const subscribeProductos = cb =>
  store.subscribe('productos', [], rows => cb(productosActivos(rows)))

// Carta y producto se confirman juntos. Solo se proyectan los campos públicos.
export async function publicarCarta({ id, datos, precio, disponible, varianteId, insumo } = {}) {
  return store.atomic(async tx => {
    const anterior = await tx.get('configuracion_web', 'carta_publica')
    const previo = id ? await tx.get('productos', id) : null
    if (id && !previo && !datos?.name) throw new Error('Este producto ya no existe.')
    const producto = id && { ...previo, ...datos, id }
    if (id && precio !== undefined) {
      if (!Number.isFinite(precio) || precio <= 0 || round2(precio) !== precio) throw new Error('Precio inválido.')
      const cambios = { disponible, agotado: !disponible }
      if (producto.variantes?.length) {
        if (!producto.variantes.some(v => v.id === varianteId)) throw new Error('Variante desactualizada.')
        producto.variantes = producto.variantes.map(v => v.id === varianteId ?
          { ...v, ...cambios, precio, ...(v.price !== undefined ? {price: precio} : {}) } : v)
        producto.disponible = true
        producto.agotado = false
        if (producto.variantes.length === 1) producto.precio = precio
      } else {
        Object.assign(producto, cambios, esNuevo ? {price:precio} : {precio})
      }
    }
    let platos
    const actual = leerCarta(anterior, sede.id)
    if (id && actual) {
      const nuevos = cartaPublica(productosActivos([producto]))
      const otros = actual.filter(p => p.id !== id && !p.id.startsWith(id + '__'))
      const indice = actual.findIndex(p => p.id === id || p.id.startsWith(id + '__'))
      otros.splice(indice < 0 ? otros.length : indice, 0, ...nuevos)
      platos = otros
    } else {
      const ids = (await store.list('productos')).map(p => p.id)
      const filas = await Promise.all(ids.map(key => key === id ? producto : tx.get('productos', key)))
      if (id && !ids.includes(id)) filas.push(producto)
      platos = cartaPublica(productosActivos(filas.filter(Boolean)))
    }
    if (insumo) {
      const existente = await tx.get('insumos',producto.supplyId)
      if (existente) throw new Error('El insumo ya existe. Selecciónalo para conservar el saldo.')
      tx.set('insumos', producto.supplyId, insumo)
    }
    if (id) {
      // No persistir campos calculados al normalizar una lectura.
      delete producto.timestampISO
      tx.set('productos', id, producto, {merge:true})
    }
    tx.set('configuracion_web', 'carta_publica', {sede:sede.id, platos})
  })
}

export const listarPersonal = async () =>
  (await store.list('personal')).filter((p) => p.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre))

export const totalComanda = (items = []) => round2(items.reduce((s, i) => s + i.precio * i.cantidad, 0))

export const subscribeHistorialVentas = (cb) =>
  store.subscribe('historial_ventas', [], (rows) =>
    cb(rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))),
  )

/** Calcula el texto de tiempo transcurrido desde una fecha ISO (ej. "hace 18 min"). */
export function tiempoTranscurrido(iso) {
  if (!iso) return 'hace 1 min'
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (diffMin < 60) return `hace ${diffMin} min`
  const h = Math.floor(diffMin / 60)
  const m = diffMin % 60
  return `hace ${h}h ${m}m`
}

function validarComanda(mesa, esperada) {
  const actual = mesa?.comanda
  if (actual?.numeroComanda !== esperada?.numeroComanda || actual?.version !== esperada?.version ||
    actual?.actualizadaEn !== esperada?.actualizadaEn) {
    throw new Error('La cuenta ha cambiado en otra estación. Revisa la mesa antes de continuar.')
  }
}

/** Reemplaza los ítems de la comanda de una mesa y deja traza en `historial_ventas`. */
export async function guardarComanda(mesa, items, { operador, operadorId, estacion, split = null, cuentaAnterior }) {
  const abierta = mesa.comanda
  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })

  const numeroComanda =
    abierta?.numeroComanda || `CMD-M${String(mesa.numero).padStart(2, '0')}-${Date.now().toString().slice(-4)}`
  const valor = totalComanda(items)

  return store.atomic(async tx => {
    const actual = await tx.get('mesas', mesa.id)
    validarComanda(actual, abierta)
    if (actual?.comanda?.split?.pagos?.length) throw new Error('La cuenta ya tiene pagos parciales.')
    for (const item of items) {
      const previo = abierta?.items?.find(i => i.productoId === item.productoId && i.varianteId === item.varianteId)
      if (previo && previo.cantidad >= item.cantidad) continue
      const producto = await tx.get('productos', item.productoId)
      const v = producto?.variantes?.find(v => v.id === item.varianteId)
      if (!producto || producto.activo === false || producto.agotado || producto.disponible === false ||
          v?.agotado || v?.disponible === false || (producto.variantes?.length && !v)) {
        throw new Error('Producto agotado o retirado. Revisa la carta.')
      }
      const precio = Number(v?.precio ?? v?.price ?? producto.price ?? producto.precio)
      if (precio !== item.precio || !(precio > 0) || !Number.isInteger(item.cantidad) || item.cantidad <= 0) {
        throw new Error('El precio o la cantidad cambió. Revisa la comanda.')
      }
    }
    tx.set('mesas', mesa.id, {
      numero: mesa.numero, piso: mesa.piso || 1,
      modalidad: mesa.modalidad || (mesa.piso === 2 ? 'PISO_2' : 'PRINCIPAL'),
      nombreMesa: mesa.nombreMesa || 'Mesa ' + mesa.numero,
      estado: items.length ? 'OCUPADA' : 'LIBRE',
      ...(cuentaAnterior ? {cuentaAnterior} : {}),
      comanda: items.length ? {
        numeroComanda, split, items, version: crypto.randomUUID(),
        abiertaPor: abierta?.abiertaPor || audit.usuarioNombre,
        abiertaPorId: abierta?.abiertaPorId || audit.usuarioId,
        abiertaEn: abierta?.abiertaEn || audit.createdAt,
        estacionOrigen: abierta?.estacionOrigen || audit.estacionId,
        actualizadaEn: audit.createdAt,
        precuentaEn: null, precuentaPor: null,
      } : null,
      ...audit,
    }, { merge: true })
    if (!abierta && !items.length) return
    tx.create('historial_ventas', {
      ...audit,
      evento: abierta ? 'ACTUALIZACION_COMANDA' : 'APERTURA_COMANDA',
      numeroComanda,
      mesaId: mesa.id,
      mesaNumero: mesa.numero,
      nombreMesa: mesa.nombreMesa || `Mesa ${mesa.numero}`,
      piso: mesa.piso || 1,
      items,
      total: valor,
      valorComercial: valor,
      motivo: abierta
        ? `Actualización de comanda (${items.reduce((s, i) => s + i.cantidad, 0)} ítems)`
        : `Apertura de mesa por ${audit.usuarioNombre}`,
    })
  })
}

export async function marcarPrecuenta(mesa, operador, { operadorId, estacion } = {}) {
  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })
  return store.atomic(async tx => {
    const actual = await tx.get('mesas', mesa.id)
    validarComanda(actual, mesa.comanda)
    if (!actual?.comanda?.items?.length) throw new Error('La mesa está vacía.')
    tx.set(
      'mesas',
      mesa.id,
      {
        estado: 'PRECUENTA',
        comanda: { ...mesa.comanda, precuentaPor: audit.usuarioNombre, precuentaEn: audit.createdAt },
        ...audit,
      },
      { merge: true },
    )
    tx.create('historial_ventas', {
      ...audit,
      evento: 'EMISION_PRECUENTA',
      numeroComanda: mesa.comanda?.numeroComanda || `M-${mesa.numero}`,
      mesaId: mesa.id,
      mesaNumero: mesa.numero,
      nombreMesa: mesa.nombreMesa || `Mesa ${mesa.numero}`,
      piso: mesa.piso || 1,
      items: mesa.comanda?.items || [],
      total: totalComanda(mesa.comanda?.items || []),
      valorComercial: totalComanda(mesa.comanda?.items || []),
      motivo: `Emisión de Pre-Cuenta solicitada por ${audit.usuarioNombre}`,
    })
  })
}

/**
 * Anula o cancela una comanda activa con motivo obligatorio, liberando inmediatamente
 * la mesa a estado 'LIBRE' en Firestore y dejando registro inmutable en `historial_ventas`.
 */
export async function anularComanda({ mesa, motivo, operador, operadorId, estacion }) {
  if (!mesa?.comanda?.items?.length) throw new Error('La mesa no tiene una comanda activa para anular.')
  if (!motivo || motivo.trim().length < 5) {
    throw new Error('Debes ingresar el motivo obligatorio de la anulación (mín. 5 caracteres).')
  }
  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })
  const itemsPrevios = mesa.comanda.items
  const numeroComanda = mesa.comanda.numeroComanda || `M-${mesa.numero}`
  const valor = totalComanda(itemsPrevios)

  return store.atomic(async (tx) => {
    validarComanda(await tx.get('mesas', mesa.id), mesa.comanda)
    tx.set(
      'mesas',
      mesa.id,
      {
        estado: 'LIBRE',
        comanda: null,
        ...audit,
      },
      { merge: true },
    )
    tx.create('historial_ventas', {
      ...audit,
      evento: 'ANULACION_COMANDA',
      numeroComanda,
      mesaId: mesa.id,
      mesaNumero: mesa.numero,
      nombreMesa: mesa.nombreMesa || `Mesa ${mesa.numero}`,
      piso: mesa.piso || 1,
      items: itemsPrevios,
      total: 0,
      valorComercial: valor,
      autorizadoPor: audit.usuarioNombre,
      motivo: `ANULACIÓN: ${motivo.trim()}`,
    })
  })
}

/** Transfiere la comanda activa de una mesa ocupada a una mesa libre y registra en `historial_ventas`. */
export async function cambiarMesa(mesaOrigenId, mesaDestinoId, { operador, operadorId, estacion }) {
  if (!mesaOrigenId || !mesaDestinoId || mesaOrigenId === mesaDestinoId) {
    throw new Error('Selecciona una mesa destino diferente.')
  }
  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })

  return store.atomic(async (tx) => {
    const origen = await tx.get('mesas', mesaOrigenId)
    const destino = (await tx.get('mesas', mesaDestinoId)) || mesasBase.find(m => m.id === mesaDestinoId)
    if (!destino) throw new Error('La mesa de destino no existe.')
    if (!origen?.comanda?.items?.length) throw new Error('La mesa de origen no tiene comanda activa.')
    if (destino?.comanda?.items?.length) throw new Error(`La Mesa ${destino.numero} ya está ocupada.`)

    tx.set(
      'mesas',
      mesaDestinoId,
      {
        numero: destino.numero, piso: destino.piso, nombreMesa: destino.nombreMesa || ('Mesa ' + destino.numero),
        modalidad: destino.modalidad || (destino.piso === 2 ? 'PISO_2' : 'PRINCIPAL'),
        estado: origen.estado,
        comanda: {
          ...origen.comanda,
          actualizadaEn: audit.createdAt,
          transferidaPor: audit.usuarioNombre,
          transferidaDesde: origen.numero,
        },
        ...audit,
      },
      { merge: true },
    )
    tx.set('mesas', mesaOrigenId, { estado: 'LIBRE', comanda: null, ...audit }, { merge: true })

    tx.create('historial_ventas', {
      ...audit,
      evento: 'CAMBIO_MESA',
      numeroComanda: origen.comanda.numeroComanda,
      mesaId: mesaDestinoId,
      mesaNumero: destino.numero,
      nombreMesa: destino.nombreMesa || `Mesa ${destino.numero}`,
      piso: destino.piso || 1,
      items: origen.comanda.items,
      total: totalComanda(origen.comanda.items),
      valorComercial: totalComanda(origen.comanda.items),
      motivo: `Cambio de Mesa ${origen.numero} → Mesa ${destino.numero}`,
    })
    return destino
  })
}

/** Envía (o simula envío Nubefact Pre-SUNAT) los comprobantes pendientes. */
export async function enviarPendientesSunat(ventasPendientes = [], actor = {}) {
  if (!ventasPendientes.length) return 0
  const audit = buildAuditMeta(actor)
  const resultados = []
  for (const v of ventasPendientes) {
    const res = await emitirComprobanteNubefact(v)
    resultados.push({ venta: v, res })
  }
  await store.atomic(async (tx) => {
    for (const { venta, res } of resultados) {
      tx.set(
        'ventas',
        venta.id,
        {
          sunatEstado: res.estadoSunat,
          sunatModo: res.modo,
          sunatEnviadoEn: audit.createdAt,
          nubefactPayload: res.payload,
          nubefactRespuesta: res.respuesta,
        },
        { merge: true },
      )
    }
  })
  return resultados.length
}

/** Obtiene la receta de un ítem de comanda considerando su variante. */
function obtenerRecetaItem(it, productosMap) {
  if (Array.isArray(it.receta) && it.receta.length) return it.receta
  const prod = productosMap[it.productoId]
  if (!prod) return []
  if (it.varianteId && Array.isArray(prod.variantes)) {
    const varMatch = prod.variantes.find((v) => v.id === it.varianteId)
    if (varMatch?.receta) return varMatch.receta
  }
  return prod.receta || []
}

/** Agrega los insumos a descontar por zona según recetas y piso de la mesa. */
function calcularConsumo(items, productosMap, piso) {
  const pisoReal = piso || 1
  const acc = {}
  for (const it of items) {
    const receta = obtenerRecetaItem(it, productosMap)
    for (const rec of receta) {
      const zona = rec.zona === ZONA_BAR_PISO ? `stock_piso${pisoReal}` : rec.zona
      const key = `${esNuevo ? 'insumos' : zona}|${rec.itemId}`
      acc[key] = round3((acc[key] || 0) + rec.cantidad * it.cantidad)
    }
  }
  return Object.entries(acc).map(([key, cantidad]) => {
    const [zona, itemId] = key.split('|')
    return { zona, itemId, cantidad }
  })
}

/**
 * Cobro final blindado (exclusivo Caja Principal - Piso 1). Transacción atómica:
 *  1. Bloqueo de concurrencia por `mesaId` contra doble clic.
 *  2. Descuenta stock y registra en `kardex_inventario` y `movimientos_inventario`.
 *  3. Registra la venta en `ventas` (con `valorComercial` y `nubefactPayload`),
 *     en `historial_ventas` y en `historial_caja`.
 *  4. Libera inmediatamente la mesa a estado `'LIBRE'` en Firestore.
 */
export async function registrarVenta({
  mesaId,
  comandaEsperada,
  metodoPago,
  pagos,
  area,
  trabajador,
  comprobante,
  montoRecibido,
  operador,
  operadorId,
  estacion,
}) {
  if (estacion !== 'CAJA_P1') throw new Error('Solo la Caja Principal - Piso 1 puede ejecutar cobros.')
  const esConsumo = metodoPago === 'CONSUMO_PERSONAL'
  if (esConsumo && !trabajador) throw new Error('Consumo de Personal requiere seleccionar al trabajador.')

  if (mesasEnProcesoCobro.has(mesaId)) {
    throw new Error('Procesando pago... Esta comanda ya se encuentra en proceso de cobro.')
  }
  mesasEnProcesoCobro.add(mesaId)

  try {
    const productos = await listarProductos()
    const productosMap = Object.fromEntries(productos.map((p) => [p.id, p]))
    const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })

    return await store.atomic(async (tx) => {
      // ---------- LECTURAS ----------
      const mesa = await tx.get('mesas', mesaId)
      const items = mesa?.comanda?.items || []
      if (!items.length) throw new Error('La mesa ya fue cobrada o no tiene una comanda activa.')

      if (comandaEsperada) validarComanda(mesa, comandaEsperada)
      const total = totalComanda(items)
      if (!Number.isFinite(total) || total <= 0 || items.some(i => !(i.precio > 0 && Number.isInteger(i.cantidad) && i.cantidad > 0))) {
        throw new Error('Hay importes o cantidades inválidas en la comanda.')
      }
      if (!['EFECTIVO','YAPE','PLIN','VISA','MIXTO','CONSUMO_PERSONAL'].includes(metodoPago) ||
          (metodoPago === 'MIXTO' && !pagos?.length) || (esConsumo && pagos) ||
          (metodoPago !== 'MIXTO' && pagos && (pagos.length !== 1 || pagos[0].metodo !== metodoPago))) {
        throw new Error('Método de pago inválido.')
      }
      if (metodoPago === 'EFECTIVO' && montoRecibido != null && (!Number.isFinite(montoRecibido) || montoRecibido < total)) {
        throw new Error('El efectivo recibido es insuficiente.')
      }
      const previos = mesa.comanda.split?.pagos || []
      if (previos.some((p,i) => {
        const pago = pagos?.[p.idx ?? (p.persona ? p.persona - 1 : i)]
        return !pago || pago.monto !== p.monto || pago.metodo !== (medios[p.metodo] || p.metodo)
      })) throw new Error('La cuenta ha cambiado. Respeta los pagos ya recibidos.')
      if (pagos && (pagos.some(p => !['EFECTIVO', 'YAPE', 'PLIN', 'VISA'].includes(p.metodo) || !Number.isFinite(p.monto) || !(p.monto > 0) || round2(p.monto) !== p.monto) ||
        round2(pagos.reduce((sum, p) => sum + p.monto, 0)) !== totalComanda(items))) {
        throw new Error('La cuenta ha cambiado. Revisa el total antes de cobrar.')
      }
      const pisoReal = mesa.piso || 1
      const nombreMesa = mesa.nombreMesa || 'Mesa ' + mesa.numero
      const consumo = calcularConsumo(items, productosMap, pisoReal)
      const stockActual = []
      for (const c of consumo) {
        const item = await leerInsumo(tx, c.zona, c.itemId)
        if (!item || item.activo === false || !Number.isFinite(item.cantidad) || !Number.isFinite(c.cantidad) || c.cantidad <= 0) throw new Error('Falta el insumo ' + c.itemId + '. Revisa el inventario antes de cobrar.')
        if (esNuevo) c.zona = item.zona
        stockActual.push(item)
      }

      const tipo = esConsumo ? 'INTERNO' : comprobante?.tipo || 'TICKET'
      const serie = SERIES_SUNAT[tipo] || 'T001'
      const corr = serie ? await tx.get('correlativos', serie) : null

      // ---------- ESCRITURAS ----------
      const now = ahoraISO()
      const numero = (corr?.ultimo || 0) + 1
      tx.set('correlativos', serie, { ultimo: numero, updatedAt: now }, { merge: true })

      const codigoComprobante = `${serie}-${String(numero).padStart(6, '0')}`
      const numeroComanda = mesa.comanda?.numeroComanda || codigoComprobante

      const comprobanteFinal = {
        tipo,
        serie,
        numero,
        codigo: codigoComprobante,
        clienteDoc: comprobante?.clienteDoc || null,
        clienteNombre: comprobante?.clienteNombre || null,
      }

      const alertasStock = []
      consumo.forEach((c, i) => {
        const s = stockActual[i]
        const cantAnterior = round3(s?.cantidad ?? 0)
        const cantMovida = round3(c.cantidad)
        const cantNueva = round3(cantAnterior - cantMovida)
        const costoUnit = Number(s?.costoUnitario || 0)
        const costoTot = round2(cantMovida * costoUnit)

        if (cantNueva < 0) alertasStock.push(`${s?.nombre || c.itemId} (${c.zona}) quedó en ${cantNueva}`)
        guardarSaldo(tx, c.zona, c.itemId, cantNueva, now)

        const destinoLabel = esConsumo ? `Personal: ${trabajador}` : `${nombreMesa} (Piso ${pisoReal})`
        const motivoTexto = esConsumo
          ? `Consumo de Personal (${trabajador}) · ${codigoComprobante}`
          : `Venta ${codigoComprobante} · ${nombreMesa}`

        // 1. Colección inmutable `kardex_inventario`
        const movimientoId = tx.create('kardex_inventario', {
          ...audit,
          productoId: c.itemId,
          nombre: s?.nombre || c.itemId,
          nombreProducto: s?.nombre || c.itemId,
          unidad: s?.unidad || 'und',
          tipo: esConsumo ? 'CONSUMO_PERSONAL' : 'VENTA',
          zonaOrigen: c.zona,
          zonaDestino: destinoLabel,
          cantidadAnterior: cantAnterior,
          cantidadMovida: cantMovida,
          cantidadNueva: cantNueva,
          costoUnitario: costoUnit,
          costoTotal: costoTot,
          motivo: motivoTexto,
        })

        // Compatibilidad con `movimientos_inventario`
        tx.set('movimientos_inventario', movimientoId, {
          ...audit,
          productoId: c.itemId,
          nombreProducto: s?.nombre || c.itemId,
          unidad: s?.unidad || 'und',
          tipo: esConsumo ? 'CONSUMO_PERSONAL' : 'VENTA',
          origen: c.zona,
          destino: destinoLabel,
          cantidadAnterior: cantAnterior,
          cantidad: cantMovida,
          cantidadNueva: cantNueva,
          costoUnitario: costoUnit,
          costoTotal: costoTot,
          motivo: motivoTexto,
        })
      })

      const valorComercial = totalComanda(items)
      const totalContable = esConsumo ? 0 : valorComercial
      const desgloseTributario = calcularDesgloseIGV(totalContable)

      const ventaBase = {
        ...audit,
        numeroComanda,
        mesaId,
        mesaNumero: mesa.numero,
        nombreMesa: mesa.nombreMesa || `Mesa ${mesa.numero}`,
        modalidad: mesa.modalidad || (pisoReal === 2 ? 'PISO_2' : 'PRINCIPAL'),
        piso: pisoReal,
        area: area || mesa.modalidad?.toLowerCase() || (pisoReal === 3 ? 'terraza' : 'salon'),
        ruc: sede.ruc, razonSocial: sede.razonSocial, direccion: sede.direccion,
        ...(pagos ? { pagos, dividida: pagos.length > 1 } : {}),
        items,
        total: totalContable, // S/ 0.00 en Consumo Personal
        valorComercial, // Valor comercial real para auditoría gerencial
        totalValorizado: valorComercial,
        montoCaja: totalContable,
        gravada: desgloseTributario.gravada,
        igv: desgloseTributario.igv,
        estado: esConsumo ? 'CONSUMO_INTERNO' : 'COBRADA',
        metodoPago,
        trabajador: esConsumo ? trabajador : null,
        comprobante: comprobanteFinal,
        sunatEstado: tipo === 'BOLETA' || tipo === 'FACTURA' ? 'PENDIENTE_ENVIO' : 'NO_APLICA',
        sunatModo: 'SIMULACION_LOCAL',
        montoRecibido: metodoPago === 'EFECTIVO' ? round2(montoRecibido || valorComercial) : null,
        vuelto: metodoPago === 'EFECTIVO' ? round2((montoRecibido || valorComercial) - valorComercial) : null,
        consumoInsumos: consumo,
        alertasStock,
        mozo: mesa.comanda.abiertaPor || null,
        operador: audit.usuarioNombre,
      }

      if (tipo === 'BOLETA' || tipo === 'FACTURA') {
        ventaBase.nubefactPayload = construirPayloadNubefact(ventaBase)
      }

      const id = tx.create('ventas', ventaBase)

      if (!esConsumo) {
        for (const pago of pagos || [{ metodo: metodoPago, monto: totalContable }]) {
          tx.create('movimientos_caja', {
            ...audit, ventaId: id, tipo: 'INGRESO_VENTA', categoria: 'Ventas Comanda',
            detalle: nombreMesa + ' · ' + codigoComprobante, monto: pago.monto,
            metodoPago: pago.metodo, area: ventaBase.area,
          })
        }
      }

      // 2. Colección inmutable `historial_ventas`
      tx.create('historial_ventas', {
        ...audit,
        ventaId: id,
        evento: esConsumo ? 'CONSUMO_PERSONAL' : 'COBRO_VENTA',
        numeroComanda,
        comprobanteCodigo: codigoComprobante,
        mesaId,
        mesaNumero: mesa.numero,
        nombreMesa: mesa.nombreMesa || `Mesa ${mesa.numero}`,
        piso: pisoReal,
        metodoPago,
        trabajador: esConsumo ? trabajador : null,
        items,
        total: totalContable,
        valorComercial,
        motivo: esConsumo
          ? `Consumo Personal autorizado para ${trabajador} (Valor comercial S/ ${valorComercial.toFixed(2)})`
          : `Cobro de comanda ${codigoComprobante} en ${metodoPago}`,
      })

      // 3. Colección inmutable `historial_caja`
      tx.create('historial_caja', {
        ...audit,
        ventaId: id,
        tipoEvento: esConsumo ? 'CONSUMO_PERSONAL' : 'INGRESO_VENTA',
        categoria: esConsumo ? 'CONSUMO DE PERSONAL' : `VENTA ${metodoPago}`,
        metodoPago,
        monto: totalContable,
        valorComercial,
        desglose: Object.fromEntries(['EFECTIVO','VISA','YAPE','PLIN'].map(m => [m, pagos
          ? round2(pagos.filter(p => p.metodo === m).reduce((sum,p) => sum + p.monto,0))
          : metodoPago === m ? totalContable : 0])),
        comprobante: codigoComprobante,
        justificacion: esConsumo
          ? `Consumo Personal (${trabajador}) · ${nombreMesa} · Valor Comercial S/ ${valorComercial.toFixed(2)}`
          : `Ingreso por venta ${codigoComprobante} · ${nombreMesa} (${metodoPago})`,
      })

      // Liberación inmediata de la mesa en Firestore
      tx.set(
        'mesas',
        mesaId,
        { estado: 'LIBRE', comanda: null, ultimaVentaId: id, ...audit },
        { merge: true },
      )
      return { id, ...ventaBase }
    })
  } finally {
    mesasEnProcesoCobro.delete(mesaId)
  }
}

export const subscribeTodasVentas = cb => store.subscribe('ventas', [], rows =>
  cb(esNuevo ? rows.map(ventaNuevo) : rows))
export const subscribeVentasDia = (fecha, cb) =>
  store.subscribe('ventas', [['fecha', '==', fecha]], rows =>
    cb((esNuevo ? rows.map(ventaNuevo) : rows).filter(v => v.estado !== 'ANULADA')))
