// Qué lleva el Excel de Eventos.
import { fechaExcel } from '../../common/util/excelReport';
import { formatAddress } from '../../common/util/formatter';
import { prefixString } from '../../common/util/stringUtils';
import formatEventData from './formatEventData';
import { agrupar, armarInforme } from './reportExcel';

export const armarEventos = ({
  positions,
  geofences,
  maintenances,
  typeNames,
  alarmNames,
  direccionesFaltantes,
  speedUnit,
  coordinateFormat,
  ...datos
}) => {
  const { t } = datos;
  const tipo = (v) => t(prefixString('event', v.type));
  const detalle = (v) =>
    v.type === 'media' ? v.attributes.file : String(formatEventData(v, { speedUnit, t }) ?? '');
  const tipoCompleto = (v) => (v.type === 'alarm' ? `${tipo(v)}: ${detalle(v)}` : tipo(v));
  // Vacío es «no aplica» (un evento sin geocerca); null es «Sin dato».
  const enlazado = (lista, id) => (id > 0 ? (lista[id]?.name ?? null) : '');

  const definiciones = {
    eventTime: { tipo: 'fechaHoraSegundos', valor: (v) => fechaExcel(v.eventTime) },
    type: { tipo: 'texto', valor: tipo },
    geofenceId: { tipo: 'texto', valor: (v) => enlazado(geofences, v.geofenceId) },
    maintenanceId: { tipo: 'texto', valor: (v) => enlazado(maintenances, v.maintenanceId) },
    address: {
      tipo: 'direccion',
      valor: (v) => {
        if (!v.positionId) return '';
        const posicion = positions[v.positionId];
        return posicion ? formatAddress(posicion, coordinateFormat) : null;
      },
    },
    attributes: { tipo: 'texto', ancho: 32, valor: detalle },
  };
  const alarmas = (lista) => lista.filter((v) => v.type === 'alarm').length;
  const masLargo = (grupos) => grupos.reduce((a, b) => (b.length > a.length ? b : a));
  const frecuente = (lista) => tipoCompleto(masLargo(agrupar(lista, tipoCompleto))[0]);
  const conteo = { clave: 'events', titulo: 'Eventos', tipo: 'entero', total: 'suma' };
  const ultimo = { clave: 'last', titulo: 'Último', tipo: 'fechaHora' };
  const fechaUltimo = (lista) => fechaExcel(lista[lista.length - 1].eventTime);

  return armarInforme({
    ...datos,
    titulo: t('reportEvents'),
    cosas: 'eventos',
    momento: (v) => v.eventTime,
    definiciones,
    filtros: [
      ...(typeNames.length ? [['Solo eventos de tipo', typeNames.join(', ')]] : []),
      ...(alarmNames.length ? [['Solo alarmas', alarmNames.join(', ')]] : []),
    ],
    cifras: (todos) => {
      const porEquipo = agrupar(todos, (v) => v.deviceId);
      const primero = masLargo(porEquipo);
      const empate = porEquipo.filter((lista) => lista.length === primero.length).length;
      return [
        { titulo: 'Eventos', valor: todos.length, tipo: 'entero' },
        { titulo: 'Alarmas', valor: alarmas(todos), tipo: 'entero' },
        { titulo: 'Tipo más frecuente', valor: frecuente(todos), tipo: 'texto' },
        ...(porEquipo.length > 1
          ? [
              {
                titulo: 'Equipo con más eventos',
                valor:
                  empate > 1
                    ? `Empate entre ${empate}`
                    : (datos.devices[primero[0].deviceId]?.name ?? null),
                tipo: 'texto',
              },
            ]
          : []),
      ];
    },
    // Con varios equipos interesa cuál tuvo más; con uno solo, qué le pasó.
    resumen: ({ todos, unSolo, equipo, grupos, clavesFila }) =>
      unSolo
        ? {
            columnas: [
              { clave: 'type', titulo: t('sharedType'), tipo: 'texto', ancho: 40 },
              conteo,
              { clave: 'first', titulo: 'Primero', tipo: 'fechaHora' },
              ultimo,
            ],
            filas: agrupar(todos, tipoCompleto)
              .sort((a, b) => b.length - a.length)
              .map((lista) => ({
                type: tipoCompleto(lista[0]),
                events: lista.length,
                first: fechaExcel(lista[0].eventTime),
                last: fechaUltimo(lista),
              })),
          }
        : {
            columnas: [
              equipo,
              conteo,
              { clave: 'alarms', titulo: 'Alarmas', tipo: 'entero', total: 'suma' },
              { clave: 'frequent', titulo: 'Tipo más frecuente', tipo: 'texto', ancho: 32 },
              ultimo,
            ],
            filas: grupos.map((lista) => ({
              ...clavesFila(lista[0]),
              events: lista.length,
              alarms: alarmas(lista),
              frequent: frecuente(lista),
              last: fechaUltimo(lista),
            })),
          },
    notas: direccionesFaltantes
      ? [`No se pudo consultar la dirección de ${direccionesFaltantes} evento(s).`]
      : [],
  });
};
