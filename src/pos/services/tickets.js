import { sede } from '../sede.js'
/** Constructores de tickets térmicos 80mm (modelo de datos que consume <TicketPrint />). */
import { METODOS_PAGO } from './catalogos.js'
import { horaCorta, PEN } from './format.js'

const lineasDeItems = (items = []) =>
  items.map((i) => ({ desc: i.nombre, cant: i.cantidad, total: i.precio * i.cantidad }))

export const buildPrecuenta = (mesa, { operador, role }) => {
  const items = mesa.comanda?.items || []
  const meta = [
    ['Mesa', `${mesa.nombreMesa || mesa.numero} · Piso ${mesa.piso}`],
    ['Atendido por', mesa.comanda?.abiertaPor || operador],
    ['Hora', horaCorta(mesa.comanda?.precuentaEn || new Date().toISOString())],
  ]
  if (mesa.comanda?.numeroComanda) meta.unshift(['Comanda', mesa.comanda.numeroComanda])

  return {
    tipo: 'PRECUENTA',
    printer: role.impresora.tipo, // la pre-cuenta sale por la impresora de la estación que la genera
    titulo: 'PRE-CUENTA / COMANDA',
    subtitulo: 'Documento no válido como comprobante de pago',
    meta,
    lineas: lineasDeItems(items),
    totales: [['TOTAL A PAGAR', PEN(items.reduce((s, i) => s + i.precio * i.cantidad, 0))]],
    pie: `¡Gracias por su visita a La Lanchita ${sede.nombre}!`,
  }
}

export const buildComprobante = (venta) => {
  const metodo = METODOS_PAGO.find((m) => m.id === venta.metodoPago)?.label || venta.metodoPago
  const esConsumo = venta.metodoPago === 'CONSUMO_PERSONAL' || venta.estado === 'CONSUMO_INTERNO'
  const titulos = {
    BOLETA: 'BOLETA DE VENTA ELECTRÓNICA',
    FACTURA: 'FACTURA ELECTRÓNICA',
    TICKET: 'TICKET DE VENTA',
    INTERNO: 'VALE DE CONSUMO DE PERSONAL',
  }
  const meta = [
    ['Mesa', `${venta.nombreMesa || venta.mesaNumero} · Piso ${venta.piso}`],
    ['Fecha/Hora', `${venta.fecha || ''} ${horaCorta(venta.createdAt)}`],
    ['Método', metodo],
    ['Cajero(a)', venta.operador],
  ]
  if (venta.pagos?.length > 1) venta.pagos.forEach((p,i) => {
    const medio = METODOS_PAGO.find(m => m.id === p.metodo)?.label || p.metodo
    meta.push(['Persona ' + (i+1), medio + ' · ' + PEN(p.monto)])
  })
  if (venta.numeroComanda) meta.unshift(['Comanda', venta.numeroComanda])
  if (venta.comprobante?.codigo) meta.unshift(['Comprobante', venta.comprobante.codigo])
  if (venta.comprobante?.clienteDoc) {
    meta.push(['Cliente', `${venta.comprobante.clienteDoc} ${venta.comprobante.clienteNombre || ''}`.trim()])
  }
  if (venta.trabajador) meta.push(['Trabajador', venta.trabajador])

  const valorComercial = venta.totalValorizado ?? venta.total ?? 0
  const totales = esConsumo
    ? [
        ['VALOR COMERCIAL', PEN(valorComercial)],
        ['TOTAL CAJA (INTERNO)', PEN(0)],
      ]
    : [['TOTAL COBRADO', PEN(venta.total)]]

  if (venta.metodoPago === 'EFECTIVO' && !esConsumo) {
    totales.push(['Efectivo recibido', PEN(venta.montoRecibido)], ['Vuelto', PEN(venta.vuelto)])
  }

  return {
    tipo: 'COMPROBANTE',
    ruc: venta.ruc || sede.ruc,
    razonSocial: venta.razonSocial || sede.razonSocial,
    direccion: venta.direccion || sede.direccion,
    printer: 'USB_LOCAL',
    titulo: venta.estado === 'ANULADA' ? 'VENTA ANULADA' : titulos[venta.comprobante?.tipo] || 'COMPROBANTE DE VENTA',
    subtitulo: venta.sunatEstado === 'PENDIENTE_ENVIO' ? 'Representación impresa · Pendiente envío SUNAT' : null,
    meta,
    lineas: lineasDeItems(venta.items),
    totales,
    pie: esConsumo ? 'Firma conformidad trabajador: ______________' : '¡Gracias por su preferencia!',
  }
}
