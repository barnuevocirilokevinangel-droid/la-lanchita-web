import { useStation } from '../context/StationContext.jsx'
import { useEffect, useMemo, useState } from 'react'
import { subscribeMesas, subscribeProductos, subscribeTodasVentas } from '../services/ventas.js'
import { store } from '../services/db.js'
import { esNuevo } from '../sede.js'
import { INITIAL_BATCHES } from '../data/nuevoChimbote.js'
import { mesasBase } from '../data/mesas.js'
import { colecciones, inventario, metodo, recientes, ticket } from './datos.js'

export function useDatos() {
  const {can,perfilActivo} = useStation()
  const esAdmin = ['ADMIN','GERENCIA'].includes(perfilActivo.rol)
  const [stock,setStock] = useState({})
  const [catalogo,setCatalogo] = useState([])
  const [salesHistory,setSales] = useState([])
  const [movs,setMovs] = useState([])
  const [kardexMovimientos,setKardex] = useState([])
  const [cierresCaja,setCierres] = useState([])
  const [producciones,setLotes] = useState([])
  const [mesas,setMesas] = useState(mesasBase)
  const [anteriores,setAnteriores] = useState([])
  const [ready,setReady] = useState(!can('abrirMesas'))
  useEffect(() => {
    const subs = [
      can('abrirMesas') && subscribeMesas(rows => { setMesas(rows); setReady(true) }),
      subscribeProductos(setCatalogo),
      (can('cobrar') || esAdmin) && subscribeTodasVentas(rows => setSales(recientes(rows).filter(v => v.estado !== 'CONSUMO_INTERNO').map(ticket))),
      (can('cobrar') || esAdmin) && store.subscribe('movimientos_caja',[],rows => setMovs(recientes(rows).map(m => ({
        ...m, metodoPago: metodo(m.metodoPago || m.metodo), detalle:m.detalle || m.justificacion,
        tipo:m.tipo === 'EGRESO' ? 'EGRESO_GASTO' : m.tipo,
      })))),
      can('almacen') && store.subscribe('kardex_inventario',[],rows => setKardex(recientes(rows).map(m => ({
        ...m, origen:m.origen || m.zonaOrigen, destino:m.destino || m.zonaDestino,
        stockAnterior:m.stockAnterior ?? m.cantidadAnterior, stockNuevo:m.stockNuevo ?? m.cantidadNueva,
        tipo:m.tipo === 'VENTA' ? 'VENTA_POS' : m.tipo,
      })))),
      esAdmin && store.subscribe('cierres_caja',[],rows => setCierres(recientes(rows))),
      ...colecciones.map(zona => store.subscribe(zona,[],rows => setStock(prev => ({...prev, [zona]:inventario(rows,zona)})))),
    ]
    if (esNuevo) {
      if (can('almacen')) subs.push(store.subscribe('producciones',[],setLotes))
      if (can('abrirMesas')) subs.push(store.subscribe('cuentas_activas',[],setAnteriores))
    }
    return () => subs.filter(Boolean).forEach(unsub => unsub())
  },[can,esAdmin])
  const supplies = useMemo(() => Object.values(stock).flat(), [stock])
  const batches = esNuevo ? INITIAL_BATCHES.map(b => ({...b,
    currentStock: b.currentStock + producciones.filter(p => p.batchId === b.id).length})) : []
  const accounts = useMemo(() => {
    const actuales = mesas.filter(m => m.comanda?.items?.length).map(m => ({
      id:m.id, nombre:m.nombreMesa, split:m.comanda.split,
      openedAt:Date.parse(m.comanda.abiertaEn),
      itemsCount:m.comanda.items.reduce((n,i) => n + i.cantidad,0),
      total:m.comanda.items.reduce((n,i) => n + i.precio*i.cantidad,0),
      cart:Object.fromEntries(m.comanda.items.map(i => [i.id || (i.varianteId && i.varianteId !== 'unico' ? i.productoId + '__' + i.varianteId : i.productoId),i.cantidad])),
    }))
    return actuales.concat(anteriores.map(a=>({...a,anterior:true})).filter(a => !mesas.some(m => m.nombreMesa === a.nombre && (m.comanda || m.cuentaAnterior === a.id))))
  }, [mesas,anteriores])
  // Las ventas anteriores a la unificación solo figuran en el historial.
  // Proyectar sus importes sin escribir de nuevo en la caja ni duplicar tickets.
  const movimientosCaja = useMemo(() => {
    const ids = new Set(movs.map(m => m.ventaId))
    const faltantes = salesHistory.filter(v => v.mesaId && v.estado !== 'Anulada' && !ids.has(v.id)
      && !movs.some(m => m.tipo === 'INGRESO_VENTA' && m.detalle?.includes(v.nroComprobante)))
    return recientes([...movs,...faltantes.map(v => ({id:'venta-'+v.id,tsMs:v.tsMs,tipo:'INGRESO_VENTA',
      detalle:v.mesa+' · '+v.nroComprobante,categoria:'Ventas Comanda',usuario:v.responsable,
      monto:v.total,metodoPago:v.metodoPago,estacionId:v.area}))])
  },[movs,salesHistory])
  const cajaEntries = useMemo(() => movimientosCaja.filter(m => ['EGRESO_GASTO','COMPRA_ALMACEN'].includes(m.tipo)), [movimientosCaja])
  return {catalogo,supplies,batches,salesHistory,movimientosCaja,kardexMovimientos,cierresCaja,cajaEntries,mesas,accounts,ready}
}
