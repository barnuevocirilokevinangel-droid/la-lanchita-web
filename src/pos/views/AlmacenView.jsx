import { esNuevo } from '../sede'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Download, History, PackagePlus, Plus, Search, Trash2, Warehouse } from 'lucide-react'
import Modal from '../components/Modal'
import { useStation } from '../context/StationContext'
import { TIPOS_MOVIMIENTO_INVENTARIO, ZONAS, ZONAS_TIENDA } from '../services/catalogos'
import { byCreatedAt, horaCorta, hoyISO, PEN, round2 } from '../services/format'
import {
  exportarMovimientosCSV,
  registrarAjusteInventario,
  subscribeMovimientosInventario,
  subscribeTrasladosDia,
  subscribeZona,
  trasladoATienda,
} from '../services/inventario'

const BADGE_TIPO = {
  VENTA: 'bg-emerald-100 text-emerald-800',
  CONSUMO_PERSONAL: 'bg-amber-100 text-amber-800',
  TRASLADO_ALMACEN: 'bg-indigo-100 text-indigo-800',
  MERMA_COCINA: 'bg-rose-100 text-rose-800',
  AJUSTE_INICIAL: 'bg-slate-200 text-slate-800',
  AJUSTE: 'bg-slate-200 text-slate-800',
}

const zonaInicial = Object.keys(ZONAS)[0]

export default function AlmacenView() {
  const { operador, operadorId, rol } = useStation()
  const [tab, setTab] = useState('STOCK') // 'STOCK' | 'HISTORIAL'
  const [zonaVista, setZonaVista] = useState(zonaInicial)
  const [stockVista, setStockVista] = useState([])
  const [almacen, setAlmacen] = useState([])
  const [traslados, setTraslados] = useState([])
  const [movimientos, setMovimientos] = useState([])

  // Modal Traslado / Compra Interna
  const [modalTraslado, setModalTraslado] = useState(false)
  const [destino, setDestino] = useState(ZONAS_TIENDA[0])
  const [linea, setLinea] = useState({ itemId: '', cantidad: '' })
  const [lineas, setLineas] = useState([])
  const [montoPagadoCaja, setMontoPagadoCaja] = useState('')
  const [nota, setNota] = useState('')
  const [msg, setMsg] = useState(null)
  const [saving, setSaving] = useState(false)

  // Ajuste / Merma / Abastecimiento
  const [ajuste, setAjuste] = useState({
    zona: zonaInicial,
    modo: 'SUMAR',
    itemId: '',
    cantidad: '',
    costoUnitario: '',
    motivo: '',
  })
  const [stockAjusteZona, setStockAjusteZona] = useState([])

  // Filtros Historial de Movimientos
  const [filtroFecha, setFiltroFecha] = useState(hoyISO())
  const [filtroTipo, setFiltroTipo] = useState('TODOS')
  const [filtroProducto, setFiltroProducto] = useState('')

  useEffect(() => esNuevo ? undefined : subscribeZona('stock_almacen', setAlmacen), [])
  useEffect(() => subscribeZona(zonaVista, setStockVista), [zonaVista])
  useEffect(() => subscribeZona(ajuste.zona, setStockAjusteZona), [ajuste.zona])
  useEffect(() => esNuevo ? undefined : subscribeTrasladosDia(hoyISO(), (r) => setTraslados(r.sort(byCreatedAt).reverse())), [])
  useEffect(() => subscribeMovimientosInventario(setMovimientos), [])

  const itemById = (id) => almacen.find((a) => a.id === id)
  const costoSugerido = useMemo(
    () => round2(lineas.reduce((s, l) => s + (itemById(l.itemId)?.costoUnitario || 0) * l.cantidad, 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lineas, almacen],
  )

  const agregarLinea = () => {
    const q = Number(linea.cantidad)
    const item = itemById(linea.itemId)
    if (!item || !(q > 0)) return setMsg({ type: 'error', text: 'Elige un insumo del Almacén Don Marco y una cantidad válida.' })
    const yaPedido = lineas.filter((l) => l.itemId === item.id).reduce((s, l) => s + l.cantidad, 0)
    if (q + yaPedido > item.cantidad) {
      return setMsg({ type: 'error', text: `Stock insuficiente en Almacén Don Marco: disponible ${item.cantidad} ${item.unidad} de ${item.nombre}.` })
    }
    const nuevas = [...lineas, { itemId: item.id, cantidad: q }]
    setLineas(nuevas)
    const nuevoSugerido = round2(nuevas.reduce((s, l) => s + (itemById(l.itemId)?.costoUnitario || 0) * l.cantidad, 0))
    setMontoPagadoCaja(String(nuevoSugerido))
    setLinea({ itemId: '', cantidad: '' })
    setMsg(null)
  }

  const eliminarLinea = (idx) => {
    const nuevas = lineas.filter((_, i) => i !== idx)
    setLineas(nuevas)
    const nuevoSugerido = round2(nuevas.reduce((s, l) => s + (itemById(l.itemId)?.costoUnitario || 0) * l.cantidad, 0))
    setMontoPagadoCaja(nuevas.length ? String(nuevoSugerido) : '')
  }

  const confirmarTraslado = async () => {
    setSaving(true)
    setMsg(null)
    try {
      const r = await trasladoATienda({
        destino,
        lineas,
        montoPagadoCaja: montoPagadoCaja === '' ? costoSugerido : Number(montoPagadoCaja),
        operador,
        operadorId,
        estacion: rol,
        nota,
      })
      setMsg({
        type: 'ok',
        text: `Traslado completado hacia ${ZONAS[destino]}. Se registró el Egreso automático en historial_caja por ${PEN(r.costoTotal)} (COMPRA INSUMOS ALMACÉN DON MARCO) y el kardex en kardex_inventario.`,
      })
      setLineas([])
      setMontoPagadoCaja('')
      setNota('')
      setModalTraslado(false)
    } catch (e) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const ejecutarAjuste = async (e) => {
    e.preventDefault()
    try {
      await registrarAjusteInventario({
        ...ajuste,
        operador,
        operadorId,
        estacion: rol,
      })
      setAjuste((a) => ({ ...a, itemId: '', cantidad: '', costoUnitario: '', motivo: '' }))
      setMsg({ type: 'ok', text: 'Movimiento de inventario (Ingreso / Merma / Ajuste) registrado correctamente.' })
    } catch (err) {
      setMsg({ type: 'error', text: err.message })
    }
  }

  const movimientosFiltrados = useMemo(() => {
    const q = filtroProducto.trim().toLowerCase()
    return movimientos.filter((m) => {
      const fechaMov = m.fecha || (m.createdAt || m.timestampISO || '').slice(0, 10)
      if (filtroFecha && fechaMov !== filtroFecha) return false
      if (filtroTipo !== 'TODOS' && m.tipo !== filtroTipo) return false
      if (q) {
        const matchProd =
          (m.nombreProducto || '').toLowerCase().includes(q) ||
          (m.productoId || '').toLowerCase().includes(q) ||
          (m.motivo || '').toLowerCase().includes(q) ||
          (m.usuario || '').toLowerCase().includes(q)
        if (!matchProd) return false
      }
      return true
    })
  }, [movimientos, filtroFecha, filtroTipo, filtroProducto])

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-900">
            <Warehouse /> {esNuevo ? 'Inventario por zona' : 'Almacén Don Marco e Inventario Multi-Zona'}
          </h1>
          <p className="text-sm text-slate-500">
            {Object.values(ZONAS).join(' · ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('STOCK')}
            className={`btn ${tab === 'STOCK' ? 'bg-brand-700 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}
          >
            <Warehouse size={16} /> Stock por Zonas
          </button>
          <button
            type="button"
            onClick={() => setTab('HISTORIAL')}
            className={`btn ${tab === 'HISTORIAL' ? 'bg-brand-700 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}
          >
            <History size={16} /> Historial de Movimientos ({movimientos.length})
          </button>
          {!esNuevo && <button type="button" className="btn-primary" onClick={() => setModalTraslado(true)}>
            <ArrowLeftRight size={16} /> Traslado / Compra Interna
          </button>}
        </div>
      </div>

      {msg && (
        <div className={`rounded-lg p-3 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
          {msg.text}
        </div>
      )}

      {tab === 'STOCK' ? (
        <div className="grid gap-4 xl:grid-cols-12">
          {/* TABLA DE STOCK POR ZONA */}
          <section className="card space-y-3 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ZONAS).map(([z, label]) => (
                  <button
                    key={z}
                    onClick={() => setZonaVista(z)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      zonaVista === z ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono text-slate-400">Colección: {esNuevo ? 'insumos' : zonaVista}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr className="border-b">
                    <th className="py-2">Insumo / Producto</th>
                    <th>Categoría</th>
                    <th className="text-right">Disponible</th>
                    <th className="text-right">Mínimo</th>
                    <th className="text-right">Costo Ref.</th>
                  </tr>
                </thead>
                <tbody>
                  {stockVista.map((s) => {
                    const bajo = s.cantidad <= (s.minimo || 0)
                    return (
                      <tr key={s.id} className={`border-b ${bajo ? 'bg-rose-50 text-rose-700' : ''}`}>
                        <td className="py-2 font-medium">{s.nombre}</td>
                        <td className="text-xs text-slate-500">{s.categoriaInsumo || s.categoria || 'General'}</td>
                        <td className="text-right font-bold">
                          {s.cantidad} {s.unidad}
                        </td>
                        <td className="text-right text-xs">{s.minimo || 0}</td>
                        <td className="text-right">{PEN(s.costoUnitario)}</td>
                      </tr>
                    )
                  })}
                  {stockVista.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Sin insumos registrados en esta zona.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* PANEL LATERAL: COMPRA INTERNA RÁPIDA + AJUSTES / MERMAS */}
          <section className="space-y-4 xl:col-span-4">
            {!esNuevo && <div className="card space-y-3 border-brand-200 bg-brand-50/40">
              <h2 className="flex items-center gap-2 font-semibold text-brand-900">
                <ArrowLeftRight size={18} /> Compra Interna a Don Marco
              </h2>
              <p className="text-xs text-slate-600">
                Retira insumos de <code className="font-mono">stock_almacen</code>, los ingresa a Cocina o Pisos y genera automáticamente el{' '}
                <b>Egreso en Caja del Día</b>.
              </p>
              <button className="btn-primary w-full" onClick={() => setModalTraslado(true)}>
                <ArrowLeftRight size={16} /> Abrir Modal Traslado / Compra Interna
              </button>

              <div className="space-y-2 border-t border-brand-200/60 pt-3">
                <h3 className="text-xs font-bold uppercase text-slate-500">Compras internas de hoy ({traslados.length})</h3>
                {traslados.length === 0 && <p className="text-xs text-slate-400">Ningún traslado registrado hoy.</p>}
                {traslados.slice(0, 5).map((t) => (
                  <div key={t.id} className="rounded-lg border bg-white p-2.5 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>
                        {horaCorta(t.createdAt)} → {ZONAS[t.destino]}
                      </span>
                      <span className="text-rose-700">-{PEN(t.costoTotal)}</span>
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      {t.items.map((i) => `${i.cantidad} ${i.unidad} ${i.nombre}`).join(' · ')} ({t.usuario})
                    </div>
                  </div>
                ))}
              </div>
            </div>}

            <form onSubmit={ejecutarAjuste} className="card space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <PackagePlus size={16} /> Ajuste de Inventario / Merma / Abastecimiento
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Zona</label>
                  <select
                    className="input"
                    value={ajuste.zona}
                    onChange={(e) => setAjuste((a) => ({ ...a, zona: e.target.value, itemId: '' }))}
                  >
                    {Object.entries(ZONAS).map(([z, label]) => (
                      <option key={z} value={z}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Acción</label>
                  <select
                    className="input"
                    value={ajuste.modo}
                    onChange={(e) => setAjuste((a) => ({ ...a, modo: e.target.value }))}
                  >
                    <option value="SUMAR">(+) Ingreso / Compra</option>
                    <option value="RESTAR">(-) Merma / Baja</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Insumo *</label>
                <select
                  className="input"
                  required
                  value={ajuste.itemId}
                  onChange={(e) => setAjuste((a) => ({ ...a, itemId: e.target.value }))}
                >
                  <option value="">Seleccionar insumo…</option>
                  {stockAjusteZona.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre} ({s.cantidad} {s.unidad})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Cantidad *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    className="input"
                    value={ajuste.cantidad}
                    onChange={(e) => setAjuste((a) => ({ ...a, cantidad: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Costo Unit. S/ (opc.)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={ajuste.costoUnitario}
                    onChange={(e) => setAjuste((a) => ({ ...a, costoUnitario: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label className="label">Motivo obligatorio *</label>
                <input
                  className="input"
                  required
                  minLength={3}
                  placeholder="Ej. Compra mercado mayorista / Merma por corte"
                  value={ajuste.motivo}
                  onChange={(e) => setAjuste((a) => ({ ...a, motivo: e.target.value }))}
                />
              </div>
              <button className="btn-secondary w-full">Registrar en Kardex</button>
            </form>
          </section>
        </div>
      ) : (
        /* PESTAÑA 2: HISTORIAL DE MOVIMIENTOS DE INVENTARIO */
        <section className="card space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label">Fecha</label>
                <div className="flex gap-1">
                  <input
                    type="date"
                    className="input"
                    value={filtroFecha}
                    onChange={(e) => setFiltroFecha(e.target.value)}
                  />
                  {filtroFecha && (
                    <button
                      type="button"
                      className="btn-secondary px-2.5 text-xs"
                      onClick={() => setFiltroFecha('')}
                    >
                      Todas
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="label">Tipo de Movimiento</label>
                <select className="input" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
                  <option value="TODOS">Todos los tipos</option>
                  {TIPOS_MOVIMIENTO_INVENTARIO.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} ({t.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-[240px]">
                <label className="label">Buscar Producto / Motivo / Usuario</label>
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    className="input pl-8"
                    placeholder="Ej. pescado, cerveza, Cynthia…"
                    value={filtroProducto}
                    onChange={(e) => setFiltroProducto(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={!movimientosFiltrados.length}
              onClick={() =>
                exportarMovimientosCSV(
                  movimientosFiltrados,
                  `kardex_inventario_${filtroFecha || 'completo'}.csv`,
                )
              }
            >
              <Download size={16} /> Exportar Excel / CSV ({movimientosFiltrados.length})
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr className="border-b">
                  <th className="py-2">Fecha / Hora</th>
                  <th>Tipo</th>
                  <th>Producto / Insumo</th>
                  <th className="text-right">Cantidad</th>
                  <th>Origen</th>
                  <th>Destino</th>
                  <th>Usuario</th>
                  <th>Motivo / Detalle</th>
                </tr>
              </thead>
              <tbody>
                {movimientosFiltrados.map((m) => {
                  const dt = m.createdAt || m.timestampISO || null
                  const fechaStr = m.fecha || (dt ? dt.slice(0, 10) : '')
                  return (
                    <tr key={m.id} className="border-b align-top hover:bg-slate-50">
                      <td className="py-2 whitespace-nowrap text-xs text-slate-600">
                        <div>{fechaStr}</div>
                        <div className="font-mono text-slate-400">{horaCorta(dt)}</div>
                      </td>
                      <td className="py-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE_TIPO[m.tipo] || 'bg-slate-100'}`}>
                          {m.tipo}
                        </span>
                      </td>
                      <td className="py-2 font-semibold">{m.nombreProducto || m.productoId}</td>
                      <td className="py-2 text-right font-mono font-bold">
                        {m.cantidadMovida} {m.unidad || 'und'}
                      </td>
                      <td className="py-2 text-xs text-slate-600">{ZONAS[m.zonaOrigen] || m.zonaOrigen}</td>
                      <td className="py-2 text-xs text-slate-600">{ZONAS[m.zonaDestino] || m.zonaDestino}</td>
                      <td className="py-2 text-xs font-medium">{m.usuario}</td>
                      <td className="py-2 max-w-xs text-xs text-slate-500">{m.motivo}</td>
                    </tr>
                  )
                })}
                {movimientosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No hay movimientos de inventario que coincidan con los filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MODAL TRASLADO / COMPRA INTERNA ALMACÉN DON MARCO */}
      {modalTraslado && (
        <Modal
          title="Traslado / Compra Interna — Almacén Don Marco"
          width="max-w-xl"
          onClose={() => setModalTraslado(false)}
          footer={
            <>
              <button className="btn-secondary flex-1" onClick={() => setModalTraslado(false)}>
                Cancelar
              </button>
              <button className="btn-primary flex-1" disabled={!lineas.length || saving} onClick={confirmarTraslado}>
                {saving ? 'Procesando traslado…' : `Confirmar y Egresar ${PEN(montoPagadoCaja === '' ? costoSugerido : montoPagadoCaja)}`}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="label">Zona receptora en tienda *</label>
              <select className="input" value={destino} onChange={(e) => setDestino(e.target.value)}>
                {ZONAS_TIENDA.map((z) => (
                  <option key={z} value={z}>
                    {ZONAS[z]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Añadir insumo desde Almacén Don Marco (stock_almacen)</label>
              <div className="flex gap-2">
                <select
                  className="input flex-1"
                  value={linea.itemId}
                  onChange={(e) => setLinea((l) => ({ ...l, itemId: e.target.value }))}
                >
                  <option value="">Seleccionar insumo…</option>
                  {almacen.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} — Disp: {a.cantidad} {a.unidad} ({PEN(a.costoUnitario)}/{a.unidad})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  className="input w-24"
                  placeholder="Cant."
                  value={linea.cantidad}
                  onChange={(e) => setLinea((l) => ({ ...l, cantidad: e.target.value }))}
                />
                <button type="button" className="btn-secondary px-3" onClick={agregarLinea}>
                  <Plus size={16} /> Añadir
                </button>
              </div>
            </div>

            {lineas.length > 0 && (
              <div className="rounded-lg border p-2">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-400">
                    <tr className="border-b">
                      <th className="pb-1">Insumo</th>
                      <th className="pb-1 text-right">Cant.</th>
                      <th className="pb-1 text-right">Ref.</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, idx) => {
                      const it = itemById(l.itemId)
                      return (
                        <tr key={idx} className="border-b last:border-0">
                          <td className="py-1.5 font-medium">{it?.nombre}</td>
                          <td className="text-right">
                            {l.cantidad} {it?.unidad}
                          </td>
                          <td className="text-right">{PEN((it?.costoUnitario || 0) * l.cantidad)}</td>
                          <td className="w-8 text-right">
                            <button type="button" className="text-rose-600" onClick={() => eliminarLinea(idx)}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div>
                <div className="text-xs font-semibold uppercase text-amber-800">Costo Calculado Ref.</div>
                <div className="mt-1 text-xl font-bold text-amber-900">{PEN(costoSugerido)}</div>
              </div>
              <div>
                <label className="label text-amber-900">Costo Total Pagado con Caja (S/) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  className="input font-bold"
                  value={montoPagadoCaja}
                  onChange={(e) => setMontoPagadoCaja(e.target.value)}
                  placeholder={costoSugerido.toFixed(2)}
                />
              </div>
            </div>

            <div>
              <label className="label">Observación / Detalle adicional (opcional)</label>
              <input
                className="input"
                placeholder="Ej. Reposición turno tarde de cervezas y pescado"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </div>

            <div className="rounded bg-slate-50 p-2.5 text-xs text-slate-600">
              Al confirmar: <b>1)</b> Descuenta de <code className="font-mono">stock_almacen</code>, <b>2)</b> Suma a{' '}
              <code className="font-mono">{destino}</code>, <b>3)</b> Registra en <code className="font-mono">movimientos_caja</code> como{' '}
              <b>EGRESO · MERCADO / ALMACÉN DON MARCO</b> y <b>4)</b> Registra en <code className="font-mono">movimientos_inventario</code>.
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
