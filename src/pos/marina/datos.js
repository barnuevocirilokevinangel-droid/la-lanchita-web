import { opciones } from '../../carta.js'
import { esNuevo } from '../sede.js'
import { insumoNuevo, pagos } from '../data/adaptarNuevo.js'
import { buildAuditMeta, store } from '../services/db.js'
import { leerInsumo, guardarSaldo } from '../services/inventario.js'
import { round3 } from '../services/format.js'
import { ZONAS } from '../services/catalogos.js'

export const conFecha = row => {
  const tsMs = row.timestamp?.toMillis?.() || row.tsMs || new Date(row.createdAt || row.timestamp || row.fecha).getTime()
  return { ...row, tsMs, timestamp: tsMs }
}
export const recientes = rows => rows.map(conFecha).sort((a,b) => b.tsMs - a.tsMs)
export const metodo = v => ({ VISA: 'tarjeta', TARJETA: 'tarjeta', YAPE_PLIN: 'yape' }[v] || String(v || '').toLowerCase())
export const pagoERP = p => ({ persona: p.persona || null, monto: Number(p.monto), metodo: pagos[p.metodo] })

export function ticket(row) {
  const v = conFecha(row)
  const date = new Date(v.tsMs)
  return {
    ...v, nroComprobante: v.comprobante?.codigo || v.nroComprobante || v.id,
    mesa: v.nombreMesa || v.mesa, responsable: v.operador || v.responsable,
    estado: v.estado?.toUpperCase() === 'ANULADA' ? 'Anulada' : 'Cobrada',
    metodoPago: metodo(v.metodoPago), pagos: v.pagos?.map(p => ({...p, metodo: metodo(p.metodo)})),
    dateStr: date.toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'}),
    fullDateStr: date.toLocaleDateString('es-PE', {day:'2-digit', month:'short'}),
    items: (v.items || []).map(it => ({...it, id: it.id || it.itemKey || it.productoId,
      qty: it.cantidad ?? it.qty, subtotal: Number(it.subtotal ?? it.precio * it.cantidad)})),
  }
}

export function inventario(rows, zona) {
  return rows.filter(s => s.activo !== false).map(s => esNuevo
    ? {...insumoNuevo(s), stock: Number(s.stock ?? s.cantidad), alertaMinima: insumoNuevo(s).minimo}
    : {...s, zona, itemId: s.id, id: zona + '/' + s.id, stock: Number(s.cantidad),
       alertaMinima: s.minimo || 0, categoria: zona, nombre: s.nombre || s.id})
}
export const colecciones = esNuevo ? ['insumos'] : Object.keys(ZONAS)
export function platos(productos, insumos, piso) {
  const refs = new Map(insumos.map(s => [s.id,s]))
  return opciones(productos).map(p => esNuevo ? {...p, ingredients: p.ingredients || p.ingredientes || []} : {
    ...p, tipoProducto: 'ELABORADO', ingredients: p.receta.map(ing => {
      const zona = ing.zona === 'BAR_PISO' ? 'stock_piso' + piso : ing.zona
      const supplyId = zona + '/' + ing.itemId
      const s = refs.get(supplyId)
      return {supplyId, qty: ing.cantidad, label: ing.cantidad + ' ' + (s?.unidad || '') + ' ' + (s?.nombre || ing.itemId)}
    })
  })
}

export function itemComanda(p, cantidad) {
  return {
    id: p.id, itemKey: p.id, productoId: p.productoId, varianteId: p.varianteId,
    nombre: p.name, cantidad, precio: p.price, receta: p.receta, ingredientes: p.ingredients,
  }
}

export async function movimientoStock(cambios, actor, tipo, motivo, produccion = null) {
  const audit = buildAuditMeta(actor)
  return store.atomic(async tx => {
    const entradas = []
    for (const {sup, delta, datos, registro} of cambios) {
      const id = sup.itemId || sup.id
      const zona = sup.zona
      const s = await leerInsumo(tx, zona, id)
      if (!s) throw new Error('No se encontró ' + id)
      const anterior = Number(s.cantidad)
      const nuevo = round3(anterior + delta)
      if (!Number.isFinite(nuevo) || nuevo < 0) throw new Error('Stock insuficiente de ' + s.nombre)
      if (datos && anterior !== sup.stock) throw new Error('El stock cambió. Vuelve a abrir el insumo.')
      entradas.push({id, zona, s, anterior, nuevo, delta, datos, registro})
    }
    for (const {id,zona,s,anterior,nuevo,delta,datos,registro} of entradas) {
      guardarSaldo(tx, zona, id, nuevo, audit.createdAt, datos)
      tx.create('kardex_inventario', {
        ...audit, tipo, motivo, origen: zona, destino: zona, ...registro,
        productoId: id, nombreProducto: s.nombre, unidad: s.unidad,
        cantidadMovida: Math.abs(delta), stockAnterior: anterior, stockNuevo: nuevo,
      })
    }
    if (produccion) tx.create('producciones', {...audit, batchId: produccion.id, nombre: produccion.name})
  })
}

export async function anular(venta, motivo, actor) {
  const audit = buildAuditMeta(actor)
  await store.atomic(async tx => {
    const row = await tx.get('ventas', venta.id)
    if (!row || row.estado?.toUpperCase() === 'ANULADA') throw new Error('Venta ya anulada o inexistente')
    const cambios = new Map()
    for (const item of row.consumoInsumos || []) cambios.set(item.zona + '/' + item.itemId, item)
    if (!row.consumoInsumos && esNuevo) {
      for (const item of row.items || []) {
        const prod = await tx.get('productos',item.id)
        const receta = item.ingredientes?.length ? item.ingredientes : prod?.supplyId ? [{supplyId:prod.supplyId,qty:1}] : []
        for (const ing of receta) {
          const id = ing.supplyId
          cambios.set(id, {itemId:id, zona:'insumos', cantidad:(cambios.get(id)?.cantidad || 0) + ing.qty * item.qty})
        }
      }
    }
    for (const c of cambios.values()) {
      c.stock = await leerInsumo(tx,c.zona,c.itemId)
      if (!c.stock) throw new Error('No se encontró el insumo ' + c.itemId)
    }
    for (const c of cambios.values()) {
      const nuevo = round3(c.stock.cantidad + c.cantidad)
      guardarSaldo(tx,c.zona,c.itemId,nuevo,audit.createdAt)
      tx.create('kardex_inventario', {...audit, tipo:'ANULACION', productoId:c.itemId, nombreProducto:c.stock.nombre,
        origen:'Venta', destino:c.stock.zona || c.zona, cantidadMovida:c.cantidad, stockAnterior:c.stock.cantidad,
        stockNuevo:nuevo, unidad:c.stock.unidad, motivo})
    }
    tx.set('ventas', venta.id, {estado:'ANULADA', motivoAnulacion:motivo, montoCaja:0,
      anuladoPor:actor.operador, fechaAnulacion:audit.createdAt}, {merge:true})
    tx.create('historial_ventas', {...audit, evento:'ANULACION_VENTA', ventaId:venta.id, motivo})
    const pagos = row.pagos?.length ? row.pagos : [{monto:row.total,metodo:row.metodoPago}]
    for (const pago of pagos) {
      tx.create('movimientos_caja', {...audit, ventaId: venta.id, tipo:'EGRESO_ANULACION', detalle:motivo,
        categoria:'Anulación', monto:pago.monto, metodoPago:pago.metodo})
    }
  })
}
