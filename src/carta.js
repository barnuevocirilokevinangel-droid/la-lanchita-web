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
      receta: v.receta || p.receta || [],
    }))
  })
}

export function cartaPublica(productos) {
  return opciones(productos).map(({id, name, category, price}) => ({id, name, category, price}))
}

export function cartaBase(id) {
  return cartaPublica(id === 'centro' ? PRODUCTOS_CARTA : INITIAL_PRODUCTS)
}

export function tituloCategoria(key) {
  return CATEGORIES.find(c => c.key === key)?.title || key
}
