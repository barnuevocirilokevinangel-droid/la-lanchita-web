import test from 'node:test'
import assert from 'node:assert/strict'
import { abrirDemo, operador, pedido } from './entorno.js'

const { store, ventas, caja, completarFaltantes, valores } = await abrirDemo('nuevo-chimbote')
const { INITIAL_PRODUCTS, INITIAL_SUPPLIES, INITIAL_BATCHES, TABLES, PROFILES } = await import('../src/pos/data/nuevoChimbote.js')
const { productoNuevo, ventaNuevo } = await import('../src/pos/data/adaptarNuevo.js')
const { resolverRuta } = await import('../src/pos/sede.js')
const { buildComprobante } = await import('../src/pos/services/tickets.js')
const { subscribeKardexInventario } = await import('../src/pos/services/inventario.js')

test('Las rutas inválidas no abren otra caja. Cada sede y demo tiene su propio espacio', () => {
  assert.equal(resolverRuta('/pos/desconocido'), null)
  const rutas = ['/pos/centro/caja', '/pos/centro/demo', '/pos/nuevo-chimbote', '/pos/nuevo-chimbote/demo/caja']
  assert.equal(new Set(rutas.map(r => resolverRuta(r).prefijo)).size, 4)
  assert.deepEqual([...valores.keys()], ['lanchita_nuevo_chimbote_demo_localdb'])
})

test('Nuevo Chimbote conserva nombres, precios, insumos, recetas, perfiles y mesas', async () => {
  const platos = await ventas.listarProductos()
  assert.deepEqual(platos.map(p => p.precio), [35,40,38,18,34,42,65,36,45,12,14,18,13,22,5,5,14,4])
  assert.deepEqual(platos.map(p => p.nombre), INITIAL_PRODUCTS.map(p => p.name))
  const insumos = await store.list('insumos')
  assert.equal(insumos.length, 18)
  for (const p of platos) {
    assert.ok(p.receta.length)
    for (const i of p.receta) {
      assert.equal(insumos.find(s => s.id === i.itemId).zona, i.zona)
      assert.ok(i.cantidad > 0)
    }
  }
  assert.equal(INITIAL_BATCHES.length, 3)
  assert.equal(PROFILES.length, 5)
  const mesas = await store.list('mesas')
  assert.deepEqual(mesas.map(m => m.nombreMesa), TABLES.map(t => t.name))
  assert.deepEqual(['SALON', 'TERRAZA', 'KARAOKE', 'LLEVAR'].map(id => mesas.filter(m => m.modalidad === id).length), [8, 4, 2, 1])
})

test('Cobro de cocina y barra con descuento único y liberación de la mesa', async () => {
  const mesaId = 'barra_01'
  const origen = await store.get('mesas', mesaId)
  const productos = await ventas.listarProductos()
  const items = [pedido(productos[0]), pedido(productos.find(p => p.id === 'lic-1'), 2)]
  await ventas.guardarComanda(origen, items, operador)
  const params = { ...operador, mesaId, metodoPago: 'YAPE' }
  const venta = await ventas.registrarVenta(params)
  await assert.rejects(ventas.registrarVenta(params), /ya fue cobrada/)
  assert.equal(venta.total, 59)
  assert.equal(venta.piso, 3)
  assert.equal(venta.modalidad, 'KARAOKE')
  assert.equal(venta.sede, 'nuevo-chimbote')
  assert.equal((await store.get('mesas', mesaId)).estado, 'LIBRE')
  assert.equal((await store.get('insumos', 'insumo_pescado')).stock, 14800)
  assert.equal((await store.get('insumos', 'insumo_cerveza_pilsen')).stock,
    INITIAL_SUPPLIES.find(s => s.id === 'insumo_cerveza_pilsen').stock - 2)
  const ticket = buildComprobante(venta)
  assert.ok(ticket.meta.some(([, valor]) => valor === 'Barra 01 · Piso 3'))
  assert.ok(ticket.meta.some(([campo, valor]) => campo === 'Método' && valor === 'Yape'))
  assert.equal(ticket.ruc, resolverRuta('/pos/nuevo-chimbote').ruc)
  const plin = buildComprobante({ ...venta, metodoPago: 'PLIN' })
  assert.ok(plin.meta.some(([campo, valor]) => campo === 'Método' && valor === 'Plin'))
  let kardex
  const unsub = subscribeKardexInventario(rows => { kardex = rows })
  await new Promise(resolve => setImmediate(resolve))
  unsub()
  assert.equal(kardex.length, 6)
  const cierre = caja.consolidarCierre({ ventas: [venta] })
  assert.equal(cierre.ingresos.YAPE, 59)
  await caja.cerrarCaja(venta.fecha, cierre, 0, 'Prueba', operador)
  assert.equal((await store.get('cajas', venta.fecha)).estado, 'CERRADA')
})

test('La carga manual respeta precios, insumos modificados, productos adicionales y mesas ocupadas', async () => {
  await store.set('productos', 'cev-1', { price: 43 }, { merge: true })
  await store.set('productos', 'otro', { name: 'Especial', price: 13 })
  await store.set('insumos', 'insumo_pescado', { stock: 2200 }, { merge: true })
  await ventas.guardarComanda(await store.get('mesas', 'mesa_01'), [pedido((await ventas.listarProductos())[0])], operador)
  assert.equal(await completarFaltantes(), 0)
  const productos = await ventas.listarProductos()
  assert.equal(productos[0].precio, 43)
  assert.equal(productos.length, 19)
  assert.equal((await store.get('insumos', 'insumo_pescado')).stock, 2200)
  assert.equal((await store.get('mesas', 'mesa_01')).comanda.items[0].precio, 43)
})

test('Compatibilidad con fechas de Lima, pagos divididos y anulaciones del esquema anterior', () => {
  const anterior = { fecha: { toDate: () => new Date('2026-12-24T03:20:00Z') }, estado: 'Cobrada', mesa: 'Terraza 01',
    total: 35, metodoPago: 'mixto', pagos: [{ metodo: 'efectivo', monto: 15 }, { metodo: 'yape_plin', monto: 20 }],
    items: [{ id: 'cev-1', qty: 1, precio: 35 }] }
  const v = ventaNuevo(anterior)
  assert.equal(v.fecha, '2026-12-23')
  assert.equal(v.items[0].cantidad, 1)
  assert.equal(v.piso, 3)
  const resumen = caja.consolidarCierre({ ventas: [v, ventaNuevo({ ...anterior, estado: 'Anulada' })] })
  assert.equal(resumen.totalIngresos, 35)
  assert.equal(resumen.efectivoTeorico, 15)
  assert.equal(productoNuevo({ nombre: 'Oferta', precio: 0 }).precio, 0)
})

test('Una cuenta antigua abierta impide el cierre y conserva sus pagos', async () => {
  const cuenta = { nombre: 'Mesa 01', itemsCount: 1, total: 35, split: { pagos: [{ monto: 10 }] } }
  await store.set('cuentas_activas', 'mesa_01', cuenta)
  const antes = await store.get('cajas', '2026-12-25')
  await assert.rejects(caja.cerrarCaja('2026-12-25', {}, 0, 'Prueba'), /POS anterior/)
  assert.deepEqual(await store.get('cuentas_activas', 'mesa_01'), { id: 'mesa_01', sede:'nuevo-chimbote', ...cuenta })
  assert.deepEqual(await store.get('cajas', '2026-12-25'), antes)
})

test('Solo Don Marco puede cambiar de sede y el adaptador rechaza escrituras cruzadas', async () => {
  const { puedeCambiarSede, sede } = await import('../src/pos/sede.js')
  const { PERFILES_OPERADOR } = await import('../src/pos/services/catalogos.js')
  assert.deepEqual(Object.values(PERFILES_OPERADOR).filter(puedeCambiarSede).map(p=>p.id), ['don_marco'])
  for (const col of ['mesas','ventas','movimientos_caja','cierres_caja','insumos','kardex_inventario']) {
    await assert.rejects(store.set(col,'prueba',{sede:sede.id==='centro'?'nuevo-chimbote':'centro'}),/otra sede/)
    assert.equal(await store.get(col,'prueba'),null)
  }
})
