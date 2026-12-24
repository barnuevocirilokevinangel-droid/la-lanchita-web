import { useEffect, useState } from 'react'
import { Printer, Wallet } from 'lucide-react'
import TicketPrint from '../components/TicketPrint'
import { useStation } from '../context/StationContext'
import { CATEGORIAS_GASTO } from '../services/catalogos'
import { registrarEgreso, subscribeEgresosDia } from '../services/caja'
import { byCreatedAt, horaCorta, hoyISO, PEN, round2 } from '../services/format'

const EMPTY = { monto: '', categoria: '', comprobante: '', justificacion: '' }

export default function GastosView() {
  const { operador, operadorId, rol } = useStation()
  const [form, setForm] = useState(EMPTY)
  const [egresos, setEgresos] = useState([])
  const [msg, setMsg] = useState(null)
  const [saving, setSaving] = useState(false)
  const [ticket, setTicket] = useState(null)

  useEffect(() => subscribeEgresosDia(hoyISO(), (r) => setEgresos(r.sort(byCreatedAt).reverse())), [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const total = round2(egresos.reduce((s, e) => s + e.monto, 0))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMsg(null)
    try {
      const eg = await registrarEgreso({ ...form, monto: Number(form.monto), operador, operadorId, estacion: rol })
      setMsg({
        type: 'ok',
        text: `Egreso de ${PEN(eg.monto)} (${eg.categoria}) registrado en movimientos_caja por ${eg.usuario} a las ${horaCorta(eg.createdAt)}.`,
      })
      setForm(EMPTY)
    } catch (err) {
      setMsg({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const imprimirValeEgreso = (e) => {
    setTicket({
      tipo: 'EGRESO',
      printer: 'USB_LOCAL',
      titulo: 'VALE DE SALIDA DE CAJA (EGRESO)',
      subtitulo: e.categoria,
      meta: [
        ['Fecha/Hora', `${e.fecha} ${horaCorta(e.createdAt)}`],
        ['Comprobante', e.comprobante || 'S/C'],
        ['Autorizado por', e.usuario],
      ],
      lineas: [{ cant: 1, desc: e.justificacion, total: e.monto }],
      totales: [['MONTO RETIRADO', PEN(e.monto)]],
      pie: 'Firma receptor: ______________________',
    })
  }

  return (
    <div className="space-y-4 p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-900">
          <Wallet /> Caja Chica y Control de Egresos (<code className="font-mono text-lg">movimientos_caja</code>)
        </h1>
        <p className="text-sm text-slate-500">
          Registro de retiros de efectivo en gaveta (Pasajes, Mercado, Proveedores, Imprevistos y Compras Almacén Don Marco).
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <form onSubmit={submit} className="card space-y-4 lg:col-span-5">
          <h2 className="font-semibold text-slate-800">Registrar Retiro Manual de Caja</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Monto (S/) *</label>
              <input
                type="number"
                min="0.1"
                step="0.1"
                required
                className="input text-lg font-bold"
                placeholder="0.00"
                value={form.monto}
                onChange={set('monto')}
              />
            </div>
            <div>
              <label className="label">N° Comprobante / Ref. *</label>
              <input
                required
                className="input"
                placeholder="Ej. Boleta B002-145 o S/C"
                value={form.comprobante}
                onChange={set('comprobante')}
              />
            </div>
          </div>

          <div>
            <label className="label">Categoría del Gasto *</label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIAS_GASTO.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setForm((f) => ({ ...f, categoria: c }))}
                  className={`rounded-lg border-2 px-3 py-2 text-left text-xs font-semibold transition ${
                    form.categoria === c ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Detalle / Justificación Obligatoria *</label>
            <textarea
              required
              minLength={4}
              rows={3}
              className="input"
              value={form.justificacion}
              onChange={set('justificacion')}
              placeholder="Ej. Compra de culantro y ají limo en mercado / Movilidad recojo de insumos"
            />
          </div>

          <p className="text-xs text-slate-500">
            Responsable activo: <b>{operador}</b> · Impacta directamente en el Efectivo Teórico del Cierre de Caja.
          </p>

          {msg && (
            <p className={`rounded-lg p-2.5 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
              {msg.text}
            </p>
          )}

          <button className="btn-primary w-full" disabled={saving || !form.categoria}>
            {saving ? 'Guardando…' : 'Registrar Egreso de Caja'}
          </button>
        </form>

        <section className="card lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Flujo de Salidas / Egresos del Día ({egresos.length})</h2>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-bold text-rose-700">
              Total Egresos: {PEN(total)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr className="border-b">
                  <th className="py-2">Hora</th>
                  <th>Categoría</th>
                  <th>Comprobante</th>
                  <th>Detalle / Justificación</th>
                  <th>Usuario</th>
                  <th className="text-right">Monto</th>
                  <th className="text-right">Vale</th>
                </tr>
              </thead>
              <tbody>
                {egresos.map((e) => (
                  <tr key={e.id} className="border-b align-top hover:bg-slate-50">
                    <td className="py-2 text-xs text-slate-500">{horaCorta(e.createdAt)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-semibold ${
                          e.origen === 'TRASLADO_ALMACEN' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {e.categoria}
                      </span>
                    </td>
                    <td className="py-2 font-mono text-xs text-slate-600">{e.comprobante || 'S/C'}</td>
                    <td className="py-2 max-w-xs text-xs text-slate-600">{e.justificacion}</td>
                    <td className="py-2 text-xs font-medium">{e.usuario}</td>
                    <td className="py-2 text-right font-bold text-rose-700">{PEN(e.monto)}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => imprimirValeEgreso(e)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                        title="Imprimir vale térmico de egreso"
                      >
                        <Printer size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
                {egresos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Sin egresos registrados en la fecha de hoy.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <TicketPrint ticket={ticket} onClose={() => setTicket(null)} />
    </div>
  )
}
