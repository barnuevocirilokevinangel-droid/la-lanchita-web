// Cada archivo .test.js se ejecuta en su propio proceso, como pestañas distintas.
export async function abrirDemo(id) {
  globalThis.location = { pathname: '/pos/' + id + '/demo/caja' }
  globalThis.window = new EventTarget()
  const valores = new Map()
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: k => valores.get(k) ?? null,
    setItem: (k, v) => valores.set(k, v),
    removeItem: k => valores.delete(k),
  } })
  const { iniciarDemo, completarFaltantes } = await import('../src/pos/services/seed.js')
  const { store } = await import('../src/pos/services/db.js')
  const ventas = await import('../src/pos/services/ventas.js')
  const caja = await import('../src/pos/services/caja.js')
  await iniciarDemo()
  return { store, ventas, caja, completarFaltantes, valores }
}

export const operador = { operador: 'Prueba', operadorId: 'prueba', estacion: 'CAJA_P1' }

export function pedido(producto, cantidad = 1, indice = 0) {
  const variante = producto.variantes[indice]
  return {
    productoId: producto.id, nombre: producto.nombre, varianteId: variante.id,
    precio: variante.precio, cantidad, receta: variante.receta,
  }
}
