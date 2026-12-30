// Qué lleva el Excel de Resumen y de Resumen diario.
import { duracionExcel, fechaExcel } from '../../common/util/excelReport';
import { armarInforme, crearMedidas, mayor, sumar } from './reportExcel';

export const armarResumen = ({ daily, ...datos }) => {
  const { t, items, columns } = datos;
  const { km, kmh, definiciones: comunes } = crearMedidas(datos);
  // En periodos largos el servidor no recorre los puntos y manda la velocidad máxima en cero para todos.
  const sinMaxima = items.some((v) => v.distance > 0) && !items.some((v) => v.maxSpeed > 0);
  const horometro = (valor) => (v) =>
    (v.startHours || v.endHours) && valor(v) >= 0 ? duracionExcel(valor(v)) : null;
  const definiciones = {
    ...comunes,
    startTime: { tipo: 'fecha', valor: (v) => fechaExcel(v.startTime) },
    averageSpeed: {
      ...comunes.averageSpeed,
      valor: (v) => (v.averageSpeed > 0 ? comunes.averageSpeed.valor(v) : null),
    },
    maxSpeed: {
      ...comunes.maxSpeed,
      valor: (v) => (sinMaxima ? null : comunes.maxSpeed.valor(v)),
    },
    engineHours: { ...comunes.engineHours, valor: horometro((v) => v.endHours - v.startHours) },
    startHours: { tipo: 'duracion', unidad: 'h:mm', valor: horometro((v) => v.startHours) },
    endHours: { tipo: 'duracion', unidad: 'h:mm', valor: horometro((v) => v.endHours) },
  };
  const totales = (lista) => ({
    days: lista.length,
    distance: sumar(lista, definiciones.distance.valor),
    engineHours: sumar(lista, definiciones.engineHours.valor),
    maxSpeed: mayor(lista, definiciones.maxSpeed.valor),
    spentFuel: sumar(lista, definiciones.spentFuel.valor),
  });
  const porDia = daily && new Set(items.map((v) => v.deviceId)).size === 1;

  return armarInforme({
    ...datos,
    // La primera columna ya es el día.
    columns: porDia ? columns.filter((c) => c !== 'startTime') : columns,
    titulo: t(daily ? 'reportDaily' : 'reportSummary'),
    cosas: 'datos',
    definiciones,
    cifras: (todos) => {
      const total = totales(todos);
      return [
        porDia
          ? { titulo: 'Días con datos', valor: total.days, tipo: 'entero' }
          : {
              titulo: 'Equipos con datos',
              valor: new Set(todos.map((v) => v.deviceId)).size,
              tipo: 'entero',
            },
        { titulo: `Distancia (${km})`, valor: total.distance, tipo: 'decimal' },
        { titulo: 'Horas de motor (h:mm)', valor: total.engineHours, tipo: 'duracion' },
        { titulo: `Velocidad máxima (${kmh})`, valor: total.maxSpeed, tipo: 'entero' },
      ];
    },
    // Una fila por equipo (o por día de un solo equipo) ya es el resumen: sale en una sola hoja.
    resumen: ({ todos, unSolo, columna, primera, grupos, clavesFila }) => {
      if (!daily || unSolo) return null;
      const total = totales(todos);
      return {
        columnas: [
          primera,
          { clave: 'days', titulo: 'Días con datos', tipo: 'entero', total: 'suma' },
          columna('distance'),
          ...['engineHours', 'maxSpeed', 'spentFuel']
            .filter((clave) => total[clave] !== null)
            .map(columna),
        ],
        filas: grupos.map((lista) => ({ ...clavesFila(lista[0]), ...totales(lista) })),
      };
    },
    notas: [
      ...(sinMaxima ? ['La velocidad máxima no se calcula en periodos tan largos.'] : []),
      'Los odómetros, los horómetros y la velocidad media no llevan total: sumarlos no significa nada.',
    ],
  });
};
