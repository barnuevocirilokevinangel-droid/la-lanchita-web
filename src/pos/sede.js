export const SEDES = [
  { id: 'centro', nombre: 'Chimbote Centro', ruc: import.meta.env?.VITE_CENTRO_RUC || 'Por configurar', proyecto: 'la-lanchita-centro', ambientes: 'Piso 1 y piso 2' },
  { id: 'nuevo-chimbote', nombre: 'Nuevo Chimbote', ruc: import.meta.env?.VITE_NUEVO_RUC || '20608945123', proyecto: 'lanchita-gestion', ambientes: 'Salón, terraza y karaoke' },
]

// El cambio de sede carga otro documento. Cada pestaña conserva su sede aunque
// se abra otra caja, incluso si hay una transacción o una impresión en curso.
export function resolverRuta(path) {
  const [, ruta, slug, modo] = path.split('/')
  const sede = ruta === 'pos' && SEDES.find(s => s.id === slug)
  if (!sede) return null
  const demo = modo === 'demo'
  return {
    ...sede,
    demo,
    base: '/pos/' + slug + (demo ? '/demo' : ''),
    prefijo: 'lanchita_' + slug.replace('-', '_') + (demo ? '_demo_' : '_'),
  }
}

export const sede = resolverRuta(globalThis.location?.pathname || '/')
export const esNuevo = sede?.id === 'nuevo-chimbote'

export const rucActual = () => globalThis.localStorage?.getItem(sede.prefijo + 'ruc') || sede.ruc

export function cambiarSede(id, operador) {
  if (!['ADMIN', 'GERENCIA'].includes(operador.rol) || !SEDES.some(s => s.id === id) || id === sede.id) return
  const destino = resolverRuta('/pos/' + id + (sede.demo ? '/demo' : ''))
  if (destino.demo) {
    const marco = operador.rol === 'GERENCIA'
    const perfil = id === 'centro' ? (marco ? 'marco' : 'cynthia') : (marco ? 'don_marco' : 'cynthia_admin')
    localStorage.setItem(destino.prefijo + 'user', perfil)
  }
  // La sesión operativa debe validarse en el proyecto Firebase de destino.
  window.location.assign(destino.base)
}
