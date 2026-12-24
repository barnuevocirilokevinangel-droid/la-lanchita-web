import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, PackageSearch, Receipt, Search, ShieldCheck, Wallet } from 'lucide-react'
import { ZONAS } from '../services/catalogos'
import { subscribeHistorialCaja } from '../services/caja'
import { horaCorta, hoyISO, PEN } from '../services/format'
import { exportarMovimientosCSV, subscribeKardexInventario } from '../services/inventario'
import { subscribeHistorialVentas } from '../services/ventas'

const TABS = [
  { id: 'CAJA', label: '1. Auditoría de Caja (historial_caja)', icon: Wallet },
  { id: 'VENTAS', label: '2. Ciclo de Comandas y Ventas (historial_ventas)', icon: Receipt },
  { id: 'KARDEX', label: '3. Kardex Físico de Inventario (kardex_inventario)', icon: PackageSearch },
]

export default function AuditoriaView() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') || 'CAJA'
  const [tab, setTab] = useState(tabParam)

  const [histCaja, setHistCaja] = useState([])
  const [histVentas, setHistVentas] = useState([])
  const [kardex, setKardex] = useState([])

  const [fecha, setFecha] = useState(hoyISO())
  const [tipo, setTipo] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')

  useEffect(() => subscribeHistorialCaja(setHistCaja), [])
  useEffect(() => subscribeHistorialVentas(setHistVentas), [])
  useEffect(() => subscribeKardexInventario(setKardex), [])

  const cambiarTab = (nuevo) => {
    setTab(nuevo)
    setTipo('TODOS')
    setSearchParams({ tab: nuevo })
  }

  const opcionesTipo = useMemo(() => {
    if (tab === 'CAJA') {
      return ['APERTURA_TURNO', 'INGRESO_VENTA', 'EGRESO_CAJA', 'COMPRA_ALMACEN', 'CONSUMO_PERSONAL', 'CIERRE_CAJA']
    }
    if (tab === 'VENTAS') {
      return ['APERTURA_COMANDA', 'ACTUALIZACION_COMANDA', 'EMISION_PRECUENTA', 'CAMBIO_MESA', 'COBRO_VENTA', 'CONSUMO_PERSONAL', 'ANULACION_COMANDA']
    }
    return ['VENTA', 'CONSUMO_PERSONAL', 'TRASLADO_ALMACEN', 'MERMA_COCINA', 'AJUSTE_INICIAL']
  }, [tab])

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const fuente = tab === 'CAJA' ? histCaja : tab === 'VENTAS' ? histVentas : kardex

    return fuente.filter((r) => {
      const f = r.fecha || (r.createdAt || '').slice(0, 10)
      if (fecha && f !== fecha) return false
      const t = r.tipoEvento || r.evento || r.tipo
      if (tipo !== 'TODOS' && t !== tipo) return false
      if (q) {
        const texto = [
          r.categoria,
          r.justificacion,
          r.motivo,
          r.comprobante,
          r.comprobanteCodigo,
          r.numeroComanda,
          r.nombre,
          r.nombreProducto,
          r.usuarioNombre,
          r.usuario,
          r.estacionId,
          r.trabajador,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!texto.includes(q)) return false
      }
      return true
    })
  }, [tab, histCaja, histVentas, kardex, fecha, tipo, busqueda])

  const exportarCSVActual = () => {
    if (tab === 'KARDEX') {
      return exportarMovimientosCSV(filasFiltradas, `kardex_inventario_${fecha || 'completo'}.csv`)
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const headers =
      tab === 'CAJA'
        ? ['Fecha', 'Hora', 'Evento', 'Categoría', 'Comprobante', 'Método', 'Monto S/', 'Operador', 'Estación', 'Detalle']
        : ['Fecha', 'Hora', 'Evento', 'Comanda / Comp.', 'Mesa', 'Total Contable', 'Valor Comercial', 'Operador', 'Estación', 'Motivo']

    const rows = filasFiltradas.map((r) => {
      const dt = r.createdAt || ''
      const h = horaCorta(dt)
      if (tab === 'CAJA') {
        return [
          r.fecha,
          h,
          r.tipoEvento || r.tipo,
          r.categoria,
          r.comprobante || 'S/C',
          r.metodoPago || r.metodo || 'EFECTIVO',
          Number(r.monto || 0).toFixed(2),
          r.usuarioNombre || r.usuario,
          r.estacionId || r.estacion,
          r.justificacion || r.motivo,
        ]
          .map(esc)
          .join(',')
      }
      return [
        r.fecha,
        h,
        r.evento,
        r.comprobanteCodigo || r.numeroComanda,
        r.nombreMesa || `Mesa ${r.mesaNumero}`,
        Number(r.total || 0).toFixed(2),
        Number(r.valorComercial ?? r.total ?? 0).toFixed(2),
        r.usuarioNombre || r.usuario,
        r.estacionId || r.estacion,
        r.motivo,
      ]
        .map(esc)
        .join(',')
    })

    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `auditoria_${tab.toLowerCase()}_${fecha || 'completo'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <ShieldCheck className="text-emerald-600" /> Centro de Auditoría y Trazabilidad Inmutable
          </h1>
          <p className="text-xs text-slate-500">
            Registros de solo creación (Append-Only) con <code className="font-mono">usuarioId</code>,{' '}
            <code className="font-mono">usuarioNombre</code>, <code className="font-mono">estacionId</code> y{' '}
            <code className="font-mono">serverTimestamp()</code>.
          </p>
        </div>

        <button
          type="button"
          disabled={!filasFiltradas.length}
          onClick={exportarCSVActual}
          className="btn-primary"
        >
          <Download size={16} /> Exportar CSV ({filasFiltradas.length})
        </button>
      </div>

      {/* PESTAÑAS DE LAS 3 COLECCIONES DE AUDITORÍA */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => cambiarTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                active ? 'bg-slate-900 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={16} />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* BARRA DE FILTROS */}
      <section className="card grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Buscar por Comanda, Producto, Operador o Motivo</label>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              className="input pl-8"
              placeholder="Ej. Cynthia, B001, pescado, anulación…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label">Tipo de Evento</label>
          <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="TODOS">Todos los eventos</option>
            {opcionesTipo.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Fecha</label>
          <div className="flex gap-1.5">
            <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            {fecha && (
              <button type="button" className="btn-secondary px-2.5 text-xs" onClick={() => setFecha('')}>
                Todas
              </button>
            )}
          </div>
        </div>
      </section>

      {/* TABLA 1: HISTORIAL_CAJA */}
      {tab === 'CAJA' && (
        <section className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Fecha / Hora</th>
                <th>Evento</th>
                <th>Categoría</th>
                <th>Comprobante</th>
                <th>Método</th>
                <th>Detalle / Justificación</th>
                <th>Operador / Estación</th>
                <th className="text-right">Monto</th>
              </tr>
            </thead>
            <tbody>
              {filasFiltradas.map((r) => {
                const esEgreso = r.tipo === 'EGRESO' || r.tipoEvento === 'EGRESO_CAJA' || r.tipoEvento === 'COMPRA_ALMACEN'
                return (
                  <tr key={r.id} className="border-b align-top hover:bg-slate-50">
                    <td className="py-2 whitespace-nowrap text-xs text-slate-600">
                      <div>{r.fecha}</div>
                      <div className="font-mono text-slate-400">{horaCorta(r.createdAt)}</div>
                    </td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          esEgreso
                            ? 'bg-rose-100 text-rose-800'
                            : r.tipoEvento === 'CONSUMO_PERSONAL'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {r.tipoEvento || r.tipo}
                      </span>
                    </td>
                    <td className="py-2 text-xs font-semibold">{r.categoria}</td>
                    <td className="py-2 font-mono text-xs">{r.comprobante || 'S/C'}</td>
                    <td className="py-2 text-xs font-bold">{r.metodoPago || r.metodo || 'EFECTIVO'}</td>
                    <td className="py-2 max-w-xs text-xs text-slate-600">{r.justificacion}</td>
                    <td className="py-2 text-xs">
                      <div className="font-bold">{r.usuarioNombre || r.usuario}</div>
                      <div className="font-mono text-[10px] text-slate-400">{r.estacionId || r.estacion}</div>
                    </td>
                    <td className={`py-2 text-right font-bold ${esEgreso ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {esEgreso ? '-' : '+'}
                      {PEN(r.monto)}
                    </td>
                  </tr>
                )
              })}
              {filasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Sin registros en <code className="font-mono">historial_caja</code> para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {/* TABLA 2: HISTORIAL_VENTAS */}
      {tab === 'VENTAS' && (
        <section className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Fecha / Hora</th>
                <th>Evento</th>
                <th>Comanda / Comp.</th>
                <th>Mesa</th>
                <th>Detalle / Motivo</th>
                <th>Operador / Estación</th>
                <th className="text-right">Valor Comercial</th>
                <th className="text-right">Total Contable</th>
              </tr>
            </thead>
            <tbody>
              {filasFiltradas.map((r) => (
                <tr key={r.id} className="border-b align-top hover:bg-slate-50">
                  <td className="py-2 whitespace-nowrap text-xs text-slate-600">
                    <div>{r.fecha}</div>
                    <div className="font-mono text-slate-400">{horaCorta(r.createdAt)}</div>
                  </td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        r.evento === 'ANULACION_COMANDA'
                          ? 'bg-rose-100 text-rose-800'
                          : r.evento === 'COBRO_VENTA'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.evento === 'CONSUMO_PERSONAL'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {r.evento}
                    </span>
                  </td>
                  <td className="py-2 font-mono text-xs font-bold">
                    {r.comprobanteCodigo || r.numeroComanda}
                  </td>
                  <td className="py-2 text-xs font-semibold">
                    {r.nombreMesa || `Mesa ${r.mesaNumero}`} (P{r.piso})
                  </td>
                  <td className="py-2 max-w-xs text-xs text-slate-600">
                    <div className="font-medium text-slate-800">{r.motivo}</div>
                    {r.items?.length > 0 && (
                      <div className="text-[11px] text-slate-400">
                        {r.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="py-2 text-xs">
                    <div className="font-bold">{r.usuarioNombre || r.usuario}</div>
                    <div className="font-mono text-[10px] text-slate-400">{r.estacionId || r.estacion}</div>
                  </td>
                  <td className="py-2 text-right font-medium text-slate-600">
                    {PEN(r.valorComercial ?? r.total ?? 0)}
                  </td>
                  <td className="py-2 text-right font-bold text-slate-900">{PEN(r.total ?? 0)}</td>
                </tr>
              ))}
              {filasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Sin registros en <code className="font-mono">historial_ventas</code> para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {/* TABLA 3: KARDEX_INVENTARIO */}
      {tab === 'KARDEX' && (
        <section className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Fecha / Hora</th>
                <th>Tipo</th>
                <th>Producto / Insumo</th>
                <th>Origen → Destino</th>
                <th className="text-right">Stock Ant.</th>
                <th className="text-right">Movido</th>
                <th className="text-right">Stock Nuevo</th>
                <th className="text-right">Costo Total</th>
                <th>Operador / Estación</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              {filasFiltradas.map((m) => (
                <tr key={m.id} className="border-b align-top hover:bg-slate-50">
                  <td className="py-2 whitespace-nowrap text-xs text-slate-600">
                    <div>{m.fecha}</div>
                    <div className="font-mono text-slate-400">{horaCorta(m.createdAt)}</div>
                  </td>
                  <td className="py-2">
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                      {m.tipo}
                    </span>
                  </td>
                  <td className="py-2 font-semibold">{m.nombre || m.nombreProducto}</td>
                  <td className="py-2 text-xs text-slate-600">
                    <div>{ZONAS[m.zonaOrigen] || m.zonaOrigen}</div>
                    <div className="text-slate-400">→ {ZONAS[m.zonaDestino] || m.zonaDestino}</div>
                  </td>
                  <td className="py-2 text-right font-mono text-xs">
                    {m.cantidadAnterior != null ? `${m.cantidadAnterior} ${m.unidad || ''}` : '—'}
                  </td>
                  <td className="py-2 text-right font-mono font-bold text-blue-800">
                    {m.cantidadMovida} {m.unidad || 'und'}
                  </td>
                  <td className="py-2 text-right font-mono text-xs font-bold">
                    {m.cantidadNueva != null ? `${m.cantidadNueva} ${m.unidad || ''}` : '—'}
                  </td>
                  <td className="py-2 text-right font-semibold">{PEN(m.costoTotal || 0)}</td>
                  <td className="py-2 text-xs">
                    <div className="font-bold">{m.usuarioNombre || m.usuario}</div>
                    <div className="font-mono text-[10px] text-slate-400">{m.estacionId || m.estacion}</div>
                  </td>
                  <td className="py-2 max-w-xs text-xs text-slate-500">{m.motivo}</td>
                </tr>
              ))}
              {filasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400">
                    Sin registros en <code className="font-mono">kardex_inventario</code> para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
