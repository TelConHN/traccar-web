// Qué lleva el Excel de una jornada: el plan de cada parada contra lo que pasó. Una sola hoja.
// Cómo se ve lo decide common/util/excelReport.js.
import { fechaExcel, nombreReporte } from '../common/util/excelReport';
import { generacion, periodoTexto } from '../reports/common/reportExcel';

export const ESTADO = {
  pendiente: 'Pendiente',
  en_sitio: 'En el punto',
  visitada: 'Visitada',
  entregado: 'Entregado',
  no_entregado: 'No se pudo',
};
export const CONFIRMADA_POR = {
  motor_apagado: 'Motor apagado',
  estacionado: 'Estacionado',
  conductor: 'Conductor',
};

const COLUMNAS = [
  { clave: 'orden', titulo: 'N.º', tipo: 'corto', ancho: 8 },
  { clave: 'punto', titulo: 'Punto', tipo: 'texto', ancho: 32 },
  { clave: 'planificada', titulo: 'Planificada', tipo: 'hora' },
  { clave: 'llegada', titulo: 'Llegada', tipo: 'hora' },
  { clave: 'por', titulo: 'Llegada confirmada por', tipo: 'texto', ancho: 18 },
  { clave: 'salida', titulo: 'Salida', tipo: 'hora' },
  { clave: 'sitio', titulo: 'En el sitio (min)', tipo: 'entero', ancho: 12, total: 'suma' },
  { clave: 'atraso', titulo: 'Atraso (min)', tipo: 'entero', ancho: 12 },
  { clave: 'confirmo', titulo: 'Confirmó el conductor', tipo: 'corto', ancho: 15 },
  { clave: 'estado', titulo: 'Estado', tipo: 'corto' },
  { clave: 'motivo', titulo: 'Por qué no se pudo', tipo: 'texto', ancho: 28 },
];

const horaTexto = (iso) =>
  new Date(iso).toLocaleTimeString('es-HN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

export const armarJornada = ({ jornada, cumplimiento, userName }) => {
  const dia = String(jornada.fecha).slice(0, 10);
  const from = `${dia}T00:00:00`;
  const to = `${dia}T23:59:59`;
  const generado = generacion(userName);
  // El punto 0 es la salida: sale en la tabla, pero no es una entrega.
  const cuantas = (...estados) =>
    cumplimiento.paradas.filter((p) => p.orden > 0 && estados.includes(p.estado)).length;
  const { conAtraso, atrasoMaximoMinutos } = cumplimiento;
  // Lo que no pasó queda en blanco; el estado ya dice que está pendiente.
  const hora = (iso) => (iso ? fechaExcel(iso) : '');
  const confirmo = (p) => {
    if (p.confirmada) return horaTexto(p.confirmadaEn);
    return p.sinConfirmar ? 'No confirmó' : '';
  };

  return {
    reporte: {
      titulo: 'Ruta de entregas',
      periodo: periodoTexto(from, to),
      generado: generado.pie,
      contexto: [
        ['Ruta', jornada.nombre || 'Ruta sin nombre'],
        ['Vehículo', jornada.vehiculo || 'Sin vehículo'],
        ['Conductor', jornada.conductor ?? 'Sin conductor'],
        ...(cumplimiento.situacion ? [['Situación', cumplimiento.situacion.texto]] : []),
        generado.contexto,
      ],
      cifras: [
        { titulo: 'Paradas', valor: cumplimiento.total, tipo: 'entero' },
        { titulo: 'Entregadas', valor: cuantas('entregado'), tipo: 'entero' },
        { titulo: 'No se pudo entregar', valor: cuantas('no_entregado'), tipo: 'entero' },
        { titulo: 'Llegó, sin confirmar', valor: cuantas('visitada', 'en_sitio'), tipo: 'entero' },
        { titulo: 'Pendientes', valor: cumplimiento.pendientes, tipo: 'entero' },
        {
          titulo: conAtraso ? `Con atraso (máximo ${atrasoMaximoMinutos} min)` : 'Con atraso',
          valor: conAtraso,
          tipo: 'entero',
        },
      ],
      resumen: {
        columnas: COLUMNAS,
        filas: cumplimiento.paradas.map((p) => ({
          orden: p.orden === 0 ? 'Salida' : p.orden,
          punto: p.punto.nombre,
          planificada: hora(p.horaEstimada),
          llegada: hora(p.horaLlegada),
          por: CONFIRMADA_POR[p.llegadaPor] ?? '',
          salida: hora(p.horaSalida),
          sitio: p.minutosEnSitio ?? '',
          // Llegar antes no es atraso: queda en 0.
          atraso: p.minutosAtraso === null ? '' : Math.max(0, p.minutosAtraso),
          confirmo: confirmo(p),
          estado: p.orden === 0 && p.estado === 'pendiente' ? '' : (ESTADO[p.estado] ?? p.estado),
          motivo: p.motivo ?? '',
        })),
      },
      notas: [
        ...(cumplimiento.sinConfirmar
          ? [
              `En ${cumplimiento.sinConfirmar} parada(s) el vehículo llegó, pero el conductor no confirmó qué pasó.`,
            ]
          : []),
        '«Llegada» y «Salida» las registra el GPS del vehículo; «Confirmó el conductor» es la hora en que lo marcó en su teléfono.',
        'Fuente: GPS del vehículo y confirmaciones del conductor.',
      ],
    },
    nombre: nombreReporte('Ruta', jornada.nombre || jornada.vehiculo, from, to),
  };
};
