import { speedFromKnots } from './converter';

// Límite de velocidad del vehículo, redondeado y en la unidad de la cuenta; null si no tiene.
// `limiter`: el GPS tiene el limitador instalado y se le manda el límite (la misma condición del
// servidor, DeviceResource.applySpeedLimit). Sin él, pasarse solo genera el aviso.
export default (device, unit) => {
  const { speedLimit, speedLimitSupported, speedLimitCommand } = device?.attributes ?? {};
  const value = Math.round(speedFromKnots(Number(speedLimit) || 0, unit));
  if (value < 1) return null;
  return {
    value,
    limiter: speedLimitSupported === true && Boolean(speedLimitCommand?.trim()),
  };
};
