import { mostrarDato } from '../../config/sedes.ts'
import { sede, rucActual } from '../sede.js'
import { createPortal } from 'react-dom'
import { Ban, Printer, X } from 'lucide-react'
import { useStation } from '../context/StationContext'
import { TICKET_SCOPE } from '../services/catalogos'
import { PEN } from '../services/format'

/**
 * Ticket térmico 80mm condicionado por la estación.
 *
 * Capas de protección contra impresiones cruzadas Piso 2 → Caja Piso 1:
 *  1. JS: si el rol no tiene permitido el tipo de ticket, no se ofrece imprimir.
 *  2. CSS (@media print, index.css): data-allowed, data-scope y data-printer ocultan
 *     el ticket si no corresponde a body[data-station].
 *  3. SO: cada dispositivo tiene como impresora predeterminada SOLO la suya
 *     (Caja P1 → USB local; Piso 2 → IP de red). Recomendado: Chrome --kiosk-printing.
 *
 * ticket = { tipo, printer, titulo, subtitulo, meta: [[k,v]], lineas: [{desc,cant,total}], totales: [[k,v]], pie }
 */
export default function TicketPrint({ ticket, onClose }) {
  const { rol, role, canPrint, config } = useStation()
  if (!ticket) return null

  const scope = TICKET_SCOPE[ticket.tipo] || 'CAJA_P1'
  const printerMatches = ticket.printer === role?.impresora.tipo
  const allowed = canPrint(ticket.tipo) && (scope === 'ANY' || scope === rol) && printerMatches

  const handlePrint = () => {
    if (!allowed) return
    window.print()
  }

  const body = (
    <>
      <div className="mb-2 text-center">
        <div className="text-base font-bold">LA LANCHITA - {sede.nombre.toUpperCase()}</div>
        <div className="break-words">{mostrarDato(ticket.razonSocial || sede.razonSocial, 'Razón social pendiente')}</div>
        <div className="break-words">RUC {mostrarDato(ticket.ruc || rucActual())}</div>
        <div className="break-words">{mostrarDato(ticket.direccion || sede.direccion, 'Dirección por confirmar')}</div>
        <div>{sede.demo ? 'DEMO · SIN VALOR' : 'Cevichería'}</div>
        <div className="mt-1 font-bold">{ticket.titulo}</div>
        {ticket.subtitulo && <div className="text-[10px]">{ticket.subtitulo}</div>}
      </div>
      <div className="border-t border-dashed border-black py-1">
        {ticket.meta?.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <span>{k}:</span>
            <span className="text-right">{v}</span>
          </div>
        ))}
      </div>
      <table className="w-full border-t border-dashed border-black">
        <tbody>
          {ticket.lineas?.map((l, i) => (
            <tr key={i}>
              <td className="pr-1 align-top">{l.cant}</td>
              <td className="align-top">{l.desc}</td>
              <td className="text-right align-top">{PEN(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-dashed border-black pt-1">
        {ticket.totales?.map(([k, v]) => (
          <div key={k} className="flex justify-between font-bold">
            <span>{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>
      {ticket.pie && <div className="mt-2 text-center">{ticket.pie}</div>}
      <div className="mt-2 text-center text-[9px]">
        {config?.nombreDispositivo || role?.label} · {role?.impresora.label}
      </div>
    </>
  )

  return createPortal(
    <>
      {/* Área que realmente sale a papel (oculta en pantalla) */}
      <div
        className="ticket-print-area"
        data-tipo={ticket.tipo}
        data-scope={scope}
        data-printer={ticket.printer}
        data-allowed={String(allowed)}
      >
        {body}
      </div>

      {/* Vista previa en pantalla */}
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-sm rounded-xl bg-white shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2 font-semibold">
              <Printer size={18} /> Vista previa · {ticket.tipo}
            </div>
            <button onClick={onClose} className="rounded p-1 hover:bg-slate-100">
              <X size={18} />
            </button>
          </div>
          <div className="max-h-[60vh] overflow-auto bg-slate-50 p-4">
            <div className="mx-auto w-[72mm] bg-white p-3 font-mono text-[11px] leading-snug shadow">{body}</div>
          </div>
          <div className="space-y-2 border-t p-4">
            {allowed ? (
              <p className="text-xs text-slate-500">
                Destino: <b>{role.impresora.label}</b>
              </p>
            ) : (
              <p className="flex items-start gap-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">
                <Ban size={16} className="shrink-0" />
                Impresión bloqueada: la estación «{role?.label}» no puede imprimir documentos «{ticket.tipo}» en esta
                impresora.
              </p>
            )}
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={onClose}>
                Cerrar
              </button>
              <button className="btn-primary flex-1" onClick={handlePrint} disabled={!allowed}>
                <Printer size={16} /> Imprimir
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
