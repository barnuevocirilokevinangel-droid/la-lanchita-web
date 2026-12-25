import { ambientes } from '../data/mesas'
import { CATEGORIES } from '../data/nuevoChimbote'
import { esNuevo } from '../sede'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRight,
  BellRing,
  Coffee,
  Cookie,
  Fish,
  Flame,
  GlassWater,
  Lock,
  Minus,
  Plus,
  Receipt,
  Search,
  Trash2,
  Utensils,
  Wine,
  Wallet,
} from 'lucide-react'
import CobroModal from '../components/CobroModal'
import Modal from '../components/Modal'
import TicketPrint from '../components/TicketPrint'
import { useStation } from '../context/StationContext'
import { PEN } from '../services/format'
import { buildComprobante, buildPrecuenta } from '../services/tickets'
import {
  anularComanda,
  cambiarMesa,
  guardarComanda,
  marcarPrecuenta,
  subscribeMesas,
  subscribeProductos,
  totalComanda,
} from '../services/ventas'

/** Botones táctiles de la barra lateral derecha (#1e40af) */
const iconos = { ceviches: Fish, chicharrones: Flame, calientes: Utensils, tragos: Wine, bebidas: GlassWater }
const CATEGORIAS_MOZO = esNuevo ? [
  { id: 'A_LA_CARTA', label: 'A LA CARTA', icon: Utensils },
  ...CATEGORIES.map(c => ({ id: c.key, label: c.title, icon: iconos[c.key] })),
] : [
  { id: 'A_LA_CARTA', label: 'A LA CARTA', icon: Utensils },
  { id: 'PESCADOS_MARISCOS', label: 'PESCADOS Y MARISCOS', icon: Fish },
  { id: 'CRIOLLOS', label: 'CRIOLLOS', icon: Flame },
  { id: 'DESAYUNOS', label: 'DESAYUNOS', icon: Coffee },
  { id: 'BEBIDAS', label: 'BEBIDAS', icon: GlassWater },
  { id: 'VARIOS', label: 'VARIOS', icon: Cookie },
]

function perteneceACategoriaMozo(prod, catId) {
  if (catId === 'A_LA_CARTA') return true
  if (esNuevo) return prod.category === catId
  const cat = (prod.categoria || '').toUpperCase()
  const nombre = (prod.nombre || '').toLowerCase()
  const esGuarnicionOAdicional = nombre.includes('guarnición') || nombre.includes('adicional')

  switch (catId) {
    case 'PESCADOS_MARISCOS':
      return (cat.includes('CEVICHES') || cat.includes('PARIHUELAS')) && !esGuarnicionOAdicional
    case 'CRIOLLOS':
      return cat.includes('CRIOLLOS')
    case 'DESAYUNOS':
      return cat.includes('DESAYUNOS')
    case 'BEBIDAS':
      return cat.includes('BEBIDAS') && !esGuarnicionOAdicional
    case 'VARIOS':
      return esGuarnicionOAdicional
    default:
      return true
  }
}

export default function ConsolaMozoView() {
  const [searchParams] = useSearchParams()
  const station = useStation()
  const { role, operador, operadorId, rol, can } = station

  const [mesasRaw, setMesasRaw] = useState([])
  const [productos, setProductos] = useState([])
  const [filtro, setFiltro] = useState(null)
  const [mesaIdManual, setMesaId] = useState(null)
  const [catMozo, setCatMozo] = useState('A_LA_CARTA')
  const [busqueda, setBusqueda] = useState('')
  const [ticket, setTicket] = useState(null)
  const [cobrando, setCobrando] = useState(false)
  const [modalCambioMesa, setModalCambioMesa] = useState(false)
  const [mesaDestinoId, setMesaDestinoId] = useState('')
  const [modalAnular, setModalAnular] = useState(false)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => subscribeMesas(setMesasRaw), [])
  useEffect(() => subscribeProductos(setProductos), [])

  const zonas = ambientes.filter(z => role.pisosVisibles.includes(z.piso))
  const mesas = mesasRaw.filter(m => role.pisosVisibles.includes(m.piso))
  const pedida = mesas.find(m => m.id === (mesaIdManual || searchParams.get('mesa')))
  const filtroAmbiente = filtro || pedida?.modalidad || zonas[0].id
  const mesasSelector = mesas.filter(m => m.modalidad === filtroAmbiente || filtroAmbiente === 'TODOS')
  const mesa = mesasSelector.find(m => m.id === pedida?.id) || mesasSelector[0]
  const items = mesa?.comanda?.items || []

  const productosVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return productos.filter((p) => {
      if (p.agotado || p.disponible === false) return false
      if (p.variantes?.length && p.variantes.every(v => v.agotado || v.disponible === false)) return false
      const okCat = perteneceACategoriaMozo(p, catMozo)
      const okQuery = !q || p.nombre.toLowerCase().includes(q) || (p.categoria || '').toLowerCase().includes(q)
      return okCat && okQuery
    })
  }, [productos, catMozo, busqueda])

  const nuevaSubcuenta = async () => {
    if (!mesa) return
    const base = mesa.nombreMesa.split(' - Cuenta ')[0]
    const origen = mesas.find(m => m.nombreMesa === base) || mesa
    const existentes = mesas.filter(m=>m.nombreMesa?.startsWith(base + ' - Cuenta '))
    const libre = existentes.find(m=>!m.comanda?.items?.length)
    if (libre) return setMesaId(libre.id)
    const n = Math.max(0,...existentes.map(m=>Number(m.nombreMesa.split(' - Cuenta ')[1]) || 0))+1
    const sub = {...origen,id:origen.id+'_cuenta_'+n,nombreMesa:base+' - Cuenta '+n,comanda:null}
    try {
      await guardarComanda(sub,[],{operador,operadorId,estacion:rol})
      setMesaId(sub.id)
    } catch(e) { setAviso(e.message) }
  }

  const actualizar = (nuevos) => {
    if (mesa?.comanda?.split?.pagos?.length) return setAviso('La cuenta tiene pagos parciales. Completa el cobro antes de modificarla.')
    if (!mesa) return
    return guardarComanda(mesa, nuevos, { operador, operadorId, estacion: rol }).catch(e => setAviso(e.message))
  }

  const agregarVariante = (p, variante) => {
    if (!mesa) return setAviso('Selecciona primero una mesa.')
    setAviso('')
    const multi = (p.variantes?.length || 0) > 1
    const varId = variante?.id || 'unico'
    const itemKey = multi ? `${p.id}__${varId}` : p.id
    const nombreFinal = multi ? `${p.nombre} (${variante.label})` : p.nombre
    const precioFinal = variante?.precio ?? p.precio
    const recetaFinal = variante?.receta || p.receta || []

    const existe = items.find((i) => (i.itemKey || i.productoId) === itemKey)
    actualizar(
      existe
        ? items.map((i) => ((i.itemKey || i.productoId) === itemKey ? { ...i, cantidad: i.cantidad + 1 } : i))
        : [
            ...items,
            {
              itemKey,
              productoId: p.id,
              varianteId: varId,
              varianteLabel: multi ? variante.label : null,
              nombre: nombreFinal,
              precio: precioFinal,
              cantidad: 1,
              receta: recetaFinal,
            },
          ],
    )
  }

  const cambiarCantidad = (itemKey, delta) =>
    actualizar(
      items
        .map((i) => ((i.itemKey || i.productoId) === itemKey ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0),
    )

  const handleComandar = () => {
    if (!mesa || !items.length) return setAviso('Agrega al menos un producto para comandar.')
    setAviso(`✅ Comanda ${mesa.comanda?.numeroComanda || ''} enviada a Cocina / Barra para ${mesa.nombreMesa || `Mesa ${mesa.numero}`}.`)
  }

  const handlePrecuenta = async () => {
    if (!mesa || !items.length) return
    try {
      await marcarPrecuenta(mesa, operador, { operadorId, estacion: rol })
      setTicket(buildPrecuenta(mesa, station))
    } catch (error) { setAviso(error.message) }
  }

  const handleLimpiar = () => {
    if (!mesa || !items.length) return
    if (!can('anular')) {
      return setAviso('🔒 Bloqueado: Solo Administración (Cynthia / Don Marco) puede anular o vaciar una comanda activa.')
    }
    setModalAnular(true)
  }

  const confirmarAnulacion = async () => {
    try {
      await anularComanda({
        mesa,
        motivo: motivoAnulacion,
        operador,
        operadorId,
        estacion: rol,
      })
      setModalAnular(false)
      setMotivoAnulacion('')
      setAviso('✅ Comanda anulada con motivo justificado y mesa liberada a estado LIBRE.')
    } catch (e) {
      setAviso(`⚠ ${e.message}`)
    }
  }

  const confirmarCambioMesa = async () => {
    try {
      const dest = await cambiarMesa(mesa.id, mesaDestinoId, { operador, operadorId, estacion: rol })
      setModalCambioMesa(false)
      setFiltro(null)
      setMesaId(mesaDestinoId)
      setMesaDestinoId('')
      setAviso(`✅ Comanda transferida a ${dest.nombreMesa || 'Mesa ' + dest.numero}.`)
    } catch (e) {
      setAviso(`⚠ ${e.message}`)
    }
  }

  const onPaid = (venta) => {
    setCobrando(false)
    setTicket(buildComprobante(venta))
    if (venta.alertasStock?.length) {
      setAviso(`⚠ Stock negativo: ${venta.alertasStock.join('; ')}`)
    } else {
      setAviso(`✅ Comanda cobrada (${venta.comprobante?.codigo || ''}).`)
    }
  }

  const mesasLibres = mesas.filter((m) => !m.comanda?.items?.length && m.id !== mesa?.id)

  return (
    <div className="flex flex-col gap-2.5 p-3 lg:h-full">
      {/* BARRA DE ACCIONES SUPERIOR */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-slate-900 px-3 py-1.5 text-white">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Seleccionada</span>
            <div className="text-base font-extrabold leading-tight">
              {mesa ? mesa.nombreMesa || `Mesa ${mesa.numero}` : 'Ninguna'}
            </div>
          </div>
          {esNuevo && mesa && <button type="button" className="btn-secondary text-xs" onClick={nuevaSubcuenta}>+ Subcuenta</button>}
          {mesa?.comanda && (
            <div className="text-xs text-slate-600">
              <div className="font-mono font-bold text-blue-800">{mesa.comanda.numeroComanda}</div>
              <div>Mozo: {mesa.comanda.abiertaPor}</div>
            </div>
          )}
        </div>

        {/* Botones Superiores: [Comandar], [Pre Cuenta], [Cambiar Mesa], [Limpiar], [Cobrar] */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!items.length}
            onClick={handleComandar}
            className="btn bg-blue-700 text-white hover:bg-blue-800"
          >
            <BellRing size={16} /> Comandar
          </button>
          <button
            type="button"
            disabled={!items.length || !can('precuenta')}
            onClick={handlePrecuenta}
            className="btn bg-amber-500 text-slate-950 hover:bg-amber-400"
          >
            <Receipt size={16} /> Pre Cuenta
          </button>
          <button
            type="button"
            disabled={!items.length}
            onClick={() => setModalCambioMesa(true)}
            className="btn-secondary"
          >
            <ArrowLeftRight size={16} /> Cambiar Mesa
          </button>
          <button
            type="button"
            disabled={!items.length}
            onClick={handleLimpiar}
            className="btn border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
          >
            <Trash2 size={16} /> Limpiar
          </button>
          {can('cobrar') ? (
            <button
              type="button"
              disabled={!items.length}
              onClick={() => setCobrando(true)}
              className="btn bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Wallet size={16} /> Cobrar
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="btn-secondary"
              title="La estación o el perfil no permite cobrar"
            >
              <Lock size={16} /> Cobrar
            </button>
          )}
        </div>
      </div>

      {aviso && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900">
          <span>{aviso}</span>
          <button onClick={() => setAviso('')} className="text-blue-600 hover:underline">
            Ocultar
          </button>
        </div>
      )}

      {/* CUERPO PRINCIPAL DE 3 COLUMNAS: MESAS RÁPIDAS | PLATOS + COMANDA INFERIOR | CATEGORÍAS AZULES (#1e40af) */}
      <div className="grid flex-1 grid-cols-12 gap-3 lg:min-h-[370px] lg:grid-rows-1">
        {/* COLUMNA IZQUIERDA: SELECTOR RÁPIDO DE MESAS (ROJO / VERDE) */}
        <aside className="col-span-12 flex min-h-0 flex-col rounded-lg border border-slate-200 bg-white p-2.5 lg:col-span-2">
          <div className="mb-2 grid grid-cols-2 gap-1 text-[11px] font-bold">
            {[...zonas, { id: 'TODOS', label: 'Todas' }].map(z => (
              <button
                key={z.id}
                type="button"
                onClick={() => { setFiltro(z.id); setMesaId(null) }}
                className={filtroAmbiente === z.id ? 'rounded bg-slate-800 py-1 text-white' : 'rounded bg-slate-100 py-1 text-slate-600'}
              >
                {z.label}
              </button>
            ))}
          </div>

          <div className="grid max-h-60 grid-cols-4 gap-1.5 overflow-auto pr-0.5 sm:grid-cols-6 lg:max-h-none lg:flex-1 lg:grid-cols-2">
            {mesasSelector.map((m) => {
              const ocupada = Boolean(m.comanda?.items?.length)
              const esPrecuenta = m.estado === 'PRECUENTA' && ocupada
              const activa = mesa?.id === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMesaId(m.id)}
                  className={`flex flex-col items-center justify-center rounded-lg p-2 text-white shadow-xs transition ${
                    esPrecuenta
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : ocupada
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-500 hover:bg-emerald-600'
                  } ${activa ? 'ring-4 ring-blue-400' : ''}`}
                >
                  <span className="text-xs font-extrabold leading-tight">
                    {m.nombreMesa || `Mesa ${m.numero}`}
                  </span>
                  {ocupada ? (
                    <span className="mt-0.5 text-[10px] font-bold">{PEN(totalComanda(m.comanda.items))}</span>
                  ) : (
                    <span className="mt-0.5 text-[9px] uppercase text-emerald-100">Libre</span>
                  )}
                </button>
              )
            })}
          </div>
        </aside>

        {/* ÁREA CENTRAL: GRILLA DE PLATOS ARRIBA + TABLA DE RESUMEN DE COMANDA ABAJO */}
        <section className="col-span-12 flex min-h-0 flex-col gap-2.5 lg:col-span-8">
          {/* Buscador rápido */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Filtrar plato o bebida en esta categoría…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          {/* Grilla de Productos con tipografía grande y legible */}
          <div className="grid max-h-96 min-h-0 grid-cols-1 gap-2 overflow-auto pr-1 sm:grid-cols-2 lg:max-h-none lg:flex-1 xl:grid-cols-3">
            {productosVisibles.map((p) => {
              const multi = (p.variantes?.length || 0) > 1
              return (
                <div
                  key={p.id}
                  onClick={!multi ? () => agregarVariante(p, p.variantes?.[0]) : undefined}
                  className={`flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition ${
                    !multi ? 'cursor-pointer hover:border-blue-600 hover:bg-blue-50/30' : ''
                  }`}
                >
                  <div>
                    <div className="text-base font-bold leading-snug text-slate-900">{p.nombre}</div>
                    <div className="text-xs lowercase text-slate-400">{(p.categoria || '').toLowerCase()}</div>
                  </div>

                  {multi ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {p.variantes.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          disabled={v.disponible === false || v.agotado}
                          onClick={() => agregarVariante(p, v)}
                          className="flex-1 rounded border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs font-bold text-blue-900 transition hover:bg-blue-700 hover:text-white"
                        >
                          <div>{v.label}{(v.disponible === false || v.agotado) && ' · Agotado'}</div>
                          <div className="text-sm font-extrabold">{PEN(v.precio)}</div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5">
                      <span className="text-base font-extrabold text-blue-800">{PEN(p.precio)}</span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-800">+ Agregar</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* PANEL INFERIOR / RESUMEN DE COMANDA */}
          <div className="flex h-44 shrink-0 flex-col rounded-lg border-2 border-slate-300 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b bg-slate-800 px-3 py-1.5 text-white">
              <span className="text-xs font-bold uppercase tracking-wider">
                Resumen de Comanda — {mesa ? mesa.nombreMesa || `Mesa ${mesa.numero}` : ''}
              </span>
              <span className="text-base font-extrabold text-emerald-400">
                Total: {PEN(totalComanda(items))}
              </span>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 border-b bg-slate-100 text-left text-xs font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-1.5">Producto</th>
                    <th className="px-3 py-1.5 text-center">Cantidad</th>
                    <th className="px-3 py-1.5 text-right">Precio Unit.</th>
                    <th className="px-3 py-1.5 text-right">Importe</th>
                    <th className="px-3 py-1.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const key = i.itemKey || i.productoId
                    return (
                      <tr key={key} className="border-b hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-semibold text-slate-800">{i.nombre}</td>
                        <td className="px-3 py-1.5 text-center">
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => cambiarCantidad(key, -1)}
                              className="rounded border bg-white p-1 hover:bg-slate-100"
                            >
                              <Minus size={12} />
                            </button>
                            <b className="w-6 text-center">{i.cantidad}</b>
                            <button
                              type="button"
                              onClick={() => cambiarCantidad(key, 1)}
                              className="rounded border bg-white p-1 hover:bg-slate-100"
                            >
                              <Plus size={12} />
                            </button>
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-right text-slate-500">{PEN(i.precio)}</td>
                        <td className="px-3 py-1.5 text-right font-bold text-slate-900">
                          {PEN(i.precio * i.cantidad)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => cambiarCantidad(key, 1)}
                              className="rounded bg-emerald-100 p-1 text-emerald-800 hover:bg-emerald-200"
                              title="Sumar 1"
                            >
                              <Plus size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => cambiarCantidad(key, -i.cantidad)}
                              className="rounded bg-rose-100 p-1 text-rose-700 hover:bg-rose-200"
                              title="Eliminar línea"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        Mesa sin platos agregados. Toca cualquier plato arriba para añadirlo a la comanda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* BARRA LATERAL DERECHA: CATEGORÍAS TÁCTILES EN AZUL (#1e40af) */}
        <aside className="col-span-12 row-start-2 flex flex-row gap-2 overflow-auto lg:col-span-2 lg:row-start-auto lg:flex-col">
          {CATEGORIAS_MOZO.map((c) => {
            const Icon = c.icon
            const activa = catMozo === c.id
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatMozo(c.id)}
                style={{ backgroundColor: activa ? '#1e3a8a' : '#1e40af' }}
                className={`flex min-w-[120px] flex-1 flex-col items-center justify-center gap-1 rounded-lg p-2 lg:min-w-0 text-center text-white shadow-sm transition hover:brightness-110 ${
                  activa ? 'ring-4 ring-amber-400' : 'opacity-90'
                }`}
              >
                <Icon size={24} />
                <span className="text-xs font-extrabold leading-tight">{c.label}</span>
              </button>
            )
          })}
        </aside>
      </div>

      {/* MODAL CAMBIAR MESA */}
      {modalCambioMesa && mesa && (
        <Modal
          title={`Cambiar ${mesa.nombreMesa || `Mesa ${mesa.numero}`} a otra mesa`}
          onClose={() => setModalCambioMesa(false)}
          footer={
            <>
              <button className="btn-secondary flex-1" onClick={() => setModalCambioMesa(false)}>
                Cancelar
              </button>
              <button className="btn-primary flex-1" disabled={!mesaDestinoId} onClick={confirmarCambioMesa}>
                Confirmar Cambio
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <label className="label">Seleccionar mesa libre de destino *</label>
            <select
              className="input"
              value={mesaDestinoId}
              onChange={(e) => setMesaDestinoId(e.target.value)}
            >
              <option value="">Elegir mesa disponible…</option>
              {mesasLibres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombreMesa || `Mesa ${m.numero}`} (Piso {m.piso})
                </option>
              ))}
            </select>
          </div>
        </Modal>
      )}

      {cobrando && mesa && (
        <CobroModal mesa={mesa} onClose={() => setCobrando(false)} onPaid={onPaid} />
      )}
      {modalAnular && mesa && (
        <Modal
          title={`Anular Comanda — ${mesa.nombreMesa || `Mesa ${mesa.numero}`}`}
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
              Ingresa el motivo obligatorio de la anulación. Quedará registrado en <code className="font-mono">historial_ventas</code> y la mesa pasará inmediatamente a estado <b>LIBRE</b>.
            </p>
            <textarea
              rows={3}
              className="input"
              placeholder="Ej. Pedido duplicado por error / Cliente canceló orden"
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
            />
          </div>
        </Modal>
      )}
      <TicketPrint ticket={ticket} onClose={() => setTicket(null)} />
    </div>
  )
}
