// La empresa de ejemplo de «Aprender» en Rutas: una bodega, seis lugares donde entregar, tres
// vehículos y tres conductores. Contesta con las mismas formas que rutas-api; ver mundo.js.
//
// Todos los lugares están sobre una vuelta por calles de verdad (trazos.js), y de uno a otro se va
// siguiendo esa vuelta, por el lado más corto. Así el camino dibujado, los kilómetros y el ahorro al ordenar salen
// de una cuenta sobre calles reales sin pedirle nada al motor de ruteo.
import { metroSobre, prepararLinea, recortar } from '../transporte/geo';
import { ID, contestador, dia, empresa, puntoEn, rechazar, uuid } from './comun';
import { anotar, leerPractica } from './estado';
import { BODEGA, FALLIDA, GUARDADA, LIBRE, MOTIVO, OCUPADO, PEDIDO } from './leccionesRutas';
import { CASCADAS_PALMIRA_KENNEDY, KENNEDY_CASCADAS } from './trazos';

// Negativos porque en Traccar no existen (ver mundo.js).
const VERDE = -1;
const AZUL = -2;
const BLANCO = -3;
const MARVIN = -11;
const LIDIA = -12;
const OSCAR = -13;
const VEHICULOS = [
  // El primero viene elegido al armar una ruta: es el que no tiene nada.
  { id: VERDE, nombre: 'Camión verde' },
  { id: AZUL, nombre: 'Camión azul' },
  { id: BLANCO, nombre: 'Camión blanco' },
];

const MINUTO = 60_000;
const DIAS = 24 * 60 * MINUTO;
const KMH = 25;
/// Qué tan lejos de la vuelta se acepta un lugar tocado en el mapa.
const CERCA_M = 250;

const vuelta = prepararLinea([...KENNEDY_CASCADAS, ...CASCADAS_PALMIRA_KENNEDY.slice(1)]);
const segundos = (metros) => metros / (KMH / 3.6);
const adelante = (a, b) => (b.metro - a.metro + vuelta.metros) % vuelta.metros;
const metrosHasta = (a, b) => Math.min(adelante(a, b), adelante(b, a));

const caminoEntre = (a, b) => {
  if (adelante(a, b) > adelante(b, a)) return caminoEntre(b, a).reverse();
  return b.metro >= a.metro
    ? recortar(vuelta, a.metro, b.metro)
    : [...recortar(vuelta, a.metro, vuelta.metros), ...recortar(vuelta, 0, b.metro)];
};

/// El camino por calle, lugar por lugar.
const coordenadasDe = (puntos) =>
  puntos
    .slice(1)
    .flatMap((p, i) => caminoEntre(puntos[i], p))
    .map(([latitud, longitud]) => ({ latitud, longitud }));

const medir = (puntos) => {
  const tramos = puntos.slice(1).map((p, i) => metrosHasta(puntos[i], p));
  return { tramos: tramos.map(segundos), metros: tramos.reduce((s, m) => s + m, 0) };
};
/// El primero no se mueve; los demás, en el orden en que se los encuentra dando la vuelta. Volviendo
/// al primero no hay orden más corto.
const ordenar = ([primero, ...resto]) => [
  primero,
  ...resto.sort((a, b) => adelante(primero, a) - adelante(primero, b)),
];
const enSitio = (puntos) => puntos.reduce((s, p) => s + p.minutosEnSitio, 0);
const km = (metros) => Math.round(metros / 100) / 10;

const planificar = (puntos, { salida, regresoABase = true }) => {
  const { tramos, metros } = medir(regresoABase ? [...puntos, puntos[0]] : puntos);
  let acumulado = 0;
  const paradas = puntos.map((punto, orden) => {
    const viaje = orden > 0 ? tramos[orden - 1] : 0;
    acumulado += viaje;
    const horaEstimada = new Date(salida.getTime() + acumulado * 1000);
    acumulado += punto.minutosEnSitio * 60;
    return { puntoId: punto.id, orden, horaEstimada, minutosViaje: Math.round(viaje / 60) };
  });
  return {
    paradas,
    distanciaKm: km(metros),
    minutosEstimados: Math.round(segundos(metros) / 60) + enSitio(puntos),
  };
};

/// Una copia sin esos campos.
const sin = (objeto, ...campos) =>
  Object.fromEntries(Object.entries(objeto).filter(([campo]) => !campos.includes(campo)));

const armarPunto = (datos) => ({
  id: uuid(),
  radioMetros: 50,
  minutosEnSitio: 10,
  notasAcceso: null,
  activo: true,
  ...datos,
});

const armarJornada = ({ puntos, salida, regresoABase = true, ...datos }) => {
  const plan = planificar(puntos, { salida, regresoABase });
  return {
    id: uuid(),
    nombre: null,
    conductorUserId: null,
    tarjeta: null,
    fecha: dia(salida),
    estado: 'borrador',
    tipo: 'paquetes',
    plantillaId: null,
    creadaEn: new Date(),
    ...datos,
    regresoABase,
    distanciaKm: plan.distanciaKm,
    minutosEstimados: plan.minutosEstimados,
    paradas: plan.paradas.map((p, i) => ({
      id: uuid(),
      orden: i,
      horaEstimada: p.horaEstimada,
      punto: puntos[i],
      paso: null,
    })),
  };
};

/// Una ruta que va en la calle ahora mismo, a la hora que sea que se practique: ya pasó por dos
/// lugares y le faltan pocos minutos para el tercero.
const FALTAN = 4 * MINUTO;
const enLaCalle = (puntos, conFalla) => {
  const ahora = new Date();
  const alTercero = planificar(puntos, { salida: ahora }).paradas[3].horaEstimada - ahora;
  const salida = new Date(ahora.getTime() + FALTAN - alTercero);
  salida.setSeconds(0, 0);
  const j = armarJornada({
    puntos,
    salida,
    nombre: 'Reparto del centro',
    traccarDeviceId: BLANCO,
    conductorUserId: OSCAR,
    estado: 'despachada',
    // Practicando de madrugada pudo salir «ayer», y en «Ahora» van las de hoy.
    fecha: dia(ahora),
  });
  j.paradas.slice(1, 3).forEach((p, i) => {
    const llegada = new Date(p.horaEstimada.getTime() - (2 - i) * MINUTO);
    const fallo = conFalla && p.punto.nombre === FALLIDA;
    p.paso = {
      llegada,
      salida: new Date(llegada.getTime() + 9 * MINUTO),
      por: i === 0 ? 'motor_apagado' : 'estacionado',
      estado: fallo ? 'no_entregado' : 'entregado',
      motivo: fallo ? MOTIVO : null,
      marcada: new Date(llegada.getTime() + 7 * MINUTO),
    };
  });
  const tercero = puntos[3].metro - ((KMH / 3.6) * FALTAN) / 1000;
  j.posicion = { id: null, nombre: 'Donde está ahora', minutosEnSitio: 0, metro: tercero };
  return j;
};

const mundo = empresa(() => {
  // En la lista salen por orden alfabético, que no es el del camino: así «Ordenar» tiene qué hacer.
  const lugar = (nombre, parte, minutosEnSitio = 10) => {
    const metro = vuelta.metros * parte;
    return armarPunto({ nombre, metro, minutosEnSitio, ...puntoEn(vuelta, metro) });
  };
  const bodega = lugar(BODEGA, 0, 15);
  const ferreteria = lugar('La ferretería', 0.15);
  const clinica = lugar(FALLIDA, 0.3);
  const panaderia = lugar('La panadería', 0.48);
  const restaurante = lugar('El restaurante', 0.62);
  const farmacia = lugar(PEDIDO, 0.8);
  const pulperia = lugar('La pulpería', 0.92);
  const reparto = [bodega, ferreteria, clinica, panaderia, restaurante];

  // El día que «Nueva ruta» propone, Marvin ya tiene una a la mañana.
  const temprano = new Date();
  temprano.setHours(7, 30, 0, 0);
  if (temprano < new Date()) temprano.setDate(temprano.getDate() + 1);
  temprano.setHours(7, 0, 0, 0);
  const agregando = leerPractica().leccion === 'agregar';

  return {
    puntos: [bodega, ferreteria, clinica, panaderia, restaurante, farmacia, pulperia],
    plantillas: [
      {
        id: uuid(),
        nombre: GUARDADA,
        puntos: reparto,
        usos: 6,
        ultimoUso: dia(new Date(Date.now() - 7 * DIAS)),
        creadaEn: new Date(Date.now() - 60 * DIAS),
      },
    ],
    conductores: [
      { id: MARVIN, nombre: OCUPADO, correo: 'marvin@example.com' },
      { id: LIDIA, nombre: LIBRE, correo: 'lidia@example.com' },
      { id: OSCAR, nombre: 'Óscar Ejemplo', correo: 'oscar@example.com' },
    ].map((c) => ({ ...c, rol: 'conductor', entra: '07:00', sale: '17:00', tarjeta: null })),
    jornadas: [
      enLaCalle(reparto, !agregando),
      // En esa lección, la única a la que se le puede agregar es la que va en la calle.
      !agregando &&
        armarJornada({
          puntos: [bodega, farmacia, pulperia],
          salida: temprano,
          nombre: 'Reparto temprano',
          traccarDeviceId: AZUL,
          conductorUserId: MARVIN,
          estado: 'despachada',
        }),
    ].filter(Boolean),
  };
});

// ── Lo que se arma al contestar ─────────────────────────────────────────────
const nombreVehiculo = (id) => VEHICULOS.find((v) => v.id === id)?.nombre ?? `Vehículo ${id}`;
const nombreConductor = (id) => mundo().conductores.find((c) => c.id === id)?.nombre ?? null;
const jornadaDe = (id) =>
  mundo().jornadas.find((j) => j.id === id) ?? rechazar('Esa ruta no existe.', 404);
const puntoDe = (id) =>
  mundo().puntos.find((p) => p.id === id) ??
  rechazar('Alguno de esos puntos no existe en tu libreta.');
const plantillaDe = (id) =>
  mundo().plantillas.find((p) => p.id === id) ?? rechazar('Esa plantilla no existe.', 404);
const conductorDe = (id) =>
  mundo().conductores.find((c) => c.id === Number(id)) ??
  rechazar('Ese usuario no es de tu cuenta.', 404);

const puntosDe = (ids) => {
  if (new Set(ids).size !== ids.length) rechazar('La ruta tiene el mismo lugar dos veces.');
  return ids.map(puntoDe);
};

/// Lo mismo que `resumen` de rutas-api, para lo que pasa en esta empresa.
const resumen = (j) => {
  const paradas = j.paradas.map((p) => ({
    id: p.id,
    orden: p.orden,
    punto: p.punto,
    horaEstimada: p.horaEstimada,
    horaLlegada: p.paso?.llegada ?? null,
    horaSalida: p.paso?.salida ?? null,
    minutosEnSitio: p.paso ? Math.round((p.paso.salida - p.paso.llegada) / MINUTO) : null,
    minutosAtraso: p.paso ? Math.round((p.paso.llegada - p.horaEstimada) / MINUTO) : null,
    estado: p.paso?.estado ?? 'pendiente',
    motivo: p.paso?.motivo ?? null,
    llegadaGps: p.paso?.llegada ?? null,
    llegadaPor: p.paso?.por ?? null,
    confirmada: Boolean(p.paso),
    confirmadaEn: p.paso?.marcada ?? null,
    sinConfirmar: false,
  }));
  const entregas = paradas.filter((p) => p.orden > 0);
  const siguiente = entregas.find((p) => p.estado === 'pendiente');
  let situacion = { clave: 'regresando', texto: 'Regresando a la base' };
  if (j.estado === 'borrador') {
    situacion = { clave: 'sin_despachar', texto: 'Sin enviar al conductor' };
  } else if (j.estado === 'cerrada') situacion = { clave: 'finalizada', texto: 'Finalizada' };
  else if (paradas.every((p) => p.estado === 'pendiente')) {
    situacion = { clave: 'sin_iniciar', texto: 'Enviada, todavía no sale' };
  } else if (siguiente) {
    situacion = { clave: 'en_camino', texto: `En camino a ${siguiente.punto.nombre}` };
  }
  const cumplidas = entregas.filter((p) => p.estado !== 'pendiente').length;
  return {
    estado: j.estado,
    situacion,
    resueltas: cumplidas === entregas.length,
    total: entregas.length,
    cumplidas,
    pendientes: entregas.length - cumplidas,
    conAtraso: 0,
    sinConfirmar: 0,
    atrasoMaximoMinutos: 0,
    paradas,
  };
};

const jornadaJson = (j) => ({
  ...sin(j, 'posicion', 'regresoABase'),
  paradas: j.paradas.map((p) => sin(p, 'paso')),
});

const enLista = (j) => {
  const r = resumen(j);
  return {
    ...jornadaJson(j),
    creadaPor: { id: 0, nombre: 'Práctica' },
    resumen: {
      situacion: r.situacion,
      total: r.total,
      cumplidas: r.cumplidas,
      conAtraso: 0,
      sinConfirmar: 0,
      atrasoMaximoMinutos: 0,
      noEntregadas: r.paradas
        .filter((p) => p.estado === 'no_entregado')
        .map((p) => ({ nombre: p.punto.nombre, motivo: p.motivo })),
      vencida:
        j.estado === 'despachada' &&
        r.paradas.some(
          (p) =>
            p.orden > 0 &&
            p.estado === 'pendiente' &&
            Date.now() - p.horaEstimada.getTime() > 20 * MINUTO,
        ),
      estados: r.paradas.map((p) => p.estado),
    },
  };
};

const salidaDe = (j) => j.paradas[0].horaEstimada;
const finDe = (j) => new Date(salidaDe(j).getTime() + j.minutosEstimados * MINUTO);

const listarJornadas = (consulta) => {
  const pide = (clave) => consulta.get(clave);
  const texto = pide('q')?.toLowerCase();
  const items = mundo()
    .jornadas.filter(
      (j) =>
        (!pide('fecha') || j.fecha === pide('fecha')) &&
        (!pide('desde') || j.fecha >= pide('desde')) &&
        (!pide('hasta') || j.fecha <= pide('hasta')) &&
        (!pide('estado') || pide('estado').split(',').includes(j.estado)) &&
        (!pide('tipo') || j.tipo === pide('tipo')) &&
        (!pide('traccarDeviceId') || j.traccarDeviceId === Number(pide('traccarDeviceId'))) &&
        (!pide('conductorUserId') || j.conductorUserId === Number(pide('conductorUserId'))) &&
        (!texto ||
          [
            j.nombre,
            nombreVehiculo(j.traccarDeviceId),
            nombreConductor(j.conductorUserId),
            ...j.paradas.map((p) => p.punto.nombre),
          ].some((x) => x?.toLowerCase().includes(texto))),
    )
    .map(enLista)
    .filter(
      ({ resumen: r }) => pide('novedades') !== 'true' || r.vencida || r.noEntregadas.length > 0,
    );
  const ORDENES = {
    fecha_asc: (a, b) => salidaDe(a) - salidaDe(b),
    nombre: (a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'),
    creada_desc: (a, b) => b.creadaEn - a.creadaEn,
  };
  items.sort(ORDENES[pide('orden')] ?? ((a, b) => salidaDe(b) - salidaDe(a)));
  return {
    total: items.length,
    pagina: 1,
    porPagina: 100,
    truncado: false,
    creadores: [{ id: 0, nombre: 'Práctica' }],
    items,
  };
};

const disponibilidad = (consulta) => {
  const fecha = consulta.get('fecha');
  const salida = consulta.get('salida');
  const alas = (hora) => new Date(`${fecha}T${hora}:00`);
  const inicio = salida && alas(salida);
  const termina =
    inicio && new Date(inicio.getTime() + Number(consulta.get('minutos') ?? 60) * MINUTO);
  const ORDEN = { libre: 0, fuera_de_horario: 1, ocupado: 2 };
  const conductores = mundo()
    .conductores.filter((c) => c.rol === 'conductor')
    .map(({ id, nombre, entra, sale }) => {
      const rutas = mundo()
        .jornadas.filter(
          (j) => j.conductorUserId === id && j.fecha === fecha && j.id !== consulta.get('excluir'),
        )
        .map((j) => ({ ...jornadaJson(j), salida: salidaDe(j), fin: finDe(j) }))
        .sort((a, b) => a.salida - b.salida);
      const pisa = inicio && rutas.find((r) => r.salida < termina && r.fin > inicio);
      let minutosFuera = 0;
      if (inicio && entra && sale) {
        minutosFuera =
          Math.max(0, Math.round((alas(entra) - inicio) / MINUTO)) +
          Math.max(0, Math.round((termina - alas(sale)) / MINUTO));
      }
      let estado = minutosFuera > 0 ? 'fuera_de_horario' : 'libre';
      if (pisa) estado = 'ocupado';
      return {
        id,
        nombre,
        entra,
        sale,
        estado,
        choque: pisa ? { ruta: pisa.nombre, desde: pisa.salida, hasta: pisa.fin } : null,
        minutosFuera,
        rutas,
      };
    })
    .sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || a.nombre.localeCompare(b.nombre));
  return { fecha, conductores };
};

const crearJornada = ({ puntoIds, horaSalida, fecha, optimizar, ...datos }) => {
  const puntos = puntosDe(puntoIds);
  const j = armarJornada({
    ...datos,
    puntos: optimizar ? ordenar(puntos) : puntos,
    salida: new Date(`${fecha}T${horaSalida}:00`),
  });
  mundo().jornadas.push(j);
  return jornadaJson(j);
};

/// Las mismas dos maneras que compara rutas-api (replan.js): volver ya a cargar, o terminar primero
/// lo que lleva. Sin carga de por medio hay una sola: seguir desde donde está.
const replanificar = (j, { puntoIds, recargaEnBase = j.tipo === 'paquetes', aplicar }) => {
  if (j.estado !== 'despachada') rechazar('Solo se agregan paradas a una ruta en camino.', 409);
  const nuevos = puntosDe(puntoIds);
  const base = j.paradas[0].punto;
  const fijas = j.paradas.filter((p, i) => i === 0 || p.paso);
  const pendientes = j.paradas.filter((p, i) => i > 0 && !p.paso).map((p) => p.punto);
  const repetido = nuevos.find((n) => pendientes.some((p) => p.id === n.id));
  if (repetido) rechazar(`«${repetido.nombre}» ya está en la ruta pendiente.`);

  const desde = j.posicion ?? base;
  const desdeAca = (puntos) => ordenar([desde, ...puntos]).slice(1);
  const opcion = (clave, texto, secuencia) => {
    const medida = medir([desde, ...secuencia, base]);
    return {
      clave,
      texto,
      secuencia,
      ...medida,
      minutos: Math.round(segundos(medida.metros) / 60) + enSitio(secuencia),
    };
  };
  const opciones = recargaEnBase
    ? [
        opcion(
          'volver_ahora',
          'Volver ya a cargar y salir con todo',
          ordenar([base, ...pendientes, ...nuevos]),
        ),
        pendientes.length > 0 &&
          opcion('seguir_y_volver', 'Terminar lo que lleva y después cargar', [
            ...desdeAca(pendientes),
            ...ordenar([base, ...nuevos]),
          ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.metros - b.metros)
    : [opcion('seguir', 'Seguir desde donde está', desdeAca([...pendientes, ...nuevos]))];
  const [elegida] = opciones;

  const ahora = Date.now();
  let acumulado = 0;
  const paradas = elegida.secuencia.map((punto, i) => {
    acumulado += elegida.tramos[i];
    const horaEstimada = new Date(ahora + acumulado * 1000);
    acumulado += punto.minutosEnSitio * 60;
    return { id: uuid(), orden: fijas.length + i, horaEstimada, punto, paso: null };
  });
  const termina = new Date(ahora + elegida.minutos * MINUTO);
  if (aplicar) {
    const hechos = medir(fijas.map((p) => p.punto)).metros;
    Object.assign(j, {
      paradas: [...fijas, ...paradas],
      distanciaKm: km(hechos + elegida.metros),
      minutosEstimados: Math.round((termina - salidaDe(j)) / MINUTO),
    });
    anotar({ agregada: j.id });
  }
  return {
    posicion: { ...puntoEn(vuelta, desde.metro), cuando: new Date() },
    yaHechas: fijas.length - 1,
    opciones: opciones.map((o) => ({
      clave: o.clave,
      texto: o.texto,
      km: km(o.metros),
      minutos: o.minutos,
      paradas: o.secuencia.map((p) => p.nombre),
    })),
    elegida: elegida.clave,
    termina,
    paradas: paradas.map((p) => ({
      nombre: p.punto.nombre,
      esBase: p.punto.id === base.id,
      horaEstimada: p.horaEstimada,
      esNueva: nuevos.some((n) => n.id === p.punto.id),
    })),
  };
};

const puntoJson = (p) => {
  const con = (estado) =>
    mundo().jornadas.filter(
      (j) => j.estado === estado && j.paradas.some((x) => x.punto.id === p.id),
    ).length;
  return { ...p, enCamino: con('despachada') > 0, rutasSinEnviar: con('borrador') };
};

/// Un lugar tocado en el mapa: hace falta que quede sobre la vuelta, que es donde hay camino.
const enLaVuelta = ({ latitud, longitud }) => {
  const { metro, distancia } = metroSobre(vuelta, [latitud, longitud]);
  if (distancia > CERCA_M) {
    rechazar(
      'En la práctica solo hay camino por la línea dibujada. Tocá el mapa más cerca de ella y volvé a guardar.',
    );
  }
  return metro;
};

const guardarPlantilla = (existente, { nombre, puntoIds }) => {
  const puntos = puntosDe(puntoIds);
  if (existente) return Object.assign(existente, { nombre, puntos });
  const nueva = { id: uuid(), nombre, puntos, usos: 0, ultimoUso: null, creadaEn: new Date() };
  mundo().plantillas.push(nueva);
  return nueva;
};

// ── Las respuestas ──────────────────────────────────────────────────────────
export const contestar = contestador([
  [
    'rutas',
    'GET',
    '/perfil',
    () => ({
      usuario: { id: 0, nombre: 'Práctica' },
      clienteElegido: null,
      planifica: true,
      gestionaUsuarios: true,
      demo: false,
      vehiculos: VEHICULOS,
      conductores: mundo().conductores,
      conduce: false,
      jornadas: [],
      jornadaActiva: null,
      // Con todo en marcha: la guía de primeros pasos competiría con la de la lección.
      preparacion: {
        conductores: mundo().conductores.length,
        rutas: mundo().jornadas.length,
        enviadas: 1,
      },
    }),
  ],
  ['rutas', 'GET', '/notificaciones', () => ({ noLeidas: 0, items: [] })],

  [
    'rutas',
    'GET',
    '/puntos',
    () =>
      mundo()
        .puntos.filter((p) => p.activo)
        .map(puntoJson)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  ],
  [
    'rutas',
    'POST',
    '/puntos',
    ({ datos }) => {
      const punto = armarPunto({ ...datos, metro: enLaVuelta(datos) });
      mundo().puntos.push(punto);
      anotar({ punto: punto.id });
      return punto;
    },
  ],
  [
    'rutas',
    'PATCH',
    `/puntos/${ID}`,
    ({ partes, datos }) => {
      const p = puntoDe(partes[0]);
      const seMueve = datos.latitud !== p.latitud || datos.longitud !== p.longitud;
      if (seMueve && puntoJson(p).enCamino) {
        rechazar(
          'Esa parada está en una ruta en camino: se puede mover cuando esa ruta termine. El nombre y los minutos sí se pueden cambiar.',
          409,
        );
      }
      Object.assign(p, datos, seMueve && { metro: enLaVuelta(datos) });
      return puntoJson(p);
    },
  ],

  [
    'rutas',
    'GET',
    '/plantillas',
    () => [...mundo().plantillas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  ],
  ['rutas', 'POST', '/plantillas', ({ datos }) => guardarPlantilla(null, datos)],
  [
    'rutas',
    'PUT',
    `/plantillas/${ID}`,
    ({ partes, datos }) => guardarPlantilla(plantillaDe(partes[0]), datos),
  ],
  [
    'rutas',
    'DELETE',
    `/plantillas/${ID}`,
    ({ partes }) => {
      const suya = plantillaDe(partes[0]);
      mundo().plantillas = mundo().plantillas.filter((p) => p !== suya);
      return null;
    },
  ],

  [
    'rutas',
    'POST',
    '/jornadas/previsualizar',
    ({ datos }) => {
      const puntos = puntosDe(datos.puntoIds);
      const opciones = {
        salida: new Date(`${datos.fecha}T${datos.horaSalida}:00`),
        regresoABase: datos.regresoABase,
      };
      const recorrido = datos.regresoABase ? [...puntos, puntos[0]] : puntos;
      if (datos.optimizar) anotar({ ordenada: datos.puntoIds });
      return {
        capturado: planificar(puntos, opciones),
        eficiente: planificar(ordenar(puntos), opciones),
        coordenadas: coordenadasDe(recorrido),
      };
    },
  ],
  ['rutas', 'GET', '/jornadas', ({ consulta }) => listarJornadas(consulta)],
  ['rutas', 'POST', '/jornadas', ({ datos }) => crearJornada(datos)],
  [
    'rutas',
    'GET',
    `/jornadas/${ID}`,
    ({ partes }) => {
      const j = jornadaDe(partes[0]);
      return {
        ...jornadaJson(j),
        vehiculo: nombreVehiculo(j.traccarDeviceId),
        conductor: nombreConductor(j.conductorUserId),
      };
    },
  ],
  ['rutas', 'GET', `/jornadas/${ID}/cumplimiento`, ({ partes }) => resumen(jornadaDe(partes[0]))],
  [
    'rutas',
    'GET',
    `/jornadas/${ID}/trazo`,
    ({ partes }) => {
      const j = jornadaDe(partes[0]);
      const puntos = j.paradas.map((p) => p.punto);
      const recorrido = j.regresoABase ? [...puntos, puntos[0]] : puntos;
      const { metros } = medir(recorrido);
      return { coordenadas: coordenadasDe(recorrido), metros, segundos: segundos(metros) };
    },
  ],
  [
    'rutas',
    'POST',
    `/jornadas/${ID}/despachar`,
    ({ partes }) => {
      const j = jornadaDe(partes[0]);
      if (j.estado === 'cerrada') rechazar('Esa ruta ya terminó.', 409);
      j.estado = 'despachada';
      anotar({ enviada: j.id });
      return jornadaJson(j);
    },
  ],
  [
    'rutas',
    'POST',
    `/jornadas/${ID}/cerrar`,
    ({ partes }) => {
      const j = jornadaDe(partes[0]);
      if (j.estado !== 'despachada') {
        rechazar('Solo se puede cerrar una ruta que ya se envió al conductor.', 409);
      }
      j.estado = 'cerrada';
      return jornadaJson(j);
    },
  ],
  [
    'rutas',
    'POST',
    `/jornadas/${ID}/paradas-extra`,
    ({ partes, datos }) => replanificar(jornadaDe(partes[0]), datos),
  ],

  ['rutas', 'GET', '/conductores/disponibilidad', ({ consulta }) => disponibilidad(consulta)],
  [
    'rutas',
    'POST',
    '/conductores',
    ({ datos }) => {
      const { conductores } = mundo();
      if (conductores.some((c) => c.correo === datos.correo)) {
        rechazar('Ya existe un usuario con ese correo.', 409);
      }
      const nuevo = {
        entra: null,
        sale: null,
        tarjeta: null,
        ...sin(datos, 'password'),
        id: Math.min(...conductores.map((c) => c.id), OSCAR) - 1,
      };
      conductores.push(nuevo);
      anotar({ conductorNuevo: nuevo.id });
      return nuevo;
    },
  ],
  [
    'rutas',
    'PUT',
    `/conductores/${ID}`,
    ({ partes, datos }) => Object.assign(conductorDe(partes[0]), sin(datos, 'password')),
  ],
  [
    'rutas',
    'DELETE',
    `/conductores/${ID}`,
    ({ partes }) => {
      const suyo = conductorDe(partes[0]);
      if (
        mundo().jornadas.some((j) => j.conductorUserId === suyo.id && j.estado === 'despachada')
      ) {
        rechazar('Ese conductor tiene una ruta en curso. Cerrala antes de eliminarlo.', 409);
      }
      mundo().conductores = mundo().conductores.filter((c) => c !== suyo);
      return null;
    },
  ],

  // «Nueva ruta» también mira si el vehículo hace turnos de Transporte: estos no.
  ['transporte', 'GET', '/turnos/dia', () => ({ turnos: [], jornadas: [] })],
]);
