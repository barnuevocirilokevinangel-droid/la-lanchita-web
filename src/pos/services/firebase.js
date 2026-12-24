import { initializeApp } from 'firebase/app'
import { initializeFirestore } from 'firebase/firestore'
import { browserSessionPersistence, initializeAuth } from 'firebase/auth'
import { sede, esNuevo } from '../sede.js'

const firebaseConfig = esNuevo ? {
  apiKey: import.meta.env?.VITE_NUEVO_API_KEY,
  authDomain: import.meta.env?.VITE_NUEVO_AUTH_DOMAIN,
  projectId: import.meta.env?.VITE_NUEVO_PROJECT_ID,
  appId: import.meta.env?.VITE_NUEVO_APP_ID,
  storageBucket: import.meta.env?.VITE_NUEVO_STORAGE_BUCKET,
  messagingSenderId: import.meta.env?.VITE_NUEVO_MESSAGING_SENDER_ID,
} : {
  apiKey: import.meta.env?.VITE_CENTRO_API_KEY,
  authDomain: import.meta.env?.VITE_CENTRO_AUTH_DOMAIN,
  projectId: import.meta.env?.VITE_CENTRO_PROJECT_ID,
  appId: import.meta.env?.VITE_CENTRO_APP_ID,
  storageBucket: import.meta.env?.VITE_CENTRO_STORAGE_BUCKET,
  messagingSenderId: import.meta.env?.VITE_CENTRO_MESSAGING_SENDER_ID,
  measurementId: import.meta.env?.VITE_CENTRO_MEASUREMENT_ID,
}

// Una configuración incompleta o cruzada nunca activa otra base ni la demo.
export const isFirebaseEnabled = Boolean(
  sede && !sede.demo && firebaseConfig.apiKey && firebaseConfig.appId &&
  firebaseConfig.projectId === sede.proyecto && firebaseConfig.authDomain === sede.proyecto + '.firebaseapp.com',
)
const app = isFirebaseEnabled ? initializeApp(firebaseConfig, 'pos-' + sede.id) : null
export const auth = app && initializeAuth(app, { persistence: browserSessionPersistence })
export const db = app && initializeFirestore(app, { ignoreUndefinedProperties: true })
