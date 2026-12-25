import { pagos as equivalencias } from '../data/adaptarNuevo'
import { useEffect, useRef, useState } from 'react'
import { Banknote, CreditCard, Loader2, Smartphone, UserCheck } from 'lucide-react'
import Modal from './Modal'
import { useStation } from '../context/StationContext'
import { METODOS_PAGO } from '../services/catalogos'
import { PEN, round2 } from '../services/format'
import { listarPersonal, registrarVenta, totalComanda } from '../services/ventas'
import { abrirGaveta } from '../services/hardware'

const ICONS = { EFECTIVO: Banknote, VISA: CreditCard, YAPE: Smartphone, PLIN: Smartphone, CONSUMO_PERSONAL: UserCheck }

/** Cobro final blindado con bloqueo de concurrencia contra doble clic. */
export default function CobroModal({ mesa, onClose, onPaid }) {
  const { rol, operador, operadorId, can } = useStation()
  const [original] = useState(mesa.comanda)
  const total = totalComanda(original?.items)
  const parcial = original?.split
  const [dividir, setDividir] = useState(Boolean(parcial?.pagos?.length))
  const [personas, setPersonas] = useState(parcial?.n || 2)
  const [medios, setMedios] = useState({})
  const parte = Math.floor(Math.round(total * 100) / personas) / 100
  const pagos = Array.from({length: personas}, (_,i) => {
    const pagado = parcial?.pagos?.find((p,j)=>(p.idx ?? (p.persona ? p.persona - 1 : j)) === i)
    return {persona:i+1, metodo:equivalencias[pagado?.metodo] || pagado?.metodo || medios[i] || 'EFECTIVO',
      monto:pagado?.monto ?? (i === personas-1 ? round2(total - parte*(personas-1)) : parte)}
  })
  const [metodo, setMetodo] = useState('EFECTIVO')
  const [trabajador, setTrabajador] = useState('')
  const [personal, setPersonal] = useState([])
  const [tipoComp, setTipoComp] = useState('TICKET')
  const [clienteDoc, setClienteDoc] = useState('')
  const [clienteNombre, setClienteNombre] = useState('')
  const [recibido, setRecibido] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const lockRef = useRef(false)

  useEffect(() => {
    if (metodo === 'CONSUMO_PERSONAL') listarPersonal().then(setPersonal).catch(e => setError(e.message))
  }, [metodo])

  const esConsumo = !dividir && metodo === 'CONSUMO_PERSONAL'
  const vuelto = round2((Number(recibido) || total) - total)

  const validar = () => {
    if (!can('cobrar')) return 'Tu perfil actual no tiene permisos para ejecutar cobros.'
    if (esConsumo && !trabajador) return 'Selecciona qué trabajador realizó el consumo (Cocinero, Mozo, Don Marco, Cynthia…).'
    if (!esConsumo && tipoComp === 'FACTURA' && !/^\d{11}$/.test(clienteDoc)) return 'La factura requiere RUC de 11 dígitos.'
    if (!esConsumo && tipoComp === 'FACTURA' && !clienteNombre.trim()) return 'La factura requiere razón social.'
    if (!esConsumo && tipoComp === 'BOLETA' && clienteDoc && !/^\d{8}$/.test(clienteDoc)) return 'DNI inválido (8 dígitos).'
    if (!dividir && metodo === 'EFECTIVO' && recibido && Number(recibido) < total) return 'El monto recibido es menor al total.'
    return ''
  }

  const confirmar = async () => {
    if (lockRef.current || saving) return
    const msg = validar()
    if (msg) return setError(msg)

    lockRef.current = true
    setSaving(true)
    setError('')
    try {
      const venta = await registrarVenta({
        mesaId: mesa.id,
        comandaEsperada: original,
        metodoPago: dividir ? 'MIXTO' : metodo,
        pagos: dividir ? pagos : undefined,
        trabajador: esConsumo ? trabajador : null,
        comprobante: esConsumo
          ? null
          : { tipo: tipoComp, clienteDoc: clienteDoc || null, clienteNombre: clienteNombre || null },
        montoRecibido: dividir ? null : Number(recibido) || total,
        operador,
        operadorId,
        estacion: rol,
      })
      if (dividir ? pagos.some(p=>p.metodo === 'EFECTIVO') : metodo === 'EFECTIVO') await abrirGaveta(rol)
      onPaid(venta)
    } catch (e) {
      setError(e.message)
      lockRef.current = false
      setSaving(false)
    }
  }

  return (
    <Modal
      title={`Liquidar ${mesa.nombreMesa || `Mesa ${mesa.numero}`} · Piso ${mesa.piso}`}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <button className="btn-secondary flex-1" disabled={saving} onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary flex-1" onClick={confirmar} disabled={saving}>
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Procesando pago...
              </>
            ) : esConsumo ? (
              'Justificar Consumo (S/ 0.00)'
            ) : (
              `Cobrar ${PEN(total)}`
            )}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-center">
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Valor Comercial</div>
            <div className="text-2xl font-bold text-slate-800">{PEN(total)}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Total Contable Caja</div>
            <div className={`text-2xl font-bold ${esConsumo ? 'text-amber-600' : 'text-brand-900'}`}>
              {esConsumo ? PEN(0) : PEN(total)}
            </div>
          </div>
        </div>

        <div>
          <label className="label">Método de pago / liquidación</label>
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={dividir} disabled={saving || Boolean(parcial?.pagos?.length)}
              onChange={e=>setDividir(e.target.checked)} /> Dividir cuenta
          </label>
          {dividir ? <div className="space-y-2">
            <select className="input" aria-label="Número de personas" value={personas} disabled={saving || Boolean(parcial?.pagos?.length)} onChange={e=>setPersonas(Number(e.target.value))}>
              {Array.from({length:Math.max(9,personas-1)},(_,i)=><option key={i} value={i+2}>{i+2} personas</option>)}
            </select>
            {pagos.map((p,i)=><label key={i} className="flex items-center gap-2 text-sm">
              <span className="shrink-0">Persona {p.persona} · {PEN(p.monto)}</span>
              <select className="input" value={p.metodo} disabled={saving || parcial?.pagos?.some((a,j)=>(a.idx ?? (a.persona ? a.persona-1 : j))===i)}
                onChange={e=>setMedios({...medios,[i]:e.target.value})}>
                {METODOS_PAGO.filter(m => m.id !== 'CONSUMO_PERSONAL').map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>)}
          </div> : <div className="grid grid-cols-2 gap-2">
            {METODOS_PAGO.map((m) => {
              const Icon = ICONS[m.id]
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={saving}
                  onClick={() => setMetodo(m.id)}
                  className={`flex items-center gap-2 rounded-lg border-2 px-3 py-3 text-sm font-semibold transition ${
                    metodo === m.id ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Icon size={18} /> {m.label}
                </button>
              )
            })}
          </div>}
        </div>

        {esConsumo ? (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5">
            <div>
              <label className="label text-amber-900">Trabajador que consumió *</label>
              <select
                className="input"
                disabled={saving}
                value={trabajador}
                onChange={(e) => setTrabajador(e.target.value)}
              >
                <option value="">Seleccionar trabajador…</option>
                {personal.map((p) => (
                  <option key={p.id} value={p.nombre}>
                    {p.nombre} — {p.cargo}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded bg-white/80 p-2.5 text-xs text-amber-900">
              <div>
                • <b>Total Contable:</b> <code className="font-mono">S/ 0.00</code> · <b>valorComercial:</b>{' '}
                <code className="font-mono">{PEN(total)}</code>
              </div>
              <div>
                • Descuenta el stock de la zona correspondiente y registra en{' '}
                <code className="font-mono">kardex_inventario</code> y <code className="font-mono">historial_ventas</code>.
              </div>
            </div>
          </div>
        ) : (
          <>
            <div>
              <label className="label">Comprobante (Serie B001 / F001 / Ticket)</label>
              <div className="flex gap-2">
                {['BOLETA', 'FACTURA', 'TICKET'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={saving || (t !== 'TICKET' && !can('facturar'))}
                    onClick={() => setTipoComp(t)}
                    className={`flex-1 rounded-lg border-2 py-2 text-sm font-semibold ${
                      tipoComp === t ? 'border-brand-600 bg-brand-50' : 'border-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            {tipoComp !== 'TICKET' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{tipoComp === 'FACTURA' ? 'RUC (11 dígitos) *' : 'DNI (opcional)'}</label>
                  <input
                    className="input"
                    disabled={saving}
                    value={clienteDoc}
                    onChange={(e) => setClienteDoc(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
                <div>
                  <label className="label">{tipoComp === 'FACTURA' ? 'Razón social *' : 'Nombre del cliente'}</label>
                  <input
                    className="input"
                    disabled={saving}
                    value={clienteNombre}
                    onChange={(e) => setClienteNombre(e.target.value)}
                  />
                </div>
              </div>
            )}
            {!dividir && metodo === 'EFECTIVO' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Monto recibido</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    disabled={saving}
                    className="input"
                    value={recibido}
                    onChange={(e) => setRecibido(e.target.value)}
                    placeholder={total.toFixed(2)}
                  />
                </div>
                <div>
                  <label className="label">Vuelto</label>
                  <div className={`input font-bold ${vuelto < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{PEN(vuelto)}</div>
                </div>
              </div>
            )}
          </>
        )}

        {error && <p className="rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}
      </div>
    </Modal>
  )
}
