import { TABLES } from './nuevoChimbote.js'
import { esNuevo } from '../sede.js'

export const ambientes = esNuevo
  ? [
      { id: 'SALON', label: 'Salón', piso: 1 },
      { id: 'TERRAZA', label: 'Terraza', piso: 3 },
      { id: 'KARAOKE', label: '3er Piso Karaoke', piso: 3 },
      { id: 'LLEVAR', label: 'Para Llevar', piso: 1 },
    ]
  : [
      { id: 'PRINCIPAL', label: 'Piso 1', piso: 1 },
      { id: 'PISO_2', label: 'Piso 2', piso: 2 },
      { id: 'LLEVAR', label: 'Para Llevar', piso: 1 },
      { id: 'DELIVERY', label: 'Delivery', piso: 1 },
    ]

function mesa(id, numero, nombreMesa, piso, modalidad) {
  return { id, numero, nombreMesa, piso, modalidad, estado: 'LIBRE', comanda: null }
}

const dosDigitos = n => String(n).padStart(2, '0')

export const mesasCentro = [
  ...Array.from({ length: 20 }, (_, i) => {
    const n = i + 1
    const piso = n <= 10 ? 1 : 2
    return mesa('p' + piso + '-m' + dosDigitos(n), n, 'Mesa ' + n, piso, piso === 2 ? 'PISO_2' : 'PRINCIPAL')
  }),
  ...['LLEVAR', 'DELIVERY'].flatMap((tipo, i) => Array.from({ length: 6 }, (_, j) =>
    mesa(tipo.toLowerCase() + '-' + dosDigitos(j + 1), (i + 1) * 100 + j + 1,
      (i ? 'Delivery ' : 'Para Llevar ') + (j + 1), 1, tipo))),
]

// El sistema anterior usa el nombre normalizado como clave de la cuenta.
// Terraza y las dos posiciones de barra de Karaoke comparten el piso 3.
export const mesasNuevo = TABLES.map(({ name }, i) => {
  const zona = name.startsWith('Terraza') ? 'TERRAZA'
    : name.startsWith('Barra') ? 'KARAOKE' : name === 'Para Llevar' ? 'LLEVAR' : 'SALON'
  const piso = zona === 'TERRAZA' || zona === 'KARAOKE' ? 3 : 1
  return mesa(name.toLowerCase().replaceAll(' ', '_'), i + 1, name, piso, zona)
})

export const mesasBase = esNuevo ? mesasNuevo : mesasCentro

// Se conservan las comandas, mesas adicionales y nombres editados en Firestore.
export function combinarMesas(rows) {
  const all = new Map(mesasBase.map(m => [m.id, m]))
  for (const row of rows) {
    const base = all.get(row.id)
    const modalidad = row.modalidad || base?.modalidad ||
      (esNuevo ? row.piso === 3 ? 'TERRAZA' : 'SALON' : row.piso === 2 ? 'PISO_2' : 'PRINCIPAL')
    all.set(row.id, { ...base, ...row, modalidad })
  }
  return [...all.values()].sort((a, b) => a.numero - b.numero)
}
