// Las secciones de Transporte, en un solo lugar.
//
// El menú de la izquierda y la página leen esta misma lista: si cada uno tuviera la suya, tarde o
// temprano el menú ofrecería una sección que la página no conoce.
//
// Algunos títulos dependen de la operación de la cuenta: «Pasajeros» se llama «Estudiantes» en
// una escuela y «Colaboradores» en una empresa, y no existe en una ruta pública. Una sección que no
// aplica no se muestra apagada: se quita, porque un botón que nunca sirve enseña a no mirar el menú.
//
// `descripcion` es lo que la sección le promete a quien la abre: se muestra mientras está vacía,
// en vez de una tabla sin filas que no explica para qué sirve.
import { OPERACIONES } from './operaciones';

const GRUPOS = [
  [
    {
      clave: 'hoy',
      ruta: '/transporte',
      titulo: () => 'Ahora',
      descripcion: () => 'Dónde va cada bus ahora mismo, sobre su recorrido.',
    },
  ],
  [
    {
      clave: 'recorridos',
      ruta: '/transporte/recorridos',
      titulo: () => 'Recorridos',
      descripcion: () =>
        'Tus recorridos con sus paradas. Uno nuevo se crea grabando un viaje que el bus ya hizo: no hay que dibujar nada.',
    },
    {
      clave: 'horarios',
      ruta: '/transporte/horarios',
      titulo: () => 'Horarios',
      descripcion: () =>
        'Qué bus y qué conductor hacen cada recorrido y a qué hora, en una línea de tiempo del día.',
    },
    {
      clave: 'pasajeros',
      ruta: '/transporte/pasajeros',
      existe: (op) => Boolean(op?.pasajeros),
      titulo: (op) => op?.pasajeros?.plural ?? 'Pasajeros',
      descripcion: (op) =>
        `Cada ${op?.pasajeros?.singular ?? 'pasajero'} con su bus y su parada. Se cargan uno por uno o con un Excel.`,
    },
    {
      clave: 'conductores',
      ruta: '/transporte/conductores',
      titulo: () => 'Buses y conductores',
      descripcion: () =>
        'Quién maneja cada bus, y el expediente de cada conductor con los buses que ha manejado.',
    },
  ],
  [
    {
      clave: 'compartir',
      ruta: '/transporte/compartir',
      titulo: (op) => (op?.pasajeros ? 'Enlaces para seguir el bus' : 'Enlace público'),
      descripcion: (op) =>
        op?.pasajeros
          ? `Enlaces para ver el bus sin usuario ni contraseña: uno por ${op.pasajeros.singular}, o uno para una empresa o supervisor que vea todos sus buses. Cada enlace muestra solo lo suyo y solo en horario de ruta.`
          : 'Un enlace público por recorrido para que cualquiera vea por dónde viene el bus. Para pegar en redes o en un código QR en las paradas.',
    },
    {
      clave: 'alertas',
      ruta: '/transporte/alertas',
      titulo: () => 'Alertas',
      descripcion: () =>
        'Desvíos, paradas saltadas y excesos de velocidad, cada uno con lo que pasó dibujado en el mapa.',
    },
    {
      clave: 'reportes',
      ruta: '/transporte/reportes',
      titulo: () => 'Reportes',
      descripcion: () =>
        'Cumplimiento por bus, por conductor y por recorrido, para exportar o imprimir.',
    },
    {
      clave: 'equipos',
      ruta: '/transporte/equipos',
      titulo: () => 'Equipos GPS',
      descripcion: () =>
        'Si el GPS de cada bus reporta con la frecuencia necesaria, y qué funciones tiene disponibles por eso.',
    },
  ],
  [
    {
      clave: 'configuracion',
      ruta: '/transporte/configuracion',
      titulo: () => 'Configuración',
      descripcion: () => 'Qué tipo de transporte manejás.',
    },
  ],
];

const TODAS = GRUPOS.flat();

/// Las secciones que existen para esta operación, agrupadas, con el título ya resuelto.
export const seccionesVisibles = (operacion) => {
  const op = OPERACIONES[operacion];
  return GRUPOS.map((grupo) =>
    grupo
      .filter((s) => !s.existe || s.existe(op))
      .map((s) => ({ ...s, titulo: s.titulo(op), descripcion: s.descripcion(op) })),
  ).filter((grupo) => grupo.length > 0);
};

/// La sección que pide la dirección. Sale de la dirección y no de un estado propio: así el botón
/// de atrás y un enlace copiado funcionan, y el menú y la página nunca se contradicen.
export const seccionDe = (pathname) =>
  TODAS.find((s) => (s.clave === 'hoy' ? pathname === s.ruta : pathname.startsWith(s.ruta))) ??
  TODAS[0];

/// ¿Existe esta sección para esta operación?
export const existeSeccion = (seccion, operacion) =>
  !seccion.existe || seccion.existe(OPERACIONES[operacion]);

/// Lo que muestra el menú: cuatro puertas de una palabra, cada una con lo que se usa junto. Con una
/// entrada por sección eran once, y quien entraba por primera vez no sabía por cuál empezar. Las
/// direcciones de cada sección no cambian; las que comparten puerta se eligen en las pestañas de
/// arriba. «Configuración» no es una puerta: va en el engranaje, porque se toca una vez.
const PUERTAS = [
  { clave: 'hoy', titulo: () => 'Ahora', secciones: ['hoy'] },
  {
    clave: 'pasajeros',
    titulo: (op) => (op?.pasajeros ? (op.pasajeros.puerta ?? op.pasajeros.plural) : 'Enlace'),
    secciones: ['pasajeros', 'compartir'],
  },
  {
    clave: 'recorridos',
    titulo: () => 'Recorridos',
    secciones: ['recorridos', 'horarios', 'conductores'],
  },
  {
    clave: 'reportes',
    titulo: () => 'Avisos',
    secciones: ['alertas', 'reportes'],
  },
  {
    clave: 'configuracion',
    titulo: () => 'Configuración',
    secciones: ['configuracion', 'equipos'],
  },
];

/// Lo que solo ve quien administra la cuenta. Un conductor no tiene estas puertas: antes las veía
/// en el menú y adentro decían «En construcción».
const SOLO_ADMINISTRA = new Set([
  'conductores',
  'pasajeros',
  'compartir',
  'alertas',
  'reportes',
  'configuracion',
  'equipos',
]);
export const puedeVer = (clave, configura) => configura || !SOLO_ADMINISTRA.has(clave);

export const puertasDe = (operacion, configura) => {
  const visibles = seccionesVisibles(operacion)
    .flat()
    .filter((s) => puedeVer(s.clave, configura));
  return PUERTAS.map((p) => ({
    clave: p.clave,
    titulo: p.titulo(OPERACIONES[operacion]),
    secciones: p.secciones.map((c) => visibles.find((s) => s.clave === c)).filter(Boolean),
  }))
    .filter((p) => p.secciones.length > 0)
    .map((p) => ({ ...p, ruta: p.secciones[0].ruta }));
};

export const rutaDe = (clave) => TODAS.find((s) => s.clave === clave)?.ruta ?? '/transporte';
