// Cómo se escribe un dato de una posición, con su unidad. Lo usan la pantalla (PositionValue) y el PDF.
import {
  formatAlarm,
  formatAltitude,
  formatBoolean,
  formatConsumption,
  formatCoordinate,
  formatCourse,
  formatDistance,
  formatEnergy,
  formatNumber,
  formatNumericHours,
  formatPercentage,
  formatSpeed,
  formatTemperature,
  formatTime,
  formatVoltage,
  formatVolume,
} from './formatter';
import { speedToKnots } from './converter';

export default (key, value, { dataType, units, coordinateFormat, t }) => {
  const { altitudeUnit, distanceUnit, speedUnit, volumeUnit } = units;
  switch (key) {
    case 'fixTime':
    case 'deviceTime':
    case 'serverTime':
      return formatTime(value, 'seconds');
    case 'latitude':
      return formatCoordinate('latitude', value, coordinateFormat);
    case 'longitude':
      return formatCoordinate('longitude', value, coordinateFormat);
    case 'obdSpeed':
      return formatSpeed(speedToKnots(value, 'kmh'), speedUnit, t);
    case 'course':
      return formatCourse(value);
    case 'fuelConsumption':
      return formatConsumption(value, t);
    case 'coolantTemp':
      return formatTemperature(value);
    case 'alarm':
      return formatAlarm(value, t);
    default:
      switch (dataType) {
        case 'altitude':
          return formatAltitude(value, altitudeUnit, t);
        case 'speed':
          return formatSpeed(value, speedUnit, t);
        case 'distance':
          return formatDistance(value, distanceUnit, t);
        case 'voltage':
          return formatVoltage(value, t);
        case 'energy':
          return formatEnergy(value, t);
        case 'percentage':
          return formatPercentage(value);
        case 'volume':
          return formatVolume(value, volumeUnit, t);
        case 'hours':
          return formatNumericHours(value, t);
        default:
          if (typeof value === 'number') {
            return formatNumber(value);
          }
          if (typeof value === 'boolean') {
            return formatBoolean(value, t);
          }
          return value || '';
      }
  }
};
