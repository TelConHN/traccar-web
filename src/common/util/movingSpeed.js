import { speedFromKnots } from './converter';

// Velocidad para mostrar de un vistazo (etiqueta del mapa y tarjeta del vehículo), redondeada y en
// la unidad de la cuenta; null si no va en movimiento. `motion` lo calcula el servidor.
export default (position, device, unit) => {
  if ([true, 'true'].includes(device?.attributes?.sinMovimiento)) return null;
  if (!position || position.attributes?.motion === false) return null;
  const speed = Math.round(speedFromKnots(position.speed || 0, unit));
  return speed >= 1 ? speed : null;
};
