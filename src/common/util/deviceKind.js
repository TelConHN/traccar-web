// Unidades que no son vehículos (categoría de Traccar, ver deviceCategories.js): en ellas el
// voltaje que le llega al GPS no es «del vehículo». Hoy solo el generador.
const NON_VEHICLE = new Set(['generator']);

export const isVehicle = (device) => !NON_VEHICLE.has(device?.category);

// Los nombres de usePositionAttributes con los cambios para una unidad que no es vehículo.
export const withDeviceLabels = (positionAttributes, device, t) =>
  isVehicle(device)
    ? positionAttributes
    : {
        ...positionAttributes,
        power: {
          ...positionAttributes.power,
          name: t('positionPowerDevice'),
          description: t('positionPowerDeviceHelp'),
        },
      };
