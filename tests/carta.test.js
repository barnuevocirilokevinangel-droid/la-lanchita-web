import assert from 'node:assert/strict'
import test from 'node:test'
import { SEDES, enlaceWhatsApp } from '../src/config/sedes.ts'
import { cartaPublica, leerCarta, actualizarCarrito } from '../src/carta.js'

test('Cambiar de sede no reutiliza precios, contacto ni RUC', () => {
  const [centro,nuevo] = SEDES
  assert.notEqual(centro.ruc,nuevo.ruc)
  assert.notEqual(centro.proyecto,nuevo.proyecto)
  assert.match(nuevo.direccion,/Nicolás Garatea Mz. Y Lote 10, Nuevo Chimbote/)
  assert.equal(enlaceWhatsApp({whatsapp:'[PENDIENTE_WHATSAPP]'},'Prueba'),undefined)
  for (const [i,local] of SEDES.entries()) {
    const numero='90000000'+i
    const link=enlaceWhatsApp({...local,whatsapp:'+51 '+numero},local.nombre)
    assert.equal(new URL(link).pathname,'/51'+numero)
    assert.equal(new URL(link).searchParams.get('text'),local.nombre)
  }
})
test('El carrito toma el precio vigente y retira agotados, bajas y productos de otra sede', () => {
  const platos = cartaPublica([{id:'p',nombre:'Prueba',categoria:'Mar',receta:['privada'],variantes:[
    {id:'a',label:'Chica',precio:15},{id:'b',label:'Grande',precio:22,disponible:false},
  ]}])
  const doc = {sede:'centro',platos}
  assert.equal(leerCarta(doc,'nuevo-chimbote'),null)
  assert.equal(platos[0].receta,undefined)
  const cart = actualizarCarrito({p__a:{count:2}, p__b:{count:1}, eliminado:{count:3}}, leerCarta(doc,'centro'))
  assert.deepEqual(Object.keys(cart),['p__a'])
  assert.equal(cart.p__a.count * cart.p__a.item.price,30)
  assert.deepEqual(actualizarCarrito(cart,leerCarta({...doc,platos:[]},'centro')), {})
})
