/**
 * Integración de hardware de la Caja Principal - Piso 1.
 *
 * La gaveta está conectada por RJ11 a la impresora térmica USB de Caja P1.
 * Desde el navegador no se puede enviar ESC/POS crudo; opciones de producción:
 *  - Activar en el driver de la impresora "Abrir cajón al imprimir" (recomendado, cero código).
 *  - Agente local (QZ Tray / servicio ESC/POS en localhost) para enviar `ESC p 0 25 250`.
 */
export async function abrirGaveta(rol) {
  if (rol !== 'CAJA_P1') {
    throw new Error('La gaveta solo puede ser controlada por la Caja Principal - Piso 1.')
  }
  // Punto de integración con agente local ESC/POS.
  console.info('[hardware] Pulso de apertura de gaveta solicitado (Caja P1).')
  return true
}
