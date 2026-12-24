import { Lock } from 'lucide-react'
import { useStation } from '../context/StationContext'

/** Bloquea una vista si la estación actual no tiene el permiso indicado. */
export default function RequireCapability({ perm, children }) {
  const { can, role } = useStation()
  if (can(perm)) return children
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="card max-w-md text-center">
        <Lock className="mx-auto mb-3 text-slate-400" size={40} />
        <h2 className="text-lg font-semibold">Acceso restringido</h2>
        <p className="mt-1 text-sm text-slate-500">
          El perfil actual de <b>{role?.label}</b> no tiene habilitado este módulo.
        </p>
      </div>
    </div>
  )
}
