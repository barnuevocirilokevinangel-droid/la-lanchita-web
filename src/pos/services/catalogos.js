import { esNuevo } from '../sede.js'
import { PAY_METHODS, PROFILES } from '../data/nuevoChimbote.js'
import { COCINA, BARRA, pagos } from '../data/adaptarNuevo.js'

/**
 * 1. ESTACIONES FÍSICAS (guardadas en localStorage del dispositivo).
 * Define qué impresora está conectada y el límite físico del hardware.
 */
const rolesCentro = {
  CAJA_P1: {
    id: 'CAJA_P1',
    label: 'Caja Principal - Piso 1',
    shortLabel: 'Caja Piso 1',
    piso: 1,
    impresora: { tipo: 'USB_LOCAL', label: 'Térmica USB local (Caja P1) + gaveta RJ11' },
    pisosVisibles: [1, 2],
    permisosEstacion: {
      abrirMesas: true,
      precuenta: true,
      cobrar: true,
      facturar: true, // emisión de comprobantes SUNAT
      gaveta: true,
      gastos: true,
      cierre: true,
      almacen: true,
      historial: true,
      auditoria: true,
    },
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: true,
      facturar: true,
      gaveta: true,
      gastos: true,
      cierre: true,
      almacen: true,
      historial: true,
      auditoria: true,
    },
    ticketsPermitidos: ['PRECUENTA', 'COMPROBANTE', 'EGRESO', 'TRASLADO', 'CIERRE'],
  },
  PEDIDOS_P2: {
    id: 'PEDIDOS_P2',
    label: 'Toma de Pedidos - Piso 2',
    shortLabel: 'Pedidos Piso 2',
    piso: 2,
    impresora: { tipo: 'RED_ROUTER', label: 'Térmica de red (Router) Piso 2' },
    pisosVisibles: [2],
    permisosEstacion: {
      abrirMesas: true,
      precuenta: true,
      cobrar: false,
      facturar: false,
      gaveta: false,
      gastos: false,
      cierre: false,
      almacen: true, // accesible si se autentica Gerencia / Marco
      historial: true,
      auditoria: true,
    },
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: false,
      facturar: false,
      gaveta: false,
      gastos: false,
      cierre: false,
      almacen: true,
      historial: true,
      auditoria: true,
    },
    ticketsPermitidos: ['PRECUENTA'],
  },
}

export const ROLES = esNuevo ? {
  CAJA_P1: { ...rolesCentro.CAJA_P1, label: 'Caja y pedidos', shortLabel: 'Caja', pisosVisibles: [1, 3] },
  PEDIDOS_P2: {
    ...rolesCentro.PEDIDOS_P2, label: 'Pedidos Terraza y Karaoke', shortLabel: 'Pedidos P3',
    piso: 3, pisosVisibles: [3], impresora: { tipo: 'RED_ROUTER', label: 'Térmica de red, piso 3' },
  },
} : rolesCentro

const perfilesCentro = {
  cynthia: {
    id: 'cynthia',
    nombre: 'Cynthia',
    rol: 'ADMIN',
    etiqueta: 'ADMIN / ENCARGADA DE CAJA',
    badgeColor: 'bg-emerald-500 text-slate-950',
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: true,
      facturar: true,
      descuentos: true,
      anular: true,
      verTotalesCaja: true,
      gastos: true,
      cierre: true,
      almacen: true,
      historial: true,
      auditoria: true,
    },
  },
  marco: {
    id: 'marco',
    nombre: 'Don Marco',
    rol: 'GERENCIA',
    etiqueta: 'GERENCIA / ALMACÉN',
    badgeColor: 'bg-amber-500 text-slate-950',
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: true,
      facturar: true,
      descuentos: true,
      anular: true,
      verTotalesCaja: true,
      gastos: true,
      cierre: true,
      almacen: true,
      historial: true,
      auditoria: true,
    },
  },
  mozo_p1: {
    id: 'mozo_p1',
    nombre: 'Mozo Piso 1',
    rol: 'MOZO',
    etiqueta: 'MOZO / PISO 1',
    badgeColor: 'bg-blue-500 text-white',
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: false,
      facturar: false,
      descuentos: false,
      anular: false,
      verTotalesCaja: false,
      gastos: false,
      cierre: false,
      almacen: false,
      historial: false,
      auditoria: false,
    },
  },
  mozo_p2: {
    id: 'mozo_p2',
    nombre: 'Mozo Piso 2',
    rol: 'MOZO',
    etiqueta: 'MOZO / PISO 2',
    badgeColor: 'bg-indigo-500 text-white',
    permisos: {
      abrirMesas: true,
      precuenta: true,
      cobrar: false,
      facturar: false,
      descuentos: false,
      anular: false,
      verTotalesCaja: false,
      gastos: false,
      cierre: false,
      almacen: false,
      historial: false,
      auditoria: false,
    },
  },
}

const perfilesNuevo = PROFILES.map(p => {
  const admin = p.role === 'admin'
  const cocina = p.role === 'cocina_barra'
  return [p.id, {
    id: p.id, nombre: p.name, etiqueta: p.label,
    rol: admin ? (p.id === 'don_marco' ? 'GERENCIA' : 'ADMIN') : cocina ? 'COCINA' : 'MOZO_CAJA',
    permisos: admin ? perfilesCentro.cynthia.permisos : cocina ? { almacen: true } :
      { ...perfilesCentro.mozo_p1.permisos, cobrar: true, gaveta: true },
  }]
})
export const PERFILES_OPERADOR = esNuevo ? Object.fromEntries(perfilesNuevo) : perfilesCentro

/** Ámbito de impresión de cada tipo de ticket (ver guardas @media print). */
export const TICKET_SCOPE = {
  PRECUENTA: 'ANY',
  COMPROBANTE: 'CAJA_P1',
  EGRESO: 'CAJA_P1',
  TRASLADO: 'CAJA_P1',
  CIERRE: 'CAJA_P1',
}

export const METODOS_PAGO = esNuevo ? PAY_METHODS.map(m => ({ id: pagos[m.key], label: m.label })) : [
  { id: 'EFECTIVO', label: 'Efectivo' },
  { id: 'VISA', label: 'Visa' },
  { id: 'YAPE', label: 'Yape' },
  { id: 'CONSUMO_PERSONAL', label: 'Consumo Personal' },
]

export const CATEGORIAS_GASTO = [
  'Mercado / Insumos',
  'Pasajes / Movilidad',
  'Pago Proveedores',
  'Imprevistos / Otros',
]

export const CATEGORIA_COMPRA_INTERNA = 'COMPRA INSUMOS ALMACÉN DON MARCO'

export const TIPOS_MOVIMIENTO_INVENTARIO = [
  { id: 'VENTA', label: 'Venta en Salón' },
  { id: 'CONSUMO_PERSONAL', label: 'Consumo de Personal' },
  { id: 'TRASLADO_ALMACEN', label: 'Traslado Almacén Don Marco' },
  { id: 'MERMA_COCINA', label: 'Merma de Cocina / Baja' },
  { id: 'AJUSTE_INICIAL', label: 'Ajuste Inicial / Abastecimiento' },
]

export const ZONAS = esNuevo ? {
  [COCINA]: 'Cocina y Salón General',
  [BARRA]: 'Bar Karaoke y Terraza',
} : {
  stock_almacen: 'Almacén Don Marco (General)',
  stock_cocina: 'Cocina (Pescados, Mariscos, Carnes, Descartables)',
  stock_piso1: 'Bar Piso 1 (Bebidas / Jarras)',
  stock_piso2: 'Bar Piso 2 (Bebidas / Jarras)',
}
export const ZONAS_TIENDA = esNuevo ? [] : ['stock_cocina', 'stock_piso1', 'stock_piso2']

/** En recetas, BAR_PISO se resuelve a stock_piso1 / stock_piso2 según el piso de la mesa. */
export const ZONA_BAR_PISO = 'BAR_PISO'

export const SERIES_SUNAT = { BOLETA: 'B001', FACTURA: 'F001', TICKET: 'T001', INTERNO: 'CP01' }
