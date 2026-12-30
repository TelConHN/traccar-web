// Las lecciones de «Aprender»: acá las de Transporte; las de Rutas, en leccionesRutas.js. Cada paso dice qué tocar, qué se resalta y cuándo está hecho.
//
// El paso en que va la persona NO se guarda: se mira la pantalla y es el primero que falta. Así, si
// vuelve atrás o borra lo que escribió, la guía vuelve con ella en vez de quedar adelantada.
//
//   texto     qué hacer, en una o dos frases (o función, si depende de lo que pasó)
//   objetivo  lo que se resalta: un elemento o null. Se marca con `data-aprender` en las pantallas.
//   hecho     ¿ya está? Recibe { ruta, hechos }.
//
// De la lección: `lugar` dice en qué direcciones se hace (sin él, las que empiezan como `inicio`) y
// `limpia` que necesita la empresa de ejemplo recién armada.

import { LECCIONES_RUTAS } from './leccionesRutas';
import { el, escrito, primeroVacio, valor } from './pantalla';

/// Lo que el Bus amarillo estuvo detenido en el semáforo (lo usa también mundo.js).
export const SEGUNDOS_SEMAFORO = 12;
/// A quiénes nombran las lecciones (los arma mundo.js).
export const BUS_BLANCO = -3;
export const LIDIA = -12;
/// Dónde y cuánto se demoró el bus atrasado.
export const PARADA_DEMORA = 'Bulevar Kennedy';
export const MINUTOS_DEMORA = 11;

/// En qué paso va «Nuevo recorrido»: 0 el camino, 1 el nombre, 2 las paradas.
const pasoRecorrido = () => Number(el('nuevo-recorrido')?.dataset.paso ?? -1);
const semaforo = () =>
  [...(el('paradas')?.querySelectorAll('li') ?? [])].find((li) =>
    li.textContent.includes(`~${SEGUNDOS_SEMAFORO} s`),
  );

/// Un viaje de la tarde: a la mañana los conductores de la empresa de ejemplo están ocupados.
const saleDeTarde = () => valor('hora-sale') >= '12:00';
const lidiaElegida = () => Boolean(el(`conductor-${LIDIA}`)?.querySelector('input')?.checked);
const paradaDemorada = () =>
  [...(el('paradas-viaje')?.querySelectorAll('li') ?? [])].find((li) =>
    li.textContent.includes(PARADA_DEMORA),
  );

const LECCIONES_TRANSPORTE = [
  {
    clave: 'recorrido',
    titulo: 'Crear un recorrido',
    inicio: '/transporte/recorridos',
    pasos: [
      {
        texto:
          'Un recorrido es el camino que hace el bus, con sus paradas. Tocá «Nuevo recorrido» para crear uno.',
        objetivo: () => el('boton-nuevo-recorrido'),
        hecho: ({ ruta, hechos }) => ruta === '/transporte/recorridos/nueva' || hechos.recorrido,
      },
      {
        texto:
          'No hay que dibujar nada: el Bus amarillo ya hizo el camino y su GPS lo grabó. Elegí ese viaje y tocá «Continuar».',
        objetivo: () =>
          el('viajes')?.querySelector('.Mui-selected') ? el('continuar-viaje') : el('viajes'),
        hecho: ({ hechos }) => pasoRecorrido() >= 1 || hechos.recorrido,
      },
      {
        texto:
          'Mirá en el mapa que vaya por las calles correctas. Ponele nombre, por ejemplo «Ruta 2 · Palmira», y tocá «Proponer paradas».',
        objetivo: () => el(escrito('nombre-recorrido') ? 'proponer-paradas' : 'nombre-recorrido'),
        hecho: ({ hechos }) => pasoRecorrido() >= 2 || hechos.recorrido,
      },
      {
        texto: `El sistema propone una parada donde el bus se detuvo. En una estuvo solo ${SEGUNDOS_SEMAFORO} segundos: es un semáforo. Quitala con el basurero.`,
        objetivo: () => semaforo()?.querySelector('button') ?? null,
        hecho: ({ hechos }) => !semaforo() || hechos.recorrido,
      },
      {
        texto:
          'Las demás sí son paradas. Podés cambiarles el nombre por uno que conozca el conductor. Tocá «Guardar recorrido».',
        objetivo: () => el('guardar-recorrido'),
        hecho: ({ hechos }) => Boolean(hechos.recorrido),
      },
    ],
    final:
      'Creaste un recorrido. Lo que sigue es decir qué bus lo hace y a qué hora: es la próxima lección.',
  },
  {
    clave: 'horario',
    titulo: 'Ponerle bus y hora',
    inicio: '/transporte/horarios',
    pasos: [
      {
        texto:
          'Un horario dice qué bus hace el recorrido, quién lo maneja, qué días y a qué hora. Tocá «Nuevo horario».',
        objetivo: () => el('boton-nuevo-horario'),
        hecho: ({ hechos }) => Boolean(el('hora-sale')) || hechos.horario,
      },
      {
        texto:
          'Elegí el recorrido y el bus: el Bus amarillo está libre. Después elegí quién lo maneja.',
        objetivo: () => el('conductor-horario'),
        hecho: ({ hechos }) => escrito('conductor-horario') || hechos.horario,
      },
      {
        texto:
          'Ahora la hora. Poné un viaje de la tarde: que salga a las 12:30 y termine a la 1:15.',
        objetivo: () => el(saleDeTarde() ? 'hora-termina' : 'hora-sale'),
        hecho: ({ hechos }) =>
          (saleDeTarde() && valor('hora-termina') > valor('hora-sale')) || hechos.horario,
      },
      {
        texto:
          'Los días ya vienen de lunes a viernes; se quitan o se agregan tocándolos. Tocá «Guardar».',
        objetivo: () => el('guardar-horario'),
        hecho: ({ hechos }) => Boolean(hechos.horario),
      },
    ],
    final:
      'El horario quedó en la lista. Con un bus de verdad, a esa hora el sistema lo empieza a seguir solo. Si el bus o el conductor ya están ocupados, no te deja guardar y dice con qué choca.',
  },
  {
    clave: 'estudiante',
    titulo: 'Agregar un estudiante',
    inicio: '/transporte/pasajeros',
    pasos: [
      {
        texto: ({ hechos }) =>
          hechos.sinBus
            ? `${hechos.sinBus} quedó guardado, pero sin bus: su familia no vería nada. Tocá «Nuevo estudiante» y probá con otro, eligiéndole el bus.`
            : 'Acá está quién viaja, en qué bus y dónde sube. Tocá «Nuevo estudiante».',
        objetivo: () => el('boton-nuevo-pasajero'),
        hecho: ({ hechos }) => Boolean(el('nombre-pasajero')) || hechos.pasajero,
      },
      {
        texto:
          'Escribí un nombre inventado. Después elegí en qué bus va y la parada donde sube. La familia es opcional.',
        objetivo: () => el(primeroVacio('nombre-pasajero', 'bus', 'parada')),
        hecho: ({ hechos }) =>
          (escrito('nombre-pasajero') && escrito('bus') && escrito('parada')) || hechos.pasajero,
      },
      {
        texto: 'Ya tiene bus y parada. Tocá «Guardar».',
        objetivo: () => el('guardar-pasajero'),
        hecho: ({ hechos }) => Boolean(hechos.pasajero),
      },
      {
        texto:
          'Ya está en la lista. Tocá su nombre: ahí se contesta lo que pregunta una familia por teléfono.',
        objetivo: ({ hechos }) => el(`persona-${hechos.pasajero}`),
        hecho: ({ ruta, hechos }) => ruta === `/transporte/pasajeros/${hechos.pasajero}`,
      },
    ],
    final:
      'Este es su expediente: en qué bus va, quién lo maneja y su familia. Lo que sigue es mandarle el enlace a la familia: es la próxima lección.',
  },
  {
    clave: 'enlace',
    titulo: 'Mandar el enlace a una familia',
    inicio: '/transporte/compartir',
    pasos: [
      {
        texto:
          'Acá está cada familia y si ya tiene su enlace para ver el bus. Elegí una que diga «Falta enviar» y tocá «Enviar».',
        objetivo: () => el('enviar-enlace'),
        hecho: ({ hechos }) => Boolean(hechos.enlace),
      },
      {
        texto: () =>
          el('whatsapp-prueba')
            ? 'Este enlace es solo de esa familia: muestra su bus y su parada. Tocá «Enviar por WhatsApp». Acá no se manda nada: vas a ver el mensaje.'
            : 'Cerraste sin mandarlo, y ese enlace ya no se puede volver a ver. Tocá «Mandar otro» en esa familia: sale uno nuevo y el anterior deja de funcionar.',
        objetivo: ({ hechos }) => el('whatsapp-prueba') ?? el(`mandar-otro-${hechos.enlace}`),
        hecho: ({ hechos }) => Boolean(hechos.whatsapp),
      },
      {
        texto: () =>
          `Ese es el mensaje que recibe la familia. Al cerrar, el enlace no se vuelve a ver acá. Tocá «${el('cerrar-enlace')?.textContent ?? 'Listo'}».`,
        objetivo: () => el('cerrar-enlace'),
        hecho: () => !el('cerrar-enlace'),
      },
    ],
    final:
      'La familia ahora dice «Creado, sin abrir». Cuando abra el enlace dirá «Ya lo abrió»: así sabés a quién volver a escribirle. El enlace muestra el bus solo en su horario.',
  },
  {
    clave: 'conductor',
    titulo: 'Cambiar quién maneja',
    inicio: '/transporte/conductores',
    limpia: true,
    pasos: [
      {
        texto:
          'Marvin Ejemplo maneja el Bus blanco y avisó que no puede venir. En ese bus, tocá «Cambiar conductor».',
        objetivo: () => el(`cambiar-conductor-${BUS_BLANCO}`),
        hecho: ({ hechos }) =>
          el('elegir-conductor')?.dataset.bus === String(BUS_BLANCO) || hechos.conductor,
      },
      {
        texto: 'Elegí a Lidia Ejemplo: a esa hora está libre.',
        objetivo: () => el(`conductor-${LIDIA}`),
        hecho: ({ hechos }) => lidiaElegida() || hechos.conductor,
      },
      {
        texto: 'Tocá «Guardar».',
        objetivo: () => el('guardar-conductor'),
        hecho: ({ hechos }) => Boolean(hechos.conductor),
      },
      {
        texto: 'El Bus blanco ya dice que lo maneja Lidia. Tocá su nombre para ver su expediente.',
        objetivo: () => el(`maneja-${BUS_BLANCO}`),
        hecho: ({ ruta }) => ruta === `/transporte/conductores/${LIDIA}`,
      },
    ],
    final:
      'En «Cambios de bus» quedó anotado el cambio. Vale para todos los días de ese horario, no solo para hoy: cuando Marvin vuelva, se cambia otra vez acá.',
  },
  {
    clave: 'atrasado',
    titulo: 'Atender un bus atrasado',
    inicio: '/transporte',
    lugar: /^\/transporte(\/viajes\/.*)?$/,
    limpia: true,
    pasos: [
      {
        texto:
          'En «Ahora» se ve cómo va cada bus, y lo que necesita ayuda sale primero. El Bus blanco va atrasado: tocalo.',
        objetivo: () => el('bus-de-hoy'),
        hecho: ({ ruta }) => Boolean(el('ver-viaje')) || ruta.startsWith('/transporte/viajes/'),
      },
      {
        texto:
          'Estas son sus paradas: las que ya pasó y en cuántos minutos llega a las demás. Las familias ven esos mismos minutos. Tocá «Ver todo el viaje».',
        objetivo: () => el('ver-viaje'),
        hecho: ({ ruta }) => ruta.startsWith('/transporte/viajes/'),
      },
      {
        texto: `Acá se ve dónde perdió el tiempo: en «${PARADA_DEMORA}» estuvo detenido ~${MINUTOS_DEMORA * 60} segundos, unos ${MINUTOS_DEMORA} minutos. Tocá esa parada para verla en el mapa.`,
        objetivo: () => paradaDemorada(),
        hecho: () => el('paradas-viaje')?.dataset.elegida === PARADA_DEMORA,
      },
    ],
    final:
      'Ya sabés dónde y cuánto se demoró. El porqué lo cuenta el conductor: llamalo. En el enlace de las familias los minutos se corrigen solos.',
  },
];

/// Las de cada servicio, en el orden en que conviene hacerlas.
export const LECCIONES = { transporte: LECCIONES_TRANSPORTE, rutas: LECCIONES_RUTAS };

export const leccionDe = (servicio, clave) =>
  LECCIONES[servicio]?.find((l) => l.clave === clave) ?? null;
