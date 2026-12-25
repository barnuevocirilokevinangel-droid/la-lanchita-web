import { sede, esNuevo } from '../sede.js'
import { registroNuevo } from '../data/adaptarNuevo.js'
import {
  addDoc,
  and,
  or,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp as fbServerTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { db, isFirebaseEnabled } from './firebase.js'
import { ahoraISO, hoyISO } from './format.js'

/** Retorna serverTimestamp() real de Firestore o ISO string en modo local. */
export const serverTimestamp = () =>
  isFirebaseEnabled ? fbServerTimestamp() : new Date().toISOString()

/**
 * Construye los campos obligatorios de auditoría para cada acción en la BD:
 * `{ usuarioId, usuarioNombre, estacionId, timestamp: serverTimestamp(), createdAt, fecha }`
 */
export function buildAuditMeta(actor = {}) {
  const now = ahoraISO()
  return {
    sede: sede.id,
    usuarioId: actor.usuarioId || actor.operadorId || 'sin_operador',
    usuarioNombre: actor.usuarioNombre || actor.operador || 'Sin operador',
    usuario: actor.usuarioNombre || actor.operador || 'Sin operador',
    estacionId: actor.estacionId || actor.estacion || 'CAJA_P1',
    estacion: actor.estacionId || actor.estacion || 'CAJA_P1',
    timestamp: serverTimestamp(),
    createdAt: now,
    fecha: hoyISO(),
  }
}

// Los documentos históricos anteriores a la unificación no tienen campo sede.
const esDeAqui = data => data.sede == null || data.sede === sede.id
const comprobar = data => {
  if (!esDeAqui(data)) throw new Error('Registro de otra sede. Operación cancelada.')
  return data
}
const strip = (data) => {
  const clean = { ...comprobar(data), sede: sede.id }
  delete clean.id
  return clean
}

/* ----------------------------- Local adapter ----------------------------- */
const LS_KEY = sede.prefijo + 'localdb'
const EVT = sede.prefijo + 'db-change'

const load = () => {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    throw new Error('No se pudo leer la prueba guardada en este navegador.')
  }
}
const persist = (data) => {
  localStorage.setItem(LS_KEY, JSON.stringify(data))
  window.dispatchEvent(new Event(EVT))
}
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const matches = (data, filters = []) =>
  filters.every(([f, op, v]) => {
    const x = data[f]
    switch (op) {
      case '==': return x === v
      case '!=': return x !== v
      case '>=': return x >= v
      case '<=': return x <= v
      case '>': return x > v
      case '<': return x < v
      case 'in': return v.includes(x)
      default: throw new Error(`Operador no soportado: ${op}`)
    }
  })

const writeInto = (all, col, id, data, merge) => {
  all[col] = all[col] || {}
  all[col][id] = merge ? { ...(all[col][id] || {}), ...strip(data) } : strip(data)
}

let pendientes = Promise.resolve()
const localStore = {
  async get(col, id) {
    const d = load()[col]?.[id]
    return d ? { id, ...comprobar(d) } : null
  },
  async list(col, filters = []) {
    return Object.entries(load()[col] || {})
      .map(([id, d]) => ({ id, ...d }))
      .filter((d) => esDeAqui(d) && matches(d, filters))
  },
  async create(col, data) {
    return localStore.atomic(tx => tx.create(col,data))
  },
  async set(col, id, data, options) {
    return localStore.atomic(tx => tx.set(col,id,data,options))
  },
  subscribe(col, filters, cb) {
    let activa = true
    const run = () => localStore.list(col, filters).then(rows => activa && cb(rows))
    const onStorage = (e) => (!e.key || e.key === LS_KEY) && run()
    run()
    window.addEventListener(EVT, run)
    window.addEventListener('storage', onStorage)
    return () => {
      activa = false
      window.removeEventListener(EVT, run)
      window.removeEventListener('storage', onStorage)
    }
  },
  atomic(fn) {
    const ejecutar = () => localStore.transaccion(fn)
    if (globalThis.navigator?.locks) return navigator.locks.request(LS_KEY, ejecutar)
    const resultado = pendientes.then(ejecutar)
    pendientes = resultado.catch(() => {})
    return resultado
  },
  async transaccion(fn) {
    const all = load()
    const tx = {
      get: async (col, id) => {
        const d = all[col]?.[id]
        return d ? { id, ...structuredClone(comprobar(d)) } : null
      },
      set: (col, id, data, { merge = false } = {}) => writeInto(all, col, id, data, merge),
      create: (col, data) => {
        const id = genId()
        writeInto(all, col, id, data, false)
        return id
      },
    }
    const result = await fn(tx)
    persist(all)
    return result
  },
}

/* --------------------------- Firestore adapter --------------------------- */
// Las operaciones anteriores de Nuevo Chimbote usan Timestamp y las nuevas
// usan YYYY-MM-DD. Consultar los dos formatos sin descargar todo el historial.
function buildQuery(col, filters = []) {
  return query(collection(db, col), ...filters.map(([field, op, value]) => {
    const filtro = where(field, op, value)
    if (!esNuevo || field !== 'fecha' || op !== '==' || !value) return filtro
    const inicio = new Date(value + 'T00:00:00-05:00')
    const fin = new Date(inicio.getTime() + 86400000)
    return or(filtro, and(where(field, '>=', inicio), where(field, '<', fin)))
  }))
}

const normalizeSnap = (d) => {
  const datos = comprobar(d.data())
  const raw = esNuevo ? registroNuevo(datos) : datos
  // Si `timestamp` es un Firestore Timestamp con `.toDate()`, exponer ISO en `timestampISO`
  const tsIso =
    raw.timestamp && typeof raw.timestamp?.toDate === 'function'
      ? raw.timestamp.toDate().toISOString()
      : typeof raw.timestamp === 'string'
        ? raw.timestamp
        : raw.createdAt || null
  return {
    ...raw,
    id: d.id,
    timestampISO: tsIso,
    createdAt: raw.createdAt || tsIso,
  }
}

const firestoreStore = {
  async get(col, id) {
    const s = await getDoc(doc(db, col, id))
    return s.exists() ? normalizeSnap(s) : null
  },
  async list(col, filters = []) {
    const s = await getDocs(buildQuery(col, filters))
    return s.docs.filter(d => esDeAqui(d.data())).map(normalizeSnap)
  },
  async create(col, data) {
    const ref = await addDoc(collection(db, col), strip(data))
    return ref.id
  },
  async set(col, id, data, { merge = false } = {}) {
    await setDoc(doc(db, col, id), strip(data), { merge })
  },
  subscribe(col, filters, cb, onError) {
    return onSnapshot(
      buildQuery(col, filters),
      (s) => cb(s.docs.filter(d => esDeAqui(d.data())).map(normalizeSnap)),
      onError ?? (err => window.dispatchEvent(new CustomEvent('pos-error', { detail: col + ' · ' + err.message }))),
    )
  },
  async atomic(fn) {
    return runTransaction(db, async (t) => {
      const tx = {
        get: async (col, id) => {
          const s = await t.get(doc(db, col, id))
          return s.exists() ? normalizeSnap(s) : null
        },
        set: (col, id, data, { merge = false } = {}) => {
          t.set(doc(db, col, id), strip(data), { merge })
        },
        create: (col, data) => {
          const ref = doc(collection(db, col))
          t.set(ref, strip(data))
          return ref.id
        },
      }
      return fn(tx)
    })
  },
}

export const store = sede.demo ? localStore : firestoreStore

export const resetLocalDb = () => {
  localStorage.removeItem(LS_KEY)
  window.dispatchEvent(new Event(EVT))
}
