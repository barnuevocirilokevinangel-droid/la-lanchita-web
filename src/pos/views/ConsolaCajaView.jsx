import { ambientes } from '../data/mesas'
import { esNuevo } from '../sede'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Ban,
  Mic,
  Sun,
  Banknote,
  Check,
  Clock,
  Edit3,
  EyeOff,
  FileCheck2,
  Lock,
  Printer,
  Receipt,
  Send,
  ShoppingBag,
  Truck,
  User,
  UtensilsCrossed,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react'
import CobroModal from '../components/CobroModal'
import Modal from '../components/Modal'
import TicketPrint from '../components/TicketPrint'
import { useStation } from '../context/StationContext'
import { consolidarCierre, subscribeCaja, subscribeEgresosDia } from '../services/caja'
import { hoyISO, PEN } from '../services/format'
import { buildComprobante, buildPrecuenta } from '../services/tickets'
import {
  anularComanda,
  enviarPendientesSunat,
  marcarPrecuenta,
  subscribeMesas,
  subscribeVentasDia,
  tiempoTranscurrido,
  totalComanda,
} from '../services/ventas'

const iconos = { KARAOKE: Mic, TERRAZA: Sun, LLEVAR: ShoppingBag, DELIVERY: Truck }
const TABS_ZONA = ambientes.map(z => ({ ...z, icon: iconos[z.id] || UtensilsCrossed }))

export default function ConsolaCajaView() {
  const navigate = useNavigate()
  const station = useStation()
  const { operador, operadorId, rol, can, auditActor, role } = station
  const zonas = TABS_ZONA.filter(z => role.pisosVisibles.includes(z.piso))
  const [todasLasMesas, setMesas] = useState([])
  const [ventasHoy, setVentasHoy] = useState([])
  const [egresosHoy, setEgresosHoy] = useState([])
  const [cajaHoy, setCajaHoy] = useState(null)
  const [tabZona, setTabZona] = useState(zonas[0].id)
  const [mesaSeleccionadaId, setMesaSeleccionadaId] = useState(null)
  const [cobrando, setCobrando] = useState(false)
  const [modalAnular, setModalAnular] = useState(false)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [ticket, setTicket] = useState(null)
  const [enviandoSunat, setEnviandoSunat] = useState(false)
  const [aviso, setAviso] = useState('')
  const [, setTick] = useState(0)

  const fecha = hoyISO()
  const verTotales = can('verTotalesCaja')

  useEffect(() => subscribeMesas(setMesas), [])
  useEffect(() => verTotales ? subscribeVentasDia(fecha, setVentasHoy) : undefined, [fecha, verTotales])
  useEffect(() => verTotales ? subscribeEgresosDia(fecha, setEgresosHoy) : undefined, [fecha, verTotales])
  useEffect(() => verTotales ? subscribeCaja(fecha, setCajaHoy) : undefined, [fecha, verTotales])

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000)
    return () => clearInterval(timer)
  }, [])

  const mesasVisibles = todasLasMesas.filter(m => m.modalidad === tabZona)

  const mesaActiva = todasLasMesas.find((m) => m.id === mesaSeleccionadaId) || null

  const resumen = useMemo(
    () => consolidarCierre({ ventas: ventasHoy, egresos: egresosHoy, fondoInicial: cajaHoy?.fondoInicial || 0 }),
    [ventasHoy, egresosHoy, cajaHoy],
  )

  const ventasCaja01 = useMemo(
    () =>
      ventasHoy
        .filter((v) => v.piso !== (esNuevo ? 3 : 2) && v.metodoPago !== 'CONSUMO_PERSONAL')
        .reduce((s, v) => s + (v.montoCaja ?? v.total ?? 0), 0),
    [ventasHoy],
  )

  const ventasCaja02 = useMemo(
    () =>
      ventasHoy
        .filter((v) => v.piso === (esNuevo ? 3 : 2) && v.metodoPago !== 'CONSUMO_PERSONAL')
        .reduce((s, v) => s + (v.montoCaja ?? v.total ?? 0), 0),
    [ventasHoy],
  )

  const pendientesSunat = useMemo(
    () => ventasHoy.filter((v) => v.sunatEstado === 'PENDIENTE_ENVIO'),
    [ventasHoy],
  )

  const handleEnviarSunat = async () => {
    if (!pendientesSunat.length) return
    setEnviandoSunat(true)
    try {
      const n = await enviarPendientesSunat(pendientesSunat, auditActor)
      setAviso(`✅ Se procesaron ${n} comprobantes electrónicos con formato Nubefact Pre-SUNAT.`)
    } catch (e) {
      setAviso(`⚠ Error enviando a SUNAT: ${e.message}`)
    } finally {
      setEnviandoSunat(false)
    }
  }

  const handleClickMesa = (m) => {
    setMesaSeleccionadaId(m.id)
    if (!m.comanda?.items?.length) {
      navigate('/mozo?mesa=' + encodeURIComponent(m.id))
    }
  }

  const handleVentaDirecta = () => {
    const libreLlevar = todasLasMesas.find((m) => m.modalidad === 'LLEVAR' && !m.comanda?.items?.length)
    if (!libreLlevar) return setAviso('No hay posiciones libres para llevar.')
    navigate('/mozo?mesa=' + encodeURIComponent(libreLlevar.id))
  }

  const handlePrecuenta = async (m) => {
    try {
      await marcarPrecuenta(m, operador, { operadorId, estacion: rol })
      setTicket(buildPrecuenta(m, station))
    } catch (error) { setAviso(error.message) }
  }

  const confirmarAnulacion = async () => {
    try {
      await anularComanda({
        mesa: mesaActiva,
        motivo: motivoAnulacion,
        operador,
        operadorId,
        estacion: rol,
      })
      setModalAnular(false)
      setMotivoAnulacion('')
      setMesaSeleccionadaId(null)
      setAviso('✅ Comanda anulada y mesa liberada inmediatamente. Registro guardado en historial_ventas.')
    } catch (e) {
      setAviso(`⚠ ${e.message}`)
    }
  }

  const onPaid = (venta) => {
    setCobrando(false)
    setMesaSeleccionadaId(null)
    setTicket(buildComprobante(venta))
    if (venta.alertasStock?.length) {
      setAviso(`⚠ Stock bajo/negativo: ${venta.alertasStock.join('; ')}`)
    } else {
      setAviso(`✅ Venta ${venta.comprobante?.codigo || ''} registrada y mesa liberada.`)
    }
  }

  return (
    <div className="space-y-4 p-4">
      {/* ENCABEZADO CON MÉTRICAS CLAVE (RESTRINGIDO SI EL OPERADOR ES MOZO) */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Tarjeta Verde: Total Ventas */}
        <div className="flex flex-col justify-between rounded-lg bg-emerald-600 p-3.5 text-white shadow-sm lg:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-100">Total Ventas del Día</div>
              <div className="mt-1 text-3xl font-extrabold">
                {verTotales ? PEN(resumen.totalIngresos) : '🔒 Restringido'}
              </div>
            </div>
            {verTotales ? <Wallet size={28} className="text-emerald-200/80" /> : <EyeOff size={26} />}
          </div>
          {verTotales ? (
            <div className="mt-3 grid grid-cols-3 gap-1 border-t border-emerald-500/60 pt-2 text-[11px]">
              <div>
                <span className="text-emerald-200">{esNuevo ? 'Salón y llevar' : 'Caja 01 (P1)'}</span> <b className="block">{PEN(ventasCaja01)}</b>
              </div>
              <div>
                <span className="text-emerald-200">{esNuevo ? 'Terraza y karaoke' : 'Caja 02 (P2)'}</span> <b className="block">{PEN(ventasCaja02)}</b>
              </div>
              <div>
                <span className="text-emerald-200">Caja Chica:</span> <b className="block">-{PEN(resumen.totalEgresos)}</b>
              </div>
            </div>
          ) : (
            <div className="mt-3 border-t border-emerald-500/60 pt-2 text-[11px] text-emerald-100">
              Totales de caja ocultos para el rol Mozo.
            </div>
          )}
        </div>

        {/* Tarjeta Turquesa/Azul: Total Efectivo */}
        <div className="flex flex-col justify-between rounded-lg bg-cyan-600 p-3.5 text-white shadow-sm lg:col-span-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-100">Total Efectivo</div>
              <div className="mt-1 text-3xl font-extrabold">
                {verTotales ? PEN(resumen.ingresos.EFECTIVO) : '🔒 S/ •••'}
              </div>
            </div>
            <Banknote size={28} className="text-cyan-200/80" />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-cyan-500/60 pt-2 text-xs">
            <span className="text-cyan-100">En Gaveta (Teórico):</span>
            <span className="font-bold">{verTotales ? PEN(resumen.efectivoTeorico) : '🔒'}</span>
          </div>
        </div>

        {/* Tarjeta Gris Oscuro / Naranja: Por enviar a SUNAT */}
        <div className="flex flex-col justify-between rounded-lg bg-slate-800 p-3.5 text-white shadow-sm lg:col-span-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-400">Por enviar a SUNAT</div>
              <div className="mt-1 text-3xl font-extrabold text-amber-300">{pendientesSunat.length} CPE</div>
            </div>
            <FileCheck2 size={26} className="text-amber-400" />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-700 pt-2">
            <span className="text-[11px] text-slate-300">Nubefact Pre-SUNAT</span>
            <button
              type="button"
              disabled={!pendientesSunat.length || enviandoSunat || !can('facturar')}
              onClick={handleEnviarSunat}
              className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
            >
              <Send size={12} /> {enviandoSunat ? 'Enviando…' : 'Simular envío'}
            </button>
          </div>
        </div>

        {/* Botones de Acción Rápida */}
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          <button
            type="button"
            onClick={() => navigate('/historial')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white p-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Printer size={18} className="text-blue-600" />
            <span>Reg. Ventas</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/mozo')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 p-2 text-xs font-bold text-blue-800 shadow-xs transition hover:bg-blue-100"
          >
            <UtensilsCrossed size={18} className="text-blue-700" />
            <span>Consola Mozo</span>
          </button>
          <button
            type="button"
            onClick={handleVentaDirecta}
            disabled={!role.pisosVisibles.includes(1)}
            className="flex flex-col items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-bold text-amber-900 shadow-xs transition hover:bg-amber-100"
          >
            <Zap size={18} className="text-amber-600" />
            <span>Venta Directa</span>
          </button>
          <button
            type="button"
            disabled={!can('cierre')}
            onClick={() => navigate('/cierre')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs font-bold text-rose-800 shadow-xs transition hover:bg-rose-100 disabled:opacity-40"
          >
            <XCircle size={18} className="text-rose-600" />
            <span>Cerrar Caja</span>
          </button>
        </div>
      </div>

      {aviso && (
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-xs">
          <span>{aviso}</span>
          <button className="text-xs font-semibold text-slate-400 hover:text-slate-600" onClick={() => setAviso('')}>
            Cerrar
          </button>
        </div>
      )}

      {/* PESTAÑAS DE SELECTOR DE AMBIENTE + GRILLA DE MESAS + DETALLE LATERAL */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className={mesaActiva?.comanda ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex flex-wrap gap-1.5">
              {zonas.map((t) => {
                const Icon = t.icon
                const ocupadasCount = todasLasMesas.filter((m) => {
                  const mod = m.modalidad || (m.piso === 2 ? 'PISO_2' : 'PRINCIPAL')
                  return mod === t.id && m.comanda?.items?.length
                }).length
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { setTabZona(t.id); setMesaSeleccionadaId(null) }}
                    className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2 text-sm font-bold transition ${
                      tabZona === t.id
                        ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                        : 'border-transparent bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{t.label}</span>
                    {ocupadasCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                          tabZona === t.id ? 'bg-white text-blue-800' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {ocupadasCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-emerald-500" /> Libre
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-rose-600" /> Ocupada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-amber-500" /> Pre-cuenta
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {mesasVisibles.map((m) => {
              const ocupada = Boolean(m.comanda?.items?.length)
              const esPrecuenta = m.estado === 'PRECUENTA' && ocupada
              const monto = ocupada ? totalComanda(m.comanda.items) : 0
              const etiquetaMesa = m.nombreMesa || `Mesa ${m.numero}`
              const seleccionada = mesaSeleccionadaId === m.id

              if (!ocupada) {
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleClickMesa(m)}
                    className={`group relative flex h-36 flex-col items-center justify-between rounded-lg bg-emerald-500 p-3 text-white shadow-sm transition hover:bg-emerald-600 ${
                      seleccionada ? 'ring-4 ring-emerald-300' : ''
                    }`}
                  >
                    <div className="w-full text-left text-sm font-extrabold tracking-tight">{etiquetaMesa}</div>
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 transition group-hover:scale-105">
                      <Check size={36} strokeWidth={3.5} className="text-white" />
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">Disponible</div>
                  </button>
                )
              }

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMesaSeleccionadaId(m.id)}
                  className={`relative flex h-36 flex-col justify-between rounded-lg p-3 text-left text-white shadow-md transition ${
                    esPrecuenta ? 'bg-amber-600 hover:bg-amber-700' : 'bg-rose-600 hover:bg-rose-700'
                  } ${seleccionada ? 'ring-4 ring-blue-300' : ''}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-base font-extrabold leading-tight">{etiquetaMesa}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-bold">
                      <Clock size={11} /> {tiempoTranscurrido(m.comanda.abiertaEn)}
                    </span>
                  </div>

                  <div className="space-y-0.5 text-xs text-white/90">
                    <div className="flex items-center gap-1 truncate font-medium">
                      <User size={12} /> {m.comanda.abiertaPor || 'Mozo'}
                    </div>
                    {esPrecuenta && (
                      <span className="inline-block rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase">
                        PRE-CUENTA IMPRESA
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between border-t border-white/20 pt-1.5">
                    <span className="text-[10px] font-semibold uppercase text-white/80">
                      {m.comanda.items.reduce((s, i) => s + i.cantidad, 0)} ítems
                    </span>
                    <span className="text-lg font-extrabold">{PEN(monto)}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* PANEL DE LIQUIDACIÓN / DETALLE DE LA MESA OCUPADA SELECCIONADA */}
        {mesaActiva?.comanda && (
          <aside className="card flex flex-col justify-between border-2 border-slate-300 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                    {mesaActiva.comanda.numeroComanda || 'COMANDA ACTIVA'}
                  </span>
                  <h3 className="mt-1 text-lg font-extrabold text-slate-900">
                    {mesaActiva.nombreMesa || `Mesa ${mesaActiva.numero}`}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mozo: <b>{mesaActiva.comanda.abiertaPor}</b> · {tiempoTranscurrido(mesaActiva.comanda.abiertaEn)}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/mozo?mesa=${mesaActiva.id}`)}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Edit3 size={14} /> Editar
                  </button>
                  {can('anular') && (
                    <button
                      type="button"
                      onClick={() => setModalAnular(true)}
                      className="btn border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-100"
                      title="Anular comanda con motivo obligatorio"
                    >
                      <Ban size={14} /> Anular
                    </button>
                  )}
                </div>
              </div>

              <div className="my-3 max-h-72 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-1.5">Producto</th>
                      <th className="py-1.5 text-center">Cant.</th>
                      <th className="py-1.5 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mesaActiva.comanda.items.map((it, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        <td className="py-2 font-medium text-slate-800">{it.nombre}</td>
                        <td className="py-2 text-center font-bold">{it.cantidad}</td>
                        <td className="py-2 text-right font-semibold">{PEN(it.precio * it.cantidad)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3 border-t pt-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-2.5 text-white">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Total a Pagar</span>
                <span className="text-2xl font-extrabold">{PEN(totalComanda(mesaActiva.comanda.items))}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handlePrecuenta(mesaActiva)}
                  className="btn-secondary py-2.5"
                >
                  <Receipt size={16} /> Pre-Cuenta
                </button>
                {can('cobrar') ? (
                  <button
                    type="button"
                    onClick={() => setCobrando(true)}
                    className="btn bg-emerald-600 py-2.5 text-white hover:bg-emerald-700"
                  >
                    <Wallet size={16} /> Cobrar Mesa
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="btn-secondary py-2.5"
                    title="Cobro no disponible para este perfil o estación"
                  >
                    <Lock size={16} /> Cobro Bloqueado
                  </button>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* MODAL ANULAR COMANDA CON MOTIVO OBLIGATORIO */}
      {modalAnular && mesaActiva && (
        <Modal
          title={`Anular Comanda de ${mesaActiva.nombreMesa || `Mesa ${mesaActiva.numero}`}`}
          onClose={() => setModalAnular(false)}
          footer={
            <>
              <button className="btn-secondary flex-1" onClick={() => setModalAnular(false)}>
                Cancelar
              </button>
              <button
                className="btn-danger flex-1"
                disabled={motivoAnulacion.trim().length < 5}
                onClick={confirmarAnulacion}
              >
                Confirmar Anulación
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Esta acción liberará la mesa inmediatamente a estado <b>LIBRE</b> y dejará un registro inmutable en{' '}
              <code className="font-mono">historial_ventas</code> autorizado por <b>{operador}</b>.
            </p>
            <div>
              <label className="label">Motivo obligatorio de la anulación *</label>
              <textarea
                rows={3}
                className="input"
                placeholder="Ej. Cliente se retiró antes de preparación / Error de digitación de mesa"
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
              />
            </div>
          </div>
        </Modal>
      )}

      {cobrando && mesaActiva && (
        <CobroModal mesa={mesaActiva} onClose={() => setCobrando(false)} onPaid={onPaid} />
      )}
      <TicketPrint ticket={ticket} onClose={() => setTicket(null)} />
    </div>
  )
}
