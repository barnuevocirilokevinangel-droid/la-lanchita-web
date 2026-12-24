import { lazy } from 'react'
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react'
import { SEDES, sede } from './sede'
import './index.css'

const Terminal = lazy(() => import('./Terminal.jsx'))
document.title = 'La Lanchita · ' + (sede?.nombre ?? 'Seleccionar sede') + ' · POS'

export default function Entrada() {
  if (sede) return <Terminal />
  return (
    <main className="flex min-h-full items-center justify-center bg-slate-100 px-5 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-7 flex items-center gap-4">
          <img src="/logo-lanchita.png" alt="" width="72" height="72" />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-800">La Lanchita · POS / ERP</p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Selecciona tu sede</h1>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {SEDES.map(s => (
            <section key={s.id} className="card flex flex-col p-6">
              <MapPin className="mb-5 text-blue-700" />
              <h2 className="text-xl font-bold">{s.nombre}</h2>
              <p className="mb-6 mt-1 text-sm text-slate-500">{s.ambientes}</p>
              <a className="btn mt-auto justify-between bg-blue-800 text-white hover:bg-blue-900" href={'/pos/' + s.id}>
                Iniciar sesión <ArrowRight size={17} />
              </a>
              <a className="btn mt-3 justify-center bg-amber-400 text-slate-900 hover:bg-amber-300" href={'/pos/' + s.id + '/demo'}>
                Abrir demo con Don Marco
              </a>
            </section>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">La demo guarda las pruebas en este navegador. No registra ventas reales.</p>
        <a href="/" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:underline">
          <ArrowLeft size={16} /> Volver a la web
        </a>
      </div>
    </main>
  )
}
