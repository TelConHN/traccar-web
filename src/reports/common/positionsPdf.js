// Qué lleva el PDF de Posiciones: las mismas filas y columnas de la pantalla.
import { fechaExcel, nombreReporte } from '../../common/util/excelReport';
import { formatAddress } from '../../common/util/formatter';
import formatPositionValue from '../../common/util/formatPositionValue';
import { geofenceNames } from '../../common/components/GeofencesValue';
import { findDriver } from '../../common/components/DriverValue';
import { productNames } from '../../common/components/ProductsValue';
import { generacion, periodoTexto } from './reportExcel';

/** `limite`: cuántas muestra la pantalla; con más, el PDF tampoco las trae y lo dice. */
export const armarPosiciones = ({
  items,
  limite,
  columns,
  positionAttributes,
  deviceName,
  geofenceId,
  geofences,
  drivers,
  products,
  from,
  to,
  userName,
  units,
  coordinateFormat,
  t,
}) => {
  const titulo = t('reportPositions');
  const generado = generacion(userName);
  const texto = (item, key) => {
    const value = Object.hasOwn(item, key) ? item[key] : item.attributes[key];
    if (key === 'address') return formatAddress(item, coordinateFormat);
    // Vacío y no «Sin dato»: no todas las posiciones traen todos los datos.
    if (value === null || value === undefined) return '';
    switch (key) {
      case 'geofenceIds':
        return geofenceNames(geofences, value);
      case 'driverUniqueId':
        return findDriver(drivers, value)?.name || value;
      case 'products':
        return productNames(products, value);
      default: {
        const { dataType } = positionAttributes[key] ?? {};
        const escrito = formatPositionValue(key, value, { dataType, units, coordinateFormat, t });
        return typeof escrito === 'object' ? JSON.stringify(escrito) : String(escrito);
      }
    }
  };
  const visibles = items.slice(0, limite);
  const total = items.length.toLocaleString('en-US');

  return {
    reporte: {
      titulo,
      periodo: periodoTexto(from, to),
      generado: generado.pie,
      contexto: [
        [t('sharedDevice'), deviceName],
        ...(geofenceId ? [[t('sharedGeofence'), geofences[geofenceId]?.name ?? '']] : []),
        generado.contexto,
      ],
      cifras: [
        { titulo, valor: items.length, tipo: 'entero' },
        { titulo: 'Primera', valor: fechaExcel(items[0].fixTime), tipo: 'fechaHora' },
        { titulo: 'Última', valor: fechaExcel(items.at(-1).fixTime), tipo: 'fechaHora' },
      ],
      resumen: {
        columnas: columns.map((key) => ({
          clave: key,
          titulo: positionAttributes[key]?.name || key,
          tipo: key === 'address' ? 'direccion' : 'texto',
        })),
        filas: visibles.map((item) =>
          Object.fromEntries(columns.map((key) => [key, texto(item, key)])),
        ),
      },
      notas: [
        ...(items.length > limite
          ? [
              `INCOMPLETO: están las primeras ${limite.toLocaleString('en-US')} de ${total} posiciones, igual que en la pantalla. Para verlas todas, elija menos días o descargue el CSV.`,
            ]
          : []),
        'Fuente: datos enviados por el GPS del equipo.',
      ],
    },
    nombre: nombreReporte(titulo, deviceName, from, to),
  };
};
