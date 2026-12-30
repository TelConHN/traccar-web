// Qué lleva el Excel de Paradas.
import { formatAddress } from '../../common/util/formatter';
import { armarInforme, crearMedidas, mayor, sumar } from './reportExcel';

export const armarParadas = ({ coordinateFormat, ...datos }) => {
  const { definiciones: comunes } = crearMedidas(datos);
  const definiciones = {
    ...comunes,
    address: { tipo: 'direccion', valor: (v) => formatAddress(v, coordinateFormat) },
  };
  const totales = (lista) => ({
    stops: lista.length,
    duration: sumar(lista, comunes.duration.valor),
    longest: mayor(lista, comunes.duration.valor),
    engineHours: sumar(lista, comunes.engineHours.valor),
    spentFuel: sumar(lista, comunes.spentFuel.valor),
  });

  return armarInforme({
    ...datos,
    titulo: datos.t('reportStops'),
    cosas: 'paradas',
    definiciones,
    cifras: (todos) => {
      const total = totales(todos);
      return [
        { titulo: 'Paradas', valor: total.stops, tipo: 'entero' },
        { titulo: 'Tiempo detenido (h:mm)', valor: total.duration, tipo: 'duracion' },
        { titulo: 'Parada más larga (h:mm)', valor: total.longest, tipo: 'duracion' },
        ...(total.engineHours === null
          ? []
          : [
              {
                titulo: 'Detenido con motor encendido (h:mm)',
                valor: total.engineHours,
                tipo: 'duracion',
              },
            ]),
      ];
    },
    resumen: ({ todos, columna, primera, grupos, clavesFila }) => {
      const total = totales(todos);
      return {
        columnas: [
          primera,
          { clave: 'stops', titulo: 'Paradas', tipo: 'entero', total: 'suma' },
          { ...columna('duration'), titulo: 'Tiempo detenido (h:mm)', ancho: 16 },
          { clave: 'longest', titulo: 'Más larga (h:mm)', tipo: 'duracion', total: 'maximo' },
          ...(total.engineHours === null
            ? []
            : [{ ...columna('engineHours'), titulo: 'Con motor encendido (h:mm)', ancho: 16 }]),
          ...(total.spentFuel === null ? [] : [columna('spentFuel')]),
        ],
        filas: grupos.map((lista) => ({ ...clavesFila(lista[0]), ...totales(lista) })),
      };
    },
    notas: ['Una parada que pasa de un día a otro cuenta completa en el día en que empezó.'],
  });
};
