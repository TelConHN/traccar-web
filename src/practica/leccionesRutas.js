// Las lecciones de Rutas. Cómo se escribe una lección está en lecciones.js.
//
// Todas llevan `limpia`: cada una necesita sus rutas tal como las arma mundoRutas.js.
import { el, escrito, primeroVacio, valor } from './pantalla';

/// A quiénes y qué nombran las lecciones (los arma mundoRutas.js).
export const BODEGA = 'Bodega central';
export const OCUPADO = 'Marvin Ejemplo';
export const LIBRE = 'Lidia Ejemplo';
export const FALLIDA = 'La clínica';
export const MOTIVO = 'Local cerrado';
export const PEDIDO = 'La farmacia';
export const GUARDADA = 'Reparto del lunes';

const armando = () => el('armar-ruta')?.dataset ?? {};
/// En qué paso va «Nueva ruta»: 0 las paradas, 1 quién y cuándo, 2 revisar.
const pasoRuta = () => Number(armando().paso ?? -1);
const cuantas = () => Number(armando().paradas ?? 0);
const enPlanificar = (ruta) => ruta === '/rutas/planificar';
const filaDe = (nombre) =>
  [...(el('paradas-ruta')?.querySelectorAll('li, tbody tr') ?? [])].find((f) =>
    f.textContent.includes(nombre),
  );

const REVISAR = {
  texto:
    'Leé el resumen como si se lo contaras al conductor: día, hora, de dónde sale y a qué hora vuelve. Si está bien, tocá «Enviar al conductor».',
  objetivo: () => el('enviar-ruta'),
  hecho: ({ hechos }) => Boolean(hechos.enviada),
};

export const LECCIONES_RUTAS = [
  {
    clave: 'armar',
    titulo: 'Armar y mandar una ruta',
    inicio: '/rutas',
    lugar: /^\/rutas(\/planificar)?$/,
    limpia: true,
    pasos: [
      {
        texto: () =>
          el('mandar-ruta')
            ? 'Tocá «Mandar una ruta».'
            : 'Todo lo que se agrega sale del botón amarillo «+». Tocalo.',
        objetivo: () => el('mandar-ruta') ?? el('mas'),
        hecho: ({ ruta, hechos }) => enPlanificar(ruta) || hechos.enviada,
      },
      {
        texto: () =>
          cuantas() > 0
            ? `La primera parada es de donde sale el vehículo, y pusiste otra. Tocá «Quitar todas» y empezá por «${BODEGA}».`
            : `La primera parada es de donde sale el vehículo. En «Puntos guardados», tocá «${BODEGA}».`,
        objetivo: () => el(cuantas() > 0 ? 'quitar-todas' : 'puntos-guardados'),
        hecho: ({ hechos }) => armando().salida === BODEGA || pasoRuta() >= 1 || hechos.enviada,
      },
      {
        texto: () =>
          `Ahora agregá tres lugares donde entregar, en cualquier orden. Llevás ${cuantas() - 1} de 3.`,
        objetivo: () => el('puntos-guardados'),
        hecho: ({ hechos }) => cuantas() >= 4 || pasoRuta() >= 1 || hechos.enviada,
      },
      {
        texto:
          'Tocá «Ordenar ruta»: el sistema busca el orden que menos kilómetros hace. La salida no se mueve.',
        objetivo: () => el('ordenar-ruta'),
        hecho: ({ hechos }) => Boolean(hechos.ordenada) || pasoRuta() >= 1 || hechos.enviada,
      },
      {
        texto:
          'Ahí dice cuánto se ahorra, y a qué hora llega a cada lugar. Tocá «Siguiente: quién y cuándo».',
        objetivo: () => el('siguiente-quien'),
        hecho: ({ hechos }) => pasoRuta() >= 1 || hechos.enviada,
      },
      {
        texto:
          'El vehículo, la fecha y la hora ya vienen puestos; se pueden cambiar. Falta quién maneja: abrí «Conductor» y elegí uno que diga «Libre».',
        objetivo: () => el('conductor-ruta'),
        hecho: ({ hechos }) => escrito('conductor-ruta') || pasoRuta() >= 2 || hechos.enviada,
      },
      {
        texto: 'Tocá «Siguiente: revisar».',
        objetivo: () => el('siguiente-revisar'),
        hecho: ({ hechos }) => pasoRuta() >= 2 || hechos.enviada,
      },
      REVISAR,
      {
        texto:
          'La ruta ya salió. Si se repite seguido, ponele un nombre y tocá «Guardar»: otro día se manda sin marcar nada. Si no, tocá «Ahora no».',
        objetivo: () => el(escrito('nombre-guardada') ? 'guardar-guardada' : 'nombre-guardada'),
        hecho: () => !el('nombre-guardada'),
      },
    ],
    final:
      'Mandaste una ruta. Un conductor de verdad la ve en su teléfono, y en «Ahora» se va viendo qué entregó.',
  },
  {
    clave: 'mapa',
    titulo: 'Marcar un lugar nuevo en el mapa',
    inicio: '/rutas/planificar',
    limpia: true,
    pasos: [
      {
        texto: `Vamos a agregarle un cliente nuevo a una ruta que ya existe. En «Rutas guardadas», tocá «${GUARDADA}».`,
        objetivo: () => el('rutas-guardadas'),
        hecho: ({ hechos }) => cuantas() >= 2 || hechos.punto,
      },
      {
        texto: () =>
          el('editar-punto')
            ? 'Esa ya es una parada de la ruta. Tocá «Cancelar» y después otra parte de la línea.'
            : 'El cliente nuevo no está en los puntos guardados. Tocá el mapa sobre la línea del camino, lejos de los números.',
        objetivo: () => (el('editar-punto') ? el('cancelar-punto') : el('mapa-ruta')),
        hecho: ({ hechos }) => Boolean(el('punto-nuevo')) || hechos.punto,
      },
      {
        texto: () =>
          escrito('nombre-punto')
            ? 'El punto rojo se puede arrastrar si cayó mal. Tocá «Agregar parada».'
            : 'Ponele el nombre con el que lo conoce el conductor, por ejemplo «Taller de Juan».',
        objetivo: () => el(escrito('nombre-punto') ? 'guardar-punto' : 'nombre-punto'),
        hecho: ({ hechos }) => Boolean(hechos.punto),
      },
      {
        texto: 'Quedó de última. Tocá «Ordenar ruta» y el sistema la pone donde conviene.',
        objetivo: () => el('ordenar-ruta'),
        hecho: ({ hechos }) => Boolean(hechos.ordenada?.includes(hechos.punto)),
      },
    ],
    final:
      'El lugar ya quedó en «Puntos guardados»: la próxima vez se agrega con un toque. Un cliente que recién empieza no tiene ninguno y marca todos así, empezando por la salida.',
  },
  {
    clave: 'repetir',
    titulo: 'Repetir una ruta guardada',
    inicio: '/rutas/guardadas',
    lugar: /^\/rutas\/(guardadas|planificar)$/,
    limpia: true,
    pasos: [
      {
        texto: `Las guardadas son moldes: tienen las paradas, pero no salen hasta ponerles fecha y conductor. En «${GUARDADA}», tocá «Usar».`,
        objetivo: () => el('usar-guardada'),
        hecho: ({ ruta, hechos }) => enPlanificar(ruta) || hechos.enviada,
      },
      {
        texto: 'Las paradas ya vienen puestas y en orden. Tocá «Siguiente: quién y cuándo».',
        objetivo: () => el('siguiente-quien'),
        hecho: ({ hechos }) => pasoRuta() >= 1 || hechos.enviada,
      },
      {
        texto: () =>
          valor('conductor-ruta') === OCUPADO
            ? `${OCUPADO} ya tiene otra ruta a esa hora: abajo dice cuál. Cambialo por ${LIBRE}.`
            : `Abrí «Conductor». Al lado de cada uno dice si está libre: ${OCUPADO} ya tiene otra ruta a esa hora. Elegí a ${LIBRE}.`,
        objetivo: () => el('conductor-ruta'),
        hecho: ({ hechos }) =>
          valor('conductor-ruta') === LIBRE || pasoRuta() >= 2 || hechos.enviada,
      },
      {
        texto: 'Tocá «Siguiente: revisar».',
        objetivo: () => el('siguiente-revisar'),
        hecho: ({ hechos }) => pasoRuta() >= 2 || hechos.enviada,
      },
      REVISAR,
    ],
    final:
      'Así se manda el reparto de siempre, sin volver a marcar nada. El molde sigue en «Para repetir», listo para la próxima.',
  },
  {
    clave: 'fallida',
    titulo: 'Ver por qué no se entregó',
    inicio: '/rutas',
    lugar: /^\/rutas(\/[0-9a-f-]{36})?$/,
    limpia: true,
    pasos: [
      {
        texto:
          'En «Ahora» están las rutas de hoy, y la que necesita ayuda sale primero. A esta le falló una entrega: tocá «Ver qué pasó».',
        objetivo: () => el('ver-que-paso'),
        hecho: ({ ruta }) => /^\/rutas\/[0-9a-f-]{36}$/.test(ruta),
      },
      {
        texto: `Cada parada dice a qué hora debía llegar, a qué hora llegó y si se entregó. Tocá «${FALLIDA}», la que dice «No se pudo».`,
        objetivo: () => filaDe(FALLIDA),
        hecho: () => el('paradas-ruta')?.dataset.elegida === FALLIDA,
      },
    ],
    final:
      'El camión sí llegó: lo vio el GPS. El motivo lo marcó el conductor. Con eso ya podés llamar al cliente.',
  },
  {
    clave: 'agregar',
    titulo: 'Agregar una parada a una ruta en camino',
    inicio: '/rutas/cargadas',
    limpia: true,
    pasos: [
      {
        texto:
          'Entró un pedido y el camión ya salió. En la ruta que va en camino, tocá «+ Paradas».',
        objetivo: () => el('mas-paradas'),
        hecho: ({ hechos }) => Boolean(el('puntos-extra')) || hechos.agregada,
      },
      {
        texto: `El pedido es para «${PEDIDO}». Tocala.`,
        objetivo: () => el('puntos-extra'),
        hecho: ({ hechos }) =>
          Number(el('puntos-extra')?.dataset.elegidos ?? 0) > 0 || hechos.agregada,
      },
      {
        texto: 'Tocá «Calcular ruta». Todavía no se manda nada: primero se ve qué le cambia.',
        objetivo: () => el('calcular-extra'),
        hecho: ({ hechos }) => Boolean(el('plan-extra')) || hechos.agregada,
      },
      {
        texto:
          'Como son paquetes, tiene que pasar por la bodega a cargar. Con ✓ está la manera que menos tarda, y abajo el orden nuevo con sus horas. Tocá «Mandársela al conductor».',
        objetivo: () => el('mandar-extra'),
        hecho: ({ hechos }) => Boolean(hechos.agregada),
      },
    ],
    final:
      'Lo que ya entregó no se toca. A un conductor de verdad se le actualiza la ruta en el teléfono; llamalo igual, porque va manejando.',
  },
  {
    clave: 'agregar-conductor',
    titulo: 'Agregar un conductor',
    inicio: '/rutas/usuarios',
    limpia: true,
    pasos: [
      {
        texto:
          'Cada conductor entra a su teléfono con su propia cuenta y ve solo sus rutas. Tocá «Agregar usuario».',
        objetivo: () => el('agregar-usuario'),
        hecho: ({ hechos }) => Boolean(el('nombre-usuario')) || hechos.conductorNuevo,
      },
      {
        texto:
          'Inventá un nombre, un correo y una contraseña de 8 letras o más. No pongas los de una persona real.',
        objetivo: () =>
          el(primeroVacio('nombre-usuario', 'correo-usuario') ?? 'contrasena-usuario'),
        hecho: ({ hechos }) =>
          (!primeroVacio('nombre-usuario', 'correo-usuario') &&
            valor('contrasena-usuario').length >= 8) ||
          hechos.conductorNuevo,
      },
      {
        texto:
          'El horario sirve para avisar cuando una ruta termina después de su hora de salida. Tocá «Crear».',
        objetivo: () => el('crear-usuario'),
        hecho: ({ hechos }) => Boolean(hechos.conductorNuevo),
      },
    ],
    final:
      'Ya está en la lista y se le pueden mandar rutas. Con uno de verdad, falta pasarle su correo y su contraseña para que entre.',
  },
];
