// Datos del POS de Nuevo Chimbote, con los identificadores de Firestore originales.
export const INITIAL_SUPPLIES = [
  // 🐟 Cocina & Salón General (Insumos Críticos)
  {
    id: 'insumo_pescado',
    nombre: 'Pescado Fresco del Día',
    categoria: 'Cocina Marina',
    stock: 15000, // 15 kg
    unidad: 'g',
    alertaMinima: 2000,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_mariscos',
    nombre: 'Mariscos Surtidos',
    categoria: 'Cocina Marina',
    stock: 10000, // 10 kg
    unidad: 'g',
    alertaMinima: 1500,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_limon',
    nombre: 'Limón Sutil',
    categoria: 'Cocina Marina',
    stock: 250, // unidades
    unidad: 'unid',
    alertaMinima: 40,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_cebolla',
    nombre: 'Cebolla Roja',
    categoria: 'Cocina Marina',
    stock: 10000, // 10 kg
    unidad: 'g',
    alertaMinima: 1000,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_camote',
    nombre: 'Camote Glaseado',
    categoria: 'Cocina Marina',
    stock: 60, // unidades
    unidad: 'unid',
    alertaMinima: 10,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_canchita',
    nombre: 'Maíz Chulpe / Canchita',
    categoria: 'Cocina Marina',
    stock: 5000, // 5 kg
    unidad: 'g',
    alertaMinima: 500,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_yuca',
    nombre: 'Yuca Amarilla Frita',
    categoria: 'Cocina Marina',
    stock: 6000, // 6 kg
    unidad: 'g',
    alertaMinima: 1000,
    zona: 'zona_cocina_salon'
  },

  // 🍹 Bar Karaoke & Terraza (Bebidas, Licores, Cervezas)
  {
    id: 'insumo_cerveza_pilsen',
    nombre: 'Cerveza Pilsen 620ml',
    categoria: 'Barra & Tragos',
    stock: 48, // botellas
    unidad: 'botellas',
    alertaMinima: 12,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_cerveza_cusquena',
    nombre: 'Cerveza Cusqueña Trigo',
    categoria: 'Barra & Tragos',
    stock: 36, // botellas
    unidad: 'botellas',
    alertaMinima: 12,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_corona',
    nombre: 'Cerveza Corona Extra 355ml',
    categoria: 'Barra & Tragos',
    stock: 30, // botellas
    unidad: 'botellas',
    alertaMinima: 8,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_pisco',
    nombre: 'Pisco Quebranta',
    categoria: 'Barra & Tragos',
    stock: 5000, // ml (5 Litros)
    unidad: 'ml',
    alertaMinima: 750,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_ginger_ale',
    nombre: 'Ginger Ale en Lata',
    categoria: 'Barra & Tragos',
    stock: 40,
    unidad: 'latas',
    alertaMinima: 10,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_jarabe_goma',
    nombre: 'Jarabe de Goma Artesanal',
    categoria: 'Barra & Tragos',
    stock: 4000, // ml
    unidad: 'ml',
    alertaMinima: 500,
    zona: 'zona_bar_terraza'
  },

  // 🥤 Bebidas & Refrescos
  {
    id: 'insumo_gaseosa_inka',
    nombre: 'Inca Kola 500ml',
    categoria: 'Bebidas & Refrescos',
    stock: 30, // botellas
    unidad: 'botellas',
    alertaMinima: 6,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_gaseosa_coca',
    nombre: 'Coca Cola 500ml',
    categoria: 'Bebidas & Refrescos',
    stock: 30,
    unidad: 'botellas',
    alertaMinima: 6,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_agua',
    nombre: 'Agua Mineral San Luis 625ml',
    categoria: 'Bebidas & Refrescos',
    stock: 30,
    unidad: 'botellas',
    alertaMinima: 6,
    zona: 'zona_bar_terraza'
  },
  {
    id: 'insumo_maiz_morado',
    nombre: 'Maíz Morado Canteño',
    categoria: 'Bebidas & Refrescos',
    stock: 8000, // g
    unidad: 'g',
    alertaMinima: 1000,
    zona: 'zona_cocina_salon'
  },
  {
    id: 'insumo_azucar',
    nombre: 'Azúcar Blanca Refinada',
    categoria: 'Bebidas & Refrescos',
    stock: 10000, // g
    unidad: 'g',
    alertaMinima: 1500,
    zona: 'zona_cocina_salon'
  },
];

// =========================================================================
// 2. RECETARIO & MENÚ CON TIPO DE PRODUCTO (DIRECTO vs ELABORADO) Y ZONAS
// =========================================================================
export const INITIAL_PRODUCTS = [
  // 🍋 CEVICHES & TIRADITOS (Cocina & Salón General)
  {
    id: 'cev-1',
    category: 'ceviches',
    name: 'Ceviche Tradicional La Lanchita',
    price: 35.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 200, label: '200g Pescado fresco' },
      { supplyId: 'insumo_limon', qty: 5, label: '5u Limón' },
      { supplyId: 'insumo_cebolla', qty: 50, label: '50g Cebolla' },
      { supplyId: 'insumo_camote', qty: 1, label: '1u Camote' },
      { supplyId: 'insumo_canchita', qty: 30, label: '30g Canchita' },
    ],
  },
  {
    id: 'cev-2',
    category: 'ceviches',
    name: 'Ceviche Mixto Rompeolas',
    price: 40.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 150, label: '150g Pescado fresco' },
      { supplyId: 'insumo_mariscos', qty: 120, label: '120g Mariscos' },
      { supplyId: 'insumo_limon', qty: 5, label: '5u Limón' },
      { supplyId: 'insumo_cebolla', qty: 50, label: '50g Cebolla' },
      { supplyId: 'insumo_camote', qty: 1, label: '1u Camote' },
    ],
  },
  {
    id: 'cev-3',
    category: 'ceviches',
    name: 'Tiradito Bicolor en Ají Amarillo',
    price: 38.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 180, label: '180g Pescado fino' },
      { supplyId: 'insumo_limon', qty: 4, label: '4u Limón' },
      { supplyId: 'insumo_camote', qty: 1, label: '1u Camote' },
    ],
  },
  {
    id: 'cev-4',
    category: 'ceviches',
    name: 'Leche de Tigre Poderosa',
    price: 18.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 80, label: '80g Pescado' },
      { supplyId: 'insumo_mariscos', qty: 50, label: '50g Chicharrón pota' },
      { supplyId: 'insumo_limon', qty: 3, label: '3u Limón' },
      { supplyId: 'insumo_canchita', qty: 25, label: '25g Canchita' },
    ],
  },

  // 🍤 CHICHARRONES & FRITURAS
  {
    id: 'chi-1',
    category: 'chicharrones',
    name: 'Chicharrón de Pescado Crocante',
    price: 34.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 220, label: '220g Pescado' },
      { supplyId: 'insumo_yuca', qty: 150, label: '150g Yuca frita' },
      { supplyId: 'insumo_cebolla', qty: 40, label: '40g Sarza criolla' },
    ],
  },
  {
    id: 'chi-2',
    category: 'chicharrones',
    name: 'Chicharrón Mixto Marino',
    price: 42.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 120, label: '120g Pescado' },
      { supplyId: 'insumo_mariscos', qty: 180, label: '180g Calamar/Langostino' },
      { supplyId: 'insumo_yuca', qty: 150, label: '150g Yuca dorada' },
      { supplyId: 'insumo_cebolla', qty: 40, label: '40g Sarza' },
    ],
  },
  {
    id: 'chi-3',
    category: 'chicharrones',
    name: 'Jalea Real Familiar Lanchita',
    price: 65.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 300, label: '300g Pescado' },
      { supplyId: 'insumo_mariscos', qty: 300, label: '300g Mixtura marina' },
      { supplyId: 'insumo_yuca', qty: 300, label: '300g Yuca frita' },
      { supplyId: 'insumo_cebolla', qty: 100, label: '100g Sarza criolla' },
      { supplyId: 'insumo_limon', qty: 4, label: '4u Limón' },
    ],
  },

  // 🍲 PLATOS CRIOLLOS & CALIENTES
  {
    id: 'cal-1',
    category: 'calientes',
    name: 'Arroz con Mariscos a la Chalaca',
    price: 36.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_mariscos', qty: 200, label: '200g Mixtura mariscos' },
      { supplyId: 'insumo_cebolla', qty: 40, label: '40g Cebolla' },
    ],
  },
  {
    id: 'cal-2',
    category: 'calientes',
    name: 'Parihuela Especial Concentrada',
    price: 45.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_pescado', qty: 250, label: '250g Pescado trozo' },
      { supplyId: 'insumo_mariscos', qty: 150, label: '150g Mariscos' },
      { supplyId: 'insumo_limon', qty: 2, label: '2u Limón' },
      { supplyId: 'insumo_cebolla', qty: 50, label: '50g Aderezo' },
    ],
  },

  // 🍻 CERVEZAS & TRAGOS (Bar Karaoke & Terraza)
  {
    id: 'lic-1',
    category: 'tragos',
    name: 'Cerveza Pilsen 620ml',
    price: 12.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_cerveza_pilsen',
    ingredients: [
      { supplyId: 'insumo_cerveza_pilsen', qty: 1, label: '1 Botella Pilsen 620ml' },
    ],
  },
  {
    id: 'lic-2',
    category: 'tragos',
    name: 'Cerveza Cusqueña Trigo',
    price: 14.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_cerveza_cusquena',
    ingredients: [
      { supplyId: 'insumo_cerveza_cusquena', qty: 1, label: '1 Botella Cusqueña Trigo' },
    ],
  },
  {
    id: 'lic-3',
    category: 'tragos',
    name: 'Chilcano Clásico',
    price: 18.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_bar_terraza',
    ingredients: [
      { supplyId: 'insumo_pisco', qty: 60, label: '60ml Pisco Quebranta' },
      { supplyId: 'insumo_limon', qty: 1, label: '1u Limón sutil' },
      { supplyId: 'insumo_ginger_ale', qty: 1, label: '1 Lata Ginger Ale' },
    ],
  },
  {
    id: 'lic-4',
    category: 'tragos',
    name: 'Cerveza Corona Extra 355ml',
    price: 13.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_corona',
    ingredients: [
      { supplyId: 'insumo_corona', qty: 1, label: '1 Botella Corona 355ml' },
      { supplyId: 'insumo_limon', qty: 1, label: '1 Rodaja Limón' },
    ],
  },
  {
    id: 'lic-5',
    category: 'tragos',
    name: 'Pisco Sour Copa Catedral',
    price: 22.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_bar_terraza',
    ingredients: [
      { supplyId: 'insumo_pisco', qty: 120, label: '120ml Pisco Quebranta' },
      { supplyId: 'insumo_limon', qty: 3, label: '3u Limón sutil' },
      { supplyId: 'insumo_jarabe_goma', qty: 45, label: '45ml Jarabe de Goma' },
    ],
  },

  // 🥤 BEBIDAS & REFRESCOS
  {
    id: 'beb-1',
    category: 'bebidas',
    name: 'Inca Kola 500ml',
    price: 5.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_gaseosa_inka',
    ingredients: [
      { supplyId: 'insumo_gaseosa_inka', qty: 1, label: '1 Botella 500ml' },
    ],
  },
  {
    id: 'beb-2',
    category: 'bebidas',
    name: 'Coca Cola 500ml',
    price: 5.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_gaseosa_coca',
    ingredients: [
      { supplyId: 'insumo_gaseosa_coca', qty: 1, label: '1 Botella 500ml' },
    ],
  },
  {
    id: 'beb-3',
    category: 'bebidas',
    name: 'Jarra Chicha Morada Casera (1L)',
    price: 14.00,
    tipoProducto: 'ELABORADO',
    zonaDespacho: 'zona_cocina_salon',
    ingredients: [
      { supplyId: 'insumo_maiz_morado', qty: 150, label: '150g Maíz morado' },
      { supplyId: 'insumo_azucar', qty: 60, label: '60g Azúcar' },
      { supplyId: 'insumo_limon', qty: 2, label: '2u Limón' },
    ],
  },
  {
    id: 'beb-4',
    category: 'bebidas',
    name: 'Agua San Luis 625ml',
    price: 4.00,
    tipoProducto: 'DIRECTO',
    zonaDespacho: 'zona_bar_terraza',
    supplyId: 'insumo_agua',
    ingredients: [
      { supplyId: 'insumo_agua', qty: 1, label: '1 Botella 625ml' },
    ],
  },
];

// =========================================================================
// 3. RECETAS DE PRODUCCIÓN DE LOTES
// =========================================================================
export const INITIAL_BATCHES = [
  {
    id: 'batch_leche_tigre',
    name: 'Base de Leche de Tigre (Jarra de 2 Litros)',
    category: 'Cocina Fría',
    yieldAmount: '2 Litros',
    currentStock: 3,
    unit: 'jarras',
    requirements: [
      { supplyId: 'insumo_pescado', qty: 400, label: '400g Recortes de pescado' },
      { supplyId: 'insumo_limon', qty: 25, label: '25u Limón sutil (aprox. 300g)' },
      { supplyId: 'insumo_cebolla', qty: 150, label: '150g Cebolla roja' },
    ],
  },
  {
    id: 'batch_chicha',
    name: 'Chicha Morada de la Casa (Olla de 10 Litros)',
    category: 'Bebidas & Salón',
    yieldAmount: '10 Litros',
    currentStock: 4,
    unit: 'ollas',
    requirements: [
      { supplyId: 'insumo_maiz_morado', qty: 1000, label: '1 kg Maíz Morado Canteño' },
      { supplyId: 'insumo_azucar', qty: 200, label: '200g Azúcar blanca' },
    ],
  },
  {
    id: 'batch_jarabe',
    name: 'Jarabe Simple para Barra (1 Litro)',
    category: 'Barra Karaoke',
    yieldAmount: '1 Litro (1000ml)',
    outputSupplyId: 'insumo_jarabe_goma',
    outputUnits: 1000,
    currentStock: 2,
    unit: 'litros',
    requirements: [
      { supplyId: 'insumo_azucar', qty: 1000, label: '1 kg Azúcar blanca' },
    ],
  },
];

export const CATEGORIES = [
  {
    key: 'ceviches',
    title: 'Ceviches & Tiraditos',
    emoji: '🍋',
    icon: 'Fish',
    headerBg: 'bg-amber-500/15 border-amber-300 text-amber-950',
  },
  {
    key: 'chicharrones',
    title: 'Chicharrones & Frituras',
    emoji: '🍤',
    icon: 'Flame',
    headerBg: 'bg-orange-500/15 border-orange-300 text-orange-950',
  },
  {
    key: 'calientes',
    title: 'Platos Criollos & Calientes',
    emoji: '🍲',
    icon: 'UtensilsCrossed',
    headerBg: 'bg-red-500/15 border-red-300 text-red-950',
  },
  {
    key: 'tragos',
    title: 'Cervezas & Tragos (Terraza Karaoke)',
    emoji: '🍻',
    icon: 'Wine',
    headerBg: 'bg-indigo-500/15 border-indigo-300 text-indigo-950',
  },
  {
    key: 'bebidas',
    title: 'Bebidas & Refrescos',
    emoji: '🥤',
    icon: 'Coffee',
    headerBg: 'bg-teal-500/15 border-teal-300 text-teal-950',
  },
];

export const INVENTORY_CATEGORIES = [
  { key: 'cocina', title: '🐟 Cocina Marina', icon: 'Fish', match: ['cocina', 'cocina marina', 'marina'] },
  { key: 'barra', title: '🍹 Barra & Tragos', icon: 'Wine', match: ['barra', 'barra & tragos', 'tragos', 'licores'] },
  { key: 'directo', title: '🥤 Bebidas & Refrescos', icon: 'Coffee', match: ['bebidas', 'bebidas & refrescos', 'directo', 'refrescos'] },
  { key: 'abarrotes', title: '🌾 Abarrotes & Especias', icon: 'Package', match: ['abarrotes', 'abarrotes & especias', 'especias'] },
  { key: 'elaborado', title: '🍲 Bases & Lotes Elaborados', icon: 'Layers', match: ['elaborado', 'bases', 'lotes'] },
];

export const TABLES = [
  ...['01', '02', '03', '04', '05', '06', '07', '08'].map((n) => ({ name: `Mesa ${n}`, emoji: '🐟' })),
  ...['01', '02', '03', '04'].map((n) => ({ name: `Terraza ${n}`, emoji: '🎤' })),
  { name: 'Barra 01', emoji: '🍻' },
  { name: 'Barra 02', emoji: '🍻' },
  { name: 'Para Llevar', emoji: '🥡' },
];

export const PAY_METHODS = [
  { key: 'efectivo', label: 'Efectivo', icon: 'Banknote', color: 'text-emerald-600', active: 'border-[#059669] bg-emerald-50 text-emerald-950' },
  { key: 'yape', label: 'Yape/Plin', icon: 'QrCode', color: 'text-purple-600', active: 'border-purple-600 bg-purple-50 text-purple-950' },
  { key: 'tarjeta', label: 'Tarjeta', icon: 'CreditCard', color: 'text-sky-600', active: 'border-sky-600 bg-sky-50 text-sky-950' },
];

export const PROFILES = [
  {
    id: 'cynthia_admin',
    name: 'Cynthia (Admin)',
    role: 'admin',
    label: 'Administradora General',
    icon: '👑',
    badge: 'Control Total',
    color: 'from-rose-500/20 to-rose-500/5 border-rose-400 text-rose-950'
  },
  {
    id: 'don_marco',
    name: 'Don Marco',
    role: 'admin',
    label: 'Administrador / Dueño',
    icon: '👑',
    badge: 'Control Total',
    color: 'from-amber-500/20 to-amber-500/5 border-amber-400 text-amber-950'
  },
  {
    id: 'cocina_barra',
    name: 'Cocina / Barra',
    role: 'cocina_barra',
    label: 'Jefe de Barra & Cocina',
    icon: '👨‍🍳',
    badge: 'Producción & Stock',
    color: 'from-sky-500/20 to-sky-500/5 border-sky-400 text-sky-950'
  },
  {
    id: 'mozo_1',
    name: 'Mozo / Caja 1',
    role: 'mozo_caja',
    label: 'Atención & Cobro Salón',
    icon: '💼',
    badge: 'POS & Cobros',
    color: 'from-emerald-500/20 to-emerald-500/5 border-emerald-400 text-emerald-950'
  },
  {
    id: 'mozo_2',
    name: 'Mozo / Caja 2',
    role: 'mozo_caja',
    label: 'Atención & Cobro Terraza',
    icon: '💼',
    badge: 'POS & Cobros',
    color: 'from-purple-500/20 to-purple-500/5 border-purple-400 text-purple-950'
  },
];
