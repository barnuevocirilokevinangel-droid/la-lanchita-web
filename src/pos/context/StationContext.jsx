/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { PERFILES_OPERADOR, ROLES } from '../services/catalogos'
import { sede } from '../sede'

const STATION_STORAGE_KEY = sede.prefijo + 'station'
const OPERADOR_STORAGE_KEY = sede.prefijo + 'user'
const StationContext = createContext(null)

function readStation() {
  try {
    const config = JSON.parse(localStorage.getItem(STATION_STORAGE_KEY))
    if (config && Object.hasOwn(ROLES, config.rol)) return config
  } catch { /* Configuración local inválida */ }
  return {
    rol: 'CAJA_P1',
    nombreDispositivo: ROLES.CAJA_P1.label,
    impresoraRedIp: '192.168.1.120',
  }
}

export function StationProvider({ children, perfil, salir }) {
  const [config, setStation] = useState(readStation)
  const [seleccion, setSeleccion] = useState(() => {
    const id = localStorage.getItem(OPERADOR_STORAGE_KEY)
    return Object.hasOwn(PERFILES_OPERADOR, id) ? id : (sede.id === 'centro' ? 'marco' : 'don_marco')
  })
  const operadorId = sede.demo ? seleccion : perfil
  const perfilActivo = PERFILES_OPERADOR[operadorId]

  useEffect(() => {
    localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(config))
    document.body.dataset.station = config.rol
  }, [config])

  const cambiarOperador = useCallback(id => {
    if (!sede.demo || !Object.hasOwn(PERFILES_OPERADOR, id)) throw new Error('Perfil no autorizado')
    localStorage.setItem(OPERADOR_STORAGE_KEY, id)
    setSeleccion(id)
    return PERFILES_OPERADOR[id]
  }, [])

  const value = useMemo(() => {
    const station = ROLES[config.rol]
    const permisos = Object.fromEntries(Object.entries(perfilActivo.permisos).map(([k, v]) =>
      [k, Boolean(v && (station.permisosEstacion[k] ?? true))]))
    const operador = perfilActivo.nombre
    return {
      config, role: { ...station, permisos }, rol: config.rol, perfilActivo,
      perfilesDisponibles: PERFILES_OPERADOR, operadorId, operador,
      auditActor: { usuarioId: operadorId, usuarioNombre: operador, rolPerfil: perfilActivo.rol, estacionId: config.rol },
      can: permiso => Boolean(permisos[permiso]),
      canPrint: tipo => station.ticketsPermitidos.includes(tipo),
      setStation, cambiarOperador, salir,
    }
  }, [config, perfilActivo, operadorId, cambiarOperador, salir])
  return <StationContext.Provider value={value}>{children}</StationContext.Provider>
}

export function useStation() {
  return useContext(StationContext)
}
