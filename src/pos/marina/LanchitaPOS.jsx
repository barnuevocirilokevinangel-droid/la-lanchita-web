import { cartaPublica } from '../../carta.js'
import React, { useState, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import {
  Package,
  Flame,
  Fish,
  UtensilsCrossed,
  Wine,
  Coffee,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  CreditCard,
  Banknote,
  QrCode,
  Users,
  Printer,
  AlertTriangle,
  Receipt,
  X,
  PlusCircle,
  Layers,
  TrendingUp,
  Cloud,
  RefreshCw,
  Sparkles,
  PackageOpen,
  ArrowDownToLine,
  Edit3,
  LayoutGrid,
  ClipboardList,
  Clock,
  Lock,
  LogOut,
  KeyRound,
  Search
} from 'lucide-react';

import HistorialCajaView from './views/HistorialCajaView';
import KardexView from './views/KardexView';
import HistorialVentasView from './views/HistorialVentasView';
import CierreCajaView from './views/CierreCajaView';
import { useStation } from '../context/StationContext'
import { sede, esNuevo, SEDES } from '../sede'
import { ambientes, mesasBase } from '../data/mesas'
import { CATEGORIES as categoriasNuevo, INVENTORY_CATEGORIES as gruposNuevo, PROFILES as perfilesNuevo } from '../data/nuevoChimbote'
import { ZONAS, PERFILES_OPERADOR } from '../services/catalogos'
import { guardarComanda, registrarVenta } from '../services/ventas'
import { buildAuditMeta, store } from '../services/db'
import { completarFaltantes } from '../services/seed'
import { anular, movimientoStock, itemComanda, pagoERP, platos, rucActual, ticket } from './datos'
import { useDatos } from './useDatos'

const PROFILES = esNuevo ? perfilesNuevo : Object.values(PERFILES_OPERADOR).map(p => ({
  id:p.id, name:p.nombre, role:p.rol === 'MOZO' ? 'mozo_caja' : 'admin', icon:p.rol === 'MOZO' ? '💼' : '👑'
}))
const zonas = ambientes.map(a => ({...a, key:a.id.toLowerCase()}))
const zonaNombre = key => zonas.find(a => a.key === key)?.label || key
const pinDemo = id => String(7401 + PROFILES.findIndex(p => p.id === id))
const autorizar = pin => sede.demo && PROFILES.some(p => p.role === 'admin' && pinDemo(p.id) === pin)
const INVENTORY_CATEGORIES = esNuevo ? gruposNuevo : Object.entries(ZONAS).map(([key,title]) => ({ key,title,match:[key],icon:'Package' }))
const STOCK_UNLOCK_MS = 5 * 60 * 1000;

const PAY_METHODS = [
  { key: 'efectivo', label: 'Efectivo', icon: Banknote, color: 'text-emerald-600', active: 'border-[#059669] bg-emerald-50 text-emerald-950' },
  { key: 'yape', label: 'Yape', icon: QrCode, color: 'text-purple-600', active: 'border-purple-600 bg-purple-50 text-purple-950' },
  { key: 'plin', label: 'Plin', icon: QrCode, color: 'text-cyan-600', active: 'border-cyan-600 bg-cyan-50 text-cyan-950' },
  { key: 'tarjeta', label: 'Tarjeta', icon: CreditCard, color: 'text-sky-600', active: 'border-sky-600 bg-sky-50 text-sky-950' },
];

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const normalizeText = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
const mesaOf = (name) => String(name).split(' - ')[0];
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const normMethod = (m) => (m === 'yape' || m === 'yape_plin' ? 'yape' : m);

// Módulos ERP Restorant de Navegación Unificada
const ERP_NAV_TABS = [
  { id: 'ventas', label: 'POS Ventas', emoji: '🛒', roles: ['admin', 'cocina_barra', 'mozo_caja'] },
  { id: 'registro_ventas', label: 'Registro Ventas', emoji: '📑', roles: ['admin', 'cocina_barra', 'mozo_caja'] },
  { id: 'inventario', label: 'Insumos', emoji: '📦', roles: ['admin', 'cocina_barra', 'mozo_caja'] },
  { id: 'kardex', label: 'Kardex Multi-Zona', emoji: '🔄', roles: ['admin', 'cocina_barra'] },
  { id: 'produccion', label: 'Producción', emoji: '🔥', roles: ['admin', 'cocina_barra'] },
  { id: 'caja_flujo', label: 'Flujo de Caja', emoji: '💵', roles: ['admin', 'mozo_caja'], altIds: ['caja'] },
  { id: 'cierres', label: 'Arqueos & Cierres', emoji: '🪙', roles: ['admin'] },
  { id: 'resumen', label: 'Resumen', emoji: '📊', roles: ['admin'] },
  { id: 'admin', label: 'Admin', emoji: '⚙️', roles: ['admin'] },
];

const cartKey = (cart) =>
  Object.entries(cart || {})
    .filter(([, q]) => q > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, q]) => `${id}:${q}`)
    .join('|');
const splitKey = (split) =>
  split ? `${split.n}/` + (split.pagos || []).map((p) => `${p.idx}:${p.monto}:${p.metodo}`).join('|') : '';

const saleMs = (s) => s.tsMs || (s.timestamp ? Date.parse(s.timestamp) : null);
const isToday = (ms) => {
  if (!ms) return true;
  return new Date(ms).toDateString() === new Date().toDateString();
};
const salePayments = (s) =>
  Array.isArray(s.pagos) && s.pagos.length
    ? s.pagos.map((p) => ({ metodo: normMethod(p.metodo), monto: Number(p.monto) || 0 }))
    : [{ metodo: normMethod(s.metodoPago), monto: Number(s.total) || 0 }];
const formatElapsed = (ms) => {
  const m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
export default function LanchitaPOS() {
  const {operadorId, operador:activeUser, can, cambiarOperador, salir, rol} = useStation()
  const authSession = {userId:operadorId, role:PROFILES.find(p => p.id === operadorId).role}
  const actor = {operadorId, operador:activeUser, estacion:rol}
  const [activeTab, setActiveTab] = useState(authSession.role === 'cocina_barra' ? 'produccion' : 'ventas')
  const [cambio, setCambio] = useState(false)
  const [ruc, setRuc] = useState(rucActual)
  const {catalogo,supplies,batches,salesHistory,movimientosCaja,kardexMovimientos,cierresCaja,cajaEntries,mesas,accounts,ready} = useDatos()
  const [selectedTable, setSelectedTable] = useState(() => localStorage.getItem(sede.prefijo+'table') || mesasBase[0].nombreMesa)
  const principal = mesas.find(m => m.nombreMesa === mesaOf(selectedTable)) || mesasBase[0]
  const mesa = mesas.find(m => m.nombreMesa === selectedTable) || {...principal, nombreMesa:selectedTable, id:slugify(selectedTable), comanda:null}
  const activeArea = principal.modalidad.toLowerCase()
  const TABLES = mesas.filter(m => m.nombreMesa && !m.nombreMesa.includes(' - ')).map(m => ({
    name:m.nombreMesa, emoji:({TERRAZA:'☀️',KARAOKE:'🎤',LLEVAR:'🥡',DELIVERY:'🛵'})[m.modalidad] || '🐟'
  }))
  const piso = principal.piso
  const products = platos(catalogo,supplies,piso)
  const CATEGORIES = (() => {
    const cats = esNuevo ? [...categoriasNuevo] : []
    for (const p of products) {
      if (!cats.some(c => c.key === p.category)) cats.push({...categoriasNuevo[cats.length % categoriasNuevo.length], key:p.category,title:p.category})
    }
    return cats
  })()
  const isFirestoreOnline = !sede.demo && ready
  const isLoadingSupplies = !ready
  const movements = kardexMovimientos.map(m => ({...m, nombreInsumo:m.nombreProducto, cantidad:m.cantidadMovida}))
  const [pinError, setPinError] = useState('');
  // Modal para desbloqueo de Admin si un mozo/cocina intenta entrar
  const [showAdminUnlockModal, setShowAdminUnlockModal] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinError, setAdminPinError] = useState('');
  // Modal de Creación / Edición de Producto / Plato
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [productForm, setProductForm] = useState({
    id: '',
    name: '',
    category: 'ceviches',
    price: '',
    zonaDespacho: 'zona_cocina_salon',
    tipoProducto: 'ELABORADO', // 'DIRECTO' | 'ELABORADO'
    stockInicial: '24',
    alertaMinima: '5',
    unidadMedida: 'unid',
    linkExistingSupply: false,
    supplyId: '',
    ingredients: [{ supplyId: '', qty: '', label: '' }],
  });

  const [isProcessingSale, setIsProcessingSale] = useState(false);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Modales Inventario
  const [showNewSupplyModal, setShowNewSupplyModal] = useState(false);
  const [isCreatingSupply, setIsCreatingSupply] = useState(false);
  const [newSupplyForm, setNewSupplyForm] = useState({
    nombre: '',
    categoria: 'Cocina Marina',
    unidad: 'kg',
    stock: '',
    alertaMinima: '',
    zona: 'zona_cocina_salon',
  });

  const [editSupplyModal, setEditSupplyModal] = useState(null);
  const [isEditingSupply, setIsEditingSupply] = useState(false);

  const [showRestockModal, setShowRestockModal] = useState(null);
  const [selectedRestockId, setSelectedRestockId] = useState('');
  const [restockAmount, setRestockAmount] = useState('');

  // Comanda actual
  const [orderCart, setOrderCart] = useState({});
  const [showTablesModal, setShowTablesModal] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now);
  const [payTab, setPayTab] = useState('unico'); // 'unico' | 'dividir'
  const [splitN, setSplitN] = useState(2);
  const [splitPayments, setSplitPayments] = useState([]);
  const [splitMethods, setSplitMethods] = useState({});

  // Kardex y control de acceso a stock
  const [showKardexModal, setShowKardexModal] = useState(false);
  const [kardexFilter, setKardexFilter] = useState('TODOS');
  const [movementType, setMovementType] = useState('INGRESO');
  const [stockUnlockUntil, setStockUnlockUntil] = useState(0);
  const [showStockPinModal, setShowStockPinModal] = useState(false);
  const [stockPinInput, setStockPinInput] = useState('');
  const [stockPinError, setStockPinError] = useState('');
  const pendingStockActionRef = useRef(null);

  const [pendingTab, setPendingTab] = useState(null);

  // Modales POS
  const [showPayModal, setShowPayModal] = useState(false);
  const [receiptModal, setReceiptModal] = useState(null);

  // Pago
  const [paymentMethod, setPaymentMethod] = useState('efectivo');
  const [cashGiven, setCashGiven] = useState('');

  // Acordeones abiertos
  const [openAccordions, setOpenAccordions] = useState({
    ceviches: true,
    chicharrones: true,
    calientes: true,
    tragos: true,
    bebidas: true,
  });

  // Buscadores instantáneos en POS e Inventario
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [supplySearchTerm, setSupplySearchTerm] = useState('');
  const posSearchInputRef = useRef(null);
  const supplySearchInputRef = useRef(null);

  // Atajo de teclado '/' para enfocar el buscador de POS Ventas y Esc para limpiar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (activeTab !== 'ventas') return;
      const target = e.target;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === '/' && !isInput) {
        e.preventDefault();
        posSearchInputRef.current?.focus();
      }

      if (e.key === 'Escape' && target === posSearchInputRef.current) {
        setProductSearchTerm('');
        posSearchInputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab]);

  // Filtrado reactivo de platos para POS con useMemo (insensible a mayúsculas y acentos)
  const normalizedProductSearch = useMemo(
    () => normalizeText(productSearchTerm),
    [productSearchTerm]
  );

  const filteredProducts = (() => {
    if (!normalizedProductSearch) return products;
    return products.filter((prod) => {
      const nameNorm = normalizeText(prod.name);
      const catNorm = normalizeText(prod.category);
      const ingredientsNorm = (prod.ingredients || [])
        .map((i) => normalizeText(i.label))
        .join(' ');
      return (
        nameNorm.includes(normalizedProductSearch) ||
        catNorm.includes(normalizedProductSearch) ||
        ingredientsNorm.includes(normalizedProductSearch)
      );
    });
  })();

  // Filtrado reactivo de insumos para Inventario con useMemo (por nombre, código/id, categoría o unidad)
  const normalizedSupplySearch = useMemo(
    () => normalizeText(supplySearchTerm),
    [supplySearchTerm]
  );

  const filteredSupplies = useMemo(() => {
    if (!normalizedSupplySearch) return supplies;
    return supplies.filter((s) => {
      const nameNorm = normalizeText(s.nombre);
      const idNorm = normalizeText(s.id);
      const catNorm = normalizeText(s.categoria);
      const unitNorm = normalizeText(s.unidad);
      return (
        nameNorm.includes(normalizedSupplySearch) ||
        idNorm.includes(normalizedSupplySearch) ||
        catNorm.includes(normalizedSupplySearch) ||
        unitNorm.includes(normalizedSupplySearch)
      );
    });
  }, [supplies, normalizedSupplySearch]);

  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  };

  // Reloj para el "tiempo abierta" de cada mesa
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const loadAccountIntoWorkspace = (acc) => {
    setOrderCart(acc?.cart || {});
    setSplitPayments(acc?.split?.pagos || []);
    setSplitN(acc?.split?.n || 2);
    setSplitMethods({});
    setPayTab('unico');
  };

  const currentSplit = () =>
    splitPayments.length > 0 ? { n: splitN, pagos: splitPayments } : null;
  const pendingWrites = useRef(0)
  const pending = useRef(Promise.resolve())
  const busy = useRef(false)
  const last = useRef('')
  const cuenta = accounts.find(a => a.nombre === selectedTable)
  const signature = (name,cart,split) => name + '/' + cartKey(cart) + '/' + splitKey(split)
  const remote = signature(selectedTable, cuenta?.cart, cuenta?.split)
  const local = signature(selectedTable, orderCart, currentSplit())
  const persistAccount = () => {
    if (!can('abrirMesas') || !ready || busy.current || local === last.current) return pending.current
    const items = Object.entries(orderCart).filter(([,n]) => n > 0).map(([id,qty]) => {
      const p = products.find(p => p.id === id)
      return p && itemComanda(p,qty)
    })
    if (items.some(i => !i)) return Promise.reject(new Error('Hay un plato no disponible en la carta. Revisa la cuenta.'))
    last.current = local
    const split = currentSplit()
    pending.current = pending.current.catch(() => {}).then(() => guardarComanda(mesa,items,{...actor,split,cuentaAnterior:cuenta?.anterior ? cuenta.id : null}))
    return pending.current
  }
  // Solo los cambios de la cuenta remota hidratan la mesa. Los cambios
  // del cajero se encolan por separado para no sobrescribir una edición local.
  const recibirCuenta = useEffectEvent(() => {
    if (!ready || busy.current) return
    if (!last.current || (local === last.current && local !== remote && !pendingWrites.current)) {
      last.current = remote
      loadAccountIntoWorkspace(cuenta)
    }
  })
  useEffect(() => { recibirCuenta() },[ready,remote])
  const guardarCuenta = useEffectEvent(() => {
    if (!ready || !last.current || busy.current || local === last.current) return
    pendingWrites.current++
    persistAccount().catch(err => {
      last.current = ''
      showToast('error',err.message)
    }).finally(() => pendingWrites.current--)
  })
  useEffect(() => { guardarCuenta() },[local])

  const handleSwitchTable = async name => {
    try {
      await persistAccount()
      const acc = accounts.find(a => a.nombre === name)
      last.current = signature(name,acc?.cart,acc?.split)
      setSelectedTable(name)
      localStorage.setItem(sede.prefijo+'table',name)
      loadAccountIntoWorkspace(acc)
      setShowTablesModal(false)
      setCashGiven('')
    } catch (e) { showToast('error', e.message) }
  }

  const switchBranch = async id => {
    try {
      await persistAccount()
      const target = SEDES.find(s => s.id === id)
      if (sede.demo) localStorage.setItem('lanchita_' + id.replace('-', '_') + '_demo_user',
        target.id === 'centro' ? 'marco' : 'don_marco')
      window.location.assign('/pos/' + id + (sede.demo ? '/demo' : ''))
    } catch (e) { showToast('error', e.message) }
  }
  const handleLogout = () => sede.demo ? setCambio(true) : salir()
  const handleVerifyAdminPin = () => {
    if (!autorizar(adminPinInput)) return setAdminPinError(sede.demo ? 'PIN incorrecto' : 'Inicia sesión como administrador')
    setShowAdminUnlockModal(false)
    setActiveTab(pendingTab || 'admin')
    setPendingTab(null)
  }
  const getAccountBadges = () => {
    const map = new Map();
    accounts.forEach((a) => {
      map.set(a.nombre, {
        name: a.nombre,
        total: Number(a.total) || 0,
        count: Number(a.itemsCount) || 0,
        openedAt: a.openedAt || a.updatedAt || nowTick,
        split: !!(a.split && a.split.pagos && a.split.pagos.length),
      });
    });
    const live = map.get(selectedTable);
    map.set(selectedTable, {
      name: selectedTable,
      total: totalOrderAmount,
      count: totalOrderCount,
      openedAt: live?.openedAt || nowTick,
      split: splitPayments.length > 0,
    });
    return [...map.values()]
      .filter((b) => b.name === selectedTable || b.count > 0)
      .sort((a, b) => a.openedAt - b.openedAt);
  };

  const handleNewSubaccount = (tableName) => {
    const prefix = `${tableName} - Cuenta `;
    const nums = getAccountBadges()
      .filter((b) => b.name.startsWith(prefix))
      .map((b) => Number(b.name.slice(prefix.length)) || 0);
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    handleSwitchTable(`${prefix}${next}`);
  };

  const checkProductAvailability = (product) => {
    const committedSupplies = {};
    Object.entries(orderCart).forEach(([prodId, qty]) => {
      if (qty > 0) {
        const prod = products.find((p) => p.id === prodId);
        if (prod) {
          if (prod.tipoProducto === 'DIRECTO' && prod.supplyId) {
            committedSupplies[prod.supplyId] = (committedSupplies[prod.supplyId] || 0) + 1 * qty;
          } else if (prod.ingredients) {
            prod.ingredients.forEach((ing) => {
              committedSupplies[ing.supplyId] = (committedSupplies[ing.supplyId] || 0) + ing.qty * qty;
            });
          }
        }
      }
    });

    if (product.tipoProducto === 'DIRECTO' && product.supplyId) {
      const supply = supplies.find((s) => s.id === product.supplyId);
      const alreadyUsed = committedSupplies[product.supplyId] || 0;
      const available = supply ? supply.stock - alreadyUsed : 0;
      if (!supply || available < 1) {
        return {
          canAdd: false,
          missingSupplyName: supply?.nombre || product.name,
          unit: supply?.unidad || 'unid',
          availableStock: Math.max(0, available),
        };
      }
    }

    if (product.ingredients && product.ingredients.length > 0) {
      for (const ing of product.ingredients) {
        const supply = supplies.find((s) => s.id === ing.supplyId);
        if (!supply) continue;
        const alreadyUsed = committedSupplies[ing.supplyId] || 0;
        const available = supply.stock - alreadyUsed;
        if (available < ing.qty) {
          return {
            canAdd: false,
            missingSupplyName: supply.nombre,
            unit: supply.unidad,
            availableStock: Math.max(0, available),
          };
        }
      }
    }

    return { canAdd: true };
  };

  const handleAddProduct = (product) => {
    if (splitPayments.length > 0) {
      showToast('error', 'La cuenta tiene pagos parciales. Anúlalos desde el cobro para modificar el pedido.');
      return;
    }
    const availability = checkProductAvailability(product);
    if (!availability.canAdd) {
      showToast(
        'error',
        `Agotado: Falta "${availability.missingSupplyName}" (Quedan: ${availability.availableStock} ${availability.unit})`
      );
      return;
    }
    setOrderCart((prev) => ({
      ...prev,
      [product.id]: (prev[product.id] || 0) + 1,
    }));
  };

  const handleRemoveProduct = (productId) => {
    if (splitPayments.length > 0) {
      showToast('error', 'La cuenta tiene pagos parciales. Anúlalos desde el cobro para modificar el pedido.');
      return;
    }
    setOrderCart((prev) => {
      const current = prev[productId] || 0;
      if (current <= 1) {
        const updated = { ...prev };
        delete updated[productId];
        return updated;
      }
      return { ...prev, [productId]: current - 1 };
    });
  };

  const orderItems = Object.entries(orderCart)
      .map(([id, qty]) => {
        const prod = products.find((p) => p.id === id);
        if (!prod || qty <= 0) return null;
        return {
          ...prod,
          qty,
          subtotal: prod.price * qty,
        };
      })
      .filter(Boolean);


  const totalOrderAmount = round2(orderItems.reduce((acc, it) => acc + it.subtotal, 0))
  const totalOrderCount = orderItems.reduce((acc, it) => acc + it.qty, 0)

  const finalizeSale = async pagos => {
    if (!can('cobrar') || busy.current || !orderItems.length) return
    setIsProcessingSale(true)
    const saved = persistAccount()
    busy.current = true
    try {
      await saved
      if (cuenta?.anterior && !mesa.comanda) {
        await guardarComanda(mesa,orderItems.map(it => itemComanda(it,it.qty)),{...actor,cuentaAnterior:cuenta.id})
      }
      const partes = pagos.map(pagoERP)
      const metodos = new Set(partes.map(p => p.metodo))
      const venta = await registrarVenta({
        ...actor, mesaId:mesa.id, area:activeArea, ruc, pagos:partes,
        metodoPago:metodos.size === 1 ? partes[0].metodo : 'MIXTO',
        comprobante:{tipo:'TICKET'}, montoRecibido:pagos[0].montoRecibido,
      })
      setReceiptModal(ticket(venta))
      last.current = signature(selectedTable,{},null)
      setOrderCart({})
      setShowPayModal(false)
      setCashGiven('')
      setSplitPayments([])
      setSplitN(2)
      setSplitMethods({})
      setPayTab('unico')
      setPaymentMethod('efectivo')
    } catch (e) {
      showToast('error',e.message)
    } finally {
      busy.current = false
      setIsProcessingSale(false)
    }
  }
  const handleAnularVenta = (venta,motivo) => anular(venta,motivo,actor)
  const handleNuevoEgresoCaja = egreso => store.atomic(async tx => {
    const data = {...egreso,...buildAuditMeta(actor),area:activeArea}
    tx.create('movimientos_caja',data)
    tx.create('historial_caja',data)
  })
  const handleRegistrarKardex = registro => {
    const sup = supplies.find(s => s.id === registro.productoId)
    if (registro.tipo === 'TRASLADO' && !esNuevo) {
      const destino = supplies.find(s=>s.itemId === sup.itemId && s.zona === registro.destino)
      if (!destino || registro.origen !== sup.zona) throw new Error('Selecciona un insumo disponible en las dos zonas o usa Almacén y traslados.')
      return movimientoStock([{sup,delta:-registro.cantidadMovida,registro},{sup:destino,delta:registro.cantidadMovida,registro}],actor,'TRASLADO',registro.motivo)
    }
    return movimientoStock([{sup,delta:registro.stockNuevo-registro.stockAnterior,registro}],actor,registro.tipo,registro.motivo)
  }
  const handleGuardarCierre = cierre => store.atomic(async tx => {
    if (accounts.some(a=>a.itemsCount>0)) throw new Error('Liquida las cuentas abiertas antes del cierre.')
    const audit = buildAuditMeta(actor)
    tx.create('cierres_caja',{...cierre,...audit,ruc,area:activeArea})
    tx.create('movimientos_caja',{...audit,tipo:'CIERRE',categoria:'Cierre Diario',detalle:'Arqueo '+cierre.turno,
      metodoPago:'efectivo',monto:cierre.totalEfectivo,area:activeArea})
  })
  const handleSeedInitialData = async () => {
    if (authSession.role !== 'admin' || !window.confirm('¿Completar los registros faltantes de '+sede.nombre+'?')) return
    setIsSeeding(true)
    try { showToast('success', (await completarFaltantes())+' registros agregados') }
    catch(e) { showToast('error',e.message) }
    finally { setIsSeeding(false) }
  }
  const handleConfirmSale = () => {
    const numCash = Number(cashGiven) || totalOrderAmount;
    const change = paymentMethod === 'efectivo' && numCash >= totalOrderAmount ? numCash - totalOrderAmount : 0;
    return finalizeSale([
      {
        persona: null,
        monto: totalOrderAmount,
        metodo: paymentMethod,
        montoRecibido: paymentMethod === 'efectivo' ? numCash : null,
        vuelto: paymentMethod === 'efectivo' ? change : 0,
      },
    ]);
  };

  // =========================================================================
  // DIVISIÓN DE CUENTA (SPLIT BILL) EN PARTES IGUALES
  // =========================================================================
  const splitShares = (() => {
    const n = Math.max(2, splitN);
    const base = Math.floor((totalOrderAmount / n) * 100) / 100;
    const shares = Array(n).fill(base);
    shares[n - 1] = round2(totalOrderAmount - base * (n - 1));
    return shares;
  })();

  const splitPaidAmount = round2(splitPayments.reduce((acc, p) => acc + p.monto, 0));
  const splitIsComplete = totalOrderAmount > 0 && splitPaidAmount >= round2(totalOrderAmount) - 0.004;

  const handlePaySplitShare = async (idx) => {
    if (splitPayments.some((p) => p.idx === idx)) return;
    const metodo = splitMethods[idx] || 'efectivo';
    const next = [
      ...splitPayments,
      {
        idx,
        persona: idx + 1,
        monto: splitShares[idx],
        metodo,
        ts: nowTick,
        cobrador: activeUser,
      },
    ];
    setSplitPayments(next);

    const paid = round2(next.reduce((acc, p) => acc + p.monto, 0));
    if (paid >= round2(totalOrderAmount) - 0.004) {
      await finalizeSale(next.map((p) => ({ persona: p.persona, monto: p.monto, metodo: p.metodo })));
    } else {
      showToast('success', `Persona ${idx + 1}: S/ ${splitShares[idx].toFixed(2)} cobrado. Faltan S/ ${(totalOrderAmount - paid).toFixed(2)}.`);
    }
  };

  const handleFinalizeSplit = () =>
    finalizeSale(splitPayments.map((p) => ({ persona: p.persona, monto: p.monto, metodo: p.metodo })));

  const handleResetSplit = () => {
    if (!window.confirm('¿Anular los pagos parciales registrados de esta cuenta?')) return;
    setSplitPayments([]);
    setSplitMethods({});
    showToast('info', 'Pagos parciales anulados.');
  };
  const handleOpenProductModal = (prod = null) => {
    if (prod) {
      const isDirect = prod.tipoProducto === 'DIRECTO' || (!prod.ingredients || prod.ingredients.length === 0);
      const directSup = supplies.find((s) => s.id === (prod.supplyId || prod.id));
      setEditingProduct(prod);
      setProductForm({
        id: prod.id,
        name: prod.name || '',
        category: prod.category || 'ceviches',
        price: prod.price !== undefined ? prod.price.toString() : '',
        zonaDespacho: prod.zonaDespacho || (['tragos', 'bebidas'].includes(prod.category) ? 'zona_bar_terraza' : 'zona_cocina_salon'),
        tipoProducto: isDirect ? 'DIRECTO' : 'ELABORADO',
        stockInicial: directSup ? directSup.stock.toString() : '24',
        alertaMinima: directSup ? directSup.alertaMinima.toString() : '5',
        unidadMedida: directSup?.unidad || 'unid',
        linkExistingSupply: !!prod.supplyId,
        supplyId: prod.supplyId || (directSup ? directSup.id : ''),
        ingredients: prod.ingredients && prod.ingredients.length > 0
          ? prod.ingredients.map((ing) => ({
              supplyId: ing.supplyId || '',
              qty: ing.qty !== undefined ? ing.qty.toString() : '',
              label: ing.label || '',
            }))
          : [{ supplyId: supplies[0]?.id || '', qty: '', label: '' }],
      });
    } else {
      setEditingProduct(null);
      setProductForm({
        id: '',
        name: '',
        category: 'ceviches',
        price: '',
        zonaDespacho: 'zona_cocina_salon',
        tipoProducto: 'ELABORADO',
        stockInicial: '24',
        alertaMinima: '5',
        unidadMedida: 'unid',
        linkExistingSupply: false,
        supplyId: '',
        ingredients: [{ supplyId: supplies[0]?.id || '', qty: '', label: '' }],
      });
    }
    setShowProductModal(true);
  };

  const handleAddIngredientRow = () => {
    setProductForm((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        { supplyId: supplies[0]?.id || '', qty: '', label: '' },
      ],
    }));
  };

  const handleRemoveIngredientRow = (idx) => {
    setProductForm((prev) => {
      const updated = prev.ingredients.filter((_, i) => i !== idx);
      return {
        ...prev,
        ingredients: updated.length > 0 ? updated : [{ supplyId: supplies[0]?.id || '', qty: '', label: '' }],
      };
    });
  };

  const handleUpdateIngredient = (idx, field, value) => {
    setProductForm((prev) => {
      const nextIngs = [...prev.ingredients];
      const cur = { ...nextIngs[idx], [field]: value };
      if (field === 'supplyId' || field === 'qty') {
        const targetSupId = field === 'supplyId' ? value : cur.supplyId;
        const targetQty = field === 'qty' ? value : cur.qty;
        const sup = supplies.find((s) => s.id === targetSupId);
        if (sup && targetQty) {
          cur.label = `${targetQty}${sup.unidad === 'g' || sup.unidad === 'kg' ? sup.unidad : ' ' + sup.unidad} ${sup.nombre}`;
        }
      }
      nextIngs[idx] = cur;
      return { ...prev, ingredients: nextIngs };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.name.trim()) {
      showToast('error', 'El nombre del producto no puede estar vacío.');
      return;
    }
    const priceNum = Number(productForm.price);
    if (isNaN(priceNum) || priceNum < 0) {
      showToast('error', 'Ingresa un precio de venta válido.');
      return;
    }

    setIsSavingProduct(true);
    try {
      const isDirect = productForm.tipoProducto === 'DIRECTO';
      const prodSlug = slugify(productForm.name);
      const prodId = editingProduct ? editingProduct.id : `prod_${prodSlug}_${crypto.randomUUID().slice(0, 8)}`;

      let crearInsumo
      let finalSupplyId = null;
      let finalIngredients = [];

      if (isDirect) {
        finalSupplyId = productForm.supplyId || editingProduct?.supplyId || `insumo_${prodSlug}`;
        const supData = {
          id: finalSupplyId,
          nombre: productForm.name.trim(),
          categoria: productForm.zonaDespacho === 'zona_bar_terraza' ? 'Barra & Tragos' : 'Cocina Marina',
          unidad: productForm.unidadMedida || 'unid',
          stock: Number(productForm.stockInicial) || 0,
          alertaMinima: Number(productForm.alertaMinima) || 5,
          zona: productForm.zonaDespacho,
        };

        if (!supplies.some(s => s.id === finalSupplyId)) crearInsumo = supData

        finalIngredients = [
          {
            supplyId: finalSupplyId,
            qty: 1,
            label: `1 ${productForm.unidadMedida || 'unid'} ${productForm.name.trim()}`,
          },
        ];
      } else {
        finalIngredients = productForm.ingredients
          .filter((ing) => ing.supplyId && Number(ing.qty) > 0)
          .map((ing) => {
            const sup = supplies.find((s) => s.id === ing.supplyId);
            const unit = sup?.unidad || '';
            const qtyNum = Number(ing.qty);
            const defaultLabel = `${qtyNum}${unit === 'g' || unit === 'kg' ? unit : ' ' + unit} ${sup?.nombre || ing.supplyId}`;
            return {
              supplyId: ing.supplyId,
              qty: qtyNum,
              label: ing.label?.trim() || defaultLabel,
            };
          });
      }

      const productPayload = {
        id: prodId,
        name: productForm.name.trim(),
        category: productForm.category,
        price: round2(priceNum),
        tipoProducto: productForm.tipoProducto,
        zonaDespacho: productForm.zonaDespacho,
        supplyId: finalSupplyId,
        ingredients: finalIngredients,
        updatedAt: buildAuditMeta(actor).createdAt,
      };


      await store.atomic(async tx => {
        if (crearInsumo) tx.set('insumos',finalSupplyId,crearInsumo)
        tx.set('productos',prodId,productPayload,{merge:true})
      })
      showToast(
        'success',
        editingProduct
          ? `¡Plato "${productPayload.name}" actualizado con éxito!`
          : `¡Plato "${productPayload.name}" creado y guardado en carta marina!`
      );
      setShowProductModal(false);
      await publicar([...catalogo.filter(p=>p.id !== prodId),productPayload])
    } catch (err) {
      console.error('Error guardando producto:', err);
      showToast('error', `Error al guardar producto: ${err.message || 'Error desconocido'}`);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm('¿Seguro que deseas eliminar este producto de la carta marina?')) return;
    try {

      await store.set('productos',productId,{activo:false},{merge:true})
      setShowProductModal(false);
      showToast('info', 'Producto eliminado de la carta marina.');
      await publicar(catalogo.filter(p => p.id !== productId))
    } catch (err) {
      console.error('Error al eliminar producto:', err);
      showToast('error', `Error al eliminar producto: ${err.message}`);
    }
  };

  // =========================================================================
  // GESTIÓN MANUAL DE INSUMOS (CREAR, EDITAR, ELIMINAR, RESTOCK)
  // =========================================================================
  const handleCreateNewSupply = (e) => {
    e.preventDefault();
    if (!newSupplyForm.nombre.trim()) return;

    ensureStockAuth(async () => {
      setIsCreatingSupply(true);

      try {
        const selectedZone = newSupplyForm.zona || (['Barra & Tragos', 'Bebidas & Refrescos'].includes(newSupplyForm.categoria) ? 'zona_bar_terraza' : 'zona_cocina_salon');
        const newSupplyData = {
          nombre: newSupplyForm.nombre.trim(),
          categoria: newSupplyForm.categoria,
          unidad: newSupplyForm.unidad,
          stock: Number(newSupplyForm.stock) || 0,
          alertaMinima: Number(newSupplyForm.alertaMinima) || 0,
          zona: selectedZone,
        };


        await store.atomic(async tx => {
          const id = tx.create('insumos',newSupplyData)
          tx.create('kardex_inventario',{...buildAuditMeta(actor),tipo:'INGRESO',productoId:id,
            nombreProducto:newSupplyData.nombre, stockAnterior:0,stockNuevo:newSupplyData.stock,
            cantidadMovida:newSupplyData.stock, unidad:newSupplyData.unidad, destino:newSupplyData.zona, motivo:'Alta de insumo'})
        })
        showToast('success','Insumo registrado')
        setNewSupplyForm({
          nombre: '',
          categoria: 'Cocina Marina',
          unidad: 'kg',
          stock: '',
          alertaMinima: '',
          zona: 'zona_cocina_salon',
        });
        setShowNewSupplyModal(false);
      } catch (err) {
        console.error('Error creando insumo:', err);
        showToast('error', `Error al crear insumo: ${err.message}`);
      } finally {
        setIsCreatingSupply(false);
      }
    });
  };

  const handleEditSupplySubmit = (e) => {
    e.preventDefault();
    if (!editSupplyModal) return;

    ensureStockAuth(async () => {
      setIsEditingSupply(true);

      try {
        const updatedData = {
          nombre: editSupplyModal.nombre.trim(),
          categoria: editSupplyModal.categoria,
          unidad: editSupplyModal.unidad,
          stock: Number(editSupplyModal.stock) || 0,
          alertaMinima: Number(editSupplyModal.alertaMinima) || 0,
        };

        const prevSupply = supplies.find((s) => s.id === editSupplyModal.id);
        const prevStock = Number(prevSupply?.stock) || 0;
        const diff = round2(updatedData.stock - prevStock);

        await movimientoStock([{sup:prevSupply,delta:diff,datos:updatedData}],actor,'AJUSTE','Edición de insumo')
        setEditSupplyModal(null);
      } catch (err) {
        console.error('Error editando insumo:', err);
        showToast('error', `Error al editar: ${err.message}`);
      } finally {
        setIsEditingSupply(false);
      }
    });
  };

  const handleDeleteSupply = async (supplyId, supplyName) => {
    if (
      !window.confirm(
        `¿Estás seguro de eliminar "${supplyName}" del inventario?\nEsta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    try {

      if (products.some(p => p.ingredients?.some(i => i.supplyId === supplyId) || p.supplyId === supplyId)) {
        throw new Error('Este insumo está vinculado a la carta')
      }
      await store.set('insumos',supplyId,{activo:false},{merge:true})
      showToast('success','Insumo retirado')
    } catch (err) {
      console.error('Error eliminando insumo:', err);
      showToast('error', `Error al eliminar: ${err.message}`);
    }
  };

  // -------------------------------------------------------------------------
  // CONTROL DE ACCESO A STOCK (Don Marco o encargado con PIN)
  // -------------------------------------------------------------------------
  const ensureStockAuth = (action) => {
    if (!sede.demo && can('almacen')) return action()
    if (authSession?.role === 'admin' || Date.now() < stockUnlockUntil) {
      action();
      return;
    }
    pendingStockActionRef.current = action;
    setStockPinInput('');
    setStockPinError('');
    setShowStockPinModal(true);
  };

  const handleVerifyStockPin = () => {
    if (autorizar(stockPinInput)) {
      setStockUnlockUntil(Date.now() + STOCK_UNLOCK_MS);
      setShowStockPinModal(false);
      setStockPinInput('');
      setStockPinError('');
      const action = pendingStockActionRef.current;
      pendingStockActionRef.current = null;
      showToast('success', 'Autorización de encargado válida por 5 minutos.');
      if (action) action();
    } else {
      setStockPinError('PIN incorrecto. Solicita el PIN a Don Marco.');
    }
  };

  // -------------------------------------------------------------------------
  const applyStockMovement = async (sup, tipo, delta) => {
    const stockAnterior = Number(sup.stock) || 0;
    const stockNuevo = round2(stockAnterior + delta);

    if (stockNuevo < 0) {
      showToast('error', `Stock insuficiente: solo quedan ${stockAnterior} ${sup.unidad}.`);
      return false;
    }


    await movimientoStock([{sup,delta}],actor,tipo,'Movimiento de almacén')
    return true;
  };

  const handleQuickAdjustStock = (supplyId, delta) => {
    const sup = supplies.find((s) => s.id === supplyId);
    if (!sup) return;

    ensureStockAuth(async () => {
      try {
        const ok = await applyStockMovement(sup, 'AJUSTE', delta);
        if (ok) showToast('success', `Stock actualizado (${delta > 0 ? `+${delta}` : delta}) y registrado en Kardex.`);
      } catch (err) {
        console.error('Error ajustando stock:', err);
        showToast('error', `Error al ajustar stock: ${err.message}`);
      }
    });
  };

  const activeRestockSupply = useMemo(() => {
    if (!showRestockModal) return null;
    if (showRestockModal.isGeneral) {
      return supplies.find((s) => s.id === selectedRestockId) || supplies[0] || null;
    }
    return showRestockModal;
  }, [showRestockModal, selectedRestockId, supplies]);

  const handleRestockSubmit = (e) => {
    e.preventDefault();
    const raw = Number(restockAmount);
    if (!activeRestockSupply || !raw) return;

    let delta = raw;
    if (movementType === 'INGRESO') delta = Math.abs(raw);
    if (movementType === 'MERMA') delta = -Math.abs(raw);

    const sup = activeRestockSupply;
    const tipo = movementType;

    ensureStockAuth(async () => {
      try {
        const ok = await applyStockMovement(sup, tipo, delta);
        if (ok) {
          showToast('success', `${tipo}: ${delta > 0 ? '+' : ''}${delta} ${sup.unidad} registrado en Kardex.`);
          setShowRestockModal(null);
          setRestockAmount('');
          setMovementType('INGRESO');
        }
      } catch (error) {
        console.error('Error en movimiento de stock:', error);
        showToast('error', `Error: ${error.message}`);
      }
    });
  };

  const handlePrepareBatch = async (batch) => {
    for (const req of batch.requirements) {
      const sup = supplies.find((s) => s.id === req.supplyId);
      if (!sup || sup.stock < req.qty) {
        showToast(
          'error',
          `Falta insumo: "${sup ? sup.nombre : req.supplyId}". Requiere ${req.qty} ${sup?.unidad || ''}`
        );
        return;
      }
    }

    if (
      !window.confirm(
        `¿Confirmas preparar "${batch.name}"?\nSe descontará del almacén y sumará al stock de bases de cocina/barra.`
      )
    ) {
      return;
    }

    setIsProcessingBatch(true);

    try {

      const cambios = batch.requirements.map(r => ({sup:supplies.find(s => s.id === r.supplyId), delta:-r.qty}))
      if (batch.outputSupplyId) cambios.push({sup:supplies.find(s => s.id === batch.outputSupplyId), delta:batch.outputUnits || 1})
      await movimientoStock(cambios,actor,'PRODUCCION',batch.name,batch)
      showToast('success','Lote registrado')
    } catch (e) { showToast('error',e.message) }
    finally {setIsProcessingBatch(false)}
  }
  const dailySummary = useMemo(() => {
    const todaySales = salesHistory.filter((s) => s.estado !== 'Anulada' && isToday(saleMs(s)));

    const total = todaySales.reduce((acc, s) => acc + (Number(s.total) || 0), 0);

    // Desglose por método considerando pagos divididos (pagos[]) y ventas simples
    const byMethod = { efectivo: 0, yape: 0, tarjeta: 0 };
    todaySales.forEach((s) => {
      salePayments(s).forEach((p) => {
        if (p.metodo === 'plin') byMethod.yape += p.monto; else if (byMethod[p.metodo] !== undefined) byMethod[p.metodo] += p.monto;
      });
    });

    const byArea = {
      salon: todaySales
        .filter((s) => s.area === 'salon')
        .reduce((acc, s) => acc + (Number(s.total) || 0), 0),
      terraza: todaySales
        .filter((s) => s.area === 'terraza')
        .reduce((acc, s) => acc + (Number(s.total) || 0), 0),
    };

    let totalUnits = 0;
    const prodCounts = {};
    todaySales.forEach((s) => {
      (s.items || []).forEach((it) => {
        totalUnits += it.qty || 1;
        prodCounts[it.nombre || it.name] = (prodCounts[it.nombre || it.name] || 0) + (it.qty || 1);
      });
    });

    return {
      todaySales,
      total,
      byMethod,
      byArea,
      ticketsCount: todaySales.length,
      totalUnits,
      prodCounts,
    };
  }, [salesHistory]);

  // Flujo de caja del día (auditoría del dueño)
  const cajaSummary = useMemo(() => {
    const salidas = cajaEntries.filter((c) => isToday(c.tsMs));
    const totalSalidas = round2(salidas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0));
    const efectivoVentas = round2(dailySummary.byMethod.efectivo);
    return {
      salidas,
      totalSalidas,
      efectivoVentas,
      salidasEfectivo: round2(salidas.filter(c=>c.metodoPago === 'efectivo').reduce((n,c)=>n+c.monto,0)),
      yape: round2(dailySummary.byMethod.yape),
      tarjeta: round2(dailySummary.byMethod.tarjeta),
      digital: round2(dailySummary.byMethod.yape + dailySummary.byMethod.tarjeta),
      total: round2(dailySummary.total),
      tickets: dailySummary.ticketsCount,
    };
  }, [cajaEntries, dailySummary]);

  const renderHeader = () => {
    const currentProfile = PROFILES.find((p) => p.name === activeUser || p.id === authSession?.userId);
    const profileIcon = currentProfile?.icon || '👤';

    return (
      <header className="sticky top-0 z-40 bg-[#0F172A] text-white border-b border-slate-800 shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          {/* Logo y Estado Online */}
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400 flex items-center justify-center shadow-inner">
              <Fish className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="font-extrabold text-sm sm:text-base leading-none text-slate-100 flex items-center gap-1.5">
                La Lanchita
                {isFirestoreOnline ? (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    En vivo
                  </span>
                ) : (
                  <span
                    className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1"
                    title="Las pruebas quedan en este navegador"
                  >
                    <Cloud className="w-2.5 h-2.5 text-amber-400" />
                    {sede.demo ? 'Demo' : 'Conectando…'}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400">RUC {ruc}</span>
            </div>
          </div>

          {/* Selector de Área, Perfil y Botón Salir */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 max-md:w-full">
            {authSession.role === 'admin' ? (
              <select value={sede.id} aria-label="Sede" className="max-w-36 cursor-pointer rounded-xl bg-slate-800 border border-slate-600 p-1.5 text-xs font-bold text-amber-300" onChange={e => switchBranch(e.target.value)}>
                {SEDES.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            ) : <span className="text-xs">{sede.nombre}</span>}
            <div className="flex max-w-full overflow-auto p-1 rounded-full border border-slate-700 shadow-inner max-md:order-last max-md:w-full max-md:justify-center">
              {zonas.filter(z => !esNuevo || z.id !== 'LLEVAR').map(z =>
                <button key={z.key} type="button" onClick={() => handleSwitchTable(mesas.find(m => m.modalidad === z.id).nombreMesa)}
                  className={'px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ' + (activeArea === z.key ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white')}>
                  {z.label}
                </button>)}
            </div>
            {/* Pill de Perfil Activo */}
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 text-slate-200 text-xs font-semibold rounded-full px-2.5 py-1 shadow-inner">
              <span className="text-sm">{profileIcon}</span>
              <span className="font-bold text-slate-100 max-w-[85px] sm:max-w-[120px] truncate">
                {activeUser}
              </span>
              {authSession?.role === 'admin' && (
                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-400/40 px-1 py-0.2 rounded font-extrabold uppercase hidden sm:inline">
                  Admin
                </span>
              )}
            </div>

            {/* Botón Cerrar Turno / Salir */}
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-300 border border-slate-700 hover:border-red-500/40 text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
              title="Cerrar turno / Cambiar operador"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>

        {/* Barra de Módulos ERP Restorant La Lanchita (Barra de Navegación Única) */}
        <div className="bg-[#1E293B] border-t border-slate-700/80 px-2 sm:px-4 py-1.5 select-none shadow-inner">
          <div className="max-w-6xl mx-auto flex items-center gap-1 sm:gap-1.5 overflow-x-auto py-0.5 text-xs no-scrollbar">
            {ERP_NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id || (tab.altIds && tab.altIds.includes(activeTab));
              const userRole = authSession?.role || 'admin';
              const isRestricted = !tab.roles.includes(userRole) || (['registro_ventas','caja_flujo'].includes(tab.id) && !can('cobrar'));

              const handleNavClick = () => {
                if (!isRestricted) {
                  setActiveTab(tab.id);
                } else {
                  if (!sede.demo) return showToast('error', 'Inicia sesión como administrador para entrar.')
                  setPendingTab(tab.id);
                  setShowAdminUnlockModal(true);
                  setAdminPinInput('');
                  setAdminPinError('');
                }
              };

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={handleNavClick}
                  className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 text-xs flex-shrink-0 active:scale-95 ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 font-black shadow-md border border-amber-300 ring-2 ring-amber-400/30'
                      : isRestricted
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 font-medium opacity-75'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800 font-semibold'
                  }`}
                  title={isRestricted ? `${tab.label} (Requiere PIN de Administrador)` : tab.label}
                >
                  <span className="text-sm leading-none">{tab.emoji}</span>
                  <span>{tab.label}</span>
                  {isRestricted && (
                    <Lock className="w-3 h-3 text-amber-400/80 ml-0.5 flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>
    );
  };

  // BANNER DE TOAST FEEDBACK
  const renderToast = () => {
    if (!toastMessage) return null;

    const bgMap = {
      success: 'bg-emerald-600 text-white border-emerald-500',
      error: 'bg-red-600 text-white border-red-500',
      info: 'bg-[#0F172A] text-amber-300 border-slate-700',
    };

    return (
      <div className="fixed top-14 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-2 duration-200">
        <div
          className={`px-4 py-2.5 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 pointer-events-auto ${
            bgMap[toastMessage.type] || bgMap.info
          }`}
        >
          {toastMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          {toastMessage.type === 'error' && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
          {toastMessage.type === 'info' && <Sparkles className="w-4 h-4 flex-shrink-0" />}
          <span>{toastMessage.text}</span>
        </div>
      </div>
    );
  };

  // 1. PESTAÑA: VENTAS (VINCULACIÓN ESTRICTA DE INSUMOS Y BUSCADOR INSTANTÁNEO)
  const renderVentasTab = () => {
    return (
      <div className="space-y-4 pb-24 pt-2">
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowTablesModal(true)}
              className="flex-1 min-w-0 flex items-center gap-2.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-xl px-3 py-2 transition active:scale-98 cursor-pointer shadow-xs"
            >
              <LayoutGrid className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div className="text-left min-w-0">
                <div className="text-[10px] text-amber-400 uppercase font-extrabold tracking-wider leading-none">
                  Cuenta activa
                </div>
                <div className="text-sm font-black truncate mt-0.5">{selectedTable}</div>
              </div>
              <ChevronDown className="w-4 h-4 ml-auto text-slate-300 flex-shrink-0" />
            </button>

            {orderItems.length > 0 && (
              <button
                onClick={() => {
                  if (splitPayments.length > 0) {
                    showToast('error', 'La cuenta tiene pagos parciales. Anúlalos desde el cobro antes de limpiar.');
                    return;
                  }
                  if (window.confirm('¿Vaciar la comanda actual?')) setOrderCart({});
                }}
                className="flex items-center gap-1 text-xs text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-2.5 rounded-xl border border-red-200 font-semibold transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>

          {/* Cuentas abiertas en paralelo: cambio rápido sin perder pedidos */}
          {(() => {
            const badges = getAccountBadges();
            if (badges.length === 0) return null;
            return (
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {badges.map((b) => {
                  const isCurrent = b.name === selectedTable;
                  return (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => handleSwitchTable(b.name)}
                      className={`flex-shrink-0 px-3 py-1.5 rounded-xl border-2 text-left transition cursor-pointer active:scale-95 ${
                        isCurrent
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-[11px] font-black text-slate-900 leading-tight">{b.name}</div>
                      <div className="flex items-center gap-1.5 text-[10px] font-bold mt-0.5">
                        <span className="text-emerald-700 font-mono">S/ {b.total.toFixed(2)}</span>
                        <span className="text-slate-400 flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {formatElapsed(b.openedAt)}
                        </span>
                        {b.split && <span className="text-purple-600">÷</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* BUSCADOR INSTANTÁNEO EN POS / VENTAS */}
        <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-amber-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-500/20 rounded-xl transition-all">
              <div className="pl-3 pr-2 text-slate-400 flex items-center">
                <Search className="w-4 h-4 text-amber-600" />
              </div>
              <input
                ref={posSearchInputRef}
                type="text"
                value={productSearchTerm}
                onChange={(e) => setProductSearchTerm(e.target.value)}
                placeholder="🔍 Buscar plato o bebida (ej. ceviche mixto, pilsen, arroz)..."
                className="w-full bg-transparent py-2.5 pr-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <div className="flex items-center gap-1 pr-2.5">
                {productSearchTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearchTerm('');
                      posSearchInputRef.current?.focus();
                    }}
                    className="w-6 h-6 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
                    title="Limpiar búsqueda (Esc)"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span
                    onClick={() => posSearchInputRef.current?.focus()}
                    className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-500 shadow-xs cursor-pointer"
                    title="Presiona '/' para buscar"
                  >
                    /
                  </span>
                )}
              </div>
            </div>

            {esNuevo && authSession?.role !== 'mozo_caja' && (
              <button
                type="button"
                onClick={() => handleOpenProductModal()}
                className="bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm whitespace-nowrap"
                title="Crear un nuevo plato elaborado o producto directo"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">+ Nuevo Producto / Plato</span>
                <span className="sm:hidden">+ Plato</span>
              </button>
            )}
          </div>

          {normalizedProductSearch && (
            <div className="mt-2 flex items-center justify-between text-xs px-1">
              <span className="font-bold text-slate-700">
                {filteredProducts.length === 1
                  ? '1 plato o bebida encontrado'
                  : `${filteredProducts.length} platos o bebidas encontrados`}
              </span>
              <button
                type="button"
                onClick={() => setProductSearchTerm('')}
                className="text-amber-700 hover:text-amber-800 font-bold underline cursor-pointer text-[11px]"
              >
                Limpiar filtro
              </button>
            </div>
          )}
        </div>

        {/* LISTADO DE CATEGORÍAS Y PLATOS */}
        {normalizedProductSearch && filteredProducts.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-xs my-2">
            <Search className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-800">
              No encontramos ningún plato o bebida
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No hay opciones en la carta marina ni bebidas que coincidan con &ldquo;
              <span className="text-slate-800 font-semibold">{productSearchTerm}</span>&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setProductSearchTerm('');
                posSearchInputRef.current?.focus();
              }}
              className="mt-3.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {CATEGORIES.map((cat) => {
              const catProducts = filteredProducts.filter((p) => p.category === cat.key);
              if (catProducts.length === 0) return null;
              const isOpen = normalizedProductSearch ? true : openAccordions[cat.key] !== false;
              const categoryOrderCount = catProducts.reduce(
                (acc, p) => acc + (orderCart[p.id] || 0),
                0
              );

              return (
                <div
                  key={cat.key}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all duration-200"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordions((prev) => ({ ...prev, [cat.key]: prev[cat.key] === false }))
                    }
                    className={`w-full px-4 py-3 flex items-center justify-between text-left transition select-none cursor-pointer border-b ${
                      cat.headerBg
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl drop-shadow-xs">{cat.emoji}</span>
                      <div>
                        <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                          {cat.title}
                        </h3>
                        <span className="text-[11px] opacity-80 font-medium">
                          {normalizedProductSearch
                            ? `${catProducts.length} ${catProducts.length === 1 ? 'coincidencia' : 'coincidencias'}`
                            : `${catProducts.length} opciones en carta`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {categoryOrderCount > 0 && (
                        <span className="bg-[#0F172A] text-amber-400 font-black text-xs px-2.5 py-0.5 rounded-full shadow-xs">
                          {categoryOrderCount} en pedido
                        </span>
                      )}
                      <div className="w-7 h-7 rounded-full bg-white/70 flex items-center justify-center text-slate-700 shadow-xs">
                        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50/50">
                      {catProducts.map((prod) => {
                        const qty = orderCart[prod.id] || 0;
                        const availability = checkProductAvailability(prod);
                        const isBlocked = !availability.canAdd;

                        return (
                          <div
                            key={prod.id}
                            className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                              qty > 0
                                ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-300'
                                : 'bg-white border-slate-200'
                            } ${isBlocked && qty === 0 ? 'opacity-70 bg-slate-100' : ''}`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0 pr-1">
                                  <h4 className="font-bold text-slate-900 text-sm leading-snug">
                                    {prod.name}
                                  </h4>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                                      {prod.zonaDespacho === 'zona_bar_terraza' ? '🎤 Bar Karaoke' : '🐟 Cocina Marina'}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  {esNuevo && authSession?.role !== 'mozo_caja' && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenProductModal(prod);
                                      }}
                                      className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                      title="Editar receta, precio o zona del plato"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <span className="text-base font-black text-[#0F172A] whitespace-nowrap font-mono">
                                    S/ {prod.price.toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              {/* STOCK PARA PRODUCTO DIRECTO vs BADGES PARA PLATO ELABORADO */}
                              {prod.tipoProducto === 'DIRECTO' ? (
                                <div className="mt-2.5">
                                  {(() => {
                                    const directSup = supplies.find((s) => s.id === (prod.supplyId || prod.id));
                                    const currentStock = directSup ? Number(directSup.stock) : 0;
                                    const minAlert = Number(directSup?.alertaMinima) || 5;
                                    const unitName = directSup?.unidad || 'botellas';
                                    const isLow = currentStock <= minAlert && currentStock > 0;
                                    const isOut = currentStock <= 0;

                                    return (
                                      <div
                                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${
                                          isOut
                                            ? 'bg-red-50 text-red-700 border-red-200'
                                            : isLow
                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        }`}
                                      >
                                        <Package className="w-3.5 h-3.5" />
                                        <span>
                                          Stock disponible:{' '}
                                          <strong className="font-mono text-sm">{currentStock}</strong> {unitName}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </div>
                              ) : (
                                (prod.ingredients && prod.ingredients.length > 0) && (
                                  <div className="mt-2">
                                    <div className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mb-1">
                                      Insumos por plato:
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {prod.ingredients.map((ing, idx) => (
                                        <span
                                          key={idx}
                                          className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200 font-medium"
                                        >
                                          {ing.label}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )
                              )}

                              {/* Alerta de bloqueo inteligente */}
                              {isBlocked && (
                                <div className="mt-2 text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-1 rounded-md flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0" />
                                  <span>Agotado por falta de insumos ({availability.missingSupplyName})</span>
                                </div>
                              )}
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                              <span className="text-[11px] text-slate-500 font-medium">
                                {qty > 0 ? `Subtotal: S/ ${(prod.price * qty).toFixed(2)}` : 'Añadir'}
                              </span>

                              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                                <button
                                  type="button"
                                  aria-label={'Quitar ' + prod.name}
                                  disabled={!can('abrirMesas') || qty === 0}
                                  onClick={() => handleRemoveProduct(prod.id)}
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-black transition active:scale-90 ${
                                    qty > 0
                                      ? 'bg-white text-slate-800 shadow-xs hover:bg-slate-200 cursor-pointer'
                                      : 'text-slate-300 cursor-not-allowed'
                                  }`}
                                >
                                  <Minus className="w-4 h-4" />
                                </button>

                                <span className="w-6 text-center text-sm font-black text-slate-900 font-mono">
                                  {qty}
                                </span>

                                <button
                                  type="button"
                                  aria-label={'Añadir ' + prod.name}
                                  disabled={!can('abrirMesas') || isBlocked}
                                  onClick={() => handleAddProduct(prod)}
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-black transition active:scale-90 ${
                                    isBlocked
                                      ? 'opacity-50 cursor-not-allowed bg-slate-300 text-slate-500'
                                      : 'bg-[#0F172A] text-white shadow-xs hover:bg-slate-800 cursor-pointer'
                                  }`}
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {totalOrderAmount > 0 && (
          <div className="fixed bottom-4 left-0 right-0 z-30 px-4 max-w-md mx-auto pointer-events-auto">
            <div className="bg-[#0F172A] text-white p-3.5 rounded-2xl shadow-2xl border border-slate-700 flex items-center justify-between gap-3 animate-in slide-in-from-bottom duration-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center shadow">
                  {totalOrderCount}
                </div>
                <div>
                  <div className="text-[11px] text-slate-300 font-semibold uppercase tracking-wider">
                    {selectedTable} • {zonaNombre(activeArea)}
                  </div>
                  <div className="text-lg font-black text-amber-400 font-mono">
                    S/ {totalOrderAmount.toFixed(2)}
                  </div>
                </div>
              </div>

              <button
                disabled={isProcessingSale}
                onClick={() => can("cobrar") ? setShowPayModal(true) : showToast("success","Pedido guardado para caja")}
                className="bg-[#059669] hover:bg-[#047857] text-white px-5 py-3 rounded-xl font-black text-sm tracking-wide shadow-lg flex items-center gap-2 active:scale-95 transition cursor-pointer"
              >
                <Receipt className="w-4 h-4" />
                <span>{!can('cobrar') ? 'Guardar pedido' : isProcessingSale ? 'Guardando...' : `Cobrar S/ ${totalOrderAmount.toFixed(2)}`}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // 2. PESTAÑA: INVENTARIO (CON BOTÓN DE SEMILLA INICIAL Y BUSCADOR INSTANTÁNEO)
  const renderInventarioTab = () => {
    // Normalizador de categoría para agrupar insumos flexiblemente
    const matchesCategory = (supCat, catConfig) => {
      if (!supCat) return catConfig.key === 'cocina';
      const c = supCat.toLowerCase().trim();
      return catConfig.match.some((m) => c.includes(m) || c === m);
    };

    return (
      <div className="space-y-4 pb-12 pt-2">
        {/* CABECERA DE INVENTARIO */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-600" />
                Inventario & Almacén de Insumos
              </h2>
              {isLoadingSupplies && (
                <RefreshCw className="w-3.5 h-3.5 text-amber-600 animate-spin" />
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Control de stock en tiempo real: los insumos se descuentan al confirmar cada venta
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* BOTÓN: CARGAR INVENTARIO INICIAL DE LA LANCHITA (Solo Admin) */}
            {authSession?.role === 'admin' && (
              <button
                type="button"
                disabled={isSeeding}
                onClick={handleSeedInitialData}
                className="bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-black px-3 py-2 rounded-xl flex items-center gap-1.5 transition active:scale-95 shadow-xs cursor-pointer"
                title="Inyecta los insumos oficiales en Firestore"
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>{isSeeding ? 'Cargando...' : '🌱 Cargar Inventario Inicial'}</span>
              </button>
            )}

            {/* BOTÓN: INGRESO DE MERCADERÍA (Admin y Cocina/Barra) */}
            {esNuevo && authSession?.role !== 'mozo_caja' && (
              <button
                type="button"
                disabled={supplies.length === 0}
                onClick={() => {
                  setShowRestockModal({ isGeneral: true });
                  setSelectedRestockId(supplies[0]?.id || '');
                  setRestockAmount('10');
                }}
                className={`text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 transition active:scale-95 shadow-xs ${
                  supplies.length === 0
                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                    : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 cursor-pointer'
                }`}
              >
                <ArrowDownToLine className="w-4 h-4 text-amber-600" />
                <span>📥 Ingreso</span>
              </button>
            )}

            {/* BOTÓN: + NUEVO INSUMO (Solo Admin y Cocina/Barra) */}
            {esNuevo && authSession?.role !== 'mozo_caja' && (
              <button
                type="button"
                onClick={() => setShowNewSupplyModal(true)}
                className="bg-[#059669] hover:bg-[#047857] text-white text-xs font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>+ Nuevo Insumo</span>
              </button>
            )}

            {/* BOTÓN: + NUEVO PRODUCTO / PLATO (Admin y Cocina/Barra) */}
            {esNuevo && authSession?.role !== 'mozo_caja' && (
              <button
                type="button"
                onClick={() => handleOpenProductModal()}
                className="bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md"
                title="Crear un plato elaborado con escandallo o producto de reventa directa"
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>+ Nuevo Producto / Plato</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowKardexModal(true)}
              className="bg-[#0F172A] hover:bg-slate-800 text-amber-400 text-xs font-black px-3 py-2 rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md"
            >
              <ClipboardList className="w-4 h-4" />
              <span>📋 Historial de Movimientos</span>
            </button>

            {/* Indicador de Solo Lectura para Mozo/Caja */}
            {authSession?.role === 'mozo_caja' && (
              <span className="text-xs bg-slate-100 border border-slate-300 text-slate-600 font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                <span>Modo Consulta (Solo Lectura)</span>
              </span>
            )}
          </div>
        </div>

        {/* BUSCADOR INSTANTÁNEO EN INSUMOS / INVENTARIO */}
        {supplies.length > 0 && (
          <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 focus-within:border-amber-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-500/20 rounded-xl transition-all">
              <div className="pl-3 pr-2 text-slate-400 flex items-center">
                <Search className="w-4 h-4 text-amber-600" />
              </div>
              <input
                ref={supplySearchInputRef}
                type="text"
                value={supplySearchTerm}
                onChange={(e) => setSupplySearchTerm(e.target.value)}
                placeholder="🔍 Buscar insumo o producto por nombre o código (ej. perico, limón, pilsen)..."
                className="w-full bg-transparent py-2.5 pr-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <div className="flex items-center gap-1 pr-2.5">
                {supplySearchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSupplySearchTerm('');
                      supplySearchInputRef.current?.focus();
                    }}
                    className="w-6 h-6 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {normalizedSupplySearch && (
              <div className="mt-2 flex items-center justify-between text-xs px-1">
                <span className="font-bold text-slate-700">
                  {filteredSupplies.length === 1
                    ? '1 insumo encontrado'
                    : `${filteredSupplies.length} insumos encontrados`}
                </span>
                <button
                  type="button"
                  onClick={() => setSupplySearchTerm('')}
                  className="text-amber-700 hover:text-amber-800 font-bold underline cursor-pointer text-[11px]"
                >
                  Limpiar filtro
                </button>
              </div>
            )}
          </div>
        )}

        {/* EMPTY STATE SI EL ALMACÉN ESTÁ VACÍO */}
        {supplies.length === 0 && (
          <div className="bg-white p-8 sm:p-12 rounded-3xl border-2 border-dashed border-slate-300 text-center shadow-xs max-w-lg mx-auto my-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500/10 border-2 border-amber-400 flex items-center justify-center text-amber-600 mb-4 shadow-inner">
              <PackageOpen className="w-10 h-10 text-amber-600" />
            </div>
            <h3 className="text-lg font-black text-slate-900">
              Aún no hay insumos registrados en el almacén
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
              El inventario de Cloud Firestore está vacío. Pulsa el botón a continuación para inyectar la semilla con los pescados, mariscos, limones y licores reales de La Lanchita.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                disabled={isSeeding}
                onClick={handleSeedInitialData}
                className="py-3 px-4 bg-[#0F172A] hover:bg-slate-800 text-amber-400 border border-amber-400/40 rounded-xl font-black text-xs shadow-md flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{isSeeding ? 'Inyectando en Firestore...' : '🌱 Cargar Inventario Inicial de La Lanchita'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNewSupplyModal(true)}
                className="py-3 px-4 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-black text-xs shadow-md flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Crear Insumo Manual</span>
              </button>
            </div>
          </div>
        )}

        {/* ESTADO VACÍO SI LA BÚSQUEDA NO DEVUELVE RESULTADOS */}
        {supplies.length > 0 && filteredSupplies.length === 0 && (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-xs my-2">
            <Search className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-800">
              No encontramos ningún insumo coincidente
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No hay insumos registrados que coincidan con &ldquo;
              <span className="text-slate-800 font-semibold">{supplySearchTerm}</span>&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSupplySearchTerm('');
                supplySearchInputRef.current?.focus();
              }}
              className="mt-3.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
        )}

        {/* LISTA DE INSUMOS CATEGORIZADA EN TIEMPO REAL */}
        {supplies.length > 0 &&
          INVENTORY_CATEGORIES.map((catConfig) => {
            const catSupplies = filteredSupplies.filter((s) => matchesCategory(s.categoria, catConfig));
            if (catSupplies.length === 0) return null;
            const IconComponent = {Fish, Wine, Coffee, Package, Layers}[catConfig.icon] || Package;

            return (
              <div
                key={catConfig.key}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <IconComponent className="w-4 h-4 text-slate-700" />
                    <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800">
                      {catConfig.title}
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">
                    {catSupplies.length} {catSupplies.length === 1 ? 'insumo' : 'insumos'}
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {catSupplies.map((sup) => {
                    const isDepleted = sup.stock <= 0;
                    const isLow = sup.stock <= sup.alertaMinima && !isDepleted;

                    return (
                      <div
                        key={sup.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 p-2 rounded-xl transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm truncate">
                              {sup.nombre}
                            </span>

                            {isDepleted ? (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-600 text-white animate-pulse shadow-xs">
                                ¡Agotado!
                              </span>
                            ) : isLow ? (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                                ⚠️ Stock Crítico
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                Óptimo
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 mt-1 text-slate-500 text-xs">
                            <span className="font-mono text-[11px] text-slate-400">
                              ID: {sup.id}
                            </span>
                            <span>•</span>
                            <span>
                              Mínimo: <b className="font-mono text-slate-700">{sup.alertaMinima} {sup.unidad}</b>
                            </span>
                          </div>
                        </div>

                        {/* Stock & Controles Ergonómicos */}
                        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                          <div className="text-left sm:text-right">
                            <div className="text-base font-black text-slate-900 font-mono leading-tight">
                              {sup.unidad === 'g' && sup.stock >= 1000
                                ? `${(sup.stock / 1000).toFixed(2)} kg`
                                : sup.unidad === 'ml' && sup.stock >= 1000
                                ? `${(sup.stock / 1000).toFixed(2)} L`
                                : `${sup.stock} ${sup.unidad}`}
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium">Stock en Vivo</span>
                          </div>

                          {authSession?.role !== 'mozo_caja' ? (
                            <div className="flex items-center gap-1.5">
                              {/* Restar rápido */}
                              <button
                                type="button"
                                onClick={() => handleQuickAdjustStock(sup.id, sup.unidad === 'g' ? -100 : -1)}
                                disabled={sup.stock <= 0}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center font-black transition active:scale-95 ${
                                  sup.stock <= 0
                                    ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer'
                                }`}
                                title={sup.unidad === 'g' ? 'Restar 100g' : 'Restar 1'}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>

                              {/* Sumar rápido */}
                              <button
                                type="button"
                                onClick={() => handleQuickAdjustStock(sup.id, sup.unidad === 'g' ? 100 : 1)}
                                className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 flex items-center justify-center font-black transition active:scale-95 cursor-pointer"
                                title={sup.unidad === 'g' ? 'Sumar 100g' : 'Sumar 1'}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>

                              {/* Ingreso modal detallado */}
                              <button
                                type="button"
                                onClick={() => {
                                  setShowRestockModal(sup);
                                  setRestockAmount(sup.unidad === 'g' ? '1000' : '10');
                                }}
                                className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 active:scale-95 transition cursor-pointer"
                                title="Ingreso de mercadería detallado"
                              >
                                <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="hidden sm:inline">+ Ingreso</span>
                              </button>

                              {/* Editar */}
                              <button
                                type="button"
                                onClick={() => setEditSupplyModal(sup)}
                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition active:scale-95 cursor-pointer"
                                title="Editar insumo"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Eliminar (Solo Admin) */}
                              {authSession?.role === 'admin' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSupply(sup.id, sup.nombre)}
                                  className="w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center transition active:scale-95 cursor-pointer"
                                  title="Eliminar insumo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center text-xs font-bold text-slate-400 gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                              <Lock className="w-3 h-3 text-slate-400" />
                              <span className="text-[10px]">Solo lectura</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </div>
    );
  };

  // 3. PESTAÑA: PRODUCCIÓN
  const renderProduccionTab = () => {
    return (
      <div className="space-y-4 pb-12 pt-2">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-600" />
            Producción de Bases & Lotes Previos
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Descuenta la materia prima y registra cada lote en el inventario.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          {!esNuevo && <a href={sede.base+'/almacen'} className="btn-primary">Gestionar insumos y traslados de Centro</a>}
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md uppercase">
                      {batch.category}
                    </span>
                    <h3 className="font-extrabold text-slate-900 text-base mt-1">
                      {batch.name}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Rendimiento: <span className="font-bold text-slate-700">{batch.yieldAmount}</span>
                    </div>
                  </div>

                  <div className="text-right bg-slate-50 border border-slate-200 p-2 rounded-xl">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Stock Listo</span>
                    <span className="text-lg font-black text-slate-900 font-mono">
                      {batch.currentStock} {batch.unit}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1.5 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    Materia prima requerida del almacén:
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {batch.requirements.map((req, idx) => {
                      const sup = supplies.find((s) => s.id === req.supplyId);
                      const hasEnough = sup && sup.stock >= req.qty;

                      return (
                        <div
                          key={idx}
                          className={`text-xs p-2 rounded-lg border flex items-center justify-between ${
                            hasEnough
                              ? 'bg-slate-50 border-slate-200 text-slate-800'
                              : 'bg-red-50 border-red-200 text-red-800'
                          }`}
                        >
                          <span>{req.label}</span>
                          <span className="text-[10px] font-bold">
                            {hasEnough ? '✅ Disponible' : '❌ Insuficiente'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={isProcessingBatch}
                  onClick={() => handlePrepareBatch(batch)}
                  className="bg-[#059669] hover:bg-[#047857] text-white px-5 py-2.5 rounded-xl font-black text-xs shadow-md flex items-center gap-2 active:scale-95 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isProcessingBatch ? 'Procesando en nube...' : '+ Preparar Lote'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // 4. PESTAÑA: RESUMEN (CIERRE DE CAJA DEL DÍA)
  const renderResumenTab = () => {
    return (
      <div className="space-y-4 pb-12 pt-2">
        <div className="bg-gradient-to-br from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-6 shadow-xl border border-slate-800 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              Cierre de Caja del Día
            </span>
            <span className="bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-slate-200 border border-white/10">
              {dailySummary.ticketsCount} Comandas
            </span>
          </div>

          <div className="mt-4">
            <span className="text-xs text-slate-400 font-semibold uppercase">TOTAL DEL DÍA</span>
            <div className="text-4xl sm:text-5xl font-black text-white font-mono tracking-tight mt-1">
              S/ {dailySummary.total.toFixed(2)}
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Platos y bebidas despachados hoy: <b className="text-amber-400">{dailySummary.totalUnits} unid.</b>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
            Desglose por Método de Pago
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-center">
              <Banknote className="w-4 h-4 mx-auto mb-1 text-emerald-700" />
              <div className="text-[11px] font-bold text-emerald-800">Efectivo</div>
              <div className="text-base font-black text-emerald-950 font-mono mt-0.5">
                S/ {dailySummary.byMethod.efectivo.toFixed(2)}
              </div>
            </div>

            <div className="bg-purple-50 border border-purple-200 p-3 rounded-xl text-center">
              <QrCode className="w-4 h-4 mx-auto mb-1 text-purple-700" />
              <div className="text-[11px] font-bold text-purple-800">Yape / Plin</div>
              <div className="text-base font-black text-purple-950 font-mono mt-0.5">
                S/ {dailySummary.byMethod.yape.toFixed(2)}
              </div>
            </div>

            <div className="bg-sky-50 border border-sky-200 p-3 rounded-xl text-center">
              <CreditCard className="w-4 h-4 mx-auto mb-1 text-sky-700" />
              <div className="text-[11px] font-bold text-sky-800">Tarjeta</div>
              <div className="text-base font-black text-sky-950 font-mono mt-0.5">
                S/ {dailySummary.byMethod.tarjeta.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
            Comparativa por Ambiente
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {zonas.map(z => <div className="rounded-xl bg-sky-50 p-3 text-sm font-bold" key={z.id}>{z.label}
              <p>S/ {dailySummary.todaySales.filter(v => v.area === z.key).reduce((total,v) => total + v.total,0).toFixed(2)}</p>
            </div>)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
            Detalle de Platos Despachados
          </h3>
          {Object.keys(dailySummary.prodCounts).length === 0 ? (
            <div className="text-center py-4 text-xs text-slate-400">
              No hay comandas registradas en la jornada de hoy.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {Object.entries(dailySummary.prodCounts).map(([name, qty]) => (
                <div key={name} className="py-2 flex justify-between items-center">
                  <span className="font-semibold text-slate-800">{name}</span>
                  <span className="font-black text-slate-900 font-mono bg-slate-100 px-2 py-0.5 rounded">
                    {qty} unid.
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };
  const publicar = async (rows = catalogo) => {
    if (sede.demo || authSession.role !== 'admin') return
    try {
      await store.set('configuracion_web','carta_publica',{sede:sede.id,platos:cartaPublica(rows)})
      showToast('success','Carta publicada')
    } catch { showToast('error','Carta guardada en POS. Revisa el permiso de publicación web.') }
  }
  const renderAdminTab = () => (
    <section className="mt-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-5">
      <h2 className="text-lg font-black">{sede.nombre} · Administración</h2>
      <form className="flex items-end gap-3" onSubmit={e => {
        e.preventDefault()
        const value = e.currentTarget.elements.ruc.value
        localStorage.setItem(sede.prefijo+'ruc',value)
        setRuc(value)
        showToast('success','RUC actualizado en esta terminal')
      }}>
        <label className="text-sm font-bold">RUC de esta sede en esta terminal
          <input className="input mt-2" defaultValue={ruc === 'Por configurar' ? '' : ruc} name="ruc" required pattern="[0-9]{11}" maxLength={11} inputMode="numeric" placeholder="11 dígitos"/>
        </label>
        <button className="btn bg-amber-400">Guardar</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries({gestion:'Comandas y precuentas',mozo:'Pedidos de mozo',maestros:'Catálogo y personal',almacen:'Almacén y traslados',auditoria:'Auditoría',config:'Estación e impresora','reportes-platos':'Platos más vendidos'}).map(([path,label]) =>
          <a key={path} className="btn justify-center bg-slate-900 text-white" href={sede.base+'/'+path}>{label}</a>)}
      </div>
      <a href={'/?sede='+sede.id+'#carta'} className="btn-secondary">Carta pública</a>
      {!sede.demo && <button className="btn-secondary" onClick={() => publicar()}>Publicar precios en la web</button>}
    </section>
  )
  const renderAuthModal = () => cambio && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4">
      <form className="bg-white rounded-3xl p-6 space-y-4 max-w-sm w-full" onSubmit={e => {
        e.preventDefault()
        const {perfil,pin}=e.currentTarget.elements
        if (pin.value !== pinDemo(perfil.value)) return setPinError('PIN incorrecto')
        cambiarOperador(perfil.value)
        setCambio(false)
        setPinError('')
        setStockUnlockUntil(0)
        setActiveTab(perfil.value === 'cocina_barra' ? 'produccion' : 'ventas')
      }}>
        <h2 className="font-black">Cambiar de operador · {sede.nombre}</h2>
        <select aria-label="Operador de demo" className="input" name="perfil" defaultValue={operadorId}>
          {PROFILES.map(p => <option key={p.id} value={p.id}>{p.name} · PIN de demo {pinDemo(p.id)}</option>)}
        </select>
        <input name="pin" type="password" className="input" autoComplete="off" inputMode="numeric" placeholder="PIN de 4 dígitos" maxLength={4} required/>
        {pinError && <p role="alert" className="text-sm text-red-700">{pinError}</p>}
        <div className="flex justify-between"><button className="btn-secondary" type="button" onClick={() => setCambio(false)}>Cancelar</button>
        <button className="btn bg-amber-400">Entrar</button></div>
        <button type="button" className="text-sm font-bold" onClick={salir}>Salir de la demo</button>
      </form>
    </div>
  )
  // MODAL DE COBRO
  const renderPayModal = () => {
    if (!showPayModal) return null;

    const numCash = Number(cashGiven) || 0;
    const change = numCash >= totalOrderAmount ? numCash - totalOrderAmount : 0;
    const isCashValid = paymentMethod !== 'efectivo' || numCash >= totalOrderAmount;

    const hasPartial = splitPayments.length > 0;
    const tab = hasPartial ? 'dividir' : payTab;
    const remaining = round2(totalOrderAmount - splitPaidAmount);
    const progress = totalOrderAmount > 0 ? Math.min(100, (splitPaidAmount / totalOrderAmount) * 100) : 0;
    const methodLabel = (m) => (m === 'plin' ? 'Plin' : m === 'yape' || m === 'yape_plin' ? 'Yape' : m === 'tarjeta' ? 'Tarjeta' : 'Efectivo');

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-md w-full max-h-[94vh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex items-center justify-between flex-shrink-0">
            <div>
              <span className="text-[10px] text-amber-400 font-extrabold uppercase tracking-widest">
                Cobro Comanda • {selectedTable}
              </span>
              <h3 className="text-base font-black">Confirmar y Emitir Comanda</h3>
            </div>
            <button
              onClick={() => setShowPayModal(false)}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-4 bg-slate-50 overflow-y-auto">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center shadow-xs">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Total a Cobrar
              </span>
              <div className="text-4xl font-black text-[#0F172A] font-mono mt-0.5">
                S/ {totalOrderAmount.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {totalOrderCount} platos/bebidas • {zonaNombre(activeArea)}
              </div>
            </div>

            {/* Toggle: Pago único / Dividir cuenta */}
            <div className="grid grid-cols-2 gap-1 bg-slate-200 p-1 rounded-xl">
              <button
                type="button"
                disabled={hasPartial}
                onClick={() => setPayTab('unico')}
                className={`py-2 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 ${
                  tab === 'unico' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                } ${hasPartial ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <Banknote className="w-3.5 h-3.5" />
                Pago Único
              </button>
              <button
                type="button"
                onClick={() => setPayTab('dividir')}
                className={`py-2 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === 'dividir' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Dividir Cuenta
              </button>
            </div>

            {tab === 'unico' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Método de Pago
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PAY_METHODS.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setPaymentMethod(m.key)}
                          className={`p-3 rounded-xl border-2 text-center transition cursor-pointer ${
                            paymentMethod === m.key
                              ? `${m.active} font-black shadow-xs`
                              : 'border-slate-200 bg-white text-slate-600 font-semibold'
                          }`}
                        >
                          <Icon className={`w-5 h-5 mx-auto mb-1 ${m.color}`} />
                          <span className="text-xs">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {paymentMethod === 'efectivo' && (
                  <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-700">Monto Recibido (S/):</span>
                      <input
                        type="number"
                        value={cashGiven}
                        onChange={(e) => setCashGiven(e.target.value)}
                        placeholder={totalOrderAmount.toFixed(2)}
                        className="w-32 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-right font-mono font-black text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="flex gap-1 justify-between">
                      {[totalOrderAmount, 20, 50, 100, 200].map((val, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCashGiven(val.toString())}
                          className="flex-1 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold font-mono border border-slate-200 transition cursor-pointer"
                        >
                          {idx === 0 ? 'Exacto' : `S/${val}`}
                        </button>
                      ))}
                    </div>

                    {numCash > 0 && (
                      <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs font-bold">
                        <span className="text-slate-600">Vuelto a entregar:</span>
                        <span
                          className={`text-base font-mono font-black ${
                            numCash >= totalOrderAmount ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {numCash >= totalOrderAmount ? `S/ ${change.toFixed(2)}` : 'Monto insuficiente'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!isCashValid || isProcessingSale}
                  onClick={handleConfirmSale}
                  className={`w-full py-3.5 rounded-xl font-black text-sm shadow-lg flex items-center justify-center gap-2 transition active:scale-98 ${
                    isCashValid && !isProcessingSale
                      ? 'bg-[#059669] hover:bg-[#047857] text-white cursor-pointer'
                      : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {isProcessingSale
                      ? 'Registrando cobro…'
                      : 'Confirmar cobro y emitir ticket'}
                  </span>
                </button>
              </>
            )}

            {tab === 'dividir' && (
              <div className="space-y-3">
                {/* Selector de personas */}
                <div className="bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-700">Dividir en partes iguales</div>
                    <div className="text-[11px] text-slate-500">
                      {splitN} personas • S/ {splitShares[0].toFixed(2)} c/u
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      disabled={hasPartial || splitN <= 2}
                      onClick={() => setSplitN((n) => Math.max(2, n - 1))}
                      className="w-9 h-9 rounded-lg bg-white shadow-xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-7 text-center font-black font-mono text-base">{splitN}</span>
                    <button
                      type="button"
                      disabled={hasPartial || splitN >= 12}
                      onClick={() => setSplitN((n) => Math.min(12, n + 1))}
                      className="w-9 h-9 rounded-lg bg-[#0F172A] text-white shadow-xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progreso de cobro */}
                <div className="bg-white p-3 rounded-2xl border border-slate-200 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-600">Cobrado</span>
                    <span className="font-mono text-emerald-700">
                      S/ {splitPaidAmount.toFixed(2)} / S/ {totalOrderAmount.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full bg-[#059669] transition-all" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {splitIsComplete
                      ? '100% cubierto'
                      : `Faltan S/ ${remaining.toFixed(2)}. La mesa se cierra y se descuenta el inventario al cubrir el 100%.`}
                  </div>
                </div>

                {/* Personas */}
                <div className="space-y-2">
                  {splitShares.map((share, idx) => {
                    const paid = splitPayments.find((p) => p.idx === idx);
                    const selected = splitMethods[idx] || 'efectivo';
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl border-2 ${
                          paid ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-800">Persona {idx + 1}</span>
                          <span className="font-mono font-black text-sm text-slate-900">S/ {share.toFixed(2)}</span>
                        </div>

                        {paid ? (
                          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            Cobrado en {methodLabel(paid.metodo)}
                          </div>
                        ) : (
                          <div className="mt-2 flex items-center gap-1.5">
                            {PAY_METHODS.map((m) => {
                              const Icon = m.icon;
                              return (
                                <button
                                  key={m.key}
                                  type="button"
                                  onClick={() => setSplitMethods((prev) => ({ ...prev, [idx]: m.key }))}
                                  className={`p-2 rounded-lg border-2 transition cursor-pointer ${
                                    selected === m.key ? m.active : 'border-slate-200 bg-white text-slate-500'
                                  }`}
                                  title={m.label}
                                >
                                  <Icon className={`w-4 h-4 ${m.color}`} />
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              disabled={isProcessingSale}
                              onClick={() => handlePaySplitShare(idx)}
                              className="flex-1 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-lg text-xs font-black transition active:scale-95 cursor-pointer disabled:opacity-50"
                            >
                              Cobrar S/ {share.toFixed(2)} ({methodLabel(selected)})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {splitIsComplete && (
                  <button
                    type="button"
                    disabled={isProcessingSale}
                    onClick={handleFinalizeSplit}
                    className="w-full py-3.5 rounded-xl font-black text-sm shadow-lg bg-[#059669] hover:bg-[#047857] text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {isProcessingSale ? 'Registrando...' : 'Finalizar Venta & Descontar Insumos'}
                  </button>
                )}

                {hasPartial && !splitIsComplete && (
                  <button
                    type="button"
                    onClick={handleResetSplit}
                    className="w-full py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl cursor-pointer"
                  >
                    Anular pagos parciales
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // MODAL 1: REGISTRAR NUEVO INSUMO
  const renderNewSupplyModal = () => {
    if (!showNewSupplyModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-amber-400" />
              <h3 className="font-extrabold text-base">Registrar Nuevo Insumo</h3>
            </div>
            <button
              onClick={() => setShowNewSupplyModal(false)}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateNewSupply} className="p-5 space-y-4 bg-slate-50">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Nombre del Insumo *
              </label>
              <input
                type="text"
                required
                placeholder="ej. Pescado Perico, Limón Sutil, Cerveza Pilsen..."
                value={newSupplyForm.nombre}
                onChange={(e) => setNewSupplyForm({ ...newSupplyForm, nombre: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Categoría
                </label>
                <select
                  value={newSupplyForm.categoria}
                  onChange={(e) => {
                    const cat = e.target.value;
                    const autoZone = ['Barra & Tragos', 'Bebidas & Refrescos'].includes(cat) ? 'zona_bar_terraza' : 'zona_cocina_salon';
                    setNewSupplyForm({ ...newSupplyForm, categoria: cat, zona: autoZone });
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  <option value="Cocina Marina">🐟 Cocina Marina</option>
                  <option value="Barra & Tragos">🍹 Barra & Tragos</option>
                  <option value="Bebidas & Refrescos">🥤 Bebidas & Refrescos</option>
                  <option value="Abarrotes & Especias">🌾 Abarrotes & Especias</option>
                  <option value="Bases & Lotes Elaborados">🍲 Bases & Lotes</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Unidad de Medida
                </label>
                <select
                  value={newSupplyForm.unidad}
                  onChange={(e) => setNewSupplyForm({ ...newSupplyForm, unidad: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  <option value="kg">kg (Kilogramos)</option>
                  <option value="g">g (Gramos)</option>
                  <option value="unid">unidades</option>
                  <option value="botellas">botellas</option>
                  <option value="litros">litros (L)</option>
                  <option value="ml">ml (Mililitros)</option>
                  <option value="latas">latas</option>
                  <option value="bolsas">bolsas</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Zona Física de Almacén
              </label>
              <select
                value={newSupplyForm.zona}
                onChange={(e) => setNewSupplyForm({ ...newSupplyForm, zona: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              >
                <option value="zona_cocina_salon">🐟 Cocina & Salón General</option>
                <option value="zona_bar_terraza">🎤 Bar Karaoke & Terraza</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Stock Inicial
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="0"
                  value={newSupplyForm.stock}
                  onChange={(e) => setNewSupplyForm({ ...newSupplyForm, stock: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Alerta Mínima
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder="10"
                  value={newSupplyForm.alertaMinima}
                  onChange={(e) => setNewSupplyForm({ ...newSupplyForm, alertaMinima: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreatingSupply}
              className="w-full mt-2 py-3.5 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-black text-sm shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCreatingSupply ? 'Guardando en Firestore...' : 'Guardar Insumo en Almacén'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  };

  // MODAL 2: EDITAR INSUMO
  const renderEditSupplyModal = () => {
    if (!editSupplyModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-amber-400" />
              <h3 className="font-extrabold text-base">Editar Insumo</h3>
            </div>
            <button
              onClick={() => setEditSupplyModal(null)}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleEditSupplySubmit} className="p-5 space-y-4 bg-slate-50">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Nombre del Insumo *
              </label>
              <input
                type="text"
                required
                value={editSupplyModal.nombre}
                onChange={(e) => setEditSupplyModal({ ...editSupplyModal, nombre: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Categoría
                </label>
                <select
                  value={editSupplyModal.categoria}
                  onChange={(e) => setEditSupplyModal({ ...editSupplyModal, categoria: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  <option value="Cocina Marina">🐟 Cocina Marina</option>
                  <option value="Barra & Tragos">🍹 Barra & Tragos</option>
                  <option value="Bebidas & Refrescos">🥤 Bebidas & Refrescos</option>
                  <option value="Abarrotes & Especias">🌾 Abarrotes & Especias</option>
                  <option value="Bases & Lotes Elaborados">🍲 Bases & Lotes</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Unidad de Medida
                </label>
                <select
                  value={editSupplyModal.unidad}
                  onChange={(e) => setEditSupplyModal({ ...editSupplyModal, unidad: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  <option value="kg">kg (Kilogramos)</option>
                  <option value="g">g (Gramos)</option>
                  <option value="unid">unidades</option>
                  <option value="botellas">botellas</option>
                  <option value="litros">litros (L)</option>
                  <option value="ml">ml (Mililitros)</option>
                  <option value="latas">latas</option>
                  <option value="bolsas">bolsas</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Stock Actual
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editSupplyModal.stock}
                  onChange={(e) => setEditSupplyModal({ ...editSupplyModal, stock: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Alerta Mínima
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editSupplyModal.alertaMinima}
                  onChange={(e) => setEditSupplyModal({ ...editSupplyModal, alertaMinima: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isEditingSupply}
              className="w-full mt-2 py-3.5 bg-[#0F172A] hover:bg-slate-800 text-white rounded-xl font-black text-sm shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{isEditingSupply ? 'Actualizando en Firestore...' : 'Guardar Cambios'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  };

  // MODAL 3: INGRESO DE MERCADERÍA / RESTOCK
  const renderRestockModal = () => {
    if (!showRestockModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <ArrowDownToLine className="w-5 h-5 text-amber-400" />
              <h3 className="font-extrabold text-sm">Ingreso de Mercadería</h3>
            </div>
            <button
              onClick={() => {
                setShowRestockModal(null);
                setRestockAmount('');
                setMovementType('INGRESO');
              }}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleRestockSubmit} className="p-5 space-y-4 bg-slate-50">
            {showRestockModal.isGeneral ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Seleccionar Insumo
                </label>
                <select
                  value={selectedRestockId}
                  onChange={(e) => setSelectedRestockId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  {supplies.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre} ({s.stock} {s.unidad})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Insumo a Reponer</span>
                <div className="font-extrabold text-slate-900 text-sm mt-0.5">{showRestockModal.nombre}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Stock actual: <b className="font-mono text-slate-800">{showRestockModal.stock} {showRestockModal.unidad}</b>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Tipo de Movimiento (Kardex)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { k: 'INGRESO', l: '📥 Ingreso' },
                  { k: 'MERMA', l: '🗑️ Merma' },
                  { k: 'AJUSTE', l: '⚖️ Ajuste ±' },
                ].map((t) => (
                  <button
                    key={t.k}
                    type="button"
                    onClick={() => setMovementType(t.k)}
                    className={`py-2 rounded-lg border-2 text-[11px] font-black transition cursor-pointer ${
                      movementType === t.k
                        ? 'border-[#0F172A] bg-[#0F172A] text-amber-400'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {t.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {movementType === 'INGRESO' ? 'Cantidad a Sumar' : movementType === 'MERMA' ? 'Cantidad Perdida (resta)' : 'Ajuste (+ suma / - resta)'}{' '}
                {activeRestockSupply ? `(${activeRestockSupply.unidad})` : ''}:
              </label>
              <input
                type="number"
                min={movementType === 'AJUSTE' ? undefined : '0.1'}
                step="any"
                required
                value={restockAmount}
                onChange={(e) => setRestockAmount(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-base font-mono font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              <div className="flex gap-1.5 mt-2">
                {[1, 5, 10, 50, 100].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRestockAmount(val.toString())}
                    className="flex-1 py-1 bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold font-mono transition"
                  >
                    +{val}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!activeRestockSupply}
              className="w-full py-3.5 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-black text-xs shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirmar Ingreso al Almacén</span>
            </button>
          </form>
        </div>
      </div>
    );
  };

  // =========================================================================
  // MODAL: CREACIÓN Y EDICIÓN DE PRODUCTO / PLATO / ESCANDALLO
  // =========================================================================
  const renderProductModal = () => {
    if (!showProductModal) return null;

    const isDirect = productForm.tipoProducto === 'DIRECTO';
    const isEditing = !!editingProduct;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150 overflow-y-auto">
        <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-auto max-h-[92vh]">
          {/* Cabecera */}
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-base leading-tight">
                  {isEditing ? 'Editar Producto / Receta' : 'Nuevo Producto / Plato Marino'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isDirect
                    ? 'Producto de reventa directa sin merma de cocina'
                    : 'Plato elaborado con escandallo dinámico de insumos'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProductModal(false)}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveProduct} className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {/* SELECTOR DE TIPO DE PRODUCTO (DIRECTO vs ELABORADO) */}
            <div>
              <label className="block text-xs font-black uppercase text-slate-600 mb-1.5 tracking-wider">
                Tipo de Producto & Operatoria
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Opción A: Producto Directo */}
                <button
                  type="button"
                  onClick={() =>
                    setProductForm((prev) => ({
                      ...prev,
                      tipoProducto: 'DIRECTO',
                      zonaDespacho: ['tragos', 'bebidas'].includes(prev.category) ? 'zona_bar_terraza' : prev.zonaDespacho,
                    }))
                  }
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isDirect
                      ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📦</span>
                    <div>
                      <div className="font-extrabold text-xs text-slate-900">
                        Opción A: Producto Directo / Reventa
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Gaseosas, cervezas, aguas, licores cerrados
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] font-semibold text-emerald-800 bg-emerald-100/60 rounded-lg px-2 py-1">
                    ✓ Sin receta · Descuento 1 a 1 de stock al vender
                  </div>
                </button>

                {/* Opción B: Plato Elaborado */}
                <button
                  type="button"
                  onClick={() =>
                    setProductForm((prev) => ({
                      ...prev,
                      tipoProducto: 'ELABORADO',
                    }))
                  }
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                    !isDirect
                      ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-500/20'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">👨‍🍳</span>
                    <div>
                      <div className="font-extrabold text-xs text-slate-900">
                        Opción B: Plato Elaborado / Cocina
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Ceviches, tiraditos, chicharrones, arroces
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] font-semibold text-amber-900 bg-amber-100/60 rounded-lg px-2 py-1">
                    ✓ Escandallo dinámico · Descuenta insumos al preparar
                  </div>
                </button>
              </div>
            </div>

            {/* DATOS GENERALES DEL PRODUCTO */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Nombre */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre del Producto / Plato <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    isDirect
                      ? 'ej. Cerveza Pilsen 620ml, Gaseosa Inka Kola 500ml'
                      : 'ej. Ceviche Mixto Rompeolas, Parihuela Especial'
                  }
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                />
              </div>

              {/* Categoría */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Categoría en Carta <span className="text-red-500">*</span>
                </label>
                <select
                  value={productForm.category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    const defaultZone = ['tragos', 'bebidas'].includes(nextCat)
                      ? 'zona_bar_terraza'
                      : 'zona_cocina_salon';
                    setProductForm({
                      ...productForm,
                      category: nextCat,
                      zonaDespacho: defaultZone,
                    });
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                >
                  <option value="ceviches">🍋 Ceviches & Tiraditos</option>
                  <option value="chicharrones">🍤 Chicharrones & Frituras</option>
                  <option value="calientes">🍲 Platos Criollos & Calientes</option>
                  <option value="tragos">🍻 Cervezas & Tragos (Terraza Karaoke)</option>
                  <option value="bebidas">🥤 Bebidas & Refrescos</option>
                </select>
              </div>

              {/* Precio */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Precio de Venta (S/) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">S/</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    required
                    placeholder="35.00"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Zona de Despacho (Las 2 Zonas Reales) */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Zona Física de Despacho & Stock <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                      productForm.zonaDespacho === 'zona_cocina_salon'
                        ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-400 text-blue-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="zonaDespacho"
                      value="zona_cocina_salon"
                      checked={productForm.zonaDespacho === 'zona_cocina_salon'}
                      onChange={(e) => setProductForm({ ...productForm, zonaDespacho: e.target.value })}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <div className="text-xs">
                      <div className="font-extrabold flex items-center gap-1">
                        <span>🐟</span> Cocina & Salón General
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Pescados, mariscos, abarrotes, platos preparados
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                      productForm.zonaDespacho === 'zona_bar_terraza'
                        ? 'bg-purple-50/70 border-purple-400 ring-1 ring-purple-400 text-purple-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="zonaDespacho"
                      value="zona_bar_terraza"
                      checked={productForm.zonaDespacho === 'zona_bar_terraza'}
                      onChange={(e) => setProductForm({ ...productForm, zonaDespacho: e.target.value })}
                      className="text-purple-600 focus:ring-purple-500"
                    />
                    <div className="text-xs">
                      <div className="font-extrabold flex items-center gap-1">
                        <span>🎤</span> Bar Karaoke & Terraza
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Cervezas, licores, gaseosas, aguas, hielo
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* SECCIÓN ESPECÍFICA SEGÚN TIPO */}
            {isDirect ? (
              /* PANEL PRODUCTO DIRECTO */
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Package className="w-4 h-4 text-emerald-600" />
                  <span>Control de Stock Físico (Reventa 1 a 1)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {isEditing ? 'Stock Actual en Zona' : 'Stock Inicial'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={productForm.stockInicial}
                      onChange={(e) => setProductForm({ ...productForm, stockInicial: e.target.value })}
                      placeholder="24"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Alerta Stock Mínimo
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={productForm.alertaMinima}
                      onChange={(e) => setProductForm({ ...productForm, alertaMinima: e.target.value })}
                      placeholder="5"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Unidad de Venta
                    </label>
                    <select
                      value={productForm.unidadMedida}
                      onChange={(e) => setProductForm({ ...productForm, unidadMedida: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                    >
                      <option value="botellas">botellas</option>
                      <option value="latas">latas</option>
                      <option value="unid">unidades</option>
                      <option value="vasos">vasos</option>
                    </select>
                  </div>
                </div>

                {/* Opción de vincular a insumo existente */}
                <div className="pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.linkExistingSupply}
                      onChange={(e) =>
                        setProductForm({ ...productForm, linkExistingSupply: e.target.checked })
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Vincular a un insumo existente de la base de datos (opcional)</span>
                  </label>
                  {productForm.linkExistingSupply && (
                    <div className="mt-2">
                      <select
                        value={productForm.supplyId}
                        onChange={(e) => {
                          const targetId = e.target.value;
                          const found = supplies.find((s) => s.id === targetId);
                          setProductForm({
                            ...productForm,
                            supplyId: targetId,
                            stockInicial: found ? found.stock.toString() : productForm.stockInicial,
                            alertaMinima: found ? found.alertaMinima.toString() : productForm.alertaMinima,
                            unidadMedida: found ? found.unidad : productForm.unidadMedida,
                          });
                        }}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="">-- Seleccionar insumo existente --</option>
                        {supplies.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre} ({s.stock} {s.unidad}) [{s.categoria}]
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="text-[11px] text-slate-500 bg-white p-2.5 rounded-xl border border-slate-200">
                  ℹ️ Este producto se vinculará al almacén de{' '}
                  <strong>
                    {productForm.zonaDespacho === 'zona_bar_terraza'
                      ? 'Bar Karaoke & Terraza'
                      : 'Cocina & Salón General'}
                  </strong>
                  . Al venderlo en el POS, se descontará automáticamente 1 {productForm.unidadMedida} y se registrará en el Kardex.
                </div>
              </div>
            ) : (
              /* PANEL PLATO ELABORADO / ESCANDALLO DINÁMICO */
              <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">🥣</span>
                    <div>
                      <h4 className="text-xs font-extrabold text-amber-950">
                        Escandallo de Insumos por Porción (Receta Oficial)
                      </h4>
                      <p className="text-[11px] text-amber-800">
                        Selecciona los insumos de la base de datos y la cantidad exacta que descontará cada plato servido.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddIngredientRow}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black px-3 py-1.5 rounded-xl flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Insumo</span>
                  </button>
                </div>

                {/* FILAS DE INSUMOS */}
                <div className="space-y-2 mt-2">
                  {productForm.ingredients.map((ing, idx) => {
                    const selectedSupply = supplies.find((s) => s.id === ing.supplyId);

                    return (
                      <div
                        key={idx}
                        className="bg-white p-2.5 rounded-xl border border-amber-200 shadow-xs flex flex-wrap sm:flex-nowrap items-center gap-2"
                      >
                        {/* Selector de Insumo */}
                        <div className="flex-1 min-w-[180px]">
                          <select
                            value={ing.supplyId}
                            onChange={(e) => handleUpdateIngredient(idx, 'supplyId', e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          >
                            <option value="">-- Seleccionar Insumo --</option>
                            {supplies.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.nombre} ({s.unidad}) · Disp: {s.stock} {s.unidad}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Cantidad por plato */}
                        <div className="w-28 flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={ing.qty}
                            onChange={(e) => handleUpdateIngredient(idx, 'qty', e.target.value)}
                            placeholder="Cant."
                            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 text-right"
                          />
                          <span className="text-[11px] font-mono font-bold text-slate-500 w-9 truncate">
                            {selectedSupply?.unidad || 'cant'}
                          </span>
                        </div>

                        {/* Etiqueta / Label visible */}
                        <div className="flex-1 min-w-[130px]">
                          <input
                            type="text"
                            value={ing.label}
                            onChange={(e) => handleUpdateIngredient(idx, 'label', e.target.value)}
                            placeholder="ej. 200g Pescado fresco"
                            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        {/* Botón eliminar fila */}
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredientRow(idx)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          title="Quitar insumo de la receta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] text-amber-900 pt-1">
                  <span>
                    Total de insumos configurados:{' '}
                    <strong>
                      {productForm.ingredients.filter((i) => i.supplyId && Number(i.qty) > 0).length}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleAddIngredientRow}
                    className="font-bold underline hover:text-amber-950 cursor-pointer"
                  >
                    + Agregar otro ingrediente
                  </button>
                </div>
              </div>
            )}

            {/* BOTONES DE ACCIÓN */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
              <div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(editingProduct.id)}
                    className="px-3.5 py-2 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Eliminar Plato
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-5 py-2 bg-[#0F172A] hover:bg-slate-800 text-amber-400 text-xs font-black rounded-xl shadow-md transition active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingProduct ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isEditing ? 'Guardar Cambios' : 'Crear Plato / Producto'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    );
  };

  // MODAL DE COMPROBANTE / TICKET
  const renderReceiptModal = () => {
    if (!receiptModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="ticket-print-area overflow-auto max-h-[70dvh] p-6 bg-white font-mono text-xs space-y-3 select-text border-b border-dashed border-slate-300">
            <div className="text-center space-y-1">
              <div className="font-black text-sm tracking-widest uppercase">
                *** LA LANCHITA ***
              </div>
              <div className="text-[11px] text-slate-500">{sede.nombre} {sede.demo && "· DEMO"}</div>
              <div className="text-[10px] text-slate-400">RUC {receiptModal.ruc || ruc}</div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2 space-y-0.5 text-[11px]">
              <div>Ticket: <span className="font-bold">{receiptModal.nroComprobante}</span></div>
              <div>Hora: {receiptModal.dateStr} ({receiptModal.fullDateStr})</div>
              <div>Área: {zonaNombre(receiptModal.area)}</div>
              <div>Mesa: {receiptModal.mesa}</div>
              <div>Atendido por: {receiptModal.responsable}</div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2">
              <div className="grid grid-cols-12 font-bold mb-1 pb-1 border-b border-slate-200">
                <span className="col-span-2">CANT</span>
                <span className="col-span-7">PRODUCTO</span>
                <span className="col-span-3 text-right">TOTAL</span>
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {(receiptModal.items || []).map((it) => (
                  <div key={it.id} className="grid grid-cols-12 text-[11px]">
                    <span className="col-span-2 font-bold">{it.qty}x</span>
                    <span className="col-span-7 break-words">{it.nombre || it.name}</span>
                    <span className="col-span-3 text-right font-bold">
                      {(it.subtotal || 0).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-right text-xs">
              <div className="text-base font-black flex justify-between">
                <span>TOTAL PAGADO:</span>
                <span>S/ {(receiptModal.total || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Método:</span>
                <span className="uppercase font-bold">
                  {receiptModal.pagos && receiptModal.pagos.length > 1 ? `MIXTO (${receiptModal.pagos.length} pagos)` : receiptModal.metodoPago || receiptModal.paymentMethod}
                </span>
              </div>
              {receiptModal.pagos && receiptModal.pagos.length > 1 && (
                <div className="text-[11px] text-slate-600 space-y-0.5 pt-1">
                  {receiptModal.pagos.map((p, i) => (
                    <div key={i} className="flex justify-between">
                      <span>Persona {p.persona || i + 1}:</span>
                      <span className="font-bold uppercase">{p.metodo} • S/ {(Number(p.monto) || 0).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
              {receiptModal.montoRecibido && (
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Vuelto:</span>
                  <span className="font-bold">S/ {(receiptModal.vuelto || 0).toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="text-center pt-2 text-[10px] text-slate-400">
              {receiptModal.estado === 'Anulada' ? 'VENTA ANULADA' : '¡Gracias por su visita!'}
            </div>
          </div>

          <div className="p-3 bg-slate-100 flex gap-2">
            <button
              onClick={() => window.print()}
              className="flex-1 py-2 bg-[#0F172A] text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-800 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
            <button
              onClick={() => setReceiptModal(null)}
              className="flex-1 py-2 bg-slate-200 text-slate-800 rounded-xl font-bold text-xs hover:bg-slate-300 transition cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // MODAL: MESAS Y CUENTAS (MULTIMESA + SUBCUENTAS)
  // =========================================================================
  const renderTablesModal = () => {
    if (!showTablesModal) return null;
    const badges = getAccountBadges();

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92vh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="font-extrabold text-sm leading-tight">Mesas y Cuentas Abiertas</h3>
                <p className="text-[10px] text-slate-400">
                  {badges.filter((b) => b.count > 0).length} ocupadas • al cambiar, tu pedido se guarda solo
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowTablesModal(false)}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 bg-slate-50 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {TABLES.map((t) => {
              const main = badges.find((b) => b.name === t.name);
              const subs = badges.filter((b) => b.name.startsWith(`${t.name} - `));
              const occupied = (main && main.count > 0) || subs.some((s) => s.count > 0);
              return (
                <div
                  key={t.name}
                  className={`rounded-2xl border-2 p-2.5 space-y-1.5 ${
                    occupied ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchTable(t.name)}
                    className={`w-full text-left rounded-lg p-1 cursor-pointer ${
                      selectedTable === t.name ? 'ring-2 ring-[#0F172A]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-xs text-slate-900">
                        {t.emoji} {t.name}
                      </span>
                      {main && main.count > 0 && (
                        <span className="text-[10px] font-black font-mono bg-emerald-600 text-white px-1.5 py-0.5 rounded-md">
                          S/ {main.total.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                      {main && main.count > 0 ? (
                        <>
                          <Clock className="w-2.5 h-2.5" />
                          {formatElapsed(main.openedAt)} • {main.count} ítems
                        </>
                      ) : (
                        'Libre'
                      )}
                    </div>
                  </button>

                  {subs.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => handleSwitchTable(s.name)}
                      className={`w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-white border text-[10px] font-bold cursor-pointer ${
                        selectedTable === s.name ? 'border-[#0F172A] ring-1 ring-[#0F172A]' : 'border-amber-300'
                      }`}
                    >
                      <span className="truncate text-slate-800">{s.name.split(' - ')[1]}</span>
                      <span className="font-mono text-emerald-700 whitespace-nowrap">
                        S/ {s.total.toFixed(2)} • {formatElapsed(s.openedAt)}
                      </span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleNewSubaccount(t.name)}
                    className="w-full text-[10px] font-bold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-dashed border-slate-300 rounded-lg py-1.5 cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Subcuenta
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // MODAL: PIN DE ENCARGADO PARA MODIFICAR STOCK
  // =========================================================================
  const renderStockPinModal = () => {
    if (!showStockPinModal) return null;

    const closeModal = () => {
      setShowStockPinModal(false);
      setStockPinInput('');
      setStockPinError('');
      pendingStockActionRef.current = null;
    };

    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-xs w-full shadow-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <h3 className="font-extrabold text-sm">Autorización de Stock</h3>
            </div>
            <button onClick={closeModal} className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 space-y-3 bg-slate-50 text-center">
            <div className="w-10 h-10 mx-auto rounded-full bg-amber-100 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-[11px] text-slate-600">
              Solo Don Marco o un encargado con PIN puede añadir o modificar stock. Cada movimiento queda en el Kardex.
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={stockPinInput}
              onChange={(e) => {
                setStockPinInput(e.target.value);
                setStockPinError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleVerifyStockPin();
              }}
              placeholder="••••"
              className="w-36 mx-auto text-center font-mono font-black text-2xl tracking-widest bg-white border border-slate-300 rounded-xl py-2 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
            />
            {stockPinError && <p className="text-[11px] font-bold text-red-600">{stockPinError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="flex-1 py-2.5 bg-slate-200 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleVerifyStockPin}
                className="flex-1 py-2.5 bg-[#0F172A] text-amber-400 rounded-xl text-xs font-black hover:bg-slate-800 cursor-pointer"
              >
                Autorizar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // MODAL: KARDEX (HISTORIAL DE MOVIMIENTOS DE INVENTARIO)
  // =========================================================================
  const renderKardexModal = () => {
    if (!showKardexModal) return null;

    const list = movements.filter((m) => kardexFilter === 'TODOS' || m.tipo === kardexFilter);
    const typeStyle = {
      INGRESO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      MERMA: 'bg-red-100 text-red-700 border-red-200',
      AJUSTE: 'bg-amber-100 text-amber-800 border-amber-200',
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[92vh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="font-extrabold text-sm leading-tight">📋 Historial de Movimientos (Kardex)</h3>
                <p className="text-[10px] text-slate-400">{movements.length} movimientos auditables</p>
              </div>
            </div>
            <button
              onClick={() => setShowKardexModal(false)}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 pt-3 flex gap-1.5 flex-wrap bg-slate-50 flex-shrink-0">
            {['TODOS', 'INGRESO', 'MERMA', 'AJUSTE'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setKardexFilter(f)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-black border transition cursor-pointer ${
                  kardexFilter === f
                    ? 'bg-[#0F172A] text-amber-400 border-[#0F172A]'
                    : 'bg-white text-slate-600 border-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="p-3 bg-slate-50 overflow-auto">
            {list.length === 0 ? (
              <div className="text-center text-sm text-slate-400 py-10">
                Aún no hay movimientos registrados.
              </div>
            ) : (
              <table className="w-full text-xs bg-white rounded-xl overflow-hidden border border-slate-200 min-w-[560px]">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="text-left px-2.5 py-2">Fecha</th>
                    <th className="text-left px-2.5 py-2">Hora</th>
                    <th className="text-left px-2.5 py-2">Insumo</th>
                    <th className="text-left px-2.5 py-2">Tipo</th>
                    <th className="text-right px-2.5 py-2">Cantidad</th>
                    <th className="text-right px-2.5 py-2">Stock</th>
                    <th className="text-left px-2.5 py-2">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((m) => {
                    const d = m.tsMs ? new Date(m.tsMs) : null;
                    const qty = Number(m.cantidad) || 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-2.5 py-2 whitespace-nowrap text-slate-700">
                          {d ? d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : '—'}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap font-mono text-slate-700">
                          {d ? d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="px-2.5 py-2 font-bold text-slate-900">{m.nombreInsumo}</td>
                        <td className="px-2.5 py-2">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                              typeStyle[m.tipo] || 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {m.tipo}
                          </span>
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-mono font-black whitespace-nowrap ${
                            qty >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {qty > 0 ? '+' : ''}
                          {qty} {m.unidad}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono text-slate-500 whitespace-nowrap">
                          {m.stockAnterior} → <b className="text-slate-900">{m.stockNuevo}</b>
                        </td>
                        <td className="px-2.5 py-2 font-semibold text-slate-700">{m.responsable}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // PESTAÑA: FLUJO DE CAJA (AUDITORÍA PARA EL DUEÑO)
  const renderAdminUnlockModal = () => {
    if (!showAdminUnlockModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-xs w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-[#0F172A] text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <h3 className="font-extrabold text-sm">Acceso Restringido</h3>
            </div>
            <button
              onClick={() => {
                setShowAdminUnlockModal(false);
                setAdminPinInput('');
                setAdminPinError('');
              }}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 bg-slate-50 text-center">
            <div className="w-10 h-10 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <div className="text-xs font-black text-slate-900">
                PIN de Dueño / Administrador
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Esta sección requiere autorización de un administrador.
              </p>
            </div>

            <input
              type="password"
              maxLength={4}
              value={adminPinInput}
              onChange={(e) => {
                setAdminPinInput(e.target.value);
                setAdminPinError('');
              }}
              placeholder="••••"
              className="w-36 mx-auto text-center font-mono font-black text-2xl tracking-widest bg-white border border-slate-300 rounded-xl py-2 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
            />

            {adminPinError && (
              <p className="text-[11px] font-bold text-red-600">{adminPinError}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowAdminUnlockModal(false);
                  setAdminPinInput('');
                  setAdminPinError('');
                }}
                className="flex-1 py-2.5 bg-slate-200 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleVerifyAdminPin}
                className="flex-1 py-2.5 bg-[#0F172A] text-amber-400 rounded-xl text-xs font-black hover:bg-slate-800 transition cursor-pointer shadow-md"
              >
                Desbloquear
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="marina min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans select-none antialiased">
      {renderToast()}
      {renderHeader()}

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4">
        {activeTab === 'ventas' && renderVentasTab()}
        {activeTab === 'registro_ventas' && (
          <HistorialVentasView
            sales={salesHistory}
            onAnularVenta={handleAnularVenta}
            onVerTicket={(sale) => setReceiptModal(sale)}
            authSession={authSession} autorizar={autorizar} zonaNombre={zonaNombre}
            isFirestoreOnline={isFirestoreOnline}
            showToast={showToast}
          />
        )}
        {activeTab === 'inventario' && renderInventarioTab()}
        {activeTab === 'kardex' && (
          <KardexView
            kardexMovimientos={kardexMovimientos}
            supplies={supplies}
            onRegistrarMovimiento={handleRegistrarKardex}
            activeUser={activeUser}
            isFirestoreOnline={isFirestoreOnline}
            showToast={showToast}
          />
        )}
        {activeTab === 'produccion' && renderProduccionTab()}
        {(activeTab === 'caja_flujo' || activeTab === 'caja') && (
          <HistorialCajaView
            movimientos={movimientosCaja}
            onNuevoEgreso={handleNuevoEgresoCaja}
            activeUser={activeUser}
            activeArea={activeArea}
            isFirestoreOnline={isFirestoreOnline}
            showToast={showToast}
          />
        )}
        {activeTab === 'cierres' && (
          <CierreCajaView
            cierres={cierresCaja} ruc={ruc} sedeNombre={sede.nombre}
            cajaSummary={cajaSummary}
            onGuardarCierre={handleGuardarCierre}
            activeUser={activeUser}
            activeArea={activeArea}
            isFirestoreOnline={isFirestoreOnline}
            showToast={showToast}
          />
        )}
        {activeTab === 'resumen' && renderResumenTab()}
        {activeTab === 'admin' && renderAdminTab()}
      </main>

      {/* Modales Principales */}
      {renderAuthModal()}
      {renderAdminUnlockModal()}
      {renderPayModal()}
      {renderTablesModal()}
      {renderKardexModal()}

      {renderStockPinModal()}
      {renderNewSupplyModal()}
      {renderEditSupplyModal()}
      {renderRestockModal()}
      {renderReceiptModal()}
      {renderProductModal()}
    </div>
  );
}
