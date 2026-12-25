import { mostrarDato } from '../../config/sedes.ts'
import { sede } from '../sede.js'
import { anular } from '../marina/datos.js'
import { useEffect, useMemo, useState } from 'react'
import { History, Printer, Search } from 'lucide-react'
import TicketPrint from '../components/TicketPrint'
import { useStation } from '../context/StationContext'
import { METODOS_PAGO } from '../services/catalogos'
import { horaCorta, hoyISO, PEN, round2 } from '../services/format'
import { buildComprobante, buildPrecuenta } from '../services/tickets'
import { subscribeMesas, subscribeTodasVentas, totalComanda } from '../services/ventas'

const ESTADO_BADGE = {
  ANULADA: 'bg-rose-100 text-rose-800',
  COBRADA: 'bg-emerald-100 text-emerald-800',
  PRECUENTA: 'bg-amber-100 text-amber-800',
  CONSUMO_INTERNO: 'bg-purple-100 text-purple-800',
}

export default function HistorialVentasView() {
  const station = useStation()
  const [ventas, setVentas] = useState([])
  const [mesas, setMesas] = useState([])
  const [fecha, setFecha] = useState(hoyISO())
  const [estado, setEstado] = useState('TODOS') // 'TODOS' | 'COBRADA' | 'PRECUENTA' | 'CONSUMO_INTERNO'
  const [metodo, setMetodo] = useState('TODOS') // 'TODOS' | 'EFECTIVO' | 'VISA' | 'YAPE' | 'CONSUMO_PERSONAL'
  const [busqueda, setBusqueda] = useState('')
  const [ticket, setTicket] = useState(null)

  useEffect(() => subscribeTodasVentas(setVentas), [])
  useEffect(() => subscribeMesas(setMesas), [])

  // Unificar ventas cerradas + comandas en estado PRECUENTA activas
  const registros = useMemo(() => {
    const precuentasActivas = mesas
      .filter((m) => m.comanda?.items?.length && (m.estado === 'PRECUENTA' || m.estado === 'OCUPADA'))
      .map((m) => {
        const dt = m.comanda.precuentaEn || m.comanda.actualizadaEn || m.comanda.abiertaEn
        const valor = totalComanda(m.comanda.items)
        return {
          id: `mesa-${m.id}`,
          esPrecuentaActiva: true,
          mesaRef: m,
          fecha: dt ? hoyISO(new Date(dt)) : hoyISO(),
          createdAt: dt,
          numeroComanda: m.comanda.numeroComanda || `M${m.numero}`,
          comprobanteCodigo: m.comanda.numeroComanda || 'PRE-CUENTA',
          mesaNumero: m.numero,
          nombreMesa: m.nombreMesa,
          piso: m.piso,
          estado: 'PRECUENTA',
          metodoPago: 'PENDIENTE',
          items: m.comanda.items,
          total: valor,
          totalValorizado: valor,
          montoCaja: 0,
          operador: m.comanda.abiertaPor || 'Mozo',
          trabajador: null,
        }
      })

    const ventasFormateadas = ventas.map((v) => {
      const esConsumo = v.metodoPago === 'CONSUMO_PERSONAL' || v.estado === 'CONSUMO_INTERNO'
      return {
        ...v,
        esPrecuentaActiva: false,
        comprobanteCodigo: v.comprobante?.codigo || v.numeroComanda || v.id.slice(0, 8),
        estado: esConsumo ? 'CONSUMO_INTERNO' : v.estado || 'COBRADA',
        totalValorizado: v.totalValorizado ?? v.total ?? 0,
      }
    })

    return [...precuentasActivas, ...ventasFormateadas].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || ''),
    )
  }, [ventas, mesas])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return registros.filter((r) => {
      if (fecha && r.fecha !== fecha) return false
      if (estado !== 'TODOS' && r.estado !== estado) return false
      if (metodo !== 'TODOS' && r.metodoPago !== metodo && !r.pagos?.some(p => p.metodo === metodo)) return false
      if (q) {
        const texto = [
          r.numeroComanda,
          r.comprobanteCodigo,
          r.nombreMesa,
          `mesa ${r.mesaNumero}`,
          r.trabajador,
          r.operador,
          r.comprobante?.clienteDoc,
          r.comprobante?.clienteNombre,
          ...(r.items || []).map((i) => i.nombre),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!texto.includes(q)) return false
      }
      return true
    })
  }, [registros, fecha, estado, metodo, busqueda])

  const kpis = useMemo(() => {
    const cobradas = filtrados.filter((r) => r.estado === 'COBRADA')
    const consumos = filtrados.filter((r) => r.estado === 'CONSUMO_INTERNO')
    return {
      totalRecaudado: round2(cobradas.reduce((s, r) => s + (r.montoCaja ?? r.total ?? 0), 0)),
      nroCobradas: cobradas.length,
      totalConsumoPersonal: round2(consumos.reduce((s, r) => s + (r.totalValorizado ?? 0), 0)),
      nroConsumos: consumos.length,
    }
  }, [filtrados])

  const anularVenta = async venta => {
    const motivo = window.prompt('Motivo de anulación de ' + venta.comprobanteCodigo + ' y devolución al inventario')
    if (!motivo?.trim()) return
    try {
      await anular(venta,motivo.trim(),{operador:station.operador,operadorId:station.operadorId,estacion:station.rol})
    } catch (e) { window.alert(e.message) }
  }

  const reimprimir = (reg) => {
    if (reg.esPrecuentaActiva) {
      setTicket(buildPrecuenta(reg.mesaRef, station))
    } else if (station.rol === 'PEDIDOS_P2') {
      // En estación Piso 2 se reimprime con formato de comanda/pre-cuenta para su impresora de red
      setTicket(
        buildPrecuenta(
          {
            numero: reg.mesaNumero,
            nombreMesa: reg.nombreMesa,
            piso: reg.piso,
            comanda: {
              numeroComanda: reg.numeroComanda || reg.comprobanteCodigo,
              abiertaPor: reg.mozo || reg.operador,
              precuentaEn: reg.createdAt,
              items: reg.items,
            },
          },
          station,
        ),
      )
    } else {
      setTicket(buildComprobante(reg))
    }
  }

  const metodoLabel = (id) =>
    id === 'PENDIENTE' ? 'Por cobrar' : METODOS_PAGO.find((m) => m.id === id)?.label || id

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-900">
            <History /> Historial de Ventas y Reimpresión de Tickets
          </h1>
          <p className="break-words text-xs text-slate-500">{mostrarDato(sede.razonSocial, 'Razón social pendiente')} · RUC {mostrarDato(sede.ruc, 'pendiente')}</p>
          <p className="text-sm text-slate-500">
            Auditoría de comandas, pre-cuentas, boletas/facturas y consumos justificados de personal.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl border bg-white px-4 py-2 text-right shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Ventas Cobradas ({kpis.nroCobradas})
            </div>
            <div className="text-lg font-bold text-emerald-700">{PEN(kpis.totalRecaudado)}</div>
          </div>
          <div className="rounded-xl border bg-white px-4 py-2 text-right shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Consumo Personal ({kpis.nroConsumos})
            </div>
            <div className="text-lg font-bold text-purple-700">{PEN(kpis.totalConsumoPersonal)}</div>
          </div>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
      <section className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Buscar N° Comanda / Mesa / Cliente</label>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              className="input pl-8"
              placeholder="Ej. B001, CMD-M01, Cynthia, Ceviche…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label">Estado</label>
          <select className="input" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="TODOS">Todos (Cobradas, Pre-cuenta, Consumo)</option>
            <option value="ANULADA">Anuladas</option>
            <option value="COBRADA">Cobradas</option>
            <option value="ANULADA">Anuladas</option>
            <option value="PRECUENTA">En Pre-cuenta / Abiertas</option>
            <option value="CONSUMO_INTERNO">Consumo Personal (Interno)</option>
          </select>
        </div>

        <div>
          <label className="label">Método de Pago</label>
          <select className="input" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
            <option value="TODOS">Todos los métodos</option>
            {METODOS_PAGO.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Fecha</label>
          <div className="flex gap-1.5">
            <input
              type="date"
              className="input"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
            {fecha && (
              <button type="button" className="btn-secondary px-2.5 text-xs" onClick={() => setFecha('')}>
                Todas
              </button>
            )}
          </div>
        </div>
      </section>

      {/* TABLA DE VENTAS Y COMANDAS */}
      <section className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-slate-500">
            <tr className="border-b">
              <th className="py-2">Fecha / Hora</th>
              <th>N° Comanda / Comp.</th>
              <th>Mesa</th>
              <th>Estado</th>
              <th>Método / Trabajador</th>
              <th>Detalle de Platos</th>
              <th className="text-right">Valorizado</th>
              <th className="text-right">Ingreso Caja</th>
              <th className="text-right">Ticket</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((r) => (
              <tr key={r.id} className="border-b align-top hover:bg-slate-50">
                <td className="py-2.5 whitespace-nowrap text-xs text-slate-600">
                  <div>{r.fecha}</div>
                  <div className="font-mono text-slate-400">{horaCorta(r.createdAt)}</div>
                </td>
                <td className="py-2.5 font-mono text-xs font-semibold">
                  <div>{r.comprobanteCodigo}</div>
                  {r.numeroComanda && r.numeroComanda !== r.comprobanteCodigo && (
                    <div className="text-[10px] text-slate-400">{r.numeroComanda}</div>
                  )}
                </td>
                <td className="py-2.5 text-xs font-semibold">
                  {r.nombreMesa || `Mesa ${r.mesaNumero}`} (P{r.piso})
                </td>
                <td className="py-2.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ESTADO_BADGE[r.estado] || 'bg-slate-100'}`}>
                    {r.estado === 'CONSUMO_INTERNO' ? 'CONSUMO PERSONAL' : r.estado}
                  </span>
                </td>
                <td className="py-2.5 text-xs">
                  <div className="font-semibold">{metodoLabel(r.metodoPago)}</div>
                  {r.trabajador ? (
                    <div className="text-purple-700">👤 {r.trabajador}</div>
                  ) : (
                    <div className="text-slate-400">Op: {r.operador}</div>
                  )}
                </td>
                <td className="py-2.5 max-w-xs text-xs text-slate-600">
                  {(r.items || []).map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
                </td>
                <td className="py-2.5 text-right font-medium text-slate-600">
                  {PEN(r.totalValorizado)}
                </td>
                <td className="py-2.5 text-right font-bold text-slate-900">
                  {r.estado === 'PRECUENTA' ? '—' : PEN(r.montoCaja ?? r.total ?? 0)}
                </td>
                <td className="py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => reimprimir(r)}
                    className="btn-secondary px-2.5 py-1 text-xs"
                    title="Reimprimir ticket térmico"
                  >
                    <Printer size={14} /> Reimprimir
                  </button>
                  {r.estado === 'COBRADA' && station.can('anular') && <button className="btn-secondary mt-1 text-xs text-rose-700" onClick={()=>anularVenta(r)}>Anular</button>}
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-400">
                  No se encontraron registros con los filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <TicketPrint ticket={ticket} onClose={() => setTicket(null)} />
    </div>
  )
}
