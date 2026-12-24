import { CATEGORIES, INITIAL_SUPPLIES } from './nuevoChimbote.js'
import { mesasNuevo } from './mesas.js'
import { hoyISO } from '../services/format.js'

export const COCINA = 'zona_cocina_salon'
export const BARRA = 'zona_bar_terraza'
export const pagos = { efectivo: 'EFECTIVO', tarjeta: 'VISA', yape: 'YAPE', plin: 'PLIN', yape_plin: 'YAPE', mixto: 'MIXTO' }

export function insumoNuevo(s) {
  const categoria = s.categoria || s.category || 'Cocina Marina'
  return {
    ...s, categoria,
    nombre: s.nombre || s.name || s.id,
    unidad: s.unidad || s.unit || 'unid',
    minimo: Number(s.alertaMinima ?? s.minAlert ?? s.minimo ?? 10),
    cantidad: Number(s.stock ?? s.cantidad ?? 0),
    zona: s.zona || (['Barra & Tragos', 'Bebidas & Refrescos'].includes(categoria) ? BARRA : COCINA),
  }
}

const zonasIniciales = new Map(INITIAL_SUPPLIES.map(s => [s.id, s.zona]))

export function productoNuevo(p) {
  const category = p.category || p.categoria || 'ceviches'
  const categoria = CATEGORIES.find(c => c.key === category)?.title || category
  const precio = Number(p.price ?? p.precio ?? 0)
  const zonaDespacho = p.zonaDespacho || (['tragos', 'bebidas'].includes(category) ? BARRA : COCINA)
  const ingredientes = p.ingredients ?? p.ingredientes ?? []
  const tipoProducto = p.tipoProducto || (ingredientes.length ? 'ELABORADO' : 'DIRECTO')
  const consumo = tipoProducto === 'DIRECTO' && p.supplyId
    ? [{ supplyId: p.supplyId, qty: 1 }] : ingredientes
  const receta = consumo.length ? consumo.map(i => ({
    itemId: i.supplyId, cantidad: Number(i.qty), zona: zonasIniciales.get(i.supplyId) || zonaDespacho,
  })) : p.receta || []
  return {
    ...p, nombre: p.name || p.nombre || p.id, category, categoria, precio, receta, tipoProducto, zonaDespacho,
    variantes: p.variantes?.length ? p.variantes : [{ id: 'unico', label: 'Único', precio, receta }],
  }
}

// En el POS anterior fecha era un Timestamp y timestamp podía ser ISO o milisegundos.
export function registroNuevo(row) {
  const fechaOriginal = row.fecha?.toDate?.() ?? row.timestamp?.toDate?.() ?? row.timestamp ?? row.tsMs
  const fecha = new Date(fechaOriginal)
  if (Number.isNaN(fecha.getTime())) return row
  return {
    ...row,
    createdAt: row.createdAt || fecha.toISOString(),
    fecha: typeof row.fecha === 'string' ? row.fecha : hoyISO(fecha),
  }
}

export function ventaNuevo(row) {
  const v = registroNuevo(row)
  if (!v.mesa || v.mesaId) return v
  const mesa = mesasNuevo.find(m => m.nombreMesa === v.mesa.split(' - ')[0])
  const anulada = v.estado?.toLowerCase() === 'anulada'
  return {
    ...v,
    mesaId: mesa?.id, mesaNumero: mesa?.numero, nombreMesa: v.mesa, modalidad: mesa?.modalidad,
    piso: mesa?.piso ?? (v.area === 'terraza' ? 3 : 1),
    operador: v.responsable, estado: anulada ? 'ANULADA' : 'COBRADA',
    montoCaja: anulada ? 0 : Number(v.total),
    comprobante: { codigo: v.nroComprobante, tipo: 'TICKET' },
    metodoPago: pagos[v.metodoPago] || v.metodoPago,
    pagos: v.pagos?.map(p => ({ ...p, metodo: pagos[p.metodo] || p.metodo })),
    items: (v.items || []).map(i => ({ ...i, productoId: i.id, cantidad: Number(i.qty ?? i.cantidad) })),
  }
}
