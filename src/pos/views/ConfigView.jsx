import { useState } from 'react'
import { DatabaseZap, RotateCcw } from 'lucide-react'
import StationSetup from '../components/StationSetup'
import { resetLocalDb } from '../services/db'
import { completarFaltantes, iniciales } from '../services/seed'
import { sede, rucActual } from '../sede'

export default function ConfigView() {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function completar() {
    if (!confirm('¿Añadir registros iniciales que faltan en ' + sede.nombre + '? Se volverán a crear los elementos eliminados.')) return
    setBusy(true)
    try {
      const total = await completarFaltantes()
      setMsg('Registros añadidos en ' + sede.nombre + ' · ' + total)
    } catch (e) {
      setMsg(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 p-4">
      <form className="card mx-auto flex max-w-2xl flex-wrap items-end gap-3 p-5" onSubmit={e => {
        e.preventDefault()
        localStorage.setItem(sede.prefijo + 'ruc', e.currentTarget.elements.ruc.value)
        window.location.reload()
      }}>
        <label className="label flex-1">RUC de {sede.nombre} en esta estación
          <input name="ruc" className="input mt-1" defaultValue={rucActual() === 'Por configurar' ? '' : rucActual()}
            placeholder="11 dígitos" required pattern="[0-9]{11}" inputMode="numeric" maxLength={11} />
        </label>
        <button className="btn-primary">Guardar RUC</button>
      </form>
      <StationSetup onSaved={() => setMsg('Estación actualizada.')} />
      <section className="card mx-auto max-w-2xl space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold">Catálogo inicial de {sede.nombre}</h2>
        <p className="text-sm text-slate-600">
          Incluye {iniciales.productos.length} productos, insumos, personal y mesas.
          Se respetan los precios, saldos y comandas que ya existen.
        </p>
        {msg && <p role="status">{msg}</p>}
        {sede.demo ? (
          <button className="btn-secondary" onClick={() => {
            if (!confirm('¿Borrar las pruebas locales de ' + sede.nombre + '?')) return
            resetLocalDb()
            window.location.reload()
          }}>
            <RotateCcw size={16} /> Reiniciar demo de esta sede
          </button>
        ) : (
          <button className="btn-primary" disabled={busy} onClick={completar}>
            <DatabaseZap size={16} /> {busy ? 'Guardando…' : 'Añadir registros faltantes en Firestore'}
          </button>
        )}
      </section>
    </div>
  )
}
