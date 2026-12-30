// Qué lleva el Excel de Auditoría. El texto de cada registro es el mismo de la pantalla (`texto`).
import { fechaExcel, nombreReporte } from '../../common/util/excelReport';
import { agrupar, generacion, periodoTexto } from './reportExcel';

const FORMA = {
  actionTime: { tipo: 'fechaHoraSegundos' },
  user: { tipo: 'texto', ancho: 30 },
  actionType: { tipo: 'texto', ancho: 22 },
  object: { tipo: 'texto', ancho: 28 },
  detail: { tipo: 'texto', ancho: 55 },
  result: { tipo: 'texto', ancho: 32 },
  address: { tipo: 'texto', ancho: 17 },
};

export const armarAuditoria = ({
  items,
  columns,
  columnsMap,
  texto,
  eventsTruncated,
  from,
  to,
  userName,
  filtros,
  t,
}) => {
  const titulo = t('reportAudit');
  const generado = generacion(userName);
  const cuantos = (tipo) => items.filter((item) => item.actionType === tipo).length;
  // Un evento lo manda el GPS: ahí no hay cuenta que contar.
  const cuentas = (lista) =>
    new Set(
      lista.filter((item) => item.actionType !== 'event' && item.userId).map((item) => item.userId),
    ).size;
  // En el orden de la pantalla, no en el que se fueron marcando.
  const elegidas = [...columnsMap.keys()].filter((key) => columns.includes(key));
  const momentos = (lista) => lista.map((item) => new Date(item.actionTime).getTime()).sort();

  return {
    reporte: {
      titulo,
      periodo: periodoTexto(from, to),
      generado: generado.pie,
      contexto: [
        ...filtros
          .filter(([, valores]) => valores.length)
          .map(([etiqueta, valores]) => [etiqueta, valores.join(', ')]),
        generado.contexto,
      ],
      cifras: [
        { titulo: 'Registros', valor: items.length, tipo: 'entero' },
        { titulo: 'Cuentas que hicieron algo', valor: cuentas(items), tipo: 'entero' },
        { titulo: 'Comandos', valor: cuantos('command'), tipo: 'entero' },
        { titulo: 'Accesos denegados', valor: cuantos('denied'), tipo: 'entero' },
        { titulo: 'Eventos de los equipos', valor: cuantos('event'), tipo: 'entero' },
      ],
      resumen: {
        columnas: [
          { clave: 'accion', titulo: 'Acción', tipo: 'texto', ancho: 36 },
          { clave: 'cantidad', titulo: 'Registros', tipo: 'entero', total: 'suma' },
          { clave: 'cuentas', titulo: 'Cuentas distintas', tipo: 'entero', ancho: 16 },
          { clave: 'primero', titulo: 'Primero', tipo: 'fechaHora', ancho: 19 },
          { clave: 'ultimo', titulo: 'Último', tipo: 'fechaHora', ancho: 19 },
        ],
        filas: agrupar(items, (item) => item.actionType)
          .sort((a, b) => b.length - a.length)
          .map((lista) => ({
            accion: texto(lista[0], 'actionType'),
            cantidad: lista.length,
            cuentas: lista[0].actionType === 'event' ? '' : cuentas(lista),
            primero: fechaExcel(momentos(lista)[0]),
            ultimo: fechaExcel(momentos(lista).at(-1)),
          })),
      },
      detalle: {
        hoja: titulo,
        columnas: [
          { clave: 'numero', titulo: 'N.º', tipo: 'corto', ancho: 9 },
          ...elegidas.map((key) => ({ clave: key, titulo: columnsMap.get(key), ...FORMA[key] })),
        ],
        filas: items.map((item, i) => ({
          numero: i + 1,
          ...Object.fromEntries(
            elegidas.map((key) => [
              key,
              key === 'actionTime' ? fechaExcel(item.actionTime) : texto(item, key),
            ]),
          ),
        })),
      },
      notas: [
        ...(eventsTruncated
          ? [
              `INCOMPLETO: hubo más eventos de los equipos de los que se pueden traer; están solo los primeros ${eventsTruncated.toLocaleString('es-HN')}. Para verlos todos, acorte las fechas o elija vehículos.`,
            ]
          : []),
        'Los totales se recalculan al filtrar la tabla; las cifras de arriba son de todo lo consultado.',
        'Fuente: registro de auditoría de la plataforma.',
      ],
    },
    nombre: nombreReporte(titulo, '', from, to),
  };
};
