// Qué lleva el Excel de Dispositivos: la lista tal como está en este momento. Una sola hoja.
import { fechaExcel, nombreReporte } from '../../common/util/excelReport';
import { formatAddress, formatStatus } from '../../common/util/formatter';
import { generacion } from '../../reports/common/reportExcel';

const DIA = 86400000;

export const armarDispositivos = ({
  items,
  groups,
  positions,
  coordinateFormat,
  searchKeyword,
  userName,
  t,
}) => {
  const ahora = new Date();
  const generado = generacion(userName);
  // Los archivados ya no trabajan: si se piden, salen en la lista pero no cuentan como desconectados.
  const activos = items.filter((item) => !item.disabled);
  const archivados = items.length - activos.length;
  const callados = activos.filter((item) => !(ahora - new Date(item.lastUpdate ?? 0) < DIA));

  return {
    reporte: {
      titulo: t('deviceTitle'),
      periodo: generado.pie.replace('Generado el', 'Al'),
      generado: generado.pie,
      contexto: [
        ...(searchKeyword ? [['Solo los que coinciden con', searchKeyword]] : []),
        generado.contexto,
      ],
      cifras: [
        { titulo: 'Equipos activos', valor: activos.length, tipo: 'entero' },
        {
          titulo: 'En línea',
          valor: activos.filter((item) => item.status === 'online').length,
          tipo: 'entero',
        },
        { titulo: 'Más de 24 h sin reportar', valor: callados.length, tipo: 'entero' },
        ...(archivados ? [{ titulo: 'Archivados', valor: archivados, tipo: 'entero' }] : []),
      ],
      resumen: {
        columnas: [
          { clave: 'name', titulo: t('sharedName'), tipo: 'texto', ancho: 28 },
          { clave: 'uniqueId', titulo: t('deviceIdentifier'), tipo: 'texto', ancho: 19 },
          { clave: 'group', titulo: t('groupParent'), tipo: 'texto', ancho: 18 },
          { clave: 'phone', titulo: t('deviceSim'), tipo: 'texto', ancho: 16 },
          { clave: 'model', titulo: t('deviceModel'), tipo: 'texto', ancho: 15 },
          { clave: 'contact', titulo: t('deviceContact'), tipo: 'texto', ancho: 20 },
          { clave: 'expiration', titulo: t('userExpirationTime'), tipo: 'fecha' },
          { clave: 'status', titulo: t('deviceStatus'), tipo: 'corto', ancho: 15 },
          { clave: 'lastUpdate', titulo: t('deviceLastUpdate'), tipo: 'fechaHora' },
          { clave: 'address', titulo: t('positionAddress'), tipo: 'direccion' },
        ],
        // En blanco lo que nadie llenó; «Sin dato» lo que el equipo debía mandar y no mandó.
        filas: items.map((item) => ({
          name: item.name,
          uniqueId: item.uniqueId,
          group: groups[item.groupId]?.name ?? '',
          phone: item.phone ?? '',
          model: item.model ?? '',
          contact: item.contact ?? '',
          expiration: fechaExcel(item.expirationTime) ?? '',
          status: item.disabled ? t('deviceArchived') : formatStatus(item.status, t),
          lastUpdate: fechaExcel(item.lastUpdate),
          address: positions[item.id] ? formatAddress(positions[item.id], coordinateFormat) : null,
        })),
      },
      notas: [
        'El estado y la ubicación son los del momento en que se generó el archivo.',
        '«Más de 24 h sin reportar» incluye los equipos que nunca han reportado.',
        '«Sin dato»: el equipo no lo ha enviado.',
      ],
    },
    nombre: nombreReporte(t('deviceTitle'), '', ahora, ahora),
  };
};
