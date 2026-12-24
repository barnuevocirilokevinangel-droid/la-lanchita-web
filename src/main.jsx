import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'

const esPOS = /^\/pos(?:\/|$)/.test(location.pathname)
const App = esPOS
  ? lazy(() => import('./pos/Entrada.jsx'))
  : lazy(() => import('./LaLanchita.jsx'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<p role="status">Cargando La Lanchita…</p>}>
      <App />
    </Suspense>
  </StrictMode>,
)
