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
      <section className="card mx-auto max-w-2xl space-y-1 wrap-anywhere p-5 text-sm">
        <h2 className="font-semibold">{sede.nombre} · {sede.razonSocial}</h2>
        <p>RUC {rucActual()}</p>
        <p>{sede.direccion}</p>
        <p>{sede.horario} {sede.horarioKaraoke}</p>
        <p>WhatsApp {sede.whatsapp}</p>
      </section>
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
