import { store } from './db.js'
import { esNuevo, sede } from '../sede.js'
import { INSUMOS, PRODUCTOS_CARTA, PERSONAL_INICIAL, STOCK_INICIAL } from '../data/centro.js'
import { INITIAL_SUPPLIES, INITIAL_PRODUCTS, PROFILES } from '../data/nuevoChimbote.js'
import { mesasBase } from '../data/mesas.js'

const datosCentro = {
  productos: PRODUCTOS_CARTA,
  personal: PERSONAL_INICIAL,
  ...Object.fromEntries(Object.entries(STOCK_INICIAL).map(([zona, stock]) => [
    zona, Object.entries(stock).map(([id, cantidad]) => ({ id, ...INSUMOS[id], cantidad })),
  ])),
}
const datosNuevo = {
  productos: INITIAL_PRODUCTS,
  insumos: INITIAL_SUPPLIES,
  personal: PROFILES.map(p => ({ id: p.id, nombre: p.name, cargo: p.label })),
}
export const iniciales = { ...(esNuevo ? datosNuevo : datosCentro), mesas: mesasBase }

// Solo la demo inicializa datos al abrir. En producción se requiere una acción
// explícita. No se reescriben precios, stock, mesas ocupadas ni bajas previas.
export async function completarFaltantes() {
  const docs = Object.entries(iniciales).flatMap(([col, rows]) => rows.map(row => [col, row]))
  return store.atomic(async tx => {
    const nuevos = []
    for (const [col, row] of docs) {
      if (!(await tx.get(col, row.id))) nuevos.push([col, row])
    }
    for (const [col, { id, ...data }] of nuevos) tx.set(col, id, data)
    return nuevos.length
  })
}

let inicio
export function iniciarDemo() {
  if (!sede.demo) throw new Error('El modo local requiere una ruta de demostración.')
  return inicio ??= completarFaltantes()
}
