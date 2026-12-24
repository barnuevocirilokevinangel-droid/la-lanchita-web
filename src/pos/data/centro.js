/**
 * Semilla oficial de producción para "La Lanchita Centro":
 *  - Carta real completa con soporte de variantes (Personal / Fuente / Especial, 1/2 L / 1 L, etc.)
 *  - Inventario distribuido en 4 zonas: `stock_almacen` (Don Marco), `stock_cocina`, `stock_piso1`, `stock_piso2`
 *  - Personal operativo (Cynthia, Don Marco, Cocinero, Mozos)
 *  - 20 mesas (Piso 1 y Piso 2)
 */

export const CATALOG_VERSION = 'v2_lanchita_real'

export const INSUMOS = {
  // Cocina: pescados, mariscos, carnes, abarrotes y descartables
  pescado_filete: { nombre: 'Filete de Pescado Fresco', unidad: 'kg', costoUnitario: 26, minimo: 5, categoriaInsumo: 'Pescados y Mariscos' },
  mariscos_mixtos: { nombre: 'Mixtura de Mariscos', unidad: 'kg', costoUnitario: 32, minimo: 4, categoriaInsumo: 'Pescados y Mariscos' },
  maruchas: { nombre: 'Maruchas / Conchas', unidad: 'kg', costoUnitario: 22, minimo: 2, categoriaInsumo: 'Pescados y Mariscos' },
  pulpo: { nombre: 'Pulpo Limpio', unidad: 'kg', costoUnitario: 48, minimo: 3, categoriaInsumo: 'Pescados y Mariscos' },
  langostinos: { nombre: 'Langostinos Pelados', unidad: 'kg', costoUnitario: 42, minimo: 3, categoriaInsumo: 'Pescados y Mariscos' },
  cabrilla: { nombre: 'Cabrilla Entera / Trozos', unidad: 'kg', costoUnitario: 30, minimo: 4, categoriaInsumo: 'Pescados y Mariscos' },
  trambollo: { nombre: 'Trambollo Entero', unidad: 'kg', costoUnitario: 28, minimo: 3, categoriaInsumo: 'Pescados y Mariscos' },
  cachema: { nombre: 'Cachema Fresca', unidad: 'kg', costoUnitario: 20, minimo: 4, categoriaInsumo: 'Pescados y Mariscos' },
  carne_res: { nombre: 'Carne de Res (Lomo / Bisteck)', unidad: 'kg', costoUnitario: 34, minimo: 3, categoriaInsumo: 'Carnes y Criollos' },
  pollo: { nombre: 'Pollo Fresco (Pechuga / Trozos)', unidad: 'kg', costoUnitario: 14, minimo: 4, categoriaInsumo: 'Carnes y Criollos' },
  chancho: { nombre: 'Carne de Chancho / Costillar', unidad: 'kg', costoUnitario: 22, minimo: 4, categoriaInsumo: 'Carnes y Criollos' },
  pato: { nombre: 'Pato Criollo', unidad: 'kg', costoUnitario: 26, minimo: 2, categoriaInsumo: 'Carnes y Criollos' },
  cabrito_carne: { nombre: 'Cabrito Tierno', unidad: 'kg', costoUnitario: 32, minimo: 2, categoriaInsumo: 'Carnes y Criollos' },
  cuy: { nombre: 'Cuy Entero Limpio', unidad: 'und', costoUnitario: 32, minimo: 2, categoriaInsumo: 'Carnes y Criollos' },
  limon: { nombre: 'Limón Sutil', unidad: 'kg', costoUnitario: 6.5, minimo: 5, categoriaInsumo: 'Abarrotes y Guarniciones' },
  arroz_insumo: { nombre: 'Arroz Extra (Saco / Kg)', unidad: 'kg', costoUnitario: 4.2, minimo: 10, categoriaInsumo: 'Abarrotes y Guarniciones' },
  aceite: { nombre: 'Aceite Vegetal', unidad: 'lt', costoUnitario: 8.5, minimo: 5, categoriaInsumo: 'Abarrotes y Guarniciones' },
  tubérculos: { nombre: 'Papas / Yuca / Camote', unidad: 'kg', costoUnitario: 3.5, minimo: 8, categoriaInsumo: 'Abarrotes y Guarniciones' },
  cancha_chifles: { nombre: 'Maíz Cancha / Chifles', unidad: 'kg', costoUnitario: 9, minimo: 4, categoriaInsumo: 'Abarrotes y Guarniciones' },
  cafe_infusiones: { nombre: 'Café Pasado / Frutas / Infusiones', unidad: 'porc', costoUnitario: 1.5, minimo: 15, categoriaInsumo: 'Abarrotes y Guarniciones' },
  descartables: { nombre: 'Envases y Bolsas Descartables', unidad: 'und', costoUnitario: 0.6, minimo: 30, categoriaInsumo: 'Descartables' },

  // Bebidas y Jarras (se distribuyen en stock_piso1 y stock_piso2, y reserva en stock_almacen)
  cerveza_pilsen: { nombre: 'Cerveza Pilsen 630ml', unidad: 'und', costoUnitario: 6.5, minimo: 12, categoriaInsumo: 'Bebidas' },
  cerveza_cristal: { nombre: 'Cerveza Cristal 650ml', unidad: 'und', costoUnitario: 6.5, minimo: 12, categoriaInsumo: 'Bebidas' },
  cerveza_trigo: { nombre: 'Cerveza Cusqueña Trigo 620ml', unidad: 'und', costoUnitario: 7.5, minimo: 12, categoriaInsumo: 'Bebidas' },
  cerveza_negra: { nombre: 'Cerveza Cusqueña Negra 620ml', unidad: 'und', costoUnitario: 7.5, minimo: 12, categoriaInsumo: 'Bebidas' },
  gaseosa_1l: { nombre: 'Gaseosa 1 Litro (Inca / Coca)', unidad: 'und', costoUnitario: 5.5, minimo: 10, categoriaInsumo: 'Bebidas' },
  gaseosa_mediana: { nombre: 'Gaseosa Mediana 500ml', unidad: 'und', costoUnitario: 3.0, minimo: 15, categoriaInsumo: 'Bebidas' },
  gaseosa_gordita: { nombre: 'Gaseosa Gordita / Jumbo', unidad: 'und', costoUnitario: 1.6, minimo: 15, categoriaInsumo: 'Bebidas' },
  agua_mineral: { nombre: 'Agua Mineral 625ml', unidad: 'und', costoUnitario: 1.2, minimo: 15, categoriaInsumo: 'Bebidas' },
  chicha_litro: { nombre: 'Chicha Morada Preparada', unidad: 'lt', costoUnitario: 3.5, minimo: 6, categoriaInsumo: 'Bebidas' },
  limonada_litro: { nombre: 'Limonada Preparada', unidad: 'lt', costoUnitario: 3.5, minimo: 5, categoriaInsumo: 'Bebidas' },
  maracuya_litro: { nombre: 'Refresco de Maracuyá', unidad: 'lt', costoUnitario: 4.5, minimo: 5, categoriaInsumo: 'Bebidas' },
}

export const STOCK_INICIAL = {
  stock_almacen: {
    pescado_filete: 60,
    mariscos_mixtos: 45,
    maruchas: 20,
    pulpo: 25,
    langostinos: 25,
    cabrilla: 35,
    trambollo: 25,
    cachema: 35,
    carne_res: 25,
    pollo: 35,
    chancho: 30,
    pato: 20,
    cabrito_carne: 20,
    cuy: 16,
    limon: 50,
    arroz_insumo: 100,
    aceite: 40,
    tubérculos: 80,
    cancha_chifles: 30,
    cafe_infusiones: 80,
    descartables: 300,
    cerveza_pilsen: 120,
    cerveza_cristal: 120,
    cerveza_trigo: 72,
    cerveza_negra: 72,
    gaseosa_1l: 60,
    gaseosa_mediana: 96,
    gaseosa_gordita: 96,
    agua_mineral: 96,
    chicha_litro: 30,
    limonada_litro: 20,
    maracuya_litro: 20,
  },
  stock_cocina: {
    pescado_filete: 18,
    mariscos_mixtos: 12,
    maruchas: 6,
    pulpo: 8,
    langostinos: 8,
    cabrilla: 10,
    trambollo: 8,
    cachema: 10,
    carne_res: 8,
    pollo: 10,
    chancho: 10,
    pato: 6,
    cabrito_carne: 6,
    cuy: 6,
    limon: 15,
    arroz_insumo: 25,
    aceite: 12,
    tubérculos: 25,
    cancha_chifles: 10,
    cafe_infusiones: 30,
    descartables: 80,
  },
  stock_piso1: {
    cerveza_pilsen: 36,
    cerveza_cristal: 36,
    cerveza_trigo: 24,
    cerveza_negra: 24,
    gaseosa_1l: 18,
    gaseosa_mediana: 30,
    gaseosa_gordita: 30,
    agua_mineral: 30,
    chicha_litro: 12,
    limonada_litro: 10,
    maracuya_litro: 10,
  },
  stock_piso2: {
    cerveza_pilsen: 24,
    cerveza_cristal: 24,
    cerveza_trigo: 18,
    cerveza_negra: 18,
    gaseosa_1l: 12,
    gaseosa_mediana: 24,
    gaseosa_gordita: 24,
    agua_mineral: 24,
    chicha_litro: 8,
    limonada_litro: 6,
    maracuya_litro: 6,
  },
}

const r = (zona, itemId, cantidad) => ({ zona, itemId, cantidad })
const v = (id, label, precio, receta) => ({ id, label, precio, receta })

/**
 * Construye un producto del catálogo.
 * Si tiene múltiples variantes (ej. Personal / Fuente), el precio base es el de la primera variante.
 */
const prod = (id, nombre, categoria, precioOrVariantes, recetaSimple = []) => {
  if (Array.isArray(precioOrVariantes)) {
    const variantes = precioOrVariantes
    return {
      id,
      nombre,
      categoria,
      precio: variantes[0].precio,
      variantes,
      receta: variantes[0].receta,
    }
  }
  return {
    id,
    nombre,
    categoria,
    precio: precioOrVariantes,
    variantes: [v('unico', 'Único', precioOrVariantes, recetaSimple)],
    receta: recetaSimple,
  }
}

export const PRODUCTOS_CARTA = [
  // ==================== 1. CEVICHES Y MARISCOS ====================
  prod('leche_tigre', 'Leche de Tigre', 'CEVICHES Y MARISCOS', 15, [
    r('stock_cocina', 'pescado_filete', 0.1),
    r('stock_cocina', 'limon', 0.12),
  ]),
  prod('ceviche_maruchas', 'Ceviche de Maruchas', 'CEVICHES Y MARISCOS', 15, [
    r('stock_cocina', 'maruchas', 0.2),
    r('stock_cocina', 'limon', 0.12),
  ]),
  prod('ceviche_pescado', 'Ceviche de Pescado', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'pescado_filete', 0.25), r('stock_cocina', 'limon', 0.15)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'pescado_filete', 0.5), r('stock_cocina', 'limon', 0.28)]),
  ]),
  prod('ceviche_mixto', 'Ceviche Mixto', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 35, [r('stock_cocina', 'pescado_filete', 0.15), r('stock_cocina', 'mariscos_mixtos', 0.12), r('stock_cocina', 'limon', 0.15)]),
    v('fuente', 'Fuente', 68, [r('stock_cocina', 'pescado_filete', 0.3), r('stock_cocina', 'mariscos_mixtos', 0.25), r('stock_cocina', 'limon', 0.28)]),
  ]),
  prod('ceviche_pulpo', 'Ceviche de Pulpo', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 45, [r('stock_cocina', 'pulpo', 0.25), r('stock_cocina', 'limon', 0.15)]),
    v('fuente', 'Fuente', 85, [r('stock_cocina', 'pulpo', 0.5), r('stock_cocina', 'limon', 0.28)]),
  ]),
  prod('chicharron_pescado', 'Chicharrón de Pescado', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'pescado_filete', 0.28), r('stock_cocina', 'aceite', 0.08)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'pescado_filete', 0.55), r('stock_cocina', 'aceite', 0.15)]),
  ]),
  prod('chicharron_mixto', 'Chicharrón Mixto', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 35, [r('stock_cocina', 'pescado_filete', 0.16), r('stock_cocina', 'mariscos_mixtos', 0.14), r('stock_cocina', 'aceite', 0.08)]),
    v('fuente', 'Fuente', 68, [r('stock_cocina', 'pescado_filete', 0.32), r('stock_cocina', 'mariscos_mixtos', 0.28), r('stock_cocina', 'aceite', 0.15)]),
  ]),
  prod('chicharron_pulpo', 'Chicharrón de Pulpo', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 50, [r('stock_cocina', 'pulpo', 0.26), r('stock_cocina', 'aceite', 0.08)]),
    v('fuente', 'Fuente', 95, [r('stock_cocina', 'pulpo', 0.52), r('stock_cocina', 'aceite', 0.15)]),
  ]),
  prod('chicharron_langostinos', 'Chicharrón de Langostinos', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 50, [r('stock_cocina', 'langostinos', 0.26), r('stock_cocina', 'aceite', 0.08)]),
    v('fuente', 'Fuente', 95, [r('stock_cocina', 'langostinos', 0.52), r('stock_cocina', 'aceite', 0.15)]),
  ]),
  prod('chicharron_pulpo_langostinos', 'Chicharrón Pulpo c/ Langostinos', 'CEVICHES Y MARISCOS', [
    v('personal', 'Personal', 50, [r('stock_cocina', 'pulpo', 0.14), r('stock_cocina', 'langostinos', 0.14), r('stock_cocina', 'aceite', 0.08)]),
    v('fuente', 'Fuente', 95, [r('stock_cocina', 'pulpo', 0.28), r('stock_cocina', 'langostinos', 0.28), r('stock_cocina', 'aceite', 0.15)]),
  ]),
  prod('adicional_ceviche', 'Adicional Ceviche (Rocoto / Leche de Tigre)', 'CEVICHES Y MARISCOS', [
    v('rocoto', 'Crema de Rocoto', 5, [r('stock_cocina', 'pescado_filete', 0.05), r('stock_cocina', 'limon', 0.05)]),
    v('leche_tigre', 'Leche de Tigre', 5, [r('stock_cocina', 'pescado_filete', 0.05), r('stock_cocina', 'limon', 0.05)]),
  ]),

  // ==================== 2. EN PARIHUELAS Y JUGOSOS ====================
  prod('parihuela_cabrilla', 'Parihuelas de Cabrilla', 'EN PARIHUELAS Y JUGOSOS', [
    v('personal', 'Personal', 45, [r('stock_cocina', 'cabrilla', 0.3), r('stock_cocina', 'mariscos_mixtos', 0.1)]),
    v('fuente', 'Fuente', 85, [r('stock_cocina', 'cabrilla', 0.6), r('stock_cocina', 'mariscos_mixtos', 0.2)]),
    v('especial', 'Especial', 105, [r('stock_cocina', 'cabrilla', 0.75), r('stock_cocina', 'mariscos_mixtos', 0.3)]),
  ]),
  prod('parihuela_trambollo', 'Parihuelas de Trambollo', 'EN PARIHUELAS Y JUGOSOS', [
    v('personal', 'Personal', 45, [r('stock_cocina', 'trambollo', 0.3), r('stock_cocina', 'mariscos_mixtos', 0.1)]),
    v('fuente', 'Fuente', 85, [r('stock_cocina', 'trambollo', 0.6), r('stock_cocina', 'mariscos_mixtos', 0.2)]),
    v('especial', 'Especial', 105, [r('stock_cocina', 'trambollo', 0.75), r('stock_cocina', 'mariscos_mixtos', 0.3)]),
  ]),
  prod('jugoso_cabrilla', 'Jugosos de Cabrilla', 'EN PARIHUELAS Y JUGOSOS', [
    v('personal', 'Personal', 45, [r('stock_cocina', 'cabrilla', 0.3), r('stock_cocina', 'mariscos_mixtos', 0.08)]),
    v('fuente', 'Fuente', 85, [r('stock_cocina', 'cabrilla', 0.6), r('stock_cocina', 'mariscos_mixtos', 0.16)]),
  ]),
  prod('jugoso_trambollo', 'Jugosos de Trambollo', 'EN PARIHUELAS Y JUGOSOS', [
    v('personal', 'Personal', 45, [r('stock_cocina', 'trambollo', 0.3), r('stock_cocina', 'mariscos_mixtos', 0.08)]),
    v('fuente', 'Fuente', 85, [r('stock_cocina', 'trambollo', 0.6), r('stock_cocina', 'mariscos_mixtos', 0.16)]),
  ]),
  prod('cabrilla_frita', 'Cabrilla Frita', 'EN PARIHUELAS Y JUGOSOS', 28, [
    r('stock_cocina', 'cabrilla', 0.3),
    r('stock_cocina', 'arroz_insumo', 0.12),
    r('stock_cocina', 'aceite', 0.06),
  ]),
  prod('cachema_frita', 'Cachema Frita', 'EN PARIHUELAS Y JUGOSOS', 25, [
    r('stock_cocina', 'cachema', 0.3),
    r('stock_cocina', 'arroz_insumo', 0.12),
    r('stock_cocina', 'aceite', 0.06),
  ]),
  prod('jalea_cabrilla', 'Jalea de Cabrilla', 'EN PARIHUELAS Y JUGOSOS', 45, [
    r('stock_cocina', 'cabrilla', 0.35),
    r('stock_cocina', 'mariscos_mixtos', 0.15),
    r('stock_cocina', 'aceite', 0.1),
  ]),
  prod('jalea_cachema', 'Jalea de Cachema', 'EN PARIHUELAS Y JUGOSOS', 40, [
    r('stock_cocina', 'cachema', 0.35),
    r('stock_cocina', 'mariscos_mixtos', 0.15),
    r('stock_cocina', 'aceite', 0.1),
  ]),

  // ==================== 3. PLATOS CRIOLLOS Y FONDOS ====================
  prod('arroz_mariscos', 'Arroz con Mariscos', 'PLATOS CRIOLLOS Y FONDOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'mariscos_mixtos', 0.22), r('stock_cocina', 'arroz_insumo', 0.18)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'mariscos_mixtos', 0.45), r('stock_cocina', 'arroz_insumo', 0.35)]),
  ]),
  prod('arroz_langostinos', 'Arroz con Langostinos', 'PLATOS CRIOLLOS Y FONDOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'langostinos', 0.22), r('stock_cocina', 'arroz_insumo', 0.18)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'langostinos', 0.45), r('stock_cocina', 'arroz_insumo', 0.35)]),
  ]),
  prod('chaufa_pescado', 'Chaufa de Pescado', 'PLATOS CRIOLLOS Y FONDOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'pescado_filete', 0.22), r('stock_cocina', 'arroz_insumo', 0.2)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'pescado_filete', 0.45), r('stock_cocina', 'arroz_insumo', 0.4)]),
  ]),
  prod('chaufa_mariscos', 'Chaufa de Mariscos', 'PLATOS CRIOLLOS Y FONDOS', [
    v('personal', 'Personal', 30, [r('stock_cocina', 'mariscos_mixtos', 0.22), r('stock_cocina', 'arroz_insumo', 0.2)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'mariscos_mixtos', 0.45), r('stock_cocina', 'arroz_insumo', 0.4)]),
  ]),
  prod('picante_mariscos', 'Picante de Mariscos', 'PLATOS CRIOLLOS Y FONDOS', [
    v('personal', 'Personal', 35, [r('stock_cocina', 'mariscos_mixtos', 0.25), r('stock_cocina', 'arroz_insumo', 0.15)]),
    v('fuente', 'Fuente', 58, [r('stock_cocina', 'mariscos_mixtos', 0.5), r('stock_cocina', 'arroz_insumo', 0.3)]),
  ]),
  prod('pescado_lo_macho', 'Pescado a lo Macho', 'PLATOS CRIOLLOS Y FONDOS', 45, [
    r('stock_cocina', 'pescado_filete', 0.25),
    r('stock_cocina', 'mariscos_mixtos', 0.15),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('tacu_tacu_mariscos', 'Tacu Tacu en Salsa de Mariscos', 'PLATOS CRIOLLOS Y FONDOS', 50, [
    r('stock_cocina', 'mariscos_mixtos', 0.25),
    r('stock_cocina', 'arroz_insumo', 0.2),
  ]),
  prod('cabrito', 'Cabrito', 'PLATOS CRIOLLOS Y FONDOS', 27, [
    r('stock_cocina', 'cabrito_carne', 0.28),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('costillares', 'Costillares', 'PLATOS CRIOLLOS Y FONDOS', 27, [
    r('stock_cocina', 'chancho', 0.28),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('frejolada_pato', 'Frejolada de Pato', 'PLATOS CRIOLLOS Y FONDOS', 32, [
    r('stock_cocina', 'pato', 0.3),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('arroz_pato', 'Arroz con Pato', 'PLATOS CRIOLLOS Y FONDOS', 26, [
    r('stock_cocina', 'pato', 0.28),
    r('stock_cocina', 'arroz_insumo', 0.2),
  ]),
  prod('picante_cuy', 'Picante de Cuy', 'PLATOS CRIOLLOS Y FONDOS', [
    v('cuarto', '1/4 Cuy', 26, [r('stock_cocina', 'cuy', 0.25), r('stock_cocina', 'tubérculos', 0.2)]),
    v('medio', '1/2 Cuy', 50, [r('stock_cocina', 'cuy', 0.5), r('stock_cocina', 'tubérculos', 0.35)]),
  ]),
  prod('lomo_saltado', 'Lomo Saltado', 'PLATOS CRIOLLOS Y FONDOS', 26, [
    r('stock_cocina', 'carne_res', 0.22),
    r('stock_cocina', 'tubérculos', 0.2),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('bisteck_pobre', 'Bisteck a lo Pobre', 'PLATOS CRIOLLOS Y FONDOS', 26, [
    r('stock_cocina', 'carne_res', 0.22),
    r('stock_cocina', 'tubérculos', 0.2),
    r('stock_cocina', 'arroz_insumo', 0.15),
  ]),
  prod('bisteck_papas', 'Bisteck c/ Papas Fritas', 'PLATOS CRIOLLOS Y FONDOS', 20, [
    r('stock_cocina', 'carne_res', 0.2),
    r('stock_cocina', 'tubérculos', 0.2),
  ]),
  prod('chaufa_carne_pollo', 'Chaufa de Carne o Pollo', 'PLATOS CRIOLLOS Y FONDOS', [
    v('carne', 'Carne', 26, [r('stock_cocina', 'carne_res', 0.2), r('stock_cocina', 'arroz_insumo', 0.22)]),
    v('pollo', 'Pollo', 26, [r('stock_cocina', 'pollo', 0.22), r('stock_cocina', 'arroz_insumo', 0.22)]),
  ]),
  prod('chicharron_pollo', 'Chicharrón de Pollo', 'PLATOS CRIOLLOS Y FONDOS', 26, [
    r('stock_cocina', 'pollo', 0.28),
    r('stock_cocina', 'tubérculos', 0.2),
    r('stock_cocina', 'aceite', 0.08),
  ]),
  prod('pollo_plancha', 'Pollo a la Plancha', 'PLATOS CRIOLLOS Y FONDOS', 20, [
    r('stock_cocina', 'pollo', 0.25),
    r('stock_cocina', 'tubérculos', 0.2),
  ]),
  prod('milanesa_pollo', 'Milanesa de Pollo', 'PLATOS CRIOLLOS Y FONDOS', 26, [
    r('stock_cocina', 'pollo', 0.25),
    r('stock_cocina', 'tubérculos', 0.2),
    r('stock_cocina', 'aceite', 0.06),
  ]),
  prod('tacu_tacu_lomo', 'Tacu Tacu c/ Lomo Saltado', 'PLATOS CRIOLLOS Y FONDOS', 35, [
    r('stock_cocina', 'carne_res', 0.22),
    r('stock_cocina', 'arroz_insumo', 0.2),
  ]),
  prod('tacu_tacu_bisteck', 'Tacu Tacu c/ Bisteck', 'PLATOS CRIOLLOS Y FONDOS', 30, [
    r('stock_cocina', 'carne_res', 0.2),
    r('stock_cocina', 'arroz_insumo', 0.2),
  ]),
  prod('frito_chancho_fondo', 'Frito de Chancho', 'PLATOS CRIOLLOS Y FONDOS', 16, [
    r('stock_cocina', 'chancho', 0.22),
    r('stock_cocina', 'tubérculos', 0.15),
  ]),

  // ==================== 4. DESAYUNOS Y SÁNDWICHS ====================
  prod('sandwich_chicharron', 'Sándwich de Chicharrón', 'DESAYUNOS Y SÁNDWICHS', 10, [
    r('stock_cocina', 'chancho', 0.14),
    r('stock_cocina', 'tubérculos', 0.08),
  ]),
  prod('frito_chancho_desayuno', 'Frito de Chancho (Desayuno)', 'DESAYUNOS Y SÁNDWICHS', 15, [
    r('stock_cocina', 'chancho', 0.2),
    r('stock_cocina', 'tubérculos', 0.12),
  ]),
  prod('chicharron_chancho', 'Chicharrón de Chancho', 'DESAYUNOS Y SÁNDWICHS', 25, [
    r('stock_cocina', 'chancho', 0.3),
    r('stock_cocina', 'tubérculos', 0.18),
  ]),
  prod('pescado_frito_desayuno', 'Pescado Frito (Desayuno)', 'DESAYUNOS Y SÁNDWICHS', 25, [
    r('stock_cocina', 'cachema', 0.28),
    r('stock_cocina', 'tubérculos', 0.15),
  ]),
  prod('lomito_jugo', 'Lomito al Jugo', 'DESAYUNOS Y SÁNDWICHS', 20, [
    r('stock_cocina', 'carne_res', 0.2),
  ]),
  prod('shambar_lunes', 'Shámbar (Lunes)', 'DESAYUNOS Y SÁNDWICHS', 15, [
    r('stock_cocina', 'chancho', 0.18),
  ]),
  prod('combo_desayuno', 'Combo (Chicharrón de Chancho + Café + Pan)', 'DESAYUNOS Y SÁNDWICHS', 25, [
    r('stock_cocina', 'chancho', 0.25),
    r('stock_cocina', 'cafe_infusiones', 1),
  ]),

  // ==================== 5. BEBIDAS Y GUARNICIONES ====================
  prod('cerveza_pilsen_cristal', 'Cerveza Pilsen o Cristal', 'BEBIDAS Y GUARNICIONES', [
    v('pilsen', 'Pilsen', 12, [r('BAR_PISO', 'cerveza_pilsen', 1)]),
    v('cristal', 'Cristal', 12, [r('BAR_PISO', 'cerveza_cristal', 1)]),
  ]),
  prod('cerveza_trigo_negra', 'Cerveza Trigo o Negra', 'BEBIDAS Y GUARNICIONES', [
    v('trigo', 'Trigo', 13, [r('BAR_PISO', 'cerveza_trigo', 1)]),
    v('negra', 'Negra', 13, [r('BAR_PISO', 'cerveza_negra', 1)]),
  ]),
  prod('gaseosa_1l', 'Gaseosa 1L', 'BEBIDAS Y GUARNICIONES', 10, [r('BAR_PISO', 'gaseosa_1l', 1)]),
  prod('gaseosa_mediana', 'Gaseosa Mediana', 'BEBIDAS Y GUARNICIONES', 6, [r('BAR_PISO', 'gaseosa_mediana', 1)]),
  prod('gaseosa_gordita', 'Gaseosa Gordita / Jumbo', 'BEBIDAS Y GUARNICIONES', 3, [r('BAR_PISO', 'gaseosa_gordita', 1)]),
  prod('agua_mineral', 'Agua Mineral', 'BEBIDAS Y GUARNICIONES', 3, [r('BAR_PISO', 'agua_mineral', 1)]),
  prod('jarra_chicha', 'Jarra Chicha Morada', 'BEBIDAS Y GUARNICIONES', [
    v('medio', '1/2 L', 6, [r('BAR_PISO', 'chicha_litro', 0.5)]),
    v('litro', '1 L', 12, [r('BAR_PISO', 'chicha_litro', 1)]),
  ]),
  prod('jarra_limonada', 'Jarra Limonada', 'BEBIDAS Y GUARNICIONES', [
    v('medio', '1/2 L', 6, [r('BAR_PISO', 'limonada_litro', 0.5)]),
    v('litro', '1 L', 12, [r('BAR_PISO', 'limonada_litro', 1)]),
  ]),
  prod('jarra_maracuya', 'Jarra Maracuyá', 'BEBIDAS Y GUARNICIONES', [
    v('medio', '1/2 L', 8, [r('BAR_PISO', 'maracuya_litro', 0.5)]),
    v('litro', '1 L', 15, [r('BAR_PISO', 'maracuya_litro', 1)]),
  ]),
  prod('jugo_papaya', 'Jugo de Papaya', 'BEBIDAS Y GUARNICIONES', 7, [r('stock_cocina', 'cafe_infusiones', 1)]),
  prod('jugo_mixto', 'Jugo Mixto', 'BEBIDAS Y GUARNICIONES', 8, [r('stock_cocina', 'cafe_infusiones', 1)]),
  prod('infusiones', 'Infusiones', 'BEBIDAS Y GUARNICIONES', 3, [r('stock_cocina', 'cafe_infusiones', 1)]),
  prod('cafe', 'Café', 'BEBIDAS Y GUARNICIONES', 6, [r('stock_cocina', 'cafe_infusiones', 1)]),
  prod('guarnicion_cancha', 'Guarnición: Cancha', 'BEBIDAS Y GUARNICIONES', 3, [r('stock_cocina', 'cancha_chifles', 0.12)]),
  prod('guarnicion_chifles', 'Guarnición: Chifles', 'BEBIDAS Y GUARNICIONES', 6, [r('stock_cocina', 'cancha_chifles', 0.15)]),
  prod('guarnicion_arroz', 'Guarnición: Arroz', 'BEBIDAS Y GUARNICIONES', 5, [r('stock_cocina', 'arroz_insumo', 0.15)]),
  prod('guarnicion_yuca_sancochada', 'Guarnición: Yuca Sancochada', 'BEBIDAS Y GUARNICIONES', 4, [r('stock_cocina', 'tubérculos', 0.2)]),
  prod('guarnicion_camote_sancochado', 'Guarnición: Camote Sancochado', 'BEBIDAS Y GUARNICIONES', 4, [r('stock_cocina', 'tubérculos', 0.2)]),
  prod('guarnicion_camote_frito', 'Guarnición: Camote Frito', 'BEBIDAS Y GUARNICIONES', 6, [r('stock_cocina', 'tubérculos', 0.2), r('stock_cocina', 'aceite', 0.04)]),
  prod('guarnicion_yuca_frita', 'Guarnición: Yuca Frita', 'BEBIDAS Y GUARNICIONES', 6, [r('stock_cocina', 'tubérculos', 0.2), r('stock_cocina', 'aceite', 0.04)]),
  prod('guarnicion_papas_fritas', 'Guarnición: Papas Fritas', 'BEBIDAS Y GUARNICIONES', 6, [r('stock_cocina', 'tubérculos', 0.22), r('stock_cocina', 'aceite', 0.05)]),
]

export const PERSONAL_INICIAL = [
  { id: 'cynthia', nombre: 'Cynthia', cargo: 'Administradora / Encargada' },
  { id: 'don_marco', nombre: 'Don Marco', cargo: 'Gerente / Almacén Central' },
  { id: 'cocinero', nombre: 'Cocinero', cargo: 'Jefe de Cocina' },
  { id: 'mozo_p1', nombre: 'Mozo Piso 1', cargo: 'Atención Salón Piso 1' },
  { id: 'mozo_p2', nombre: 'Mozo Piso 2', cargo: 'Atención Salón Piso 2' },
]
