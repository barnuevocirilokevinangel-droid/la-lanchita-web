import { useMemo, useState } from 'react'
import { Package, X, CheckCircle2, Edit3, ArrowDownToLine, UtensilsCrossed, Plus, Trash2, RefreshCw } from 'lucide-react'
import { cartaPublica } from '../../carta.js'
import { useStation } from '../context/StationContext'
import { sede, esNuevo, rucActual } from '../sede'
import { buildAuditMeta, store } from '../services/db'
import { PEN, round2, hoyISO } from '../services/format'
import { movimientoStock, platos } from './datos'
import { useDatos } from './useDatos'
import HistorialCajaView from './views/HistorialCajaView'
import KardexView from './views/KardexView'
import CierreCajaView from './views/CierreCajaView'

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

export default function OperacionesView({modulo}) {
  const {operadorId, operador:activeUser, rol, can} = useStation()
  const actor = {operadorId, operador:activeUser, estacion:rol}
  const {catalogo,supplies,batches,salesHistory,movimientosCaja,kardexMovimientos,cierresCaja,cajaEntries,accounts,ready} = useDatos()
  const products = platos(catalogo,supplies,1)
  const activeArea = rol
  const ruc = rucActual()
  const ensureStockAuth = action => can('almacen') && action()
  const [buscar,setBuscar] = useState('')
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

  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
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
  const [movementType, setMovementType] = useState('INGRESO');
  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  };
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
  const publicar = async (rows = catalogo) => {
    if (sede.demo || !can('auditoria')) return
    try {
      await store.set('configuracion_web','carta_publica',{sede:sede.id,platos:cartaPublica(rows)})
      showToast('success','Carta publicada')
    } catch { showToast('error','Carta guardada en POS. Revisa el permiso de publicación web.') }
  }
  const renderNewSupplyModal = () => {
    if (!showNewSupplyModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
        <div className="bg-white rounded-lg max-w-md max-h-[92dvh] w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-brand-100" />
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreatingSupply}
              className="w-full mt-2 py-3.5 bg-emerald-600 hover:bg-[#047857] text-white rounded-lg font-black text-sm shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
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
        <div className="bg-white rounded-lg max-w-md max-h-[92dvh] w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-brand-100" />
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isEditingSupply}
              className="w-full mt-2 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-black text-sm shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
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
        <div className="bg-white rounded-lg max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <ArrowDownToLine className="w-5 h-5 text-brand-100" />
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                        ? 'border-[#0F172A] bg-slate-900 text-brand-100'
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-base font-mono font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
              className="w-full py-3.5 bg-emerald-600 hover:bg-[#047857] text-white rounded-lg font-black text-xs shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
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
        <div className="bg-white rounded-lg max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-auto max-h-[92vh]">
          {/* Cabecera */}
          <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-brand-100 flex items-center justify-center border border-amber-500/30">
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
                  className={`p-3 rounded-lg border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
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
                  className={`p-3 rounded-lg border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                    className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                    className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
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
                    className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition ${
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
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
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
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Unidad de Venta
                    </label>
                    <select
                      value={productForm.unidadMedida}
                      onChange={(e) => setProductForm({ ...productForm, unidadMedida: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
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
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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

                <div className="text-[11px] text-slate-500 bg-white p-2.5 rounded-lg border border-slate-200">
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
              <div className="bg-amber-50/50 border border-amber-200 rounded-lg p-4 space-y-3">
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
                    className="bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black px-3 py-1.5 rounded-lg flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-xs"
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
                        className="bg-white p-2.5 rounded-lg border border-amber-200 shadow-xs flex flex-wrap sm:flex-nowrap items-center gap-2"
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
                    className="px-3.5 py-2 border border-red-300 text-red-600 hover:bg-red-50 text-xs font-bold rounded-lg transition cursor-pointer"
                  >
                    Eliminar Plato
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-brand-100 text-xs font-black rounded-lg shadow-md transition active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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

  const hoy = salesHistory.filter(v => v.estado !== 'Anulada' && v.fecha === hoyISO())
  const pagos = hoy.flatMap(v => v.pagos?.length ? v.pagos : [{metodo:v.metodoPago,monto:v.total}])
  const efectivoVentas = round2(pagos.filter(p=>p.metodo === 'efectivo').reduce((s,p)=>s+p.monto,0))
  const total = round2(hoy.reduce((s,v)=>s+v.total,0))
  const salidasEfectivo = round2(cajaEntries.filter(m=>m.fecha === hoyISO() && m.metodoPago === 'efectivo').reduce((s,m)=>s+m.monto,0))
  const cajaSummary = {efectivoVentas,total,salidasEfectivo,digital:round2(total-efectivoVentas),tickets:hoy.length}
  const comunes = {activeUser,activeArea,showToast,isFirestoreOnline:!sede.demo && ready}
  const insumos = modulo === 'insumos'
  return (
    <div className="space-y-4 p-4">
      {toastMessage && <div role="status" className={toastMessage.type === 'error' ? 'card border-rose-300 p-3 text-rose-800' : 'card border-emerald-300 p-3 text-emerald-800'}>{toastMessage.text}</div>}
      {modulo === 'flujo' && <HistorialCajaView {...comunes} movimientos={movimientosCaja} onNuevoEgreso={handleNuevoEgresoCaja}/>}
      {modulo === 'arqueos' && <CierreCajaView {...comunes} cierres={cierresCaja} cajaSummary={cajaSummary} onGuardarCierre={handleGuardarCierre} ruc={ruc} sedeNombre={sede.nombre}/>}
      {modulo === 'kardex' && <KardexView {...comunes} supplies={supplies} kardexMovimientos={kardexMovimientos} onRegistrarMovimiento={handleRegistrarKardex}/>}
      {modulo === 'produccion' && <>
        <h1 className="text-2xl font-bold text-brand-900">Producción de bases y lotes</h1>
        <div className="grid gap-4 lg:grid-cols-3">{batches.map(b => <section key={b.id} className="card flex flex-col gap-3 p-4">
          <h2 className="font-bold text-brand-900">{b.name}</h2>
          <p className="text-sm">{b.currentStock} {b.unit} · Rendimiento {b.yieldAmount}</p>
          <ul className="mb-auto space-y-1 text-sm">{b.requirements.map(i => <li key={i.supplyId}>{i.label}</li>)}</ul>
          <button className="btn-primary" disabled={isProcessingBatch} onClick={()=>handlePrepareBatch(b)}>Preparar lote</button>
        </section>)}</div>
      </>}
      {(modulo === 'carta' || insumos) && <>
        <h1 className="text-2xl font-bold text-brand-900">{insumos ? 'Gestión de insumos' : 'Productos y recetas'}</h1>
        <section className="card space-y-3 p-4">
          <div className="flex flex-wrap gap-3">
            <input className="input flex-1" value={buscar} placeholder="Buscar por nombre" onChange={e=>setBuscar(e.target.value)}/>
            <button className="btn-primary" onClick={()=>insumos ? setShowNewSupplyModal(true) : handleOpenProductModal()}>{insumos ? 'Nuevo insumo' : 'Nuevo producto'}</button>
            {!insumos && !sede.demo && can('auditoria') && <button className="btn-secondary" onClick={()=>publicar()}>Publicar carta</button>}
          </div>
          {(insumos ? supplies : products).filter(p=>(p.name || p.nombre).toLowerCase().includes(buscar.trim().toLowerCase())).map(p=>
            <div key={p.id} className="flex flex-wrap items-center gap-2 border-b border-slate-200 py-2 text-sm">
              <div className="min-w-40 flex-1"><strong>{p.name || p.nombre}</strong>
                <p className="text-xs text-slate-500">{insumos ? p.categoria : p.ingredients?.map(i=>i.label).join(' · ')}</p>
              </div>
              <span className="font-bold">{insumos ? p.stock+' '+p.unidad : PEN(p.price)}</span>
              {insumos && <>
                <button className="btn-secondary" onClick={()=>handleQuickAdjustStock(p.id,-1)}>−1</button>
                <button className="btn-secondary" onClick={()=>handleQuickAdjustStock(p.id,1)}>+1</button>
                <button className="btn-secondary" onClick={()=>setShowRestockModal(p)}>Movimiento</button>
                <button className="btn-secondary" onClick={()=>handleDeleteSupply(p.id,p.nombre)}>Retirar</button>
              </>}
              <button className="btn-secondary" onClick={()=>insumos ? setEditSupplyModal({...p}) : handleOpenProductModal(p)}>Editar</button>
            </div>)}
        </section>
        {renderNewSupplyModal()}{renderEditSupplyModal()}{renderRestockModal()}{renderProductModal()}
      </>}
    </div>
  )
}
