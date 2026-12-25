import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useStation } from './context/StationContext'
import Layout from './components/Layout'
import RequireCapability from './components/RequireCapability'
import { sede, esNuevo } from './sede'
import ConsolaCajaView from './views/ConsolaCajaView'
import ConsolaMozoView from './views/ConsolaMozoView'
import HistorialVentasView from './views/HistorialVentasView'
import AlmacenView from './views/AlmacenView'
import AuditoriaView from './views/AuditoriaView'
import GastosView from './views/GastosView'
import CierreCajaView from './views/CierreCajaView'
import ConfigView from './views/ConfigView'
import { CPESunatView, MaestrosCatalogoView, PlatosMasVendidosView } from './views/ModulosERPView'
import { iniciarDemo } from './services/seed'

const OperacionesView = lazy(() => import('./marina/OperacionesView'))
const operaciones = [
  ['flujo','gastos'], ['arqueos','cierre'],
  ...(esNuevo ? [['produccion','almacen'],['insumos','almacen'],['carta','almacen'],['kardex','almacen']] : []),
]

export default function App() {
  const { salir, operadorId, rol, can } = useStation()
  const [ready, setReady] = useState(!sede.demo)
  const [error, setError] = useState('')

  useEffect(() => {
    const fallo = e => setError(e.detail)
    window.addEventListener('pos-error', fallo)
    if (sede.demo) iniciarDemo().then(() => setReady(true)).catch(e => setError(e.message))
    return () => window.removeEventListener('pos-error', fallo)
  }, [])

  if (error) {
    return (
      <div className="card mx-auto mt-12 max-w-lg space-y-3 p-6">
        <h2 className="text-lg font-bold">No se pudo cargar {sede.nombre}</h2>
        <p role="alert" className="break-words text-rose-800">{error}</p>
        <button className="btn-secondary" onClick={salir}>Salir y cambiar de sede</button>
      </div>
    )
  }
  if (!ready) return <p className="p-6">Cargando {sede.nombre}…</p>

  const defaultRoute = !can('abrirMesas') ? '/almacen' : rol === 'PEDIDOS_P2' ? '/mozo' : '/caja'

  return (
    <Routes>
      <Route element={<Layout key={operadorId + '-' + rol} />}>
        <Route index element={<Navigate to={defaultRoute} replace />} />
        {operaciones.map(([modulo, permiso]) => (
          <Route key={modulo} path={modulo} element={<RequireCapability perm={permiso}>
            <Suspense fallback={<p className="p-4">Cargando…</p>}>
              <OperacionesView key={modulo} modulo={modulo} />
            </Suspense>
          </RequireCapability>} />
        ))}
        <Route path="gestion" element={<Navigate to="/caja" replace />} />
        <Route path="caja" element={<RequireCapability perm="abrirMesas"><ConsolaCajaView /></RequireCapability>} />
        <Route path="pos" element={<RequireCapability perm="abrirMesas"><ConsolaCajaView /></RequireCapability>} />
        <Route path="mozo" element={<RequireCapability perm="abrirMesas"><ConsolaMozoView /></RequireCapability>} />
        <Route path="historial" element={<RequireCapability perm="historial"><HistorialVentasView /></RequireCapability>} />
        <Route path="almacen" element={<RequireCapability perm="almacen"><AlmacenView /></RequireCapability>} />
        <Route path="gastos" element={<RequireCapability perm="gastos"><GastosView /></RequireCapability>} />
        <Route path="cierre" element={<RequireCapability perm="cierre"><CierreCajaView /></RequireCapability>} />
        <Route path="auditoria" element={<RequireCapability perm="auditoria"><AuditoriaView /></RequireCapability>} />
        <Route path="cpe" element={<RequireCapability perm="facturar"><CPESunatView /></RequireCapability>} />
        <Route path="reportes-platos" element={<RequireCapability perm="verTotalesCaja"><PlatosMasVendidosView /></RequireCapability>} />
        <Route path="maestros" element={<MaestrosCatalogoView />} />
        <Route path="config" element={<RequireCapability perm="auditoria"><ConfigView /></RequireCapability>} />
        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Route>
    </Routes>
  )
}
