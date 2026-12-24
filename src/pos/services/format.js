export const PEN = (n) => `S/ ${Number(n || 0).toFixed(2)}`

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
export const round3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000

/** Fecha local (Lima) en formato YYYY-MM-DD: clave de consulta diaria. */
const lima = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' })
export const hoyISO = (d = new Date()) => lima.format(d)

export const ahoraISO = () => new Date().toISOString()

export const horaCorta = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' }) : '--:--'

export const fechaLarga = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T12:00:00`).toLocaleDateString('es-PE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

export const byCreatedAt = (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')
