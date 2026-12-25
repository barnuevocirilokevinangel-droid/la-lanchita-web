import { PRODUCTOS_CARTA } from './pos/data/centro.js'
import { INITIAL_PRODUCTS, CATEGORIES } from './pos/data/nuevoChimbote.js'

export function opciones(productos) {
  return productos.filter(p => p.activo !== false).flatMap(p => {
    const variants = p.variantes?.length ? p.variantes : [p]
    return variants.map(v => ({
      ...p,
      productoId: p.id,
      varianteId: v === p ? 'unico' : v.id,
      id: variants.length > 1 ? p.id + '__' + v.id : p.id,
      name: (p.name || p.nombre) + (variants.length > 1 ? ' · ' + v.label : ''),
      price: Number(v.price ?? v.precio ?? p.price ?? p.precio),
      category: p.category || p.categoria,
      disponible: p.disponible !== false && !p.agotado && v.disponible !== false && !v.agotado,
      receta: v.receta || p.receta || [],
    }))
  })
}

export function cartaPublica(productos) {
  return opciones(productos).map(({id, name, category, price, disponible}) => ({id, name, category, price, disponible}))
}

export function cartaBase(id) {
  return cartaPublica(id === 'centro' ? PRODUCTOS_CARTA : INITIAL_PRODUCTS)
}

export function tituloCategoria(key) {
  return CATEGORIES.find(c => c.key === key)?.title || key
}

export function leerCarta(datos, sedeId) {
  if (datos?.sede !== sedeId || !Array.isArray(datos.platos)) return null
  const ids = new Set()
  const validos = []
  for (const p of datos.platos) {
    if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || Object.hasOwn(Object.prototype, p.id)
      || typeof p.name !== 'string' || !p.name.trim() || !Number.isFinite(p.price) || p.price <= 0
      || typeof p.category !== 'string' || !p.category.trim() || Object.hasOwn(Object.prototype, p.category)) continue
    ids.add(p.id)
    validos.push({id: p.id, name: p.name, price: p.price, category: p.category,
      disponible: p.disponible !== false && !p.agotado})
  }
  return validos
}

export function actualizarCarrito(cart, platos) {
  const porId = new Map(platos.map(p => [p.id,p]))
  return Object.fromEntries(Object.entries(cart).flatMap(([id, entry]) => {
    const item = porId.get(id)
    return item && item.disponible !== false ? [[id, {item, count: entry.count}]] : []
  }))
}
