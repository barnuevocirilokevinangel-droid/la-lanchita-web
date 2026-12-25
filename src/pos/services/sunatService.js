import { sede } from '../sede.js'
/**
 * CAPA PRE-SUNAT (NUBEFACT READY) — `src/services/sunatService.js`
 *
 * Genera el payload JSON estandarizado de Facturación Electrónica (OSE/PSE Nubefact)
 * para Boletas (B001) y Facturas (F001):
 *  - Cálculo de Base Imponible (Op. Gravada = Total / 1.18)
 *  - IGV 18% desglosado por ítem y en cabecera
 *  - Unidad de medida estándar SUNAT: "NIU" (Unidad / Bien)
 *  - Importe total expresado en letras ("SON ... CON XX/100 SOLES")
 *
 * La sede original opera en simulación. Las credenciales de facturación
 * nunca deben enviarse al navegador de la web pública.
 */
import { hoyISO, round2 } from './format.js'

export const NUBEFACT_MODE = 'SIMULACION_LOCAL'

const UNIDADES = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE']
const DECENAS_ESP = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE']
const DECENAS = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA']
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS']

function menorDeMilALetras(n) {
  if (n === 0) return ''
  if (n === 100) return 'CIEN'
  const c = Math.floor(n / 100)
  const resto = n % 100
  const d = Math.floor(resto / 10)
  const u = resto % 10
  let texto = CENTENAS[c] ? `${CENTENAS[c]} ` : ''

  if (resto >= 10 && resto <= 19) {
    texto += DECENAS_ESP[resto - 10]
  } else if (resto >= 21 && resto <= 29) {
    texto += `VEINTI${UNIDADES[u]}`
  } else {
    if (d > 0) texto += DECENAS[d]
    if (d > 0 && u > 0) texto += ' Y '
    if (u > 0) texto += UNIDADES[u]
  }
  return texto.trim()
}

/** Convierte un monto numérico en Soles al formato oficial SUNAT en letras. */
export function numeroALetrasPEN(monto = 0) {
  const limpio = Math.max(0, round2(monto))
  const entero = Math.floor(limpio)
  const centimos = Math.round((limpio - entero) * 100)
  const centimosStr = `${String(centimos).padStart(2, '0')}/100 SOLES`

  if (entero === 0) return `SON CERO CON ${centimosStr}`

  const miles = Math.floor(entero / 1000)
  const resto = entero % 1000
  let letras = ''
  if (miles === 1) letras = 'MIL '
  else if (miles > 1) letras = `${menorDeMilALetras(miles)} MIL `
  if (resto > 0) letras += menorDeMilALetras(resto)

  return `SON ${letras.trim()} CON ${centimosStr}`
}

/** Calcula Base Imponible (Op. Gravada) e IGV (18%) a partir de un importe con IGV incluido. */
export function calcularDesgloseIGV(montoTotal = 0) {
  const total = round2(montoTotal)
  const gravada = round2(total / 1.18)
  const igv = round2(total - gravada)
  return { gravada, igv, total }
}

/**
 * Construye el JSON estandarizado de Nubefact para Boleta (B001) o Factura (F001).
 */
export function construirPayloadNubefact(venta) {
  const tipoComp = venta?.comprobante?.tipo === 'FACTURA' ? 1 : 2 // 1 = Factura, 2 = Boleta
  const serie = venta?.comprobante?.serie || (tipoComp === 1 ? 'F001' : 'B001')
  const numero = venta?.comprobante?.numero || 1
  const docCliente = (venta?.comprobante?.clienteDoc || '').trim()

  // SUNAT Catálogo 06: 6 = RUC, 1 = DNI, '-' = Varios (< S/ 700)
  const clienteTipoDoc = tipoComp === 1 ? 6 : docCliente.length === 8 ? 1 : '-'
  const clienteNumDoc = docCliente || '-'
  const clienteNombre =
    (venta?.comprobante?.clienteNombre || '').trim() ||
    (tipoComp === 1 ? 'CLIENTE RUC' : 'CLIENTES VARIOS')

  const itemsPayload = (venta?.items || []).map((it, idx) => {
    const cantidad = Number(it.cantidad) || 1
    const precioUnitarioConIgv = round2(it.precio)
    const totalItem = round2(precioUnitarioConIgv * cantidad)
    const valorUnitarioSinIgv = Number((precioUnitarioConIgv / 1.18).toFixed(6))
    const subtotalSinIgv = round2(totalItem / 1.18)
    const igvItem = round2(totalItem - subtotalSinIgv)

    return {
      unidad_de_medida: 'NIU', // Código estándar SUNAT para Unidad (Bienes)
      codigo: it.productoId || `PROD-${idx + 1}`,
      descripcion: it.nombre,
      cantidad,
      valor_unitario: valorUnitarioSinIgv,
      precio_unitario: precioUnitarioConIgv,
      descuento: '',
      subtotal: subtotalSinIgv,
      tipo_de_igv: 1, // 1 = Gravado - Operación Onerosa
      igv: igvItem,
      total: totalItem,
      anticipo_regularizacion: false,
    }
  })

  const total = round2(itemsPayload.reduce((s, i) => s + i.total, 0))
  const totalGravada = round2(itemsPayload.reduce((s, i) => s + i.subtotal, 0))
  const totalIgv = round2(total - totalGravada)

  const [yyyy, mm, dd] = (venta?.fecha || hoyISO()).split('-')
  const fechaEmision = dd && mm && yyyy ? `${dd}-${mm}-${yyyy}` : hoyISO()

  return {
    operacion: 'generar_comprobante',
    tipo_de_comprobante: tipoComp,
    serie,
    numero,
    sunat_transaction: 1, // Venta Interna
    cliente_tipo_de_documento: clienteTipoDoc,
    cliente_numero_de_documento: clienteNumDoc,
    cliente_denominacion: clienteNombre,
    cliente_direccion: '',
    cliente_email: '',
    fecha_de_emision: fechaEmision,
    moneda: 1, // 1 = Soles (PEN)
    porcentaje_de_igv: 18.0,
    total_gravada: totalGravada,
    total_igv: totalIgv,
    total,
    monto_en_letras: numeroALetrasPEN(total),
    enviar_automaticamente_a_la_sunat: true,
    enviar_automaticamente_al_cliente: false,
    formato_de_pdf: 'TICKET',
    items: itemsPayload,
  }
}

export async function emitirComprobanteNubefact(venta) {
  const payload = construirPayloadNubefact(venta)
  const hashSimulado = btoa(`${payload.serie}-${payload.numero}-${payload.total}`).slice(0, 28)
  return {
    ok: true,
    modo: 'SIMULACION_LOCAL',
    estadoSunat: 'SIMULADO',
    payload,
    respuesta: {
      serie: payload.serie,
      numero: payload.numero,
      enlace_del_pdf: null,
      aceptada_por_sunat: false,
      sunat_description: `La ${payload.tipo_de_comprobante === 1 ? 'Factura' : 'Boleta'} número ${payload.serie}-${payload.numero}, ha sido aceptada (Simulación Pre-SUNAT)`,
      codigo_hash: hashSimulado,
      cadena_para_codigo_qr: `${sede.ruc}|0${payload.tipo_de_comprobante === 1 ? '1' : '3'}|${payload.serie}|${payload.numero}|${payload.total_igv}|${payload.total}|${payload.fecha_de_emision}|${payload.cliente_tipo_de_documento}|${payload.cliente_numero_de_documento}|${hashSimulado}|`,
    },
  }
}
