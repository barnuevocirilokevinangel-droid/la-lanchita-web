import { sede } from '../sede.js'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, FileDown, FileSpreadsheet, Lock } from 'lucide-react'
import { useStation } from '../context/StationContext'
import { cerrarCaja, consolidarCierre, guardarFondoInicial, subscribeCaja, subscribeEgresosDia } from '../services/caja'
import { byCreatedAt, fechaLarga, horaCorta, hoyISO, PEN, round2 } from '../services/format'
import { subscribeMesas, subscribeVentasDia, totalComanda } from '../services/ventas'

const Stat = ({ label, value, tone = 'text-slate-900', sub }) => (
  <div className="card">
    <div className="text-xs font-semibold uppercase text-slate-500">{label}</div>
    <div className={`mt-1 text-2xl font-bold ${tone}`}>{value}</div>
    {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
  </div>
)

export default function CierreCajaView() {
  const navigate = useNavigate()
  const { operador, operadorId, rol, role } = useStation()
  const [fecha, setFecha] = useState(hoyISO())
  const [ventas, setVentas] = useState([])
  const [egresos, setEgresos] = useState([])
  const [mesas, setMesas] = useState([])
  const [caja, setCaja] = useState(null)
  const [fondoInput, setFondoInput] = useState('')
  const [contado, setContado] = useState('')
  const [msg, setMsg] = useState(null)

  useEffect(() => subscribeVentasDia(fecha, setVentas), [fecha])
  useEffect(() => subscribeEgresosDia(fecha, setEgresos), [fecha])
  useEffect(() => subscribeMesas(setMesas), [])
  useEffect(
    () =>
      subscribeCaja(fecha, (c) => {
        setCaja(c)
        setFondoInput(c?.fondoInicial != null ? String(c.fondoInicial) : '')
        setContado(c?.efectivoContado != null ? String(c.efectivoContado) : '')
      }),
    [fecha],
  )

  const mesasAbiertas = useMemo(
    () => mesas.filter((m) => m.comanda?.items?.length > 0),
    [mesas],
  )

  const resumen = useMemo(
    () => consolidarCierre({ ventas, egresos, fondoInicial: Number(fondoInput) || 0 }),
    [ventas, egresos, fondoInput],
  )
  const cerrada = caja?.estado === 'CERRADA'
  const diferencia = contado === '' ? null : round2(Number(contado) - resumen.efectivoTeorico)

  const pdf = async () => {
    const { generarPdfCierre } = await import('../services/pdfCierre')
    generarPdfCierre({
      fecha,
      resumen,
      ventas,
      egresos,
      efectivoContado: contado,
      operador,
      estacionLabel: role.label,
    })
  }

  const guardarFondo = async () => {
    await guardarFondoInicial(fecha, Number(fondoInput) || 0, operador, { operadorId, estacion: rol })
    setMsg({
      type: 'ok',
      text: `Fondo inicial de ${PEN(Number(fondoInput) || 0)} registrado en historial_caja para el ${fecha}.`,
    })
  }

  const cerrar = async () => {
    if (mesasAbiertas.length > 0) {
      return setMsg({
        type: 'error',
        text: `Prohibido cerrar turno: tienes ${mesasAbiertas.length} mesa(s) abierta(s) con consumo activo. Liquídalas o anúlalas primero.`,
      })
    }
    if (contado === '') return setMsg({ type: 'error', text: 'Registra el efectivo físico contado (arqueo) antes de cerrar la caja.' })
    if (!confirm(`¿Cerrar oficialmente la caja del ${fecha}? Quedará firmada por ${operador} en historial_caja.`)) return
    try {
      const { consumos, ...rest } = resumen
      await cerrarCaja(
        fecha,
        { ...rest, nroConsumos: consumos.length, diferencia },
        contado,
        operador,
        { operadorId, estacion: rol },
      )
      setMsg({ type: 'ok', text: `Caja del ${fecha} cerrada y auditada en historial_caja.` })
    } catch (e) {
      setMsg({ type: 'error', text: e.message })
    }
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-900">
            <FileSpreadsheet /> Cierre Diario y Arqueo Tipo Cuaderno (Don Marco)
          </h1>
          <p className="text-sm capitalize text-slate-500">
            La Lanchita {sede.nombre} · Liquidación Diaria de Caja e Inventario · {fechaLarga(fecha)}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label className="label">Fecha de Operación</label>
            <input type="date" className="input" value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <button className="btn-primary" onClick={pdf}>
            <FileDown size={16} /> Exportar Cierre Contable PDF
          </button>
        </div>
      </div>

      {/* ALERTA DE BLINDAJE: COMANDAS HUÉRFANAS ABIERTAS */}
      {mesasAbiertas.length > 0 && (
        <div className="rounded-xl border-2 border-rose-500 bg-rose-50 p-4 text-rose-900 shadow-xs">
          <div className="flex items-center gap-2 font-extrabold text-rose-800">
            <AlertTriangle size={20} /> Bloqueo de Cierre: Existen {mesasAbiertas.length} comanda(s) huérfana(s) / abierta(s) en salón
          </div>
          <p className="mt-1 text-xs text-rose-700">
            Para evitar descuadres contables, el sistema prohíbe cerrar el turno mientras existan mesas con consumo activo:
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {mesasAbiertas.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => navigate(`/mozo?mesa=${m.id}`)}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-800 shadow-2xs hover:bg-rose-100"
              >
                <span>{m.nombreMesa || `Mesa ${m.numero}`}</span>
                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-white">
                  {PEN(totalComanda(m.comanda.items))}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {msg && (
        <div className={`rounded-lg p-3 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
          {msg.text}
        </div>
      )}

      {cerrada && (
        <div className="flex items-center gap-2 rounded-lg bg-slate-800 p-3 text-sm text-white">
          <Lock size={16} /> Caja del {fecha} cerrada por {caja.cierrePor} a las {horaCorta(caja.cierreEn)}.
        </div>
      )}

      {/* 1. INGRESOS */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Ventas Efectivo (+)" value={PEN(resumen.ingresos.EFECTIVO)} tone="text-emerald-700" sub="Entra a gaveta" />
        <Stat label="Ventas con tarjeta (+)" value={PEN(resumen.ingresos.VISA)} tone="text-blue-700" sub="Abono bancario" />
        <Stat label="Yape / Plin (+)" value={PEN(resumen.ingresos.YAPE)} tone="text-purple-700" sub="Billetera digital" />
        <Stat
          label="Total Ingresos"
          value={PEN(resumen.totalIngresos)}
          sub={`${resumen.nroVentas} ventas cobradas`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* 2. EGRESOS DETALLADOS + 3. CONSUMOS DE PERSONAL */}
        <section className="space-y-4 xl:col-span-7">
          <div className="card">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">2. EGRESOS DE CAJA EN EFECTIVO (-)</h2>
              <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-bold text-rose-700">
                Total Egresos: {PEN(resumen.totalEgresos)}
              </span>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {Object.entries(resumen.egresosPorCategoria).map(([c, m]) => (
                <span key={c} className="rounded-full bg-slate-100 px-3 py-1 text-xs">
                  {c}: <b>{PEN(m)}</b>
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr className="border-b">
                    <th className="py-1.5">Hora</th>
                    <th>Categoría</th>
                    <th>Comp.</th>
                    <th>Detalle / Justificación</th>
                    <th className="text-right">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {[...egresos].sort(byCreatedAt).map((e) => (
                    <tr key={e.id} className="border-b align-top">
                      <td className="py-1.5 pr-2 text-xs text-slate-500">{horaCorta(e.createdAt)}</td>
                      <td className="py-1.5 pr-2 text-xs font-semibold">{e.categoria}</td>
                      <td className="py-1.5 pr-2 font-mono text-xs text-slate-500">{e.comprobante || 'S/C'}</td>
                      <td className="py-1.5 max-w-xs pr-2 text-xs text-slate-600">{e.justificacion}</td>
                      <td className="py-1.5 text-right font-semibold text-rose-700">{PEN(e.monto)}</td>
                    </tr>
                  ))}
                  {!egresos.length && (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-slate-400">
                        Sin egresos registrados en la fecha.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-800">3. CONSUMOS DE PERSONAL VALORIZADOS</h2>
                <p className="text-xs text-slate-500">Descuenta stock normalmente · Impacto contable en caja: S/ 0.00</p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-800">
                Valor Comercial: {PEN(resumen.totalConsumoPersonal)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr className="border-b">
                    <th className="py-1.5">Hora</th>
                    <th>Trabajador</th>
                    <th>Platos / Bebidas Consumidas</th>
                    <th className="text-right">valorComercial</th>
                    <th className="text-right">Caja</th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.consumos.map((v) => (
                    <tr key={v.id} className="border-b">
                      <td className="py-1.5 pr-2 text-xs text-slate-500">{horaCorta(v.createdAt)}</td>
                      <td className="py-1.5 pr-2 font-semibold">{v.trabajador}</td>
                      <td className="py-1.5 pr-2 text-xs text-slate-600">
                        {v.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
                      </td>
                      <td className="py-1.5 text-right text-slate-700">
                        {PEN(v.valorComercial ?? v.totalValorizado ?? v.total ?? 0)}
                      </td>
                      <td className="py-1.5 text-right font-bold text-emerald-700">{PEN(0)}</td>
                    </tr>
                  ))}
                  {!resumen.consumos.length && (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-slate-400">
                        Sin consumos de personal registrados en la fecha.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 4. ARQUEO Y CUADRE DE CAJA */}
        <section className="card space-y-4 xl:col-span-5">
          <h2 className="font-bold text-slate-800">4. ARQUEO CONSOLIDADO (TEÓRICO VS REAL)</h2>
          <div>
            <label className="label">Fondo Inicial de Caja (S/)</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="0.1"
                className="input font-semibold"
                disabled={cerrada}
                value={fondoInput}
                onChange={(e) => setFondoInput(e.target.value)}
                placeholder="0.00"
              />
              <button className="btn-secondary" disabled={cerrada} onClick={guardarFondo}>
                Guardar Fondo
              </button>
            </div>
          </div>

          <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Fondo Inicial de Caja</dt>
              <dd className="font-semibold">{PEN(resumen.fondoInicial)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-emerald-700">(+) Ventas Efectivo</dt>
              <dd className="font-semibold text-emerald-700">+{PEN(resumen.ingresos.EFECTIVO)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-rose-700">(-) Egresos de Caja en Efectivo</dt>
              <dd className="font-semibold text-rose-700">-{PEN(resumen.egresosEfectivo)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-brand-900">
              <dt>(=) Efectivo Teórico en Gaveta</dt>
              <dd>{PEN(resumen.efectivoTeorico)}</dd>
            </div>
          </dl>

          <div>
            <label className="label">Efectivo Real Contado en Gaveta (Arqueo S/)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              className="input text-lg font-bold"
              disabled={cerrada}
              placeholder={resumen.efectivoTeorico.toFixed(2)}
              value={contado}
              onChange={(e) => setContado(e.target.value)}
            />
          </div>

          {diferencia != null && (
            <div
              className={`rounded-xl p-3.5 text-sm font-bold ${
                diferencia === 0
                  ? 'bg-emerald-50 text-emerald-800'
                  : diferencia > 0
                    ? 'bg-blue-50 text-blue-800'
                    : 'bg-rose-50 text-rose-700'
              }`}
            >
              Descuadre / Diferencia:{' '}
              {diferencia === 0
                ? 'S/ 0.00 (CAJA EXACTA / CUADRADA)'
                : diferencia > 0
                  ? `+${PEN(diferencia)} (SOBRANTE DE CAJA)`
                  : `-${PEN(Math.abs(diferencia))} (FALTANTE DE CAJA)`}
            </div>
          )}

          <div className="grid gap-2 pt-2">
            <button className="btn-primary w-full" onClick={pdf}>
              <FileDown size={16} /> Exportar Cierre Contable PDF
            </button>
            <button
              className="btn-danger w-full"
              disabled={cerrada || mesasAbiertas.length > 0}
              onClick={cerrar}
              title={mesasAbiertas.length > 0 ? 'Debes liquidar todas las mesas abiertas antes de cerrar turno' : ''}
            >
              <Lock size={16} />{' '}
              {mesasAbiertas.length > 0
                ? `Bloqueado (${mesasAbiertas.length} mesa(s) abierta(s))`
                : 'Cerrar y Firmar Caja del Día'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
