import test from 'node:test'
import assert from 'node:assert/strict'
import { abrirDemo, operador } from './entorno.js'

const {store,ventas,caja} = await abrirDemo('nuevo-chimbote')
const {ticket,platos,pagoERP,itemComanda,anular} = await import('../src/pos/marina/datos.js')
const {cartaBase} = await import('../src/carta.js')
const menu = platos(await ventas.listarProductos(),[],3)
const producto = menu.find(p => p.id === 'cev-1')
const precio = producto.price
const mesaId = 'barra_02'

test('Carta pública y POS comparten precios y variantes sin exponer las recetas', () => {
  const publico = cartaBase('nuevo-chimbote')
  assert.equal(publico.length,18)
  for (const p of publico) {
    assert.equal(p.price, menu.find(o => o.id === p.id).price)
    assert.deepEqual(Object.keys(p),['id','name','category','price','disponible'])
  }
  const centro = cartaBase('centro')
  assert.ok(centro.length > 69)
  assert.equal(new Set(centro.map(p=>p.id)).size,centro.length)
  assert.ok(centro.every(p => p.price > 0))
  assert.equal(centro.find(p=>p.id === 'leche_tigre').price,15)
})

for (const medio of ['efectivo','yape','plin','tarjeta']) {
  test('Karaoke · ' + medio + ' · venta, ticket, caja, inventario y anulación',async () => {
    const saldo = async () => (await store.get('insumos','insumo_pescado')).stock
    const stock = await saldo()
    const pago = pagoERP({metodo:medio,monto:precio})
    await ventas.guardarComanda(await store.get('mesas',mesaId),[itemComanda(producto,1)],operador)
    const parametros = {...operador, mesaId, metodoPago:pago.metodo, pagos:[pago], montoRecibido:50}
    const venta = await ventas.registrarVenta(parametros)
    const recibo = ticket(venta)
    assert.equal(recibo.area,'karaoke')
    assert.equal(recibo.metodoPago,medio)
    assert.equal(recibo.items[0].subtotal,35)
    assert.equal(recibo.ruc,(await import('../src/pos/sede.js')).sede.ruc)
    if (medio === 'efectivo') assert.equal(recibo.vuelto,15)
    const ingresos = await store.list('movimientos_caja',[['ventaId','==',venta.id]])
    assert.equal(ingresos.length,1)
    assert.equal(ingresos[0].metodoPago,pago.metodo)
    assert.equal(ingresos[0].sede,'nuevo-chimbote')
    assert.equal(ingresos[0].monto,precio)
    assert.equal(await saldo(),stock-200)
    assert.equal((await store.get('mesas',mesaId)).estado,'LIBRE')
    assert.equal(caja.consolidarCierre({ventas:[venta]}).totalIngresos,precio)
    await assert.rejects(ventas.registrarVenta(parametros),/ya fue cobrada/)
    await anular(recibo,'prueba de anulación',operador)
    await assert.rejects(anular(recibo,'duplicada',operador),/ya anulada/)
    assert.equal(await saldo(),stock)
    assert.equal((await store.get('ventas',venta.id)).estado,'ANULADA')
  })
}

test('El cobro dividido se valida antes de liberar la mesa y genera un movimiento por parte',async () => {
  const pagos = [{metodo:'EFECTIVO',monto:15},{metodo:'PLIN',monto:20}]
  await ventas.guardarComanda(await store.get('mesas',mesaId),[itemComanda(producto,1)],{...operador,split:{n:2,pagos:[pagos[0]]}})
  const parametros = {...operador,mesaId,metodoPago:'MIXTO'}
  await assert.rejects(ventas.registrarVenta({...parametros,pagos:[pagos[0]]}), /cuenta ha cambiado/)
  assert.equal((await store.get('mesas',mesaId)).comanda.split.pagos[0].monto,15)
  const venta = await ventas.registrarVenta({...parametros,pagos})
  const movimientos = await store.list('movimientos_caja',[['ventaId','==',venta.id]])
  assert.deepEqual(movimientos.map(m=>m.monto),[15,20])
  const cierre = caja.consolidarCierre({ventas:[venta]})
  assert.equal(cierre.totalIngresos,35)
  assert.equal(cierre.efectivoTeorico,15)
})
