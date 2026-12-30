// La empresa de ejemplo de «Aprender» en Transporte: una escuela con tres buses, un recorrido, dos horarios y cinco
// estudiantes. Contesta lo mismo que rutas-api para lo que usan las lecciones, con las mismas formas.
//
// No hace ninguna petición. Lo que no está en la tabla del final se rechaza con un mensaje: agregar una
// lección es agregar acá lo que sus pantallas piden.
//
// Los buses llevan números negativos porque en Traccar no existen: con uno positivo, el mapa podría
// mostrar el vehículo de un cliente que tuviera ese número. Y las familias van sin teléfono: en el
// expediente es un enlace para llamar, y un número inventado puede ser de alguien.
import { metroSobre, prepararLinea, recortar } from '../transporte/geo';
import { ID, contestador, dia, empresa, hhmm, puntoEn, rechazar, uuid } from './comun';
import { anotar, leerPractica } from './estado';
import { BUS_BLANCO, LIDIA, MINUTOS_DEMORA, PARADA_DEMORA, SEGUNDOS_SEMAFORO } from './lecciones';
import { CASCADAS_PALMIRA_KENNEDY, KENNEDY_CASCADAS } from './trazos';

const AMARILLO = -1;
const AZUL = -2;
const BLANCO = BUS_BLANCO;
const MARVIN = -11;
const MINUTO = 60 * 1000;
const DIAS = 24 * 60 * 60 * 1000;

const BUSES = [
  { id: AMARILLO, nombre: 'Bus amarillo' },
  { id: AZUL, nombre: 'Bus azul' },
  { id: BLANCO, nombre: 'Bus blanco' },
];
const CONDUCTORES = [
  { id: MARVIN, nombre: 'Marvin Ejemplo', rol: 'conductor' },
  { id: LIDIA, nombre: 'Lidia Ejemplo', rol: 'conductor' },
];

/// Dónde se detuvo el bus amarillo. La de 12 segundos es un semáforo: aprender a quitarla es parte de
/// la lección, porque con un GPS real pasa siempre.
const DETENCIONES = [
  { parte: 0, segundos: 95 },
  { parte: 0.22, segundos: 34 },
  { parte: 0.31, segundos: SEGUNDOS_SEMAFORO },
  { parte: 0.45, segundos: 41 },
  { parte: 0.72, segundos: 28 },
  { parte: 1, segundos: 120 },
];

const armarVariante = ({ nombre, geometria, anchoMetros, origen, confianza, paradas }, orden) => {
  const linea = prepararLinea(geometria);
  return {
    id: uuid(),
    nombre,
    orden,
    geometria,
    metros: Math.round(linea.metros),
    anchoMetros,
    origen,
    confianza: confianza ?? null,
    paradas: paradas
      .map((p) => ({
        ...p,
        metroEnLinea: Math.round(metroSobre(linea, [p.latitud, p.longitud]).metro),
      }))
      .sort((a, b) => a.metroEnLinea - b.metroEnLinea)
      .map((p, i) => ({
        id: uuid(),
        orden: i + 1,
        nombre: p.nombre,
        latitud: p.latitud,
        longitud: p.longitud,
        metroEnLinea: p.metroEnLinea,
        radioMetros: 50,
        obligatoria: true,
        terminal: Boolean(p.terminal),
        privada: true,
      })),
  };
};

const armarLinea = ({ nombre, variantes }) => ({
  id: uuid(),
  nombre,
  activa: true,
  paradasObligatorias: 'todas',
  limiteGeneralKmh: null,
  variantes: variantes.map((v, i) => armarVariante(v, i + 1)),
});

/// Los enlaces escolares duran hasta el fin del año lectivo, como en rutas-api.
const finDeCiclo = () => {
  const hoy = new Date();
  const fin = new Date(hoy.getFullYear(), 10, 30, 23, 59, 59);
  if (fin < hoy) fin.setFullYear(fin.getFullYear() + 1);
  return fin.toISOString();
};

const enlaceNuevo = (datos) => ({
  id: uuid(),
  clase: datos.clase,
  contactoId: datos.contactoId ?? null,
  grupoId: datos.grupoId ?? null,
  varianteId: null,
  venceEn: datos.venceEn ? `${datos.venceEn}T23:59:59-06:00` : finDeCiclo(),
  revocadoEn: null,
  usos: 0,
  ultimoUsoEn: null,
});

const crearMundo = () => {
  const camino = prepararLinea(KENNEDY_CASCADAS);
  const linea = armarLinea({
    nombre: 'Ruta 1 · Kennedy',
    variantes: [
      {
        nombre: 'Recorrido',
        geometria: KENNEDY_CASCADAS,
        anchoMetros: 60,
        origen: 'viaje',
        confianza: 0.96,
        paradas: ['Terminal Kennedy', PARADA_DEMORA, 'La pulpería', 'El parque', 'La escuela'].map(
          (nombre, i, todas) => ({
            nombre,
            terminal: i === 0 || i === todas.length - 1,
            ...puntoEn(camino, (camino.metros * i) / (todas.length - 1)),
          }),
        ),
      },
    ],
  });
  const variante = linea.variantes[0];
  const turno = (traccarDeviceId, conductorUserId, horaInicio, horaFin) => ({
    id: uuid(),
    varianteId: variante.id,
    traccarDeviceId,
    conductorUserId,
    diasSemana: [1, 2, 3, 4, 5],
    horaInicio,
    horaFin,
    vigenteDesde: `${dia(new Date(Date.now() - 30 * DIAS))}T00:00:00.000Z`,
    vigenteHasta: null,
    grupoIds: [],
  });
  const turnos = [turno(BLANCO, MARVIN, '06:00', '06:45'), turno(AZUL, LIDIA, '07:00', '07:45')];
  // El del bus atrasado va en la calle ahora mismo, a la hora que sea que se practique.
  let viaje = null;
  if (leerPractica().leccion === 'atrasado') {
    const inicio = new Date(Date.now() - 26 * MINUTO);
    inicio.setSeconds(0, 0);
    const fin = new Date(inicio.getTime() + 45 * MINUTO);
    Object.assign(turnos[0], {
      horaInicio: hhmm(inicio),
      horaFin: hhmm(fin),
      diasSemana: [1, 2, 3, 4, 5, 6, 7],
    });
    viaje = { id: uuid(), turnoId: turnos[0].id, inicio, fin };
  }
  const grupo = { id: uuid(), nombre: '4.º grado', correoResumen: null };
  const pasajeros = [
    'Ana López',
    'Carlos Mejía',
    'Daniel Flores',
    'Sofía Reyes',
    'Valeria Cruz',
  ].map((nombre, i) => ({
    id: uuid(),
    nombre,
    grupoId: grupo.id,
    contacto: {
      id: uuid(),
      personas: [{ nombre: `Familia de ${nombre}`, telefono: null, correo: null }],
      avisos: {},
    },
    desde: new Date(Date.now() - 30 * DIAS).toISOString(),
    asignaciones: [{ turnoId: turnos[i % 2].id, paradaId: variante.paradas[1 + (i % 3)].id }],
    cambios: [],
  }));
  // Una familia ya abrió su enlace, otra lo tiene sin abrir y a las demás les falta.
  const enlaces = [
    { ...enlaceNuevo({ clase: 'personal', contactoId: pasajeros[0].contacto.id }), usos: 3 },
    enlaceNuevo({ clase: 'personal', contactoId: pasajeros[3].contacto.id }),
  ];
  enlaces[0].ultimoUsoEn = new Date(Date.now() - DIAS).toISOString();
  return { lineas: [linea], turnos, grupos: [grupo], pasajeros, enlaces, viaje, cambios: [] };
};

const mundo = empresa(crearMundo);

// ── Lo que se arma al contestar ─────────────────────────────────────────────
const nombreBus = (id) => BUSES.find((b) => b.id === id)?.nombre ?? 'Bus';
const nombreConductor = (id) => CONDUCTORES.find((c) => c.id === id)?.nombre ?? null;
const activas = () => mundo().lineas.filter((l) => l.activa);
const lineaDe = (id) =>
  mundo().lineas.find((l) => l.id === id) ?? rechazar('Ese recorrido no existe.', 404);
const pasajeroDe = (id) =>
  mundo().pasajeros.find((p) => p.id === id) ?? rechazar('Esa persona no existe.', 404);

const turnosActivos = () =>
  mundo()
    .turnos.map((t) => {
      const linea = activas().find((l) => l.variantes.some((v) => v.id === t.varianteId));
      return linea && { t, linea, variante: linea.variantes.find((v) => v.id === t.varianteId) };
    })
    .filter(Boolean);

const turnoJson = ({ t, linea, variante }) => ({
  ...t,
  vehiculo: nombreBus(t.traccarDeviceId),
  bus: nombreBus(t.traccarDeviceId),
  conductor: nombreConductor(t.conductorUserId),
  variante: {
    id: variante.id,
    nombre: variante.nombre,
    metros: variante.metros,
    linea: { id: linea.id, nombre: linea.nombre },
  },
});

/// Las asignaciones de alguien que siguen valiendo, con su horario y su parada.
const viajaEn = (p) =>
  p.asignaciones.flatMap((a) => {
    const x = turnosActivos().find(({ t }) => t.id === a.turnoId);
    const parada = x?.variante.paradas.find((q) => q.id === a.paradaId);
    return parada ? [{ ...a, turno: turnoJson(x), parada }] : [];
  });

const pasajeroJson = (p) => ({
  id: p.id,
  nombre: p.nombre,
  grupoId: p.grupoId,
  grupo: mundo().grupos.find((g) => g.id === p.grupoId) ?? null,
  contactoId: p.contacto.id,
  contacto: p.contacto,
  asignaciones: viajaEn(p),
});

const enPalabras = (p) =>
  viajaEn(p).map(
    ({ turno, parada }) =>
      `${turno.bus} · ${turno.variante.linea.nombre} · ${turno.horaInicio} · sube en ${parada.nombre}`,
  );

const silueta = (geometria) => {
  const paso = Math.max(1, Math.ceil(geometria.length / 40));
  const puntos = geometria.filter((_, i) => i % paso === 0 || i === geometria.length - 1);
  const xs = puntos.map(([, lon]) => lon);
  const ys = puntos.map(([lat]) => -lat);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const lado = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) || 1;
  return xs.map((x, i) => [
    Math.round(((x - x0) / lado) * 100),
    Math.round(((ys[i] - y0) / lado) * 100),
  ]);
};

/// La próxima salida, en hora de Honduras: hoy si todavía no terminó, o el primer día que haya.
const salidas = () => {
  const ahora = new Date();
  for (let dias = 0; dias <= 7; dias += 1) {
    const cuando = new Date(ahora.getTime() + dias * DIAS);
    const fecha = cuando.toLocaleDateString('en-CA', { timeZone: 'America/Tegucigalpa' });
    const semana = new Date(`${fecha}T12:00:00-06:00`).getUTCDay() || 7;
    const lista = turnosActivos()
      .filter(({ t }) => t.diasSemana.includes(semana))
      .filter(({ t }) => dias > 0 || t.id !== mundo().viaje?.turnoId)
      .map((x) => ({
        turnoId: x.t.id,
        fecha,
        inicio: new Date(`${fecha}T${x.t.horaInicio}:00-06:00`),
        fin: new Date(`${fecha}T${x.t.horaFin}:00-06:00`),
        linea: { id: x.linea.id, nombre: x.linea.nombre },
        variante: { id: x.variante.id, nombre: x.variante.nombre },
        vehiculo: nombreBus(x.t.traccarDeviceId),
        traccarDeviceId: x.t.traccarDeviceId,
        conductorUserId: x.t.conductorUserId,
      }))
      .filter((s) => s.fin > ahora)
      .sort((a, b) => a.inicio - b.inicio);
    if (lista.length && dias === 0) return { pendientes: lista, proxima: null };
    if (lista.length) return { pendientes: [], proxima: { ...lista[0], dias } };
  }
  return { pendientes: [], proxima: null };
};

/// El viaje de ayer de un bus: el amarillo hizo el camino que falta grabar; los otros, el suyo.
const viajeDe = (deviceId) => {
  const inicio = new Date(Date.now() - DIAS);
  inicio.setHours(6, 5, 0, 0);
  const geometria = deviceId === AMARILLO ? CASCADAS_PALMIRA_KENNEDY : KENNEDY_CASCADAS;
  return {
    geometria,
    metros: Math.round(prepararLinea(geometria).metros),
    inicio: inicio.toISOString(),
    fin: new Date(inicio.getTime() + 38 * 60 * 1000).toISOString(),
  };
};

const guardarPasajero = (datos, existente) => {
  const antes = existente ? enPalabras(existente) : [];
  const p = existente ?? { id: uuid(), desde: new Date().toISOString(), cambios: [] };
  Object.assign(p, {
    nombre: datos.nombre,
    grupoId: datos.grupoId,
    contacto: {
      id: p.contacto?.id ?? uuid(),
      personas: datos.personas,
      avisos: datos.avisos,
    },
    asignaciones: datos.asignaciones,
  });
  if (existente) {
    const despues = enPalabras(p);
    if (antes.join() !== despues.join()) {
      p.cambios.unshift({
        id: uuid(),
        antes,
        despues,
        creadoEn: new Date().toISOString(),
        por: 'vos, practicando',
      });
    }
  } else mundo().pasajeros.push(p);
  // La lección pide que quede con bus: guardado sin él, su familia no vería nada.
  anotar(p.asignaciones.length ? { pasajero: p.id } : { sinBus: p.nombre });
  return pasajeroJson(p);
};

// ── Horarios ────────────────────────────────────────────────────────────────
const sePisan = (a, b) => {
  const rango = (t) => {
    const [i, f] = [t.horaInicio, t.horaFin].map(
      (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)),
    );
    return [i, f <= i ? f + 24 * 60 : f];
  };
  const [ai, af] = rango(a);
  const [bi, bf] = rango(b);
  return a.diasSemana.some((d) => b.diasSemana.includes(d)) && ai < bf && bi < af;
};

/// Los mismos choques que rechaza rutas-api, con las mismas palabras.
const revisarTurno = (nuevo) => {
  const otros = turnosActivos().filter(({ t }) => t.id !== nuevo.id && sePisan(t, nuevo));
  const delBus = otros.find(({ t }) => t.traccarDeviceId === nuevo.traccarDeviceId);
  if (delBus) {
    const { t, linea, variante } = delBus;
    rechazar(
      `Ese bus ya tiene «${linea.nombre} · ${variante.nombre}» de ${t.horaInicio} a ${t.horaFin} esos días.`,
      409,
    );
  }
  const suyo =
    nuevo.conductorUserId && otros.find(({ t }) => t.conductorUserId === nuevo.conductorUserId);
  if (suyo) {
    const { t } = suyo;
    rechazar(
      `${nombreConductor(t.conductorUserId)} ya maneja ${nombreBus(t.traccarDeviceId)} de ${t.horaInicio} a ${t.horaFin} esos días.`,
      409,
    );
  }
};

const turnoDe = (id) =>
  mundo().turnos.find((t) => t.id === id) ?? rechazar('Ese horario no existe.', 404);

/// Guarda un horario y anota quién lo manejaba antes, que es lo que cuenta el expediente.
const guardarTurno = (nuevo, antes) => {
  if (nuevo.vigenteHasta && nuevo.vigenteHasta < nuevo.vigenteDesde.slice(0, 10)) {
    rechazar('La vigencia termina antes de empezar.');
  }
  revisarTurno(nuevo);
  mundo().turnos = [...mundo().turnos.filter((t) => t.id !== nuevo.id), nuevo];
  anotarCambio(antes, nuevo);
  return turnoJson(turnosActivos().find(({ t }) => t.id === nuevo.id));
};

const anotarCambio = (antes, despues) => {
  if (
    antes?.conductorUserId === despues?.conductorUserId &&
    antes?.traccarDeviceId === despues?.traccarDeviceId
  )
    return;
  const t = despues ?? antes;
  const linea = mundo().lineas.find((l) => l.variantes.some((v) => v.id === t.varianteId));
  const variante = linea.variantes.find((v) => v.id === t.varianteId);
  mundo().cambios.unshift({
    id: uuid(),
    creadoEn: new Date().toISOString(),
    recorrido: `${linea.nombre} · ${variante.nombre}`,
    horaInicio: t.horaInicio,
    antes,
    despues,
  });
};

const expedienteConductor = (id) => {
  const conductor =
    CONDUCTORES.find((c) => c.id === id) ?? rechazar('Ese conductor no es de tu cuenta.', 404);
  const x = viajeActivo();
  const viajes =
    x?.t.conductorUserId === id
      ? [
          {
            id: x.viaje.id,
            fecha: dia(x.viaje.inicio),
            estado: 'en_curso',
            busId: x.t.traccarDeviceId,
            bus: nombreBus(x.t.traccarDeviceId),
            linea: x.linea.nombre,
            variante: x.variante.nombre,
            horaInicio: x.t.horaInicio,
            saltadas: 0,
            desvios: 0,
            excesos: 0,
          },
        ]
      : [];
  return {
    conductor,
    dias: 30,
    horarios: turnosActivos()
      .filter(({ t }) => t.conductorUserId === id)
      .map((y) => ({
        id: y.t.id,
        bus: nombreBus(y.t.traccarDeviceId),
        linea: y.linea.nombre,
        variante: y.variante.nombre,
        horaInicio: y.t.horaInicio,
        horaFin: y.t.horaFin,
        diasSemana: y.t.diasSemana,
        pasajeros: suben(y.t.id).length,
      })),
    cifras: { viajes: 0, enCurso: viajes.length, saltadas: 0, desvios: 0, excesos: 0 },
    buses: viajes.map((v) => ({
      busId: v.busId,
      bus: v.bus,
      viajes: 1,
      primera: v.fecha,
      ultima: v.fecha,
    })),
    viajes,
    cambios: mundo()
      .cambios.filter((c) => [c.antes?.conductorUserId, c.despues?.conductorUserId].includes(id))
      .map(({ antes, despues, ...c }) => {
        let tipo = despues?.conductorUserId === id ? 'asignado' : 'quitado';
        if (antes?.conductorUserId === despues?.conductorUserId) tipo = 'otro_bus';
        return {
          ...c,
          tipo,
          por: 'vos, practicando',
          busAntes: antes && nombreBus(antes.traccarDeviceId),
          busDespues: despues && nombreBus(despues.traccarDeviceId),
          conductorAntes: nombreConductor(antes?.conductorUserId),
          conductorDespues: nombreConductor(despues?.conductorUserId),
        };
      }),
  };
};

// ── El bus que va atrasado ──────────────────────────────────────────────────
const suben = (turnoId) =>
  mundo().pasajeros.flatMap((p) =>
    p.asignaciones
      .filter((a) => a.turnoId === turnoId)
      .map((a) => ({ id: p.id, nombre: p.nombre, paradaId: a.paradaId })),
  );

const viajeActivo = () => {
  const { viaje } = mundo();
  const x = viaje && turnosActivos().find(({ t }) => t.id === viaje.turnoId);
  return x ? { ...x, viaje } : null;
};

/// Hizo un tercio del camino cuando ya tendría que llevar más de la mitad.
const PARTE_ANDADA = 0.35;
const KMH = 17;
const minutosA = (metros) =>
  metros < -30 ? null : Math.round(Math.max(0, metros) / (KMH / 3.6) / 60);

/// Qué pasó en cada parada: salió bien, se demoró en la segunda y las demás le faltan.
const pasoEn = (viaje, indice) => {
  const a = (minutos) => new Date(viaje.inicio.getTime() + minutos * MINUTO).toISOString();
  if (indice === 0) return { resultado: 'se_detuvo', horaPaso: a(1), segundosDetenido: 40 };
  if (indice === 1) {
    return { resultado: 'se_detuvo', horaPaso: a(8), segundosDetenido: MINUTOS_DEMORA * 60 };
  }
  return { resultado: 'pendiente' };
};

const viajeDeHoy = ({ t, linea, variante, viaje }) => {
  const metro = variante.metros * PARTE_ANDADA;
  const { latitud, longitud } = puntoEn(prepararLinea(variante.geometria), metro);
  return {
    id: viaje.id,
    turnoId: t.id,
    estado: 'en_curso',
    situacion: 'atrasado',
    aptitudNivel: 'completo',
    inicio: viaje.inicio,
    fin: viaje.fin,
    linea: { id: linea.id, nombre: linea.nombre },
    variante: { id: variante.id, nombre: variante.nombre, metros: variante.metros },
    vehiculo: nombreBus(t.traccarDeviceId),
    traccarDeviceId: t.traccarDeviceId,
    conductorUserId: t.conductorUserId,
    conductor: nombreConductor(t.conductorUserId),
    tarjeta: null,
    asignado: null,
    avance: { metro, en: new Date(), fuera: false },
    ultimaPosicion: { lat: latitud, lon: longitud, en: new Date() },
    desviosAbiertos: 0,
    revision: null,
    paradas: variante.paradas.map((p, i) => ({
      id: p.id,
      nombre: p.nombre,
      orden: p.orden,
      metroEnLinea: p.metroEnLinea,
      terminal: p.terminal,
      resultado: pasoEn(viaje, i).resultado,
      minutos: minutosA(p.metroEnLinea - metro),
      suben: suben(t.id).filter((s) => s.paradaId === p.id),
    })),
  };
};

const viajeEntero = (id) => {
  const x = viajeActivo();
  if (x?.viaje.id !== id) return rechazar('Ese viaje no existe.', 404);
  const { t, linea, variante, viaje } = x;
  const camino = prepararLinea(variante.geometria);
  return {
    id,
    fecha: `${dia(viaje.inicio)}T00:00:00.000Z`,
    estado: 'en_curso',
    inicioEn: viaje.inicio,
    finEn: null,
    aptitudNivel: 'completo',
    aptitud: { medianaSeg: 10, p90Seg: 12 },
    turno: { ...t, vehiculo: nombreBus(t.traccarDeviceId) },
    conductor: nombreConductor(t.conductorUserId),
    asignado: null,
    tarjeta: null,
    revision: null,
    noVan: [],
    linea: { id: linea.id, nombre: linea.nombre },
    variante,
    paradas: variante.paradas.map((p, i) => ({ ...p, paso: pasoEn(viaje, i) })),
    desvios: [],
    excesos: [],
    // Vacío a propósito: el servidor recién las calcula cuando el viaje termina.
    detenciones: [],
    trazo: recortar(camino, 0, camino.metros * PARTE_ANDADA),
  };
};

// ── Enlaces ─────────────────────────────────────────────────────────────────
const deContacto = (id) => mundo().pasajeros.filter((p) => p.contacto.id === id);
const enlaceJson = (e) => {
  const suyos = e.clase === 'personal' ? deContacto(e.contactoId) : null;
  return {
    ...e,
    etiqueta: suyos
      ? suyos.map((p) => p.nombre).join(', ')
      : mundo().grupos.find((g) => g.id === e.grupoId)?.nombre,
    vigente: !e.revocadoEn && new Date(e.venceEn) > new Date() && suyos?.length !== 0,
  };
};
const enlaceDe = (id) =>
  mundo().enlaces.find((e) => e.id === id) ?? rechazar('Ese enlace no existe.', 404);
/// El código dice lo que es: si alguien lo copia o escanea el QR, no abre nada.
const conCodigo = (e) => {
  anotar({ enlace: e.contactoId ?? e.id });
  return { ...enlaceJson(e), codigo: `practica-${uuid().slice(0, 8)}` };
};
const crearEnlace = (datos) => {
  if (datos.clase === 'recorrido') {
    rechazar(
      'No se puede publicar: las paradas de este recorrido son privadas. Compartí enlaces personales o de grupo.',
    );
  }
  if (datos.clase === 'personal' && deContacto(datos.contactoId).length === 0) {
    rechazar('Esa persona no existe o está dada de baja.', 404);
  }
  const e = enlaceNuevo(datos);
  if (new Date(e.venceEn) <= new Date()) rechazar('La fecha de vencimiento ya pasó.');
  mundo().enlaces.unshift(e);
  return conCodigo(e);
};

// ── Las respuestas ──────────────────────────────────────────────────────────
export const contestar = contestador([
  [
    'transporte',
    'GET',
    '/perfil',
    () => ({
      usuario: { id: 0, nombre: 'Práctica' },
      clienteElegido: null,
      operacion: 'escolar',
      limitador: false,
      marcaAbordaje: false,
      avisoAusencias: false,
      revisionBus: false,
      demo: false,
      vehiculos: BUSES,
      configura: true,
      gestionaUsuarios: false,
    }),
  ],
  ['rutas', 'GET', '/perfil', () => ({ conductores: CONDUCTORES })],

  [
    'transporte',
    'GET',
    '/hoy',
    () => ({
      fecha: dia(new Date()),
      ahora: new Date(),
      conductores: CONDUCTORES.length,
      viajes: [viajeActivo()].filter(Boolean).map(viajeDeHoy),
      ausentes: [],
      ...salidas(),
      // Con todo en marcha: la guía de primeros pasos competiría con la de la lección.
      preparacion: {
        recorridos: activas().length,
        horarios: turnosActivos().length,
        pasajeros: mundo().pasajeros.length,
        compartir: Math.max(1, mundo().enlaces.length),
        velocidad: 1,
      },
      frecuencias: [],
      vueltas: [],
      demo: false,
    }),
  ],

  [
    'transporte',
    'GET',
    '/lineas',
    () =>
      activas()
        .map((l) => ({
          ...l,
          variantes: l.variantes.map((v) => ({
            id: v.id,
            nombre: v.nombre,
            orden: v.orden,
            metros: v.metros,
            origen: v.origen,
            paradas: v.paradas.length,
            silueta: silueta(v.geometria),
          })),
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })),
  ],
  [
    'transporte',
    'GET',
    '/lineas/viajes',
    ({ consulta }) => {
      const v = viajeDe(Number(consulta.get('deviceId')));
      if (consulta.get('fecha') !== dia(new Date(v.inicio))) return [];
      return [{ inicio: v.inicio, fin: v.fin, metros: v.metros, pareceIdaYVuelta: false }];
    },
  ],
  [
    'transporte',
    'POST',
    '/lineas/ajustar',
    ({ datos }) => {
      const v = viajeDe(datos.deviceId);
      return {
        variantes: [
          {
            nombre: 'Recorrido',
            coordenadas: v.geometria,
            crudo: [],
            metros: v.metros,
            confianza: 0.95,
            partido: false,
            inicio: v.inicio,
            fin: v.fin,
          },
        ],
      };
    },
  ],
  [
    'transporte',
    'POST',
    '/lineas/proponer-paradas',
    ({ datos }) => {
      const linea = prepararLinea(datos.geometria);
      // Comparando la semana, el semáforo se cae solo: en los otros viajes estaba en verde.
      const viajes = datos.usarUltimos7Dias ? 5 : 1;
      return {
        viajesUsados: viajes,
        propuestas: DETENCIONES.filter((d) => viajes === 1 || d.segundos !== SEGUNDOS_SEMAFORO).map(
          (d) => ({
            ...puntoEn(linea, linea.metros * d.parte),
            segundos: d.segundos,
            deViajes: viajes,
            totalViajes: viajes,
          }),
        ),
      };
    },
  ],
  [
    'transporte',
    'POST',
    '/lineas/trazar',
    () => rechazar('En la práctica el camino sale de un viaje: tocá «De un viaje», arriba.'),
  ],
  [
    'transporte',
    'POST',
    '/lineas',
    ({ datos }) => {
      const linea = armarLinea(datos);
      mundo().lineas.push(linea);
      anotar({ recorrido: linea.id });
      return linea;
    },
  ],
  ['transporte', 'GET', `/lineas/${ID}`, ({ partes }) => lineaDe(partes[0])],
  [
    'transporte',
    'PUT',
    `/lineas/${ID}`,
    ({ partes, datos }) => Object.assign(lineaDe(partes[0]), datos),
  ],
  [
    'transporte',
    'DELETE',
    `/lineas/${ID}`,
    ({ partes }) => {
      lineaDe(partes[0]).activa = false;
      return null;
    },
  ],
  ['transporte', 'GET', `/lineas/${ID}/variantes/${ID}/(?:tramos|propuestas)`, () => []],

  [
    'transporte',
    'GET',
    '/turnos',
    () =>
      turnosActivos()
        .map(turnoJson)
        .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)),
  ],
  [
    'transporte',
    'GET',
    '/turnos/dia',
    ({ consulta }) => {
      const fecha = consulta.get('fecha');
      const semana = new Date(`${fecha}T12:00:00`).getDay() || 7;
      return {
        turnos: turnosActivos()
          .filter(
            ({ t }) =>
              t.traccarDeviceId === Number(consulta.get('deviceId')) &&
              t.diasSemana.includes(semana),
          )
          .map(({ t, linea, variante }) => ({
            id: t.id,
            tipo: 'turno',
            nombre: `${linea.nombre} · ${variante.nombre}`,
            salida: new Date(`${fecha}T${t.horaInicio}:00`),
            fin: new Date(`${fecha}T${t.horaFin}:00`),
          })),
        jornadas: [],
      };
    },
  ],
  [
    'transporte',
    'POST',
    '/turnos',
    ({ datos }) => {
      const guardado = guardarTurno({ ...datos, id: uuid() }, null);
      anotar({ horario: guardado.id });
      return guardado;
    },
  ],
  [
    'transporte',
    'PUT',
    `/turnos/${ID}`,
    ({ partes, datos }) => {
      const antes = turnoDe(partes[0]);
      return guardarTurno({ ...antes, ...datos }, antes);
    },
  ],
  [
    'transporte',
    'PUT',
    `/turnos/${ID}/conductor`,
    ({ partes, datos }) => {
      const antes = turnoDe(partes[0]);
      const guardado = guardarTurno({ ...antes, conductorUserId: datos.conductorUserId }, antes);
      if (guardado.traccarDeviceId === BLANCO && guardado.conductorUserId === LIDIA) {
        anotar({ conductor: guardado.id });
      }
      return guardado;
    },
  ],
  [
    'transporte',
    'DELETE',
    `/turnos/${ID}`,
    ({ partes }) => {
      const antes = turnoDe(partes[0]);
      mundo().turnos = mundo().turnos.filter((t) => t !== antes);
      anotarCambio(antes, null);
      return null;
    },
  ],
  [
    'transporte',
    'GET',
    `/conductores/${ID}/expediente`,
    ({ partes }) => expedienteConductor(Number(partes[0])),
  ],
  ['transporte', 'GET', `/viajes/${ID}`, ({ partes }) => viajeEntero(partes[0])],

  ['transporte', 'GET', '/enlaces', () => mundo().enlaces.map(enlaceJson)],
  ['transporte', 'POST', '/enlaces', ({ datos }) => crearEnlace(datos)],
  [
    'transporte',
    'POST',
    `/enlaces/${ID}/regenerar`,
    ({ partes }) =>
      conCodigo(
        Object.assign(enlaceDe(partes[0]), { revocadoEn: null, usos: 0, ultimoUsoEn: null }),
      ),
  ],
  [
    'transporte',
    'POST',
    `/enlaces/${ID}/revocar`,
    ({ partes }) => {
      enlaceDe(partes[0]).revocadoEn = new Date().toISOString();
      return null;
    },
  ],
  ['transporte', 'GET', '/avisos/hoy', () => ({ enviados: 0, omitidos: 0, fallidos: 0 })],

  [
    'transporte',
    'GET',
    '/grupos',
    () =>
      mundo().grupos.map((g) => ({
        ...g,
        pasajeros: mundo().pasajeros.filter((p) => p.grupoId === g.id).length,
      })),
  ],
  [
    'transporte',
    'GET',
    '/pasajeros',
    () =>
      mundo()
        .pasajeros.map(pasajeroJson)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  ],
  [
    'transporte',
    'GET',
    '/pasajeros/opciones',
    () =>
      turnosActivos().map(({ t, linea, variante }) => {
        const recorrido = `${linea.nombre} · ${variante.nombre}`;
        return {
          id: t.id,
          nombre: `${t.horaInicio}–${t.horaFin} · ${recorrido}`,
          busId: t.traccarDeviceId,
          bus: nombreBus(t.traccarDeviceId),
          conductor: nombreConductor(t.conductorUserId),
          recorrido,
          horaInicio: t.horaInicio,
          horaFin: t.horaFin,
          diasSemana: t.diasSemana,
          pasajeros: mundo().pasajeros.filter((p) => p.asignaciones.some((a) => a.turnoId === t.id))
            .length,
          paradas: variante.paradas,
        };
      }),
  ],
  ['transporte', 'POST', '/pasajeros', ({ datos }) => guardarPasajero(datos, null)],
  [
    'transporte',
    'PUT',
    `/pasajeros/${ID}`,
    ({ partes, datos }) => guardarPasajero(datos, pasajeroDe(partes[0])),
  ],
  [
    'transporte',
    'DELETE',
    `/pasajeros/${ID}`,
    ({ partes }) => {
      const { id } = pasajeroDe(partes[0]);
      mundo().pasajeros = mundo().pasajeros.filter((p) => p.id !== id);
      return null;
    },
  ],
  [
    'transporte',
    'GET',
    `/pasajeros/${ID}/expediente`,
    ({ partes }) => {
      const p = pasajeroDe(partes[0]);
      return {
        id: p.id,
        nombre: p.nombre,
        desde: p.desde,
        grupo: mundo().grupos.find((g) => g.id === p.grupoId) ?? null,
        contacto: p.contacto,
        hermanos: [],
        enlace:
          mundo()
            .enlaces.map(enlaceJson)
            .find((e) => e.contactoId === p.contacto.id && e.vigente) ?? null,
        viajaEn: viajaEn(p).map(({ turno, parada }) => ({
          id: turno.id,
          bus: turno.bus,
          conductorId: turno.conductorUserId,
          conductor: turno.conductor,
          linea: turno.variante.linea.nombre,
          variante: turno.variante.nombre,
          horaInicio: turno.horaInicio,
          horaFin: turno.horaFin,
          diasSemana: turno.diasSemana,
          parada: { id: parada.id, nombre: parada.nombre, orden: parada.orden },
        })),
        dias: 30,
        diasDeViaje: [],
        ausencias: [],
        viajes: [],
        cambios: p.cambios,
      };
    },
  ],
]);
