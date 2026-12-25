import { SEDES } from '../config/sedes.ts'
export { SEDES }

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

export const rucActual = () => sede.ruc

export const puedeCambiarSede = perfil =>
  perfil?.rol === 'GERENCIA' && perfil.id === (esNuevo ? 'don_marco' : 'marco')

export function cambiarSede(id, operador) {
  if (!puedeCambiarSede(operador) || !SEDES.some(s => s.id === id) || id === sede.id) return
  const destino = resolverRuta('/pos/' + id + (sede.demo ? '/demo' : ''))
  if (destino.demo) {
    const perfil = id === 'centro' ? 'marco' : 'don_marco'
    localStorage.setItem(destino.prefijo + 'user', perfil)
  }
  // La sesión operativa debe validarse en el proyecto Firebase de destino.
  window.location.replace(destino.base)
}
