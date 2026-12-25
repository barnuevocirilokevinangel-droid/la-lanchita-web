// Editar aquí los datos oficiales y volver a desplegar. Se admite WhatsApp con 9 dígitos o +51.
export const SEDES = [
  {
    id: 'centro',
    nombre: 'Chimbote Centro',
    proyecto: 'la-lanchita-centro',
    ambientes: 'Piso 1, Piso 2, Para Llevar y Delivery',
    ruc: '[PENDIENTE_RUC_CENTRO]',
    razonSocial: '[PENDIENTE_RAZON_SOCIAL_CENTRO]',
    direccion: '[PENDIENTE_DIRECCION_CENTRO]',
    ciudad: 'Chimbote, Áncash – Perú',
    horario: '[PENDIENTE_HORARIO_CENTRO]',
    whatsapp: '[PENDIENTE_WHATSAPP_CENTRO]',
  },
  {
    id: 'nuevo-chimbote',
    nombre: 'Nuevo Chimbote',
    proyecto: 'lanchita-gestion',
    ambientes: 'Salón, Terraza y 3er Piso Karaoke',
    ruc: '[PENDIENTE_RUC_NUEVO_CHIMBOTE]',
    razonSocial: '[PENDIENTE_RAZON_SOCIAL_NUEVO_CHIMBOTE]',
    direccion: 'Urb. Nicolás Garatea Mz. Y Lote 10, Nuevo Chimbote',
    ciudad: 'Áncash – Perú',
    horario: '[PENDIENTE_HORARIO_NUEVO_CHIMBOTE]',
    horarioKaraoke: '[PENDIENTE_HORARIO_KARAOKE]',
    whatsapp: '[PENDIENTE_WHATSAPP_NUEVO_CHIMBOTE]',
  },
] as const

export function telefono(numero: string) {
  const limpio = numero.replace(/[\s()+-]/g, '')
  return /^(51)?9[0-9]{8}$/.test(limpio) ? '51' + limpio.slice(-9) : ''
}

export function enlaceWhatsApp(local: { whatsapp: string }, mensaje: string) {
  const numero = telefono(local.whatsapp)
  return numero ? 'https://wa.me/' + numero + '?text=' + encodeURIComponent(mensaje) : undefined
}

export function mostrarDato(valor: string, etiqueta = 'Por confirmar') {
  return valor.startsWith('[PENDIENTE_') ? etiqueta : valor
}
