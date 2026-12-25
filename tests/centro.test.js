import test from 'node:test'
import assert from 'node:assert/strict'
import { abrirDemo, operador, pedido } from './entorno.js'

const { store, ventas, caja, completarFaltantes, valores } = await abrirDemo('centro')

test('Centro mantiene 69 productos, sus variantes y las mesas de ambos pisos', async () => {
  const productos = await ventas.listarProductos()
  assert.equal(productos.length, 69)
  assert.ok(productos.some(p => p.variantes.length > 1))
  assert.ok(!productos.some(p => p.id === 'cev-1'))
  assert.deepEqual([...valores.keys()], ['lanchita_centro_demo_localdb'])
  const mesas = await store.list('mesas')
  assert.equal(mesas.filter(m => m.modalidad === 'PRINCIPAL').length, 10)
  assert.equal(mesas.filter(m => m.modalidad === 'PISO_2').length, 10)
})

test('La comanda transferida descuenta la bebida del bar del piso de destino', async () => {
  const producto = (await ventas.listarProductos()).find(p => p.variantes[0].receta[0]?.zona === 'BAR_PISO')
  const item = pedido(producto)
  const insumo = item.receta[0]
  const antes = await store.get('stock_piso2', insumo.itemId)
  const piso1 = await store.get('stock_piso1', insumo.itemId)
  await ventas.guardarComanda(await store.get('mesas', 'p1-m01'), [item], operador)
  await ventas.cambiarMesa('p1-m01', 'p2-m11', operador)
  assert.equal((await store.get('mesas', 'p1-m01')).estado, 'LIBRE')
  assert.equal(await completarFaltantes(), 0)
  await assert.rejects(caja.cerrarCaja('2026-12-24', {}, 0, 'Prueba'), /mesa/)
  const venta = await ventas.registrarVenta({ ...operador, mesaId: 'p2-m11', metodoPago: 'EFECTIVO' })
  assert.equal(venta.total, item.precio)
  assert.equal(venta.sede, 'centro')
  assert.equal((await store.get('stock_piso2', insumo.itemId)).cantidad, antes.cantidad - insumo.cantidad)
  assert.deepEqual(await store.get('stock_piso1', insumo.itemId), piso1)
  assert.equal((await store.get('mesas', 'p2-m11')).estado, 'LIBRE')
})

test('Solo Don Marco puede cambiar de sede y el adaptador rechaza escrituras cruzadas', async () => {
  const { puedeCambiarSede, sede } = await import('../src/pos/sede.js')
  const { PERFILES_OPERADOR } = await import('../src/pos/services/catalogos.js')
  assert.deepEqual(Object.values(PERFILES_OPERADOR).filter(puedeCambiarSede).map(p=>p.id), ['marco'])
  for (const col of ['mesas','ventas','movimientos_caja','cierres_caja','insumos','kardex_inventario']) {
    await assert.rejects(store.set(col,'prueba',{sede:sede.id==='centro'?'nuevo-chimbote':'centro'}),/otra sede/)
    assert.equal(await store.get(col,'prueba'),null)
  }
})
