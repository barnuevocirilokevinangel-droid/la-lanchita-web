import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { doc, getDocFromServer } from 'firebase/firestore'
import { auth, db } from './services/firebase'
import { PERFILES_OPERADOR } from './services/catalogos'
import { StationProvider } from './context/StationContext'
import { sede } from './sede'
import App from './App'

function Acceso({ children }) {
  return (
    <main className="flex min-h-full items-center justify-center p-4">
      <section className="card w-full max-w-sm space-y-5 p-6">
        <img src="/logo-lanchita.png" alt="La Lanchita" width="68" />
        <h1 className="text-2xl font-bold text-slate-900">{sede.nombre}</h1>
        {children}
        <a className="block text-sm font-semibold text-blue-800 hover:underline" href="/pos">← Cambiar de sede</a>
      </section>
    </main>
  )
}

export default function Terminal() {
  const [perfil, setPerfil] = useState(null)
  const [bloqueado, setBloqueado] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(Boolean(auth))

  useEffect(() => {
    // Evitar reabrir una sesión anterior desde la caché de navegación.
    const revalidar = e => { if (e.persisted) window.location.reload() }
    window.addEventListener('pageshow', revalidar)
    return () => window.removeEventListener('pageshow', revalidar)
  }, [])

  useEffect(() => {
    if (!auth) return
    let version = 0
    const unsubscribe = onAuthStateChanged(auth, async user => {
      const actual = ++version
      setPerfil(null)
      setBloqueado(null)
      if (!user) return setBusy(false)
      try {
        const snap = await getDocFromServer(doc(db, 'pos_operadores', user.uid))
        if (actual !== version) return
        const datos = snap.data()
        if (datos?.activo !== true || (datos.sede && datos.sede !== sede.id) || !Object.hasOwn(PERFILES_OPERADOR, datos.perfil)) {
          throw new Error('Perfil no habilitado')
        }
        // El PIN de turno solo desbloquea al usuario ya autenticado en esta sede.
        if (datos.pinTurno) setBloqueado({perfil:datos.perfil,pin:String(datos.pinTurno)})
        else setPerfil(datos.perfil)
      } catch {
        if (actual !== version) return
        setError('No se pudo verificar el perfil de esta sede. Revisa tu acceso y conexión.')
        await signOut(auth)
      } finally {
        if (actual === version) setBusy(false)
      }
    })
    return () => { version++; unsubscribe() }
  }, [])

  async function entrar(event) {
    event.preventDefault()
    const datos = new FormData(event.currentTarget)
    setError('')
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, datos.get('email').trim(), datos.get('password'))
    } catch {
      setError('No se pudo iniciar sesión. Verifica la sede y tus credenciales.')
      setBusy(false)
    }
  }

  if (bloqueado) {
    return <Acceso>
      <form className="space-y-4" onSubmit={event => {
        event.preventDefault()
        if (event.currentTarget.elements.pin.value !== bloqueado.pin) return setError('PIN incorrecto')
        setPerfil(bloqueado.perfil)
        setBloqueado(null)
        setError('')
      }}>
        <label className="block text-sm">PIN de turno · {PERFILES_OPERADOR[bloqueado.perfil].nombre}
          <input required autoComplete="off" name="pin" type="password" inputMode="numeric" className="input mt-1"/>
        </label>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <button className="btn-primary w-full">Abrir turno</button>
        <button className="btn-secondary w-full" type="button" onClick={() => signOut(auth)}>Cambiar de operador</button>
      </form>
    </Acceso>
  }
  if (!sede.demo && !perfil) {
    return (
      <Acceso>
        {!auth ? (
          <>
            <p>Falta configurar la conexión de esta sede para registrar operaciones reales.</p>
            <a className="btn-primary w-full" href={sede.base + '/demo'}>Probar en modo local</a>
          </>
        ) : (
          <form className="space-y-4" onSubmit={entrar}>
            <label className="block text-sm">Correo del operador
              <input className="input mt-1" required name="email" type="email" autoComplete="username" />
            </label>
            <label className="block text-sm">Contraseña
              <input className="input mt-1" required name="password" type="password" autoComplete="current-password" />
            </label>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button disabled={busy} className="btn-primary w-full">{busy ? 'Verificando…' : 'Entrar al POS'}</button>
          </form>
        )}
      </Acceso>
    )
  }

  return (
    <BrowserRouter basename={sede.base}>
      <StationProvider perfil={perfil} salir={async () => {
        if (auth) await signOut(auth)
        window.location.replace('/pos')
      }}>
        <App />
      </StationProvider>
    </BrowserRouter>
  )
}
