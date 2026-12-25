import { mostrarDato } from '../../config/sedes.ts'
import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  Headset,
  Home,
  KeyRound,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  User,
  UserCheck,
  X,
} from 'lucide-react'
import Modal from './Modal'
import { useStation } from '../context/StationContext'
import { sede, esNuevo, SEDES, puedeCambiarSede, cambiarSede, rucActual } from '../sede'
import { store } from '../services/db'
import { hoyISO, PEN } from '../services/format'
import { subscribeMesas, subscribeVentasDia } from '../services/ventas'

/** Árbol completo del menú multinivel ERP Gastronómico */
const MENU_ERP = [
  {
    id: 'configuracion',
    label: 'Configuración',
    icon: Settings,
    items: [
      { to: '/config', label: 'Empresa y Catálogo', group: 'Configuración', perm: 'auditoria' },
      { to: '/config', label: 'Seguridad / Usuarios', group: 'Configuración', perm: 'auditoria' },
    ],
  },
  {
    id: 'maestros',
    label: 'Maestros',
    icon: FolderKanban,
    items: [
      { to: '/maestros', label: 'Series SUNAT', group: 'Maestros' },
      { to: '/maestros', label: 'Áreas y Salones', group: 'Maestros' },
    ],
  },
  {
    id: 'logistica',
    label: 'Logística',
    icon: Package,
    items: [
      ...(!esNuevo ? [{ to: '/almacen', label: 'Almacén Don Marco', group: 'Logística', perm: 'almacen' }] : []),
      { to: '/almacen', label: 'Insumos y Stock', group: 'Logística', perm: 'almacen' },
      { to: '/maestros', label: 'Productos / Carta', group: 'Logística' },
      ...(esNuevo ? [
        { to: '/carta', label: 'Productos y recetas', group: 'Logística', perm: 'almacen' },
        { to: '/insumos', label: 'Gestión de insumos', group: 'Logística', perm: 'almacen' },
        { to: '/produccion', label: 'Producción', group: 'Logística', perm: 'almacen' },
        { to: '/kardex', label: 'Kardex por zona', group: 'Logística', perm: 'almacen' },
      ] : []),
      { to: '/auditoria', label: 'Kardex Valorizado', group: 'Logística', perm: 'auditoria' },
    ],
  },
  {
    id: 'compras',
    label: 'Compras',
    icon: ShoppingCart,
    items: [
      { to: '/gastos', label: 'Gastos / Caja Chica', group: 'Compras', perm: 'gastos' },
      { to: '/almacen', label: 'Registro de Compras', group: 'Compras', perm: 'almacen' },
      { to: '/gastos', label: 'Proveedores', group: 'Compras', perm: 'gastos' },
    ],
  },
  {
    id: 'ventas',
    label: 'Ventas',
    icon: Tag,
    items: [
      { to: '/caja', label: 'Consola Caja', group: 'Ventas', perm: 'abrirMesas' },
      { to: '/mozo', label: 'Consola Mozo', group: 'Ventas', perm: 'abrirMesas' },
      { to: '/historial', label: 'Liquidaciones / Historial', group: 'Ventas', perm: 'historial' },
      { to: '/flujo', label: 'Flujo de Caja', group: 'Ventas', perm: 'gastos' },
      { to: '/arqueos', label: 'Arqueos y cierres', group: 'Ventas', perm: 'cierre' },
      { to: '/cpe', label: 'Clientes / RUC', group: 'Ventas', perm: 'facturar' },
    ],
  },
  {
    id: 'cpe',
    label: 'CPE Sunat',
    icon: FileText,
    items: [
      { to: '/cpe', label: 'Comprobantes Electrónicos', group: 'CPE Sunat', perm: 'facturar' },
      { to: '/cpe', label: 'Pendientes de Envío', group: 'CPE Sunat', perm: 'facturar' },
      { to: '/cpe', label: 'Notas de Crédito', group: 'CPE Sunat', perm: 'facturar' },
    ],
  },
  {
    id: 'reportes',
    label: 'Reportes y Auditoría',
    icon: BarChart3,
    items: [
      { to: '/auditoria', label: 'Centro de Auditoría Integral', group: 'Reportes', perm: 'auditoria' },
      { to: '/cierre', label: 'Cierre Contable (PDF)', group: 'Reportes', perm: 'cierre' },
      { to: '/historial', label: 'Ventas Diarias', group: 'Reportes', perm: 'historial' },
      { to: '/reportes-platos', label: 'Platos más vendidos', group: 'Reportes', perm: 'verTotalesCaja' },
    ],
  },
]

const ROUTE_META = {
  ...Object.fromEntries(MENU_ERP.flatMap(g => g.items.map(i => [i.to,{title:i.label,group:i.group}]))),
  '/caja': { title: 'Consola Caja', group: 'Ventas' },
  '/pos': { title: 'Consola Caja', group: 'Ventas' },
  '/mozo': { title: 'Consola Mozo', group: 'Ventas' },
  '/almacen': { title: esNuevo ? 'Inventario' : 'Almacén Don Marco', group: 'Logística' },
  '/gastos': { title: 'Gastos / Caja Chica', group: 'Compras' },
  '/historial': { title: 'Ventas Diarias / Historial', group: 'Reportes' },
  '/cierre': { title: 'Cierre Contable', group: 'Reportes' },
  '/auditoria': { title: 'Auditoría y Kardex', group: 'Reportes' },
  '/cpe': { title: 'CPE Sunat', group: 'CPE Sunat' },
  '/reportes-platos': { title: 'Platos más vendidos', group: 'Reportes' },
  '/maestros': { title: 'Maestros y Carta', group: 'Maestros' },
  '/config': { title: 'Configuración Estación', group: 'Configuración' },
}

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { role, operador, operadorId, perfilActivo, perfilesDisponibles, cambiarOperador, can, salir } = useStation()

  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024)
  useEffect(() => {
    const media = window.matchMedia('(min-width: 64rem)')
    const ajustar = () => setSidebarOpen(media.matches)
    media.addEventListener('change', ajustar)
    return () => media.removeEventListener('change', ajustar)
  }, [])
  const [openGroups, setOpenGroups] = useState({
    ventas: true,
    logistica: true,
    compras: false,
    reportes: true,
    cpe: false,
    maestros: false,
    configuracion: false,
  })
  const [atajo, setAtajo] = useState('')
  const [mesas, setMesas] = useState([])
  const [ventasHoy, setVentasHoy] = useState([])
  const [anteriores, setAnteriores] = useState([])
  useEffect(() => {
    if (esNuevo && !sede.demo && can('abrirMesas')) {
      return store.subscribe('cuentas_activas', [], filas =>
        setAnteriores(filas.filter(c => c.itemsCount > 0 || c.total > 0)))
    }
  }, [can])

  // Los cambios de perfil sin autenticación se limitan a la demo.
  const [modalOperador, setModalOperador] = useState(false)
  const [perfilSeleccionado, setPerfilSeleccionado] = useState(operadorId)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const pinDemo = String(7401 + Object.keys(perfilesDisponibles).indexOf(perfilSeleccionado))

  // Multi-Tabs en la parte superior del contenido
  const [tabs, setTabs] = useState(() =>
    !can('abrirMesas') ? [{ path: '/almacen', ...ROUTE_META['/almacen'] }] : role.id === 'PEDIDOS_P2'
      ? [{ path: '/mozo', title: 'Consola Mozo', group: 'Ventas' }]
      : [
          { path: '/caja', title: 'Consola Caja', group: 'Ventas' },
          { path: '/mozo', title: 'Consola Mozo', group: 'Ventas' },
        ],
  )

  useEffect(() => can('abrirMesas') ? subscribeMesas(setMesas) : undefined, [can])
  useEffect(() => can('facturar') ? subscribeVentasDia(hoyISO(), setVentasHoy) : undefined, [can])

  const currentPath = location.pathname === '/pos' ? '/caja' : location.pathname
  const currentMeta = ROUTE_META[currentPath] || { title: 'Panel', group: 'Ventas' }

  const visibleTabs = useMemo(() => {
    if (tabs.some((t) => t.path === currentPath)) return tabs
    return [...tabs, { path: currentPath, title: currentMeta.title, group: currentMeta.group }]
  }, [tabs, currentPath, currentMeta.title, currentMeta.group])

  const openModule = (to) => {
    const clean = to === '/pos' ? '/caja' : to
    const meta = ROUTE_META[clean] || { title: 'Panel', group: 'Ventas' }
    setTabs((prev) =>
      prev.some((t) => t.path === clean) ? prev : [...prev, { path: clean, title: meta.title, group: meta.group }],
    )
    if (window.innerWidth < 1024) setSidebarOpen(false)
    navigate(clean)
  }

  const toggleGroup = (id) => setOpenGroups((g) => ({ ...g, [id]: !g[id] }))

  const closeTab = (e, pathToClose) => {
    e.stopPropagation()
    if (visibleTabs.length <= 1) return
    const nextTabs = visibleTabs.filter((t) => t.path !== pathToClose)
    setTabs(nextTabs)
    if (currentPath === pathToClose) {
      navigate(nextTabs[nextTabs.length - 1].path)
    }
  }

  // Contadores en tiempo real para los badges del Navbar Superior
  const comandasActivas = useMemo(() => mesas.filter((m) => m.comanda?.items?.length).length, [mesas])
  const pedidosPrecuenta = useMemo(
    () => mesas.filter((m) => m.estado === 'PRECUENTA' && m.comanda?.items?.length).length,
    [mesas],
  )
  const pendientesSunat = useMemo(
    () => ventasHoy.filter((v) => v.sunatEstado === 'PENDIENTE_ENVIO').length,
    [ventasHoy],
  )

  // Buscador de atajo de menú
  const sugerenciasAtajo = useMemo(() => {
    const q = atajo.trim().toLowerCase()
    if (!q) return []
    const todos = MENU_ERP.flatMap((g) => g.items).filter((i) => !i.perm || can(i.perm))
    return todos.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
  }, [atajo, can])

  const iniciales = (operador || 'CY')
    .split(' ').filter(p => !p.startsWith('('))
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const abrirModalOperador = () => {
    if (!sede.demo) return
    setPin('')
    setPinError('')
    setPerfilSeleccionado(operadorId)
    setModalOperador(true)
  }

  const confirmarCambioOperador = e => {
    e.preventDefault()
    if (!sede.demo || pin !== pinDemo) return setPinError('PIN incorrecto')
    const perfil = cambiarOperador(perfilSeleccionado)
    setModalOperador(false)
    navigate(perfil.rol === 'COCINA' ? '/almacen' : perfil.permisos.cobrar && role.id === 'CAJA_P1' ? '/caja' : '/mozo')
  }

  return (
    <div className="flex h-full bg-slate-100 text-slate-800">
      {/* SIDEBAR LATERAL IZQUIERDO (TEMA OSCURO #111827 / #1f2937) */}
      {sidebarOpen && (
        <aside
          style={{ backgroundColor: '#111827' }}
          className="no-print flex w-64 max-lg:absolute max-lg:inset-y-0 max-lg:z-50 shrink-0 flex-col border-r border-slate-800 text-slate-200 select-none"
        >
          <button type="button" className="p-2 text-right lg:hidden" onClick={() => setSidebarOpen(false)}>Cerrar menú</button>
          {/* Perfil de usuario arriba con avatar circular y cambio rápido */}
          <button
            type="button"
            onClick={abrirModalOperador}
            style={{ backgroundColor: '#1f2937' }}
            className="flex w-full items-center gap-3 border-b border-slate-700/80 px-4 py-3.5 text-left transition hover:bg-slate-800"
            disabled={!sede.demo}
            title={sede.demo ? 'Cambiar operador' : 'Operador activo'}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-sm font-extrabold text-slate-950 shadow-inner">
              {iniciales}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="truncate text-sm font-bold text-white">{operador}</span>
                <KeyRound size={12} className="text-amber-400" />
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="truncate">{perfilActivo?.etiqueta || role.shortLabel}</span>
              </div>
              <div className="mt-0.5 truncate text-[10px] text-slate-400">
                Estación: {role.shortLabel}
              </div>
            </div>
          </button>

          {/* Menú multinivel con acordeón */}
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2.5 text-xs">
            <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Menú Principal ERP
            </div>
            {MENU_ERP.map((group) => {
              const Icon = group.icon
              const itemsPermitidos = group.items.filter((i) => !i.perm || can(i.perm))
              if (!itemsPermitidos.length) return null
              const isOpen = Boolean(openGroups[group.id])
              const groupActive = itemsPermitidos.some((i) => i.to === currentPath)

              return (
                <div key={group.id} className="rounded-md">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left font-semibold transition ${
                      groupActive ? 'bg-slate-800 text-amber-400' : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} className={groupActive ? 'text-amber-400' : 'text-slate-400'} />
                      <span>{group.label}</span>
                    </span>
                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>

                  {isOpen && (
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l border-slate-700 pl-2.5 py-1">
                      {itemsPermitidos.map((sub, idx) => {
                        const isSubActive = currentPath === sub.to
                        return (
                          <button
                            key={`${sub.to}-${idx}`}
                            type="button"
                            onClick={() => openModule(sub.to)}
                            className={`flex w-full items-center rounded px-2.5 py-1.5 text-left text-xs transition ${
                              isSubActive
                                ? 'bg-blue-700 font-bold text-white'
                                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                            }`}
                          >
                            • {sub.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          {/* Botón inferior naranja: "Registrar Soporte / Estado Estación" */}
          <div className="border-t border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span>Motor BD:</span>
              <span className="font-mono font-bold text-emerald-400">
                {sede.demo ? 'DEMO LOCAL' : 'FIRESTORE'}
              </span>
            </div>
            <button
              type="button"
              hidden={!can('auditoria')}
              onClick={() => openModule('/config')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-amber-500"
            >
              <Headset size={16} /> Configurar estación
            </button>
          </div>
        </aside>
      )}

      {/* CONTENEDOR DERECHO: NAVBAR BLANCO + BARRA MULTI-TABS + BREADCRUMBS + CONTENIDO */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* NAVBAR SUPERIOR (FONDO BLANCO) */}
        <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 shadow-2xs">
          {/* Izquierda: Toggle + Logo de La Lanchita */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              title="Mostrar/ocultar menú lateral"
            >
              <Menu size={18} />
            </button>
            <button type="button" onClick={salir} title="Salir y cambiar de sede" className="flex min-w-0 items-center gap-2 text-left">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-800 text-sm font-black text-white">
                LL
              </div>
              <div>
                <div className="text-sm font-black tracking-tight text-slate-900 leading-none">LA LANCHITA</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">
                  {sede.nombre} · {sede.demo ? 'DEMO LOCAL' : 'ERP'}
                  <div className="max-w-64 break-words text-slate-500 normal-case tracking-normal">{mostrarDato(sede.razonSocial, 'Razón social pendiente')} · RUC {mostrarDato(rucActual(), 'pendiente')}</div>
                </div>
              </div>
            </button>
          </div>

          {/* Centro: Input "🔍 Atajo de menú..." */}
          <div className="relative w-full max-w-xs 2xl:w-64">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              value={atajo}
              onChange={(e) => setAtajo(e.target.value)}
              placeholder="Buscar en el menú…"
              className="w-full rounded-full border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-9 text-xs outline-none focus:border-blue-600 focus:bg-white"
            />
            {sugerenciasAtajo.length > 0 && (
              <div className="absolute left-0 right-0 top-9 z-50 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {sugerenciasAtajo.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      navigate(s.to)
                      setAtajo('')
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-blue-50"
                  >
                    <span className="font-semibold text-slate-800">{s.label}</span>
                    <span className="text-[10px] uppercase text-slate-400">{s.group}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Derecha: Indicador de Sucursal, Usuario Interactivo y Badges con Contadores */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {puedeCambiarSede(perfilActivo) && (
              <select aria-label="Sede" value={sede.id} onChange={e => cambiarSede(e.target.value, perfilActivo)}
                className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs font-bold text-blue-900">
                {SEDES.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            )}
            <button type="button" onClick={salir} className="font-bold text-blue-700 hover:underline">{sede.demo ? 'Salir' : 'Cerrar sesión'}</button>
            {/* Badges con contadores */}
            <button
              type="button"
              onClick={() => navigate('/caja')}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
              hidden={!can('abrirMesas')}
              title="Comandas activas en salón"
            >
              <Receipt size={13} />
              <span>Comandas: {comandasActivas}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/mozo')}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
              hidden={!can('abrirMesas')}
              title="Mesas en Pre-cuenta"
            >
              <Bell size={13} />
              <span>Pre-cuentas: {pedidosPrecuenta}</span>
            </button>
            <button
              type="button"
              hidden={!can('facturar')}
              onClick={() => navigate('/cpe')}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-800 hover:bg-blue-100"
              title="Comprobantes por enviar a SUNAT"
            >
              <MessageSquare size={13} />
              <span>SUNAT: {pendientesSunat}</span>
            </button>

            <div className="h-4 w-px bg-slate-200" />

            {/* Estación Física */}
            <span
              className="inline-flex items-center gap-1 rounded bg-slate-100 px-2.5 py-1 font-semibold text-slate-700"
              title={`Estación Física: ${role.label}`}
            >
              <Building2 size={13} className="text-blue-700" />
              <span>🏢 {role.shortLabel}</span>
            </span>

            {/* Botón de Cambio Rápido de Operador */}
            <button
              type="button"
              onClick={abrirModalOperador}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-900 shadow-2xs transition hover:bg-emerald-100"
              disabled={!sede.demo}
            title={sede.demo ? 'Cambiar operador' : 'Operador activo'}
            >
              <User size={13} className="text-emerald-700" />
              <span>👤 {operador}</span>
              <span className="rounded bg-emerald-200/80 px-1.5 py-0.2 text-[10px] font-extrabold uppercase text-emerald-950">
                {perfilActivo?.rol || 'ADMIN'}
              </span>
              <ChevronDown size={12} />
            </button>
          </div>
        </header>

        {/* BARRA DE PESTAÑAS MÚLTIPLES (MULTI-TABS) + BREADCRUMBS CHEVRON */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-200/80 px-3 pt-1.5">
          {/* Pestañas estilo navegador */}
          <div className="flex flex-wrap items-center gap-1">
            {visibleTabs.map((t) => {
              const active = t.path === currentPath
              return (
                <div
                  key={t.path}
                  onClick={() => openModule(t.path)}
                  className={`group flex cursor-pointer items-center gap-2 rounded-t-lg border-t border-x px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-slate-300 bg-slate-100 text-blue-800 shadow-2xs'
                      : 'border-transparent bg-slate-300/60 text-slate-600 hover:bg-slate-300'
                  }`}
                >
                  {visibleTabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => closeTab(e, t.path)}
                      className="rounded p-0.5 text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                      title="Cerrar pestaña"
                    >
                      <X size={12} />
                    </button>
                  )}
                  <span>{t.title}</span>
                </div>
              )
            })}
          </div>

          {/* Breadcrumbs con diseño chevron/flechas: [Inicio] > [Ventas] > [Consola Caja] */}
          <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => navigate(can('abrirMesas') ? '/caja' : '/almacen')}
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 shadow-2xs hover:text-blue-700"
            >
              <Home size={11} /> Inicio
            </button>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="rounded bg-white px-2 py-0.5 shadow-2xs">{currentMeta.group}</span>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="rounded bg-blue-700 px-2 py-0.5 font-bold text-white shadow-2xs">
              {currentMeta.title}
            </span>
          </div>
        </div>

        {/* ÁREA DE CONTENIDO PRINCIPAL */}
        <main className="min-h-0 flex-1 overflow-auto">
          {anteriores.some(c => !mesas.some(m => m.cuentaAnterior === c.id)) && (
            <aside className="m-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <strong>Hay cuentas abiertas en el POS anterior de Nuevo Chimbote.</strong>
              <p>Termina de atenderlas allí para evitar cobros duplicados.</p>
              <ul>{anteriores.filter(c => !mesas.some(m => m.cuentaAnterior === c.id)).map(c => <li key={c.id}>{c.nombre} · {PEN(c.total)} · {c.responsable}</li>)}</ul>
            </aside>
          )}
          <Outlet />
        </main>
      </div>

      {/* MODAL DE CAMBIO RÁPIDO DE OPERADOR (SESIÓN INDEPENDIENTE DE LA ESTACIÓN FÍSICA) */}
      {modalOperador && (
        <Modal
          title="Cambio Rápido de Operador Activo"
          width="max-w-lg"
          onClose={() => setModalOperador(false)}
          footer={
            <>
              <button type="button" className="btn-secondary flex-1" onClick={() => setModalOperador(false)}>
                Cancelar
              </button>
              <button type="button" className="btn-primary flex-1" onClick={confirmarCambioOperador}>
                <UserCheck size={16} /> Activar Perfil ({perfilesDisponibles[perfilSeleccionado]?.nombre})
              </button>
            </>
          }
        >
          <form onSubmit={confirmarCambioOperador} className="space-y-4">
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
              <div className="font-bold">Estación Física Fija: {role.label}</div>
              <div className="mt-0.5 text-blue-700">
                El cambio rápido de perfil se aplica solo a esta demo.
              </div>
            </div>

            <div>
              <label className="label">Selecciona el perfil de operador</label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.values(perfilesDisponibles).map((p) => {
                  const sel = perfilSeleccionado === p.id
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => { setPerfilSeleccionado(p.id); setPin(''); setPinError('') }}
                      className={`flex flex-col rounded-xl border-2 p-3 text-left transition ${
                        sel
                          ? 'border-blue-600 bg-blue-50/60 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900">{p.nombre}</span>
                      </div>
                      <span className="mt-0.5 text-[11px] font-bold text-blue-700">{p.etiqueta}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <label className="label block">PIN de operador · Demo {pinDemo}
              <input type="password" inputMode="numeric" autoComplete="off" maxLength={4} className="input mt-1"
                value={pin} onChange={e => setPin(e.target.value)} />
            </label>
            {pinError && <p role="alert" className="text-sm text-rose-700">{pinError}</p>}
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-2.5 text-xs text-slate-600">
              <ShieldCheck size={16} className="shrink-0 text-emerald-600" />
              <span>
                {perfilesDisponibles[perfilSeleccionado]?.etiqueta}
              </span>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
