// Lo que comparten los Excel de Viajes, Paradas, Resumen, Eventos y Geocercas: contexto, orden,
// columnas elegidas en pantalla y unidades. Cómo se ven lo decide common/util/excelReport.js.
import { duracionExcel, fechaExcel, nombreReporte } from '../../common/util/excelReport';
import {
  distanceFromMeters,
  distanceUnitString,
  speedFromKnots,
  speedUnitString,
  volumeFromLiters,
  volumeUnitString,
} from '../../common/util/converter';
import { formatOdometerNote } from '../../common/util/formatter';

const dosCifras = (n) => String(n).padStart(2, '0');
const diaTexto = (f) =>
  `${dosCifras(f.getDate())}/${dosCifras(f.getMonth() + 1)}/${f.getFullYear()}`;
const horaTexto = (f) => `${dosCifras(f.getHours())}:${dosCifras(f.getMinutes())}`;

export const periodoTexto = (from, to) => {
  const desde = new Date(from);
  const hasta = new Date(to);
  const diasEnteros = horaTexto(desde) === '00:00' && horaTexto(hasta) === '23:59';
  if (!diasEnteros) {
    return `${diaTexto(desde)} ${horaTexto(desde)} al ${diaTexto(hasta)} ${horaTexto(hasta)}`;
  }
  return diaTexto(desde) === diaTexto(hasta)
    ? diaTexto(desde)
    : `${diaTexto(desde)} al ${diaTexto(hasta)}`;
};

const zonaHoraria = () =>
  new Intl.DateTimeFormat('es-HN', { timeZoneName: 'shortOffset' })
    .formatToParts(new Date())
    .find((p) => p.type === 'timeZoneName').value;

/** Cuándo y quién generó el archivo: va arriba, en el contexto, y en el pie de cada hoja. */
export const generacion = (userName) => {
  const ahora = `${diaTexto(new Date())} ${horaTexto(new Date())}`;
  return {
    pie: `Generado el ${ahora}`,
    contexto: ['Generado', `${ahora}${userName ? ` por ${userName}` : ''} · Hora ${zonaHoraria()}`],
  };
};

export const agrupar = (items, clave) => {
  const grupos = new Map();
  items.forEach((item) => {
    const k = clave(item);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(item);
  });
  return [...grupos.values()];
};

// Suma o máximo de lo que sí tiene dato; sin ninguno, null («Sin dato») y no cero.
const reducir = (lista, valor, operacion) =>
  lista.reduce((a, item) => {
    const v = valor(item);
    if (v === null) return a;
    return a === null ? v : operacion(a, v);
  }, null);
export const sumar = (lista, valor) => reducir(lista, valor, (a, b) => a + b);
export const mayor = (lista, valor) => reducir(lista, valor, Math.max);

// El servidor manda 0 tanto si el equipo no tiene el sensor como si no hubo consumo. Si el mismo equipo
// marcó algo en el periodo, el sensor existe y el 0 es de verdad.
const conSensor = (items, campo) => {
  const equipos = new Set(items.filter((v) => v[campo] > 0).map((v) => v.deviceId));
  return (v) => (v[campo] > 0 || (v[campo] === 0 && equipos.has(v.deviceId)) ? v[campo] : null);
};

/** Las medidas que se repiten entre informes, ya en la unidad de la cuenta. */
export const crearMedidas = ({ items, distanceUnit, speedUnit, volumeUnit, administrator, t }) => {
  const km = distanceUnitString(distanceUnit, t);
  const kmh = speedUnitString(speedUnit, t);
  const distancia = (metros) => distanceFromMeters(metros, distanceUnit);
  const velocidad = (nudos) => speedFromKnots(nudos, speedUnit);
  const litros = conSensor(items, 'spentFuel');
  const motor = conSensor(items, 'engineHours');
  return {
    km,
    kmh,
    distancia,
    velocidad,
    definiciones: {
      startTime: { tipo: 'fechaHora', valor: (v) => fechaExcel(v.startTime) },
      endTime: { tipo: 'fechaHora', valor: (v) => fechaExcel(v.endTime) },
      startOdometer: { tipo: 'decimal', unidad: km, valor: (v) => distancia(v.startOdometer) },
      endOdometer: { tipo: 'decimal', unidad: km, valor: (v) => distancia(v.endOdometer) },
      distance: { tipo: 'decimal', unidad: km, total: 'suma', valor: (v) => distancia(v.distance) },
      averageSpeed: { tipo: 'entero', unidad: kmh, valor: (v) => velocidad(v.averageSpeed) },
      maxSpeed: {
        tipo: 'entero',
        unidad: kmh,
        total: 'maximo',
        valor: (v) => velocidad(v.maxSpeed),
      },
      duration: {
        tipo: 'duracion',
        unidad: 'h:mm',
        total: 'suma',
        valor: (v) => duracionExcel(v.duration),
      },
      engineHours: {
        tipo: 'duracion',
        unidad: 'h:mm',
        total: 'suma',
        valor: (v) => (motor(v) === null ? null : duracionExcel(motor(v))),
      },
      spentFuel: {
        tipo: 'decimal',
        unidad: volumeUnitString(volumeUnit, t),
        total: 'suma',
        valor: (v) => (litros(v) === null ? null : volumeFromLiters(litros(v), volumeUnit)),
      },
      // Diagnóstico interno: solo lo ve el administrador, en su propia columna.
      odometerSource: {
        tipo: 'texto',
        titulo: 'Origen del odómetro',
        valor: (v) => formatOdometerNote(v, t, administrator),
      },
    },
  };
};

/**
 * Arma el informe. `cosas` es lo que se lista («viajes», «paradas»). `cifras` y `resumen` reciben los
 * datos ya ordenados. `resumen` devuelve { columnas, filas } o, si el detalle basta, null: sale una sola hoja.
 */
export const armarInforme = ({
  titulo,
  cosas,
  items,
  momento = (item) => item.startTime,
  devices,
  deviceIds,
  from,
  to,
  userName,
  administrator,
  columns,
  columnsMap,
  definiciones,
  filtros = [],
  cifras,
  resumen,
  notas,
  t,
}) => {
  const nombre = (id) => devices[id]?.name ?? `#${id}`;
  const equipos = [...new Set(items.map((v) => v.deviceId))].sort((a, b) =>
    nombre(a).localeCompare(nombre(b)),
  );
  const orden = new Map(equipos.map((id, i) => [id, i]));
  const todos = [...items].sort(
    (a, b) =>
      orden.get(a.deviceId) - orden.get(b.deviceId) || new Date(momento(a)) - new Date(momento(b)),
  );
  const unSolo = equipos.length === 1;

  const columna = (clave) => {
    const { tipo, unidad, total, titulo: propio } = definiciones[clave];
    const texto = propio ?? t(columnsMap.get(clave));
    return { clave, tipo, total, titulo: unidad ? `${texto} (${unidad})` : texto };
  };
  const elegidas = columns.filter((clave) => definiciones[clave]);
  if (administrator && elegidas.some((c) => c === 'startOdometer' || c === 'endOdometer')) {
    elegidas.push('odometerSource');
  }
  const valores = (v) =>
    Object.fromEntries(elegidas.map((clave) => [clave, definiciones[clave].valor(v)]));

  const equipo = { clave: 'device', titulo: t('sharedDevice'), tipo: 'texto', ancho: 28 };
  const dia = { clave: 'day', titulo: 'Día', tipo: 'fecha' };
  const fechaDia = (v) => {
    const f = new Date(momento(v));
    return new Date(Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()));
  };
  const clavesFila = (v) => ({ device: nombre(v.deviceId), day: fechaDia(v) });

  const corto = resumen({
    todos,
    unSolo,
    columna,
    equipo,
    // Con un solo equipo la tabla corta va por día: por equipo tendría una sola fila.
    primera: unSolo ? dia : equipo,
    grupos: agrupar(todos, (v) => (unSolo ? fechaDia(v).getTime() : v.deviceId)),
    clavesFila,
  });
  const generado = generacion(userName);
  const sinNada = deviceIds.filter((id) => !orden.has(id)).map(nombre);

  const reporte = {
    titulo,
    periodo: periodoTexto(from, to),
    generado: generado.pie,
    contexto: [
      unSolo
        ? [t('sharedDevice'), nombre(equipos[0])]
        : ['Equipos', `${equipos.length} con ${cosas}`],
      ...filtros,
      generado.contexto,
    ],
    cifras: cifras(todos),
    resumen: corto ?? {
      columnas: [unSolo ? dia : equipo, ...elegidas.map(columna)],
      filas: todos.map((v) => ({ ...clavesFila(v), ...valores(v) })),
    },
    detalle: corto && {
      hoja: titulo.replace(/[*?:/\\[\]]/g, ' ').slice(0, 31),
      sujeto: unSolo ? nombre(equipos[0]) : null,
      // Con un solo equipo su nombre ya está arriba: repetirlo en cada fila no dice nada.
      columnas: [
        { clave: 'numero', titulo: 'N.º', tipo: 'corto', ancho: 8 },
        ...(unSolo ? [] : [equipo]),
        ...elegidas.map(columna),
      ],
      filas: todos.map((v, i) => ({ numero: i + 1, ...clavesFila(v), ...valores(v) })),
    },
    notas: [
      ...(sinNada.length ? [`Sin ${cosas} en el periodo: ${sinNada.join(', ')}.`] : []),
      ...notas,
      'Los totales se recalculan al filtrar la tabla; las cifras de arriba son de todo el periodo.',
      '«Sin dato»: el equipo no lo registró o no se pudo calcular.',
      'Fuente: datos enviados por el GPS de cada equipo.',
    ],
  };
  return {
    reporte,
    nombre: nombreReporte(
      titulo,
      unSolo ? nombre(equipos[0]) : `${equipos.length} equipos`,
      from,
      to,
    ),
  };
};
