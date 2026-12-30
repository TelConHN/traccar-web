// Qué lleva el Excel de Geocercas.
import { duracionExcel } from '../../common/util/excelReport';
import { agrupar, armarInforme, crearMedidas, mayor, sumar } from './reportExcel';

export const armarGeocercas = ({ geofences, geofenceIds, ...datos }) => {
  const { t } = datos;
  const { definiciones: comunes } = crearMedidas(datos);
  const nombre = (id) => geofences[id]?.name || `#${id}`;
  const duracion = (v) => duracionExcel(Date.parse(v.endTime) - Date.parse(v.startTime));
  const definiciones = {
    geofenceId: { tipo: 'texto', ancho: 30, valor: (v) => nombre(v.geofenceId) },
    startTime: comunes.startTime,
    endTime: comunes.endTime,
    duration: { ...comunes.duration, valor: duracion },
  };
  const totales = (lista) => {
    const duration = sumar(lista, duracion);
    return {
      visits: lista.length,
      duration,
      average: duration / lista.length,
      longest: mayor(lista, duracion),
    };
  };

  return armarInforme({
    ...datos,
    titulo: t('sharedGeofences'),
    cosas: 'visitas completas',
    definiciones,
    filtros: [[t('sharedGeofences'), geofenceIds.map(nombre).join(', ')]],
    cifras: (todos) => {
      const total = totales(todos);
      return [
        { titulo: 'Visitas', valor: total.visits, tipo: 'entero' },
        { titulo: 'Tiempo adentro (h:mm)', valor: total.duration, tipo: 'duracion' },
        { titulo: 'Promedio por visita (h:mm)', valor: total.average, tipo: 'duracion' },
        { titulo: 'Visita más larga (h:mm)', valor: total.longest, tipo: 'duracion' },
      ];
    },
    resumen: ({ todos, unSolo, columna, equipo, clavesFila }) => ({
      columnas: [
        ...(unSolo ? [] : [equipo]),
        { ...columna('geofenceId'), ancho: 30 },
        { clave: 'visits', titulo: 'Visitas', tipo: 'entero', total: 'suma' },
        { ...columna('duration'), titulo: 'Tiempo adentro (h:mm)', ancho: 15 },
        {
          clave: 'average',
          titulo: 'Promedio (h:mm)',
          tipo: 'duracion',
          total: { dividir: ['duration', 'visits'], por: 1 },
        },
        { clave: 'longest', titulo: 'Más larga (h:mm)', tipo: 'duracion', total: 'maximo' },
      ],
      filas: agrupar(todos, (v) => `${v.deviceId}_${v.geofenceId}`).map((lista) => ({
        ...clavesFila(lista[0]),
        geofenceId: nombre(lista[0].geofenceId),
        ...totales(lista),
      })),
    }),
    notas: [
      'Solo cuenta visitas con entrada y salida dentro del periodo: no aparece quien ya estaba adentro ni quien todavía no ha salido.',
    ],
  });
};
