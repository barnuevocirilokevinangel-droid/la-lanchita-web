// Prueba aislada. Solo acepta un emulador local y genera sus propios proyectos demo.
import { readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase/app'
import { initializeFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, terminate, onSnapshot, setLogLevel } from 'firebase/firestore'
import { pedido, operador } from '../tests/entorno.js'
import { leerCarta } from '../src/carta.js'

const host = '127.0.0.1'
const port = 18173
const url = 'http://' + host + ':' + port
const sedes = ['centro','nuevo-chimbote']
const id = process.argv[2]

if (!id) {
  const carpeta = join(homedir(), '.cache/firebase/emulators')
  const jar = readdirSync(carpeta).find(n => /^cloud-firestore-emulator-.*\.jar$/.test(n))
  if (!jar) throw new Error('Falta instalar el emulador de Firestore con Firebase CLI')
  const java = spawn('java',['-Duser.language=en','-Duser.country=US','-jar',join(carpeta,jar),'--host',host,'--port',String(port)],{windowsHide:true})
  let logs = ''
  java.stdout.on('data', v => logs += v)
  java.stderr.on('data', v => logs += v)
  try {
    for (let i = 0; !logs.includes('Dev App Server is now running') && !logs.includes('API endpoint:'); i++) {
      if (java.exitCode != null || i > 150) throw new Error(logs.slice(-900))
      await new Promise(resolve => setTimeout(resolve,100))
    }
    for (const sede of sedes) {
      const res=await promisify(execFile)(process.execPath,[process.argv[1],sede],{timeout:60000,windowsHide:true})
      console.log(res.stdout.trim())
    }
  } catch (e) {
    console.error((e.stderr || e.message).slice(-900))
    console.error(logs.split('\n').filter(s=>/Exception|SEVERE|Caused by|Error:/.test(s)).slice(0,6).join('\n'))
    process.exitCode = 1
  } finally { java.kill() }
} else {
  assert.ok(sedes.includes(id))
  const centro = id === 'centro'
  const otro = sedes.find(k => k !== id)
  const projectId = 'demo-lanchita-' + id
  const base = url + '/v1/projects/' + projectId + '/databases/(default)/documents/'
  const reglas = readFileSync('firestore.rules.example','utf8').replaceAll('__SEDE__',id)
  const carga = await fetch(url+'/emulator/v1/projects/'+projectId+':securityRules',{
    method:'PUT', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:reglas}]}})
  })
  assert.ok(carga.ok, await carga.text())
  const clientes = []
  async function abrir(uid, perfil, sede = id) {
    if (perfil) {
      const r = await fetch(base+'pos_operadores/'+uid,{method:'PATCH',
        headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
        body:JSON.stringify({fields:{activo:{booleanValue:true},sede:{stringValue:sede},perfil:{stringValue:perfil}}})})
      assert.ok(r.ok,await r.text())
    }
    const db=initializeFirestore(initializeApp({projectId,apiKey:'demo'},uid),{ignoreUndefinedProperties:true})
    connectFirestoreEmulator(db,host,port,perfil ? {mockUserToken:{sub:uid}} : {})
    clientes.push(db)
    return db
  }

  globalThis.location = {pathname:'/pos/'+id+'/caja'}
  globalThis.window = new EventTarget()
  window.addEventListener('pos-error',event => { throw Error(event.detail) })
  globalThis.emuladorLocal = await abrir('gerente',centro?'marco':'don_marco')
  // Inyectar únicamente el adaptador Firebase. Usar las transacciones reales del POS.
  registerHooks({load(url,ctx,next) {
    if (url.endsWith('/pos/services/firebase.js')) return {format:'module',shortCircuit:true,
      source:'export const db = globalThis.emuladorLocal; export const isFirebaseEnabled = true;'}
    return next(url,ctx)
  }})
  const {store} = await import('../src/pos/services/db.js')
  const ventas = await import('../src/pos/services/ventas.js')
  const {completarFaltantes} = await import('../src/pos/services/seed.js')
  const {consolidarCierre, cerrarCaja} = await import('../src/pos/services/caja.js')
  const {hoyISO} = await import('../src/pos/services/format.js')
  function esperar(suscribir, valida) {
    return new Promise((resolve,reject)=>{
      const timeout = setTimeout(()=>{cancelar(); reject(Error('La suscripción no recibió la actualización'))},12000)
      const cancelar=suscribir(datos=>{
        if (!valida(datos)) return
        clearTimeout(timeout)
        cancelar()
        resolve(datos)
      },reject)
    })
  }
  try {
    await completarFaltantes()
    const publica=await abrir('publica')
    const empleado=await abrir('local',centro?'mozo_p1':'mozo_1')
    const ajeno=await abrir('ajeno',centro?'don_marco':'marco',otro)
    const ref=doc(publica,'configuracion_web','carta_publica')
    const productoId=centro?'leche_tigre':'cev-1'
    const mesaId=centro?'p1-m01':'mesa_01'
    const producto=(await ventas.listarProductos()).find(p=>p.id===productoId)
    const varianteId=producto.variantes[0].id
    const carta=esperar((cb,error)=>onSnapshot(ref,s=>cb(leerCarta(s.data(),id)),error),
      platos=>platos?.some(p=>p.id===productoId && !p.disponible && p.price===40))
    await ventas.publicarCarta({id:productoId,varianteId,precio:40,disponible:false})
    await carta
    const mesa=await store.get('mesas',mesaId)
    await assert.rejects(ventas.guardarComanda(mesa,[pedido(producto)],operador),/agotado/)
    await ventas.publicarCarta({id:productoId,varianteId,precio:40,disponible:true})
    const consultar = async ()=>(await ventas.listarProductos()).find(p=>p.id===productoId)
    const p = await consultar()
    const [receta]=p.variantes[0].receta
    const saldo = async () => {
      const s=await store.get(centro?receta.zona:'insumos',receta.itemId)
      return centro?s.cantidad:s.stock
    }
    let n=0
    for (const metodoPago of ['EFECTIVO','YAPE','PLIN','VISA','MIXTO']) {
      const stock=await saldo()
      const antes=await store.get('mesas',mesaId)
      await ventas.guardarComanda(antes,[pedido(p)],operador)
      const primera=await store.get('mesas',mesaId)
      await ventas.guardarComanda(primera,[pedido(p,2)],operador)
      await assert.rejects(ventas.guardarComanda(primera,[],operador),/cambiado/)
      await assert.rejects(ventas.registrarVenta({...operador,mesaId,metodoPago:'YAPE',comandaEsperada:primera.comanda}),/cambiado/)
      const actual=await store.get('mesas',mesaId)
      const pagos=metodoPago==='MIXTO'?[{metodo:'EFECTIVO',monto:35},{metodo:'PLIN',monto:45}]:undefined
      const registro=esperar(cb=>ventas.subscribeVentasDia(hoyISO(),cb),rows=>rows.length===n+1)
      const flujo=esperar(cb=>store.subscribe('movimientos_caja',[],cb),rows=>rows.length===n+(pagos?2:1))
      const venta=await ventas.registrarVenta({...operador,mesaId,metodoPago,pagos,comandaEsperada:actual.comanda})
      assert.equal(venta.total,80)
      assert.equal(venta.sede,id)
      assert.equal((await registro).find(v=>v.id===venta.id).metodoPago,metodoPago)
      assert.equal((await flujo).filter(m=>m.ventaId===venta.id).reduce((s,m)=>s+m.monto,0),80)
      assert.equal((await store.get('mesas',mesaId)).estado,'LIBRE')
      assert.ok(Math.abs((await saldo()) - stock + receta.cantidad*2)<0.00001)
      n++
    }
    const cierre=consolidarCierre({ventas:await store.list('ventas')})
    assert.equal(cierre.totalIngresos,400)
    assert.equal(cierre.efectivoTeorico,115)
    await cerrarCaja(hoyISO(),cierre,115,'Prueba',operador)
    assert.equal((await store.get('cajas',hoyISO())).sede,id)
    assert.ok((await store.list('kardex_inventario')).length>=5)
    assert.ok((await getDoc(doc(empleado,'mesas',mesaId))).exists())
    for (const col of ['ventas','mesas','cajas','cierres_caja','movimientos_caja','insumos','kardex_inventario','productos']) {
      for (const cliente of [publica,ajeno]) await assert.rejects(getDoc(doc(cliente,col,'prueba')), {code:'permission-denied'})
    }
    setLogLevel('silent') // Las dos denegaciones esperadas del SDK se verifican abajo.
    await assert.rejects(setDoc(doc(empleado,'configuracion_web','carta_publica'),{sede:id,platos:[]}),{code:'permission-denied'})
    await assert.rejects(setDoc(doc(globalThis.emuladorLocal,'mesas','ajena'),{sede:otro}),{code:'permission-denied'})
    setLogLevel('warn')
    console.log(id, 'OK · carta en vivo, 5 cobros, stock, kardex, cierre, permisos y aislamiento')
  } finally { await Promise.all(clientes.map(db=>terminate(db))) }
}
