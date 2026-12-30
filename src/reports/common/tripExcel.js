// Qué lleva el Excel de Viajes.
import { distanceToMeters } from '../../common/util/converter';
import { formatAddress } from '../../common/util/formatter';
import { armarInforme, crearMedidas, mayor, sumar } from './reportExcel';

const METROS_POR_MILLA_NAUTICA = 1852;

export const armarViajes = ({ typeName, coordinateFormat, ...datos }) => {
  const { t, distanceUnit } = datos;
  const { km, kmh, velocidad, definiciones: comunes } = crearMedidas(datos);
  const direccion = (address, latitude, longitude) =>
    formatAddress({ address, latitude, longitude }, coordinateFormat);
  // La velocidad media de un total es distancia entre tiempo, no el promedio de las velocidades. Las
  // duraciones están en días (Excel) y la distancia puede ir en otra unidad que la velocidad.
  const por = velocidad(distanceToMeters(1, distanceUnit) / METROS_POR_MILLA_NAUTICA) / 24;
  const definiciones = {
    ...comunes,
    averageSpeed: { ...comunes.averageSpeed, total: { dividir: ['distance', 'duration'], por } },
    startAddress: {
      tipo: 'direccion',
      valor: (v) => direccion(v.startAddress, v.startLat, v.startLon),
    },
    endAddress: {
      tipo: 'direccion',
      valor: (v) => direccion(v.endAddress, v.endLat, v.endLon),
    },
    driverName: { tipo: 'texto', valor: (v) => v.driverName || v.driverUniqueId || null },
    business: {
      tipo: 'corto',
      valor: (v) => t(v.business ? 'positionBusiness' : 'reportPrivate'),
    },
  };
  const totales = (lista) => {
    const distance = sumar(lista, comunes.distance.valor);
    const duration = sumar(lista, comunes.duration.valor);
    return {
      trips: lista.length,
      distance,
      duration,
      averageSpeed: duration ? (distance / duration) * por : null,
      maxSpeed: mayor(lista, comunes.maxSpeed.valor),
      spentFuel: sumar(lista, comunes.spentFuel.valor),
    };
  };

  return armarInforme({
    ...datos,
    titulo: t('reportTrips'),
    cosas: 'viajes',
    definiciones,
    filtros: typeName ? [['Solo viajes de tipo', typeName]] : [],
    cifras: (todos) => {
      const total = totales(todos);
      return [
        { titulo: 'Viajes', valor: total.trips, tipo: 'entero' },
        { titulo: `Distancia (${km})`, valor: total.distance, tipo: 'decimal' },
        { titulo: 'Tiempo de viaje (h:mm)', valor: total.duration, tipo: 'duracion' },
        { titulo: `Velocidad máxima (${kmh})`, valor: total.maxSpeed, tipo: 'entero' },
      ];
    },
    resumen: ({ todos, columna, primera, grupos, clavesFila }) => ({
      columnas: [
        primera,
        { clave: 'trips', titulo: 'Viajes', tipo: 'entero', total: 'suma' },
        ...['distance', 'duration', 'averageSpeed', 'maxSpeed'].map(columna),
        ...(totales(todos).spentFuel === null ? [] : [columna('spentFuel')]),
      ],
      filas: grupos.map((lista) => ({ ...clavesFila(lista[0]), ...totales(lista) })),
    }),
    notas: [
      'La velocidad media de los totales es la distancia entre el tiempo de viaje, no el promedio de las velocidades.',
    ],
  });
};
