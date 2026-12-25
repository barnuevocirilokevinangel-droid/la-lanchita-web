import { initializeApp } from 'firebase/app'
import { getFirestore, doc, onSnapshot } from 'firebase/firestore'
import { SEDES } from './config/sedes.ts'
import { cartaBase, leerCarta } from './carta.js'
import { resolverRuta } from './pos/sede.js'

const conexiones = new Map()
function basePublica(local) {
  if (conexiones.has(local.id)) return conexiones.get(local.id)
  const config = local.id === 'centro' ? {
    projectId: import.meta.env.VITE_CENTRO_PROJECT_ID,
    apiKey: import.meta.env.VITE_CENTRO_API_KEY,
    appId: import.meta.env.VITE_CENTRO_APP_ID,
  } : {
    projectId: import.meta.env.VITE_NUEVO_PROJECT_ID,
    apiKey: import.meta.env.VITE_NUEVO_API_KEY,
    appId: import.meta.env.VITE_NUEVO_APP_ID,
  }
  if (!config.apiKey || !config.appId || config.projectId !== local.proyecto) return null
  const db = getFirestore(initializeApp(config, 'web-' + local.id))
  conexiones.set(local.id, db)
  return db
}

export function subscribeHeroPrincipal(onData) {
  const db = basePublica(SEDES.find(s => s.id === 'nuevo-chimbote'))
  if (!db) return
  return onSnapshot(doc(db,'configuracion_web','hero_principal'), snap => {
    const data = snap.data()
    onData(typeof data?.titulo === 'string' && typeof data?.subtitulo === 'string' ? data : null)
  }, () => onData(null))
}

export function observarCarta(local, cb) {
  const aplicar = datos => cb(leerCarta(datos, local.id) ?? cartaBase(local.id))
  // La vista de prueba se abre explícitamente desde Maestros. Nunca altera la web pública.
  if (new URLSearchParams(location.search).get('demo') === '1') {
    const key = resolverRuta('/pos/' + local.id + '/demo').prefijo + 'localdb'
    const leer = () => {
      try { aplicar(JSON.parse(localStorage.getItem(key))?.configuracion_web?.carta_publica) }
      catch { aplicar(null) }
    }
    const actualizar = e => { if (!e.key || e.key === key) leer() }
    leer()
    window.addEventListener('storage', actualizar)
    return () => window.removeEventListener('storage', actualizar)
  }
  const db = basePublica(local)
  if (!db) return
  return onSnapshot(doc(db,'configuracion_web','carta_publica'), snap => aplicar(snap.data()), () => {
    // Si se pierde el permiso después de recibir la carta, no reactivar platos agotados.
    cb([])
  })
}
