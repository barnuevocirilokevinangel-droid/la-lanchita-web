import { sede } from '../sede.js'
/**
 * Reporte oficial de Cierre de Caja tipo "Cuaderno Don Marco" en PDF:
 * "La Lanchita Centro - Liquidación Diaria de Caja e Inventario"
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { METODOS_PAGO } from './catalogos.js'
import { byCreatedAt, fechaLarga, horaCorta, PEN, round2 } from './format.js'

const BRAND = [14, 116, 144]
const metodoLabel = (id) => METODOS_PAGO.find((m) => m.id === id)?.label || id

export function generarPdfCierre({ fecha, resumen, ventas, egresos, efectivoContado, operador, estacionLabel }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const M = 14
  let y = 16

  // ---------- Encabezado Oficial ----------
  const titulo = `La Lanchita ${sede.nombre}${sede.demo ? ' (demo)' : ''} - Liquidación de caja e inventario`
  doc.setFont('helvetica', 'bold').setFontSize(13).text(titulo, M, y)
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(70)
  doc.text('Reporte Contable de Cuadratura (Formato Cuaderno Don Marco)', M, (y += 5.5))
  doc.setFontSize(8.5).setTextColor(95)
  doc.text(sede.razonSocial + ' · RUC ' + sede.ruc, M, (y += 5))
  doc.text(`Fecha de operación: ${fechaLarga(fecha)} (${fecha})`, M, (y += 5))
  doc.text(`Emitido: ${new Date().toLocaleString('es-PE')} · Responsable: ${operador} · Estación: ${estacionLabel}`, M, (y += 4.5))
  doc.setTextColor(0).setDrawColor(...BRAND).setLineWidth(0.7).line(M, (y += 3), pageW - M, y)
  y += 4

  const section = (title) => {
    if (y > 248) {
      doc.addPage()
      y = 16
    }
    doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(...BRAND).text(title, M, (y += 6))
    doc.setTextColor(0).setFont('helvetica', 'normal')
    y += 2
  }

  const table = (opts) => {
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M },
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
      ...opts,
    })
    y = doc.lastAutoTable.finalY + 4
  }
  const right = { halign: 'right' }

  // ---------- 1. INGRESOS ----------
  section('1. INGRESOS POR MÉTODO DE PAGO')
  table({
    head: [['Método de Pago', 'Monto Recaudado']],
    body: [
      ['Efectivo', PEN(resumen.ingresos.EFECTIVO)],
      ['Visa (Tarjeta)', PEN(resumen.ingresos.VISA)],
      ['Yape / Plin', PEN(resumen.ingresos.YAPE)],
    ],
    foot: [[`TOTAL INGRESOS (${resumen.nroVentas} ventas cobradas)`, PEN(resumen.totalIngresos)]],
    columnStyles: { 1: right },
  })

  // ---------- 2. EGRESOS DETALLADOS ----------
  section('2. EGRESOS DETALLADOS (MERCADO, PASAJES, ALMACÉN DON MARCO, PROVEEDORES)')
  table({
    head: [['Hora', 'Categoría', 'Comprobante', 'Detalle / Justificación', 'Usuario', 'Monto']],
    body: egresos.length
      ? [...egresos].sort(byCreatedAt).map((e) => [
          horaCorta(e.createdAt),
          e.categoria,
          e.comprobante || 'S/C',
          e.justificacion,
          e.usuario,
          PEN(e.monto),
        ])
      : [[{ content: 'Sin egresos registrados en la jornada', colSpan: 6, styles: { halign: 'center', textColor: 120 } }]],
    foot: [[{ content: 'TOTAL EGRESOS DEL DÍA', colSpan: 5 }, PEN(resumen.totalEgresos)]],
    columnStyles: { 3: { cellWidth: 68 }, 5: right },
  })

  if (Object.keys(resumen.egresosPorCategoria).length) {
    table({
      head: [['Resumen de Egresos por Categoría', 'Subtotal']],
      body: Object.entries(resumen.egresosPorCategoria).map(([c, m]) => [c, PEN(m)]),
      columnStyles: { 1: right },
      tableWidth: 120,
    })
  }

  // ---------- 3. CONSUMOS DE PERSONAL ----------
  section('3. CONSUMOS DE PERSONAL (VALORIZADO COMERCIAL · INGRESO CAJA S/ 0.00)')
  table({
    head: [['Hora', 'Trabajador', 'Platos / Productos Consumidos', 'Valor Comercial', 'Ingreso Caja']],
    body: resumen.consumos.length
      ? [...resumen.consumos].sort(byCreatedAt).map((v) => [
          horaCorta(v.createdAt),
          v.trabajador,
          v.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', '),
          PEN(v.totalValorizado ?? v.total ?? 0),
          PEN(0),
        ])
      : [[{ content: 'Sin consumos de personal registrados', colSpan: 5, styles: { halign: 'center', textColor: 120 } }]],
    foot: [
      [
        { content: 'TOTAL VALORIZADO CONSUMO DE PERSONAL', colSpan: 3 },
        PEN(resumen.totalConsumoPersonal),
        PEN(0),
      ],
    ],
    columnStyles: { 2: { cellWidth: 75 }, 3: right, 4: right },
  })

  // ---------- 4. ARQUEO Y CUADRE DE CAJA ----------
  section('4. ARQUEO Y CUADRE DE EFECTIVO EN GAVETA')
  const contado = efectivoContado === '' || efectivoContado == null ? null : round2(efectivoContado)
  const diferencia = contado == null ? null : round2(contado - resumen.efectivoTeorico)
  const etiquetaDiferencia =
    diferencia == null
      ? 'Arqueo físico pendiente'
      : diferencia === 0
        ? `${PEN(0)} (CAJA CUADRADA)`
        : diferencia > 0
          ? `+${PEN(diferencia)} (SOBRANTE)`
          : `-${PEN(Math.abs(diferencia))} (FALTANTE)`

  table({
    head: [['Concepto de Arqueo', 'Importe']],
    body: [
      ['Fondo Inicial de Caja', PEN(resumen.fondoInicial)],
      ['(+) Efectivo recaudado en ventas', PEN(resumen.ingresos.EFECTIVO)],
      ['(-) Total Egresos en efectivo', PEN(resumen.egresosEfectivo)],
      [
        { content: '(=) Efectivo Teórico en Gaveta', styles: { fontStyle: 'bold', fillColor: [240, 249, 255] } },
        { content: PEN(resumen.efectivoTeorico), styles: { fontStyle: 'bold', halign: 'right', fillColor: [240, 249, 255] } },
      ],
      ['Efectivo Físico Contado en Gaveta (Arqueo)', contado == null ? 'No registrado' : PEN(contado)],
      [
        { content: 'Diferencia de Caja (Sobrante / Faltante)', styles: { fontStyle: 'bold' } },
        { content: etiquetaDiferencia, styles: { fontStyle: 'bold', halign: 'right' } },
      ],
    ],
    columnStyles: { 0: { cellWidth: 115 }, 1: right },
    tableWidth: 170,
  })

  // ---------- 5. DETALLE DE VENTAS COBRADAS ----------
  section('5. ANEXO: DETALLE DE VENTAS COBRADAS')
  const cobradas = ventas.filter((v) => v.metodoPago !== 'CONSUMO_PERSONAL' && v.estado !== 'CONSUMO_INTERNO').sort(byCreatedAt)
  table({
    head: [['Hora', 'Comanda / Comp.', 'Mesa', 'Método', 'Cajero(a)', 'Total']],
    body: cobradas.length
      ? cobradas.map((v) => [
          horaCorta(v.createdAt),
          v.comprobante?.codigo || v.numeroComanda || v.comprobante?.tipo,
          v.nombreMesa || `Mesa ${v.mesaNumero} (P${v.piso})`,
          metodoLabel(v.metodoPago),
          v.operador,
          PEN(v.montoCaja ?? v.total),
        ])
      : [[{ content: 'Sin ventas cobradas en la fecha', colSpan: 6, styles: { halign: 'center', textColor: 120 } }]],
    columnStyles: { 5: right },
  })

  // ---------- Firmas de Auditoría ----------
  if (y > 252) {
    doc.addPage()
    y = 30
  }
  y += 18
  doc.setDrawColor(60).setLineWidth(0.25)
  doc.line(M + 6, y, M + 74, y)
  doc.line(pageW - M - 74, y, pageW - M - 6, y)
  doc.setFontSize(8.5).setFont('helvetica', 'bold')
  doc.text(`Administración / Caja (${operador})`, M + 14, y + 5)
  doc.text('V°B° Gerencia (Don Marco)', pageW - M - 60, y + 5)

  // ---------- Pie de página ----------
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(130)
    doc.text(
      `${titulo} · ${fecha} · Página ${i} de ${pages}`,
      pageW / 2,
      290,
      { align: 'center' },
    )
  }

  doc.save(`liquidacion_caja_${sede.id}_${fecha}.pdf`)
}
