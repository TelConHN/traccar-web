// Cómo se escribe a TelConHN desde las pantallas de los servicios.
export const WHATSAPP_TELCON = '50493160446';

/// Enlace a WhatsApp de TelConHN con el mensaje ya escrito.
export const whatsappTelcon = (texto) =>
  `https://wa.me/${WHATSAPP_TELCON}?text=${encodeURIComponent(texto)}`;
