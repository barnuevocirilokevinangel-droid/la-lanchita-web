import { sede, esNuevo } from '../sede'
import { INITIAL_BATCHES } from '../data/nuevoChimbote'
import { useEffect, useMemo, useState } from 'react'
import { Award, CheckCircle2, Code2, FileCheck2, Layers, Printer, Send, ShieldCheck, Tag } from 'lucide-react'
import Modal from '../components/Modal'
import TicketPrint from '../components/TicketPrint'
import { SERIES_SUNAT, ZONAS } from '../services/catalogos'
import { horaCorta, PEN, round2 } from '../services/format'
import { construirPayloadNubefact, NUBEFACT_MODE } from '../services/sunatService'
import { buildComprobante } from '../services/tickets'
import { useStation } from '../context/StationContext'
import { publicarCarta, enviarPendientesSunat, subscribeProductos, subscribeTodasVentas } from '../services/ventas'

/** Vista CPE SUNAT: Comprobantes electrónicos, pendientes de envío y payload Nubefact Ready. */
export function CPESunatView() {
  const [ventas, setVentas] = useState([])
  const [filtro, setFiltro] = useState('TODOS') // 'TODOS' | 'PENDIENTE_ENVIO' | 'ACEPTADO'
  const [enviando, setEnviando] = useState(false)
  const [ticket, setTicket] = useState(null)
  const [jsonPreview, setJsonPreview] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => subscribeTodasVentas(setVentas), [])

  const comprobantes = useMemo(
    () =>
      ventas
        .filter((v) => v.metodoPago !== 'CONSUMO_PERSONAL')
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [ventas],
  )

  const pendientes = useMemo(
    () => comprobantes.filter((v) => v.sunatEstado === 'PENDIENTE_ENVIO'),
    [comprobantes],
  )

  const visibles = useMemo(() => {
    if (filtro === 'TODOS') return comprobantes
    return comprobantes.filter((v) => v.sunatEstado === filtro)
  }, [comprobantes, filtro])

  const enviarTodos = async () => {
    if (!pendientes.length) return
    setEnviando(true)
    try {
      const n = await enviarPendientesSunat(pendientes)
      setMsg(
        `✅ ${n} comprobantes procesados en modo ${NUBEFACT_MODE} (Payload JSON Nubefact generado y validado con IGV 18%).`,
      )
    } finally {
      setEnviando(false)
    }
  }

  const verPayloadNubefact = (v) => {
    const payload = v.nubefactPayload || construirPayloadNubefact(v)
    setJsonPreview({
      codigo: v.comprobante?.codigo || v.numeroComanda,
      modo: NUBEFACT_MODE,
      payload,
    })
  }

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <FileCheck2 className="text-blue-700" /> CPE SUNAT — Comprobantes Electrónicos (Nubefact Ready)
          </h1>
          <p className="text-xs text-slate-500">
            Control de Boletas (<code className="font-mono">B001</code>), Facturas (<code className="font-mono">F001</code>) y
            Tickets emitidos en Caja Principal con desglose de Base Imponible + IGV (18%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${
              NUBEFACT_MODE === 'PRODUCCION_NUBEFACT'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-indigo-300 bg-indigo-50 text-indigo-800'
            }`}
          >
            <ShieldCheck size={14} />
            Modo OSE: {NUBEFACT_MODE === 'PRODUCCION_NUBEFACT' ? 'Nubefact Producción' : 'Simulación Local (Pre-SUNAT)'}
          </span>
          <select className="input w-52" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="TODOS">Todos los comprobantes ({comprobantes.length})</option>
            <option value="PENDIENTE_ENVIO">Pendientes de envío ({pendientes.length})</option>
            <option value="SIMULADO">Simulados</option>
            <option value="ACEPTADO">Aceptados por SUNAT</option>
          </select>
          <button
            type="button"
            disabled={!pendientes.length || enviando}
            onClick={enviarTodos}
            className="btn bg-amber-500 text-slate-950 hover:bg-amber-400"
          >
            <Send size={15} /> {enviando ? 'Simulando…' : `Simular envío (${pendientes.length})`}
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{msg}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Fecha / Hora</th>
              <th>Comprobante</th>
              <th>Tipo</th>
              <th>Cliente</th>
              <th>Estado SUNAT</th>
              <th className="text-right">Op. Gravada</th>
              <th className="text-right">IGV 18%</th>
              <th className="text-right">Total</th>
              <th className="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((v) => {
              const total = Number(v.total || 0)
              const gravada = round2(total / 1.18)
              const igv = round2(total - gravada)
              return (
                <tr key={v.id} className="border-b hover:bg-slate-50">
                  <td className="py-2 text-xs text-slate-600">
                    {v.fecha} · {horaCorta(v.createdAt)}
                  </td>
                  <td className="py-2 font-mono text-xs font-bold">{v.comprobante?.codigo || v.numeroComanda}</td>
                  <td className="py-2 text-xs font-semibold">{v.comprobante?.tipo}</td>
                  <td className="py-2 text-xs text-slate-600">
                    {v.comprobante?.clienteDoc
                      ? `${v.comprobante.clienteDoc} — ${v.comprobante.clienteNombre || ''}`
                      : 'Clientes Varios'}
                  </td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        v.sunatEstado === 'PENDIENTE_ENVIO'
                          ? 'bg-amber-100 text-amber-800'
                          : v.sunatEstado === 'ACEPTADO'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {v.sunatEstado || 'NO_APLICA'}
                    </span>
                  </td>
                  <td className="py-2 text-right font-mono text-xs text-slate-600">{PEN(gravada)}</td>
                  <td className="py-2 text-right font-mono text-xs text-slate-600">{PEN(igv)}</td>
                  <td className="py-2 text-right font-bold">{PEN(total)}</td>
                  <td className="py-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(v.comprobante?.tipo === 'BOLETA' || v.comprobante?.tipo === 'FACTURA') && (
                        <button
                          type="button"
                          onClick={() => verPayloadNubefact(v)}
                          className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                          title="Ver JSON estandarizado Nubefact"
                        >
                          <Code2 size={13} className="inline mr-1" />
                          JSON
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setTicket(buildComprobante(v))}
                        className="btn-secondary px-2.5 py-1 text-xs"
                      >
                        <Printer size={14} /> Ticket
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  Sin comprobantes registrados para este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TicketPrint ticket={ticket} onClose={() => setTicket(null)} />

      {jsonPreview && (
        <Modal
          title={`Payload Nubefact (SUNAT OSE) — ${jsonPreview.codigo}`}
          width="max-w-2xl"
          onClose={() => setJsonPreview(null)}
          footer={
            <button type="button" className="btn-primary w-full" onClick={() => setJsonPreview(null)}>
              Cerrar Vista Previa JSON
            </button>
          }
        >
          <div className="space-y-3">
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
              Simulación local de facturación. Este documento no se envía a SUNAT.
            </div>
            <pre className="max-h-96 overflow-auto rounded-lg bg-slate-900 p-4 font-mono text-xs text-emerald-300">
              {JSON.stringify(jsonPreview.payload, null, 2)}
            </pre>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Vista Reporte: Ranking de Platos y Bebidas más vendidos. */
export function PlatosMasVendidosView() {
  const [ventas, setVentas] = useState([])
  useEffect(() => subscribeTodasVentas(setVentas), [])

  const ranking = useMemo(() => {
    const map = {}
    for (const v of ventas) {
      if (v.estado === 'ANULADA') continue
      for (const it of v.items || []) {
        const key = it.nombre
        if (!map[key]) map[key] = { nombre: key, cantidad: 0, recaudado: 0 }
        map[key].cantidad += it.cantidad
        map[key].recaudado = round2(map[key].recaudado + it.precio * it.cantidad)
      }
    }
    return Object.values(map).sort((a, b) => b.cantidad - a.cantidad)
  }, [ventas])

  return (
    <div className="space-y-4 p-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Award className="text-amber-500" /> Reporte de Platos y Bebidas Más Vendidos
        </h1>
        <p className="text-xs text-slate-500">Consolidado en tiempo real según comandas liquidadas.</p>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">#</th>
              <th>Plato / Producto (Variante)</th>
              <th className="text-right">Unidades Vendidas</th>
              <th className="text-right">Total Valorizado</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((r, i) => (
              <tr key={r.nombre} className="border-b hover:bg-slate-50">
                <td className="py-2 font-bold text-slate-400">{i + 1}</td>
                <td className="py-2 font-semibold text-slate-800">{r.nombre}</td>
                <td className="py-2 text-right font-mono font-bold text-blue-700">{r.cantidad}</td>
                <td className="py-2 text-right font-bold text-emerald-700">{PEN(r.recaudado)}</td>
              </tr>
            ))}
            {ranking.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-400">
                  Aún no hay ventas registradas para calcular el ranking.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Vista Maestros y Catálogo de Carta Oficial. */
export function MaestrosCatalogoView() {
  const {can} = useStation()
  const [editando, setEditando] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  async function guardar(cambios) {
    if (ocupado) return
    setOcupado(true)
    setMensaje('')
    try {
      await publicarCarta(cambios)
      setEditando(null)
      setMensaje('Carta actualizada en ' + sede.nombre)
    } catch (error) { setMensaje(error.message) }
    finally { setOcupado(false) }
  }
  const [productos, setProductos] = useState([])
  useEffect(() => subscribeProductos(setProductos), [])

  return (
    <div className="space-y-5 p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2">
          <h2 className="flex items-center gap-2 font-bold text-slate-800">
            <Layers size={18} className="text-blue-700" /> Series de Comprobantes Activas
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(SERIES_SUNAT).map(([tipo, serie]) => (
              <div key={tipo} className="flex items-center justify-between rounded border bg-slate-50 p-2.5">
                <span className="font-semibold text-slate-600">{tipo}</span>
                <span className="rounded bg-blue-100 px-2 py-0.5 font-mono font-bold text-blue-900">{serie}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card space-y-2">
          <h2 className="flex items-center gap-2 font-bold text-slate-800">
            <CheckCircle2 size={18} className="text-emerald-600" /> Áreas y Almacenes Configurados
          </h2>
          <div className="grid grid-cols-1 gap-1.5 text-xs">
            {Object.entries(ZONAS).map(([id, nombre]) => (
              <div key={id} className="flex items-center justify-between rounded border bg-slate-50 px-3 py-1.5">
                <span className="font-medium text-slate-700">{nombre}</span>
                <code className="font-mono text-[11px] text-slate-500">{id}</code>
              </div>
            ))}
          </div>
        </div>
      </div>

      {esNuevo && (
        <section className="card space-y-3">
          <h2 className="font-bold">Recetas de producción por lote</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {INITIAL_BATCHES.map(lote => (
              <details key={lote.id} className="rounded border border-slate-200 p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{lote.name}</summary>
                <ul className="mt-2 list-inside list-disc">
                  {lote.requirements.map(i => <li key={i.supplyId}>{i.label}</li>)}
                </ul>
              </details>
            ))}
          </div>
        </section>
      )}

      <div className="card space-y-3">
        <h2 className="flex items-center gap-2 font-bold text-slate-800">
          <Tag size={18} className="text-blue-700" /> Catálogo Maestro de Platos y Variantes ({productos.length} ítems)
        </h2>
        {can('auditoria') && <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary" disabled={ocupado || !productos.length} onClick={() => guardar()}>Publicar carta</button>
          <a className="text-sm font-semibold text-blue-700" target="_blank" rel="noreferrer"
            href={'/?sede=' + sede.id + (sede.demo ? '&demo=1' : '') + '#carta'}>{sede.demo ? 'Ver carta de prueba' : 'Ver carta pública'}</a>
        </div>}
        {!editando && mensaje && <p role="status" className="text-sm">{mensaje}</p>}
        {editando && <Modal title={editando.titulo} onClose={() => !ocupado && setEditando(null)}>
          <form className="space-y-4" onSubmit={e => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            guardar({id:editando.id, varianteId:editando.varianteId, precio:Number(form.get('precio')), disponible:form.has('disponible')})
          }}>
            <label className="label">Precio en soles
              <input className="input" name="precio" type="number" min="0.01" step="0.01" defaultValue={editando.precio} required />
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" name="disponible" defaultChecked={editando.disponible} /> Disponible</label>
            {mensaje && <p role="alert">{mensaje}</p>}
            <button className="btn-primary" disabled={ocupado}>Guardar y publicar</button>
          </form>
        </Modal>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Categoría</th>
                <th>Nombre del Plato / Bebida</th>
                <th>Variantes y Precios</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.id} className="border-b hover:bg-slate-50">
                  <td className="py-2 text-xs font-semibold text-slate-500">{p.categoria}</td>
                  <td className="py-2 font-bold text-slate-800">{p.nombre}</td>
                  <td className="py-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(p.variantes?.length ? p.variantes : [p]).map(v => {
                        const disponible = !p.agotado && !v.agotado && p.disponible !== false && v.disponible !== false
                        return <button key={v.id} type="button" disabled={!can('auditoria')}
                          onClick={() => {
                            setMensaje('')
                            setEditando({id:p.id, titulo:p.nombre + ' · ' + (v.label || 'Único'), varianteId:v.id, precio:v.precio, disponible})
                          }}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700 enabled:hover:border-blue-600">
                          {v.label || 'Único'} · <b className="text-blue-800">{PEN(v.precio)}</b> · {disponible ? 'Disponible' : 'Agotado'}
                        </button>
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
