/**
 * Caja chica (`movimientos_caja`), apertura/cierre de turno, bloqueo por comandas huérfanas
 * y auditoría inmutable en `historial_caja`.
 */
import { esNuevo, sede } from '../sede.js'
import { pagos } from '../data/adaptarNuevo.js'
import { buildAuditMeta, store } from './db.js'
import { CATEGORIAS_GASTO } from './catalogos.js'
import { round2 } from './format.js'

/**
 * Registra un retiro manual de caja (Egreso) en `movimientos_caja` y en `historial_caja`.
 */
export async function registrarEgreso({
  monto,
  categoria,
  justificacion,
  comprobante = '',
  operador,
  operadorId,
  estacion,
}) {
  if (estacion !== 'CAJA_P1') throw new Error('Los egresos de gaveta solo se registran en Caja Principal - Piso 1.')
  const m = round2(monto)
  if (!(m > 0)) throw new Error('El monto debe ser mayor a 0.')
  if (!CATEGORIAS_GASTO.includes(categoria)) throw new Error('Selecciona una categoría válida.')
  if (!justificacion || justificacion.trim().length < 4) {
    throw new Error('El detalle / justificación es obligatorio (mín. 4 caracteres).')
  }
  if (!comprobante || !comprobante.trim()) {
    throw new Error('Ingresa el N° de comprobante, boleta o referencia del gasto (ej. S/C, Recibo #01).')
  }

  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })
  const egreso = {
    ...audit,
    tipo: 'EGRESO',
    tipoEvento: 'EGRESO_CAJA',
    monto: m,
    categoria,
    justificacion: justificacion.trim(),
    comprobante: comprobante.trim(),
    metodo: 'EFECTIVO',
    origen: 'CAJA_CHICA',
    caja: 'CAJA_P1',
  }

  const id = await store.create('movimientos_caja', egreso)
  await store.create('historial_caja', { ...egreso, egresoId: id })
  return { id, ...egreso }
}

/**
 * Suscribe a todos los egresos del día desde `movimientos_caja` y `egresos`.
 */
export function subscribeEgresosDia(fecha, cb) {
  let movsCaja = []
  let legacyEgresos = []

  const emit = () => {
    const map = new Map()
    for (const e of legacyEgresos) map.set(e.id, e)
    for (const m of movsCaja) {
      if (!m.tipo || m.tipo === 'EGRESO') map.set(m.id, m)
      else if (m.tipo === 'EGRESO_GASTO' || m.tipo === 'COMPRA_ALMACEN') {
        map.set(m.id, { ...m, metodo: pagos[m.metodoPago] || 'EFECTIVO', justificacion: m.detalle })
      }
    }
    cb(Array.from(map.values()))
  }

  const unsub1 = store.subscribe('movimientos_caja', [['fecha', '==', fecha]], (rows) => {
    movsCaja = rows.filter(m => m.fecha === fecha)
    emit()
  })
  const unsub2 = store.subscribe('egresos', [['fecha', '==', fecha]], (rows) => {
    legacyEgresos = rows
    emit()
  })

  return () => {
    unsub1()
    unsub2()
  }
}

export const subscribeHistorialCaja = (cb) =>
  store.subscribe('historial_caja', [], (rows) =>
    cb(rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))),
  )

export const subscribeCaja = (fecha, cb) =>
  store.subscribe('cajas', [], (rows) => cb(rows.find((r) => r.id === fecha) || null))

export async function guardarFondoInicial(fecha, fondoInicial, operador, { operadorId, estacion } = {}) {
  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })
  const monto = round2(fondoInicial)
  await store.set(
    'cajas',
    fecha,
    {
      fondoInicial: monto,
      aperturaPor: audit.usuarioNombre,
      aperturaEn: audit.createdAt,
      estado: 'ABIERTA',
      ...audit,
      fecha,
    },
    { merge: true },
  )
  await store.create('historial_caja', {
    ...audit,
    fecha,
    tipoEvento: 'APERTURA_TURNO',
    categoria: 'FONDO INICIAL DE CAJA',
    metodoPago: 'EFECTIVO',
    monto,
    comprobante: `APERTURA-${fecha}`,
    justificacion: `Apertura de caja del día ${fecha} con fondo inicial de S/ ${monto.toFixed(2)}`,
  })
}

/**
 * Cierra la caja del día verificando previamente que NO existan comandas huérfanas
 * (mesas abiertas con consumo activo).
 */
export async function cerrarCaja(fecha, resumen, efectivoContado, operador, { operadorId, estacion } = {}) {
  const todasMesas = await store.list('mesas')
  if (esNuevo && (await store.list('cuentas_activas')).some(c =>
    (c.itemsCount > 0 || c.total > 0) && !todasMesas.some(m => m.nombreMesa === c.nombre && m.cuentaAnterior === c.id))) {
    throw new Error('Hay cuentas abiertas en el POS anterior. Liquídalas allí antes de cerrar la caja.')
  }
  const abiertas = todasMesas.filter((m) => m.comanda?.items?.length > 0)
  if (abiertas.length > 0) {
    const lista = abiertas.map((m) => m.nombreMesa || `Mesa ${m.numero}`).join(', ')
    throw new Error(`Prohibido cerrar turno: existen ${abiertas.length} mesa(s) abierta(s) con consumo activo (${lista}).`)
  }

  const audit = buildAuditMeta({ usuarioId: operadorId, usuarioNombre: operador, estacionId: estacion })
  const contado = round2(efectivoContado)
  const diferencia = round2(contado - resumen.efectivoTeorico)

  await store.set(
    'cajas',
    fecha,
    {
      estado: 'CERRADA', ruc:sede.ruc, razonSocial:sede.razonSocial,
      cierrePor: audit.usuarioNombre,
      cierreEn: audit.createdAt,
      efectivoContado: contado,
      resumen: { ...resumen, diferencia },
      ...audit,
      fecha,
    },
    { merge: true },
  )

  await store.create('historial_caja', {
    ...audit,
    fecha,
    tipoEvento: 'CIERRE_CAJA',
    categoria: 'ARQUEO Y CIERRE DE TURNO',
    metodoPago: 'EFECTIVO',
    monto: contado,
    efectivoTeorico: resumen.efectivoTeorico,
    efectivoContado: contado,
    diferencia,
    desglose: resumen.ingresos,
    totalIngresos: resumen.totalIngresos,
    totalEgresos: resumen.totalEgresos,
    comprobante: `CIERRE-${fecha}`,
    justificacion: `Cierre de turno · Teórico S/ ${resumen.efectivoTeorico.toFixed(2)} vs Contado S/ ${contado.toFixed(2)} (Diferencia: S/ ${diferencia.toFixed(2)})`,
  })
}

/** Función pura: consolida ventas + movimientos de caja (egresos) + consumos de personal del día. */
export function consolidarCierre({ ventas = [], egresos = [], fondoInicial = 0 }) {
  ventas = ventas.filter(v => v.estado !== 'ANULADA')
  const ingresos = { EFECTIVO: 0, VISA: 0, YAPE: 0, PLIN: 0 }
  const consumos = []
  for (const v of ventas) {
    if (v.estado === 'ANULADA') continue
    if (v.metodoPago === 'CONSUMO_PERSONAL' || v.estado === 'CONSUMO_INTERNO') {
      consumos.push(v)
    } else if (v.metodoPago === 'MIXTO' && v.pagos?.length) {
      for (const p of v.pagos) ingresos[p.metodo] = round2((ingresos[p.metodo] || 0) + Number(p.monto))
    } else {
      const monto = v.montoCaja ?? v.total ?? 0
      ingresos[v.metodoPago] = round2((ingresos[v.metodoPago] || 0) + monto)
    }
  }
  const egresosPorCategoria = {}
  for (const e of egresos) {
    egresosPorCategoria[e.categoria] = round2((egresosPorCategoria[e.categoria] || 0) + e.monto)
  }

  ingresos.YAPE = round2(ingresos.YAPE + (ingresos.PLIN || 0))
  delete ingresos.PLIN
  const totalIngresos = round2(ingresos.EFECTIVO + ingresos.VISA + ingresos.YAPE)
  const totalEgresos = round2(egresos.reduce((s, e) => s + e.monto, 0))
  const egresosEfectivo = round2(
    egresos.filter((e) => (e.metodo || 'EFECTIVO') === 'EFECTIVO').reduce((s, e) => s + e.monto, 0),
  )
  const totalConsumoPersonal = round2(
    consumos.reduce((s, v) => s + (v.valorComercial ?? v.totalValorizado ?? v.total ?? 0), 0),
  )
  const fondo = round2(fondoInicial)
  // Efectivo Teórico = (Fondo Inicial + Ingresos Efectivo) - Egresos Efectivo
  const efectivoTeorico = round2(fondo + ingresos.EFECTIVO - egresosEfectivo)

  return {
    fondoInicial: fondo,
    ingresos,
    totalIngresos,
    egresosPorCategoria,
    totalEgresos,
    egresosEfectivo,
    consumos,
    totalConsumoPersonal,
    efectivoTeorico,
    nroVentas: ventas.length - consumos.length,
  }
}
