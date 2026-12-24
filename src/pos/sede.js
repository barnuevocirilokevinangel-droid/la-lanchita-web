export const SEDES = [
  { id: 'centro', nombre: 'Centro', proyecto: 'la-lanchita-centro', ambientes: 'Piso 1 y piso 2' },
  { id: 'nuevo-chimbote', nombre: 'Nuevo Chimbote', proyecto: 'lanchita-gestion', ambientes: 'Salón, terraza y karaoke' },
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
