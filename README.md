# La Lanchita

Una app Vite y React con la web pública y la interfaz de Centro para los dos POS. El acceso de personal se hace por URL. La portada conserva la carta pública, el carrito, las imágenes y la suscripción a `configuracion_web/hero_principal`.

| Ruta | Uso | Proyecto Firebase |
| --- | --- | --- |
| `/` | Web pública | `lanchita-gestion` |
| `/pos` | Elegir sede | Ninguno |
| `/pos/centro` | POS Centro | `la-lanchita-centro` |
| `/pos/nuevo-chimbote` | POS Nuevo Chimbote | `lanchita-gestion` |

## Ejecutar y comprobar

Con Node 24, ejecutar `npm ci`, `npm test`, `npm run lint` y `npm run build`. Usar `npm run dev` para desarrollar o `npm run preview` para revisar la compilación. En Vercel seleccionar este repositorio, framework Vite y salida `dist`. El archivo `vercel.json` permite refrescar rutas internas.

En `/pos`, **Abrir demo con Don Marco** abre `/pos/centro/demo` o `/pos/nuevo-chimbote/demo`. El administrador cambia de local desde el encabezado. En demo, el botón del operador permite elegir otro perfil y muestra su PIN de prueba. Cada demo guarda operaciones únicamente en su propio espacio de localStorage. Incluye los catálogos iniciales y permite alternar perfiles para hacer pruebas. Su contenido estático está incluido en el código del navegador. No usar datos de clientes para las pruebas.

## Habilitar la operación real

1. Configurar en Vercel los valores de cliente de Firebase indicados en [.env.example](.env.example), con prefijos `VITE_CENTRO_` y `VITE_NUEVO_`. En este equipo están en `.env.local`, excluido de Git. Volver a compilar después de cambiar las variables. Los valores de Vite son públicos. No incluir contraseñas, cuentas de servicio ni tokens de facturación.
2. En cada proyecto habilitar el proveedor de correo y contraseña de Firebase Authentication, comprobar el dominio autorizado y crear las cuentas de los operadores. Para cada UID asignar desde la consola de Firestore un documento `pos_operadores/{uid}` con `activo` booleano y `perfil` de la tabla inferior. Por ejemplo, `{"activo":true,"perfil":"mozo_1"}` en Nuevo Chimbote.
3. Revisar [firestore.rules.example](firestore.rules.example) junto con las reglas y otros clientes de cada proyecto. Probar los permisos con cuentas de prueba antes de aplicarlos. La plantilla reserva los perfiles para administración externa y conserva la lectura pública del hero. No combinarla con una regla global que permita todas las lecturas y escrituras. Las apps antiguas sin autenticación necesitan un corte coordinado. El push de la web no despliega reglas ni crea usuarios.
4. Antes del cambio de sistema revisar las cuentas activas y los datos guardados únicamente en los navegadores anteriores. Cerrar las comandas antiguas en el POS de origen y evitar operar simultáneamente las dos versiones sobre el mismo inventario. Nuevo Chimbote muestra un aviso si quedan cuentas en `cuentas_activas` e impide el cierre de caja mientras existan saldos.
5. Verificar la carta y los saldos desde **Maestros** e **Inventario**. En una base vacía, un administrador puede ir a **Configuración** y elegir **Añadir registros faltantes en Firestore**. La operación solo crea IDs ausentes y puede reponer registros eliminados deliberadamente. En producción nunca se ejecuta al abrir el POS.

| Sede | Perfiles de administración | Otros perfiles |
| --- | --- | --- |
| Centro | `cynthia`, `marco` | `mozo_p1`, `mozo_p2` |
| Nuevo Chimbote | `cynthia_admin`, `don_marco` | `cocina_barra`, `mozo_1`, `mozo_2` |

La ruta operativa requiere sesión y perfil activo. El campo opcional `pinTurno` del documento privado del operador añade un bloqueo de pantalla tras el inicio de sesión. Los permisos dependen de Firebase Auth y las reglas de Firestore. Los PIN incrustados en las interfaces antiguas quedan fuera del repositorio. La estación y su impresora se configuran por dispositivo y sede. Cerrar sesión para cambiar de operador. El envío a SUNAT está en simulación y no emite comprobantes reales. La gaveta física depende del controlador de la impresora.

## Correspondencia de datos

- [Centro](src/pos/data/centro.js) conserva 69 productos con variantes, recetas, personal, inventario de cuatro zonas y 20 mesas. La consola también dispone de posiciones de reparto y para llevar.
- [Nuevo Chimbote](src/pos/data/nuevoChimbote.js) conserva 18 productos, 18 insumos, tres recetas de lotes, cinco categorías de carta, categorías de inventario y cinco perfiles. Las 15 posiciones conservan los nombres originales. Salón tiene ocho mesas, Terraza cuatro, Karaoke usa Barra 01 y Barra 02 y hay una posición para llevar. Terraza y Karaoke comparten el bar del piso 3.
- El [adaptador](src/pos/data/adaptarNuevo.js) lee precios y recetas del catálogo de Nuevo Chimbote en `productos`. Los saldos se leen y actualizan en `insumos.stock`. Las zonas `zona_cocina_salon` y `zona_bar_terraza` no duplican existencias. Las ventas anteriores se interpretan con su fecha de Lima, anulaciones y pagos mixtos. El historial previo permanece en sus colecciones originales.
- Las comandas nuevas usan `mesas`. Los cierres nuevos usan `cajas`. La unificación del código no transfiere documentos entre proyectos, ni copia sesiones, cuentas abiertas, cierres anteriores o almacenamiento privado de otros dominios.

## Carta y tickets

La web usa los mismos productos y variantes que el POS. En Productos y recetas de Nuevo Chimbote se puede publicar una copia de la carta con identificador, nombre, categoría y precio. La web lee configuracion_web/carta_publica del proyecto de la sede seleccionada y, si falta, conserva la carta incluida en el despliegue. La edición de platos por un administrador de Nuevo Chimbote también publica los cambios. Los cambios de demo quedan en el navegador.

Los tickets muestran el RUC por sede. Centro admite VITE_CENTRO_RUC y Nuevo Chimbote admite VITE_NUEVO_RUC. Configuración permite personalizarlo en el dispositivo actual. Las rutas de demostración usan otro almacenamiento, separado también por sede. El menú lateral original de Centro da acceso a la consola de caja, los pedidos de mozo, el almacén y la auditoría en las dos sedes.
