import { useState } from 'react'
import { MonitorSmartphone, Printer, Store } from 'lucide-react'
import { useStation } from '../context/StationContext'
import { ROLES } from '../services/catalogos'
import { sede } from '../sede'

/** Configuración inicial / edición del rol físico del dispositivo. */
export default function StationSetup({ onSaved }) {
  const { config, setStation } = useStation()
  const [form, setForm] = useState({
    rol: config?.rol || 'CAJA_P1',
    nombreDispositivo: config?.nombreDispositivo || '',
    impresoraRedIp: config?.impresoraRedIp || '192.168.1.120',
  })

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const valid = form.rol

  const save = (e) => {
    e.preventDefault()
    if (!valid) return
    setStation({ ...form, nombreDispositivo: form.nombreDispositivo || ROLES[form.rol].label })
    onSaved?.()
  }

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <form onSubmit={save} className="card w-full max-w-2xl space-y-5 p-6">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-brand-900">
            <MonitorSmartphone /> Estación de {sede.nombre}
          </h1>
          <p className="text-sm text-slate-500">
            Define el rol físico de este dispositivo. Se guarda localmente y controla permisos e impresión.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {Object.values(ROLES).map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => setForm((f) => ({ ...f, rol: r.id }))}
              className={`rounded-xl border-2 p-4 text-left transition ${
                form.rol === r.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <Store size={18} /> {r.label}
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <Printer size={14} /> {r.impresora.label}
              </div>
              <ul className="mt-2 list-inside list-disc text-xs text-slate-600">
                {r.permisos.cobrar ? (
                  <>
                    <li>Cobro final, facturación SUNAT y gaveta</li>
                    <li>Caja chica, almacén y cierre</li>
                  </>
                ) : (
                  <>
                    <li>Abrir mesas y tomar pedidos</li>
                    <li>Solo imprime pre-cuentas</li>
                  </>
                )}
              </ul>
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Nombre del dispositivo</label>
            <input className="input" value={form.nombreDispositivo} onChange={set('nombreDispositivo')} placeholder="Ej. PC Caja / Tablet" />
          </div>
          {form.rol === 'PEDIDOS_P2' && (
            <div className="sm:col-span-2">
              <label className="label">IP impresora de red (router)</label>
              <input className="input" value={form.impresoraRedIp} onChange={set('impresoraRedIp')} />
              <p className="mt-1 text-xs text-slate-500">
                Configura esta impresora como predeterminada del sistema operativo en este dispositivo.
              </p>
            </div>
          )}
        </div>

        <button className="btn-primary w-full" disabled={!valid}>
          Guardar configuración
        </button>
      </form>
    </div>
  )
}
