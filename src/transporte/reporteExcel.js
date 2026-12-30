// Qué lleva el Excel de Transporte: el resumen por recorrido y una hoja por bus, por conductor y
// con los viajes. Cómo se ve lo decide common/util/excelReport.js.
import { fechaExcel, nombreReporte } from '../common/util/excelReport';
import { generacion, periodoTexto } from '../reports/common/reportExcel';
import { cumplimiento, evaluadas, NOTA_CUMPLIMIENTO } from './cumplimiento';

export const ESTADO = { terminado: 'Terminado', sin_datos: 'Sin datos' };
export const EQUIPO = {
  completo: 'Completo',
  desvios_y_paradas: 'Desvíos y paradas',
  insuficiente: 'Insuficiente',
};

const suma = (clave, titulo, ancho = 12) => ({
  clave,
  titulo,
  tipo: 'entero',
  total: 'suma',
  ancho,
});

const CONTEO = [
  suma('paradas', 'Paradas'),
  suma('evaluadas', 'Paradas evaluadas'),
  suma('seDetuvo', 'Se detuvo'),
  suma('sinDetenerse', 'Sin detenerse', 14),
];
const CUMPLIMIENTO = {
  clave: 'cumplimiento',
  titulo: 'Cumplimiento',
  tipo: 'porcentaje',
  total: { dividir: ['seDetuvo', 'evaluadas'], por: 1 },
};
const NOVEDADES = [
  suma('obligatoriasSaltadas', 'Obligatorias saltadas', 13),
  suma('desvios', 'Desvíos'),
  suma('excesos', 'Excesos de velocidad', 13),
  suma('detencionesFuera', 'Detenciones fuera de parada', 18),
];

const columnasGrupo = (titulo) => [
  { clave: 'nombre', titulo, tipo: 'texto', ancho: 30 },
  suma('viajes', 'Viajes', 10),
  suma('sinDatos', 'Viajes sin datos', 15),
  ...CONTEO,
  CUMPLIMIENTO,
  ...NOVEDADES,
];

const filasGrupo = (grupos, sinNombre) =>
  grupos.map((g) => ({
    ...g,
    nombre: g.nombre === '—' ? sinNombre : g.nombre,
    evaluadas: evaluadas(g),
    cumplimiento: cumplimiento(g),
    excesos: g.excesos ?? 0,
    detencionesFuera: g.detencionesFuera ?? 0,
  }));

const COLUMNAS_VIAJES = [
  { clave: 'fecha', titulo: 'Fecha', tipo: 'fecha' },
  { clave: 'linea', titulo: 'Recorrido', tipo: 'texto' },
  { clave: 'variante', titulo: 'Variante', tipo: 'texto', ancho: 16 },
  { clave: 'vehiculo', titulo: 'Bus', tipo: 'texto', ancho: 20 },
  { clave: 'conductor', titulo: 'Conductor', tipo: 'texto', ancho: 22 },
  { clave: 'horaInicio', titulo: 'Programado', tipo: 'corto', ancho: 13 },
  { clave: 'inicio', titulo: 'Inicio', tipo: 'hora', ancho: 10 },
  { clave: 'fin', titulo: 'Fin', tipo: 'hora', ancho: 10 },
  { clave: 'estado', titulo: 'Estado', tipo: 'corto' },
  { clave: 'equipo', titulo: 'Datos del GPS', tipo: 'texto', ancho: 18 },
  ...CONTEO,
  CUMPLIMIENTO,
  ...NOVEDADES,
];

const filasViajes = (viajes) =>
  viajes.map((v) => {
    // Un 0 de algo que el GPS no pudo medir no es un cero: es «Sin dato».
    const medido = (n, pudo) => (n > 0 || pudo ? (n ?? 0) : null);
    const completo = v.aptitudNivel === 'completo';
    const suficiente = completo || v.aptitudNivel === 'desvios_y_paradas';
    return {
      fecha: new Date(String(v.fecha).slice(0, 10)),
      linea: v.linea,
      variante: v.variante,
      vehiculo: v.vehiculo,
      conductor: v.conductor ?? 'Sin conductor',
      horaInicio: v.horaInicio,
      inicio: fechaExcel(v.inicioEn),
      fin: fechaExcel(v.finEn),
      estado: ESTADO[v.estado] ?? v.estado,
      equipo: EQUIPO[v.aptitudNivel] ?? null,
      paradas: v.paradas,
      evaluadas: evaluadas(v),
      seDetuvo: v.se_detuvo,
      sinDetenerse: v.paso_sin_detenerse,
      cumplimiento: cumplimiento(v),
      obligatoriasSaltadas: v.obligatoriasSaltadas,
      desvios: medido(v.desvios, suficiente),
      excesos: medido(v.excesos, completo),
      detencionesFuera: medido(v.detencionesFuera, suficiente),
    };
  });

export const armarTransporte = ({ reporte, cliente, userName }) => {
  const { desde, hasta, viajes, porLinea, porBus, porConductor } = reporte;
  // Con la hora puesta son días de aquí; «2026-12-01» solo se lee como medianoche de Londres.
  const from = `${desde}T00:00:00`;
  const to = `${hasta}T23:59:59`;
  const sumar = (clave) => viajes.reduce((a, v) => a + (v[clave] ?? 0), 0);
  const generado = generacion(userName);
  const sinMedirVelocidad = viajes.filter((v) => v.aptitudNivel !== 'completo').length;
  const autorizados = sumar('desviosAutorizados');

  return {
    reporte: {
      titulo: 'Transporte',
      periodo: periodoTexto(from, to),
      generado: generado.pie,
      contexto: [...(cliente ? [['Cliente', cliente]] : []), generado.contexto],
      cifras: [
        { titulo: 'Viajes', valor: viajes.length, tipo: 'entero' },
        {
          titulo: 'Cumplimiento de paradas',
          valor: cumplimiento({
            seDetuvo: sumar('se_detuvo'),
            sinDetenerse: sumar('paso_sin_detenerse'),
          }),
          tipo: 'porcentaje',
        },
        {
          titulo: 'Paradas obligatorias saltadas',
          valor: sumar('obligatoriasSaltadas'),
          tipo: 'entero',
        },
        { titulo: 'Desvíos sin autorizar', valor: sumar('desvios'), tipo: 'entero' },
        { titulo: 'Excesos de velocidad', valor: sumar('excesos'), tipo: 'entero' },
      ],
      resumen: {
        columnas: columnasGrupo('Recorrido'),
        filas: filasGrupo(porLinea, 'Sin recorrido'),
      },
      detalle: [
        {
          hoja: 'Por bus',
          titulo: 'Transporte por bus',
          columnas: columnasGrupo('Bus'),
          filas: filasGrupo(porBus, 'Sin bus'),
        },
        {
          hoja: 'Por conductor',
          titulo: 'Transporte por conductor',
          columnas: columnasGrupo('Conductor'),
          filas: filasGrupo(porConductor, 'Sin conductor'),
        },
        {
          hoja: 'Viajes',
          titulo: 'Viajes de transporte',
          columnas: COLUMNAS_VIAJES,
          filas: filasViajes(viajes),
        },
      ],
      notas: [
        NOTA_CUMPLIMIENTO,
        ...(sinMedirVelocidad
          ? [
              `En ${sinMedirVelocidad} de ${viajes.length} viaje(s) el GPS no mandó datos suficientes para medir la velocidad: ahí no se pueden detectar excesos.`,
            ]
          : []),
        ...(autorizados ? [`No se cuentan ${autorizados} desvío(s) autorizado(s).`] : []),
        'Los totales se recalculan al filtrar la tabla; las cifras de arriba son de todo el periodo.',
        '«Sin dato»: el equipo no lo registró o no se pudo calcular.',
        'Fuente: datos enviados por el GPS de cada bus.',
      ],
    },
    nombre: nombreReporte('Transporte', cliente, from, to),
  };
};
