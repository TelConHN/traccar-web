// Los pasos de la introducción de Rutas y de Transporte, en palabras de quien los usa.
//
// Un solo lugar para el texto: las pantallas no escriben su propia explicación.
import { OPERACIONES } from '../transporte/operaciones';

// Tres paradas y nada más: qué es, dónde está todo y con qué se empieza. Cada pantalla ya dice para
// qué sirve; un paso por sección eran trece pantallas antes de poder hacer nada.
const MENU = {
  etiqueta: 'Menú',
  objetivo: 'menu',
  objetivoMovil: 'secciones-movil',
};
const MAS = {
  etiqueta: 'El botón +',
  titulo: 'Acá empieza todo',
  objetivo: 'mas',
};
const VOLVER_A_VER = 'Esta introducción la volvés a ver cuando quieras con «Ver introducción».';

/**
 * Pasos de Transporte para una operación.
 */
export function pasosTransporte({ operacion, demo }) {
  const op = OPERACIONES[operacion];
  const gente = op?.pasajeros;
  return [
    {
      etiqueta: demo ? 'Demo simulada' : 'Bienvenida',
      titulo: 'Mirá dónde va cada bus',
      texto: `Cada bus aparece en el mapa con los minutos que le faltan. Si uno se sale del camino, se atrasa o se queda sin conductor, sale primero y te dice qué hacer.`,
      consejo: demo
        ? 'Los buses de esta demo se mueven solos. A propósito, algunas vueltas traen un desvío o una parada saltada, para que veas cómo avisa.'
        : null,
      ruta: '/transporte',
    },
    {
      ...MENU,
      titulo: 'Cuatro puertas',
      texto: `«Ahora» es lo que mirás todos los días. ${gente ? `«${gente.puerta ?? gente.plural}» es quién viaja.` : '«Enlace» es para publicar el recorrido.'} «Recorridos» son los caminos, sus horas y quién maneja. «Avisos» es lo que pasó.`,
    },
    {
      ...MAS,
      texto: `Tocalo para ${gente ? `agregar un ${gente.singular}, ` : ''}cambiar quién maneja, mandar el enlace del bus o crear un recorrido. ${VOLVER_A_VER}`,
    },
  ];
}

/// Pasos de Rutas. `planifica` = cuenta principal o encargado; un conductor usa «Mi ruta».
export function pasosRutas({ planifica, gestionaUsuarios, demo }) {
  const pasos = [
    {
      etiqueta: demo ? 'Demo simulada' : 'Bienvenida',
      titulo: 'Mirá por dónde van tus entregas',
      texto:
        'Marcás los lugares, el sistema elige el mejor orden y el conductor lo recibe en su teléfono. Acá ves qué entregó y, si algo sale mal, aparece primero.',
      consejo: demo
        ? 'El camión de esta demo sale solo con una ruta nueva cada rato: se detiene en cada punto, «entrega» y vuelve a la bodega.'
        : null,
      ruta: '/rutas',
    },
    {
      ...MENU,
      titulo: 'Cuatro puertas',
      texto:
        '«Ahora» es lo que mirás todos los días. «Rutas» son las que repetís y las que ya pasaron. «Conductores» es tu gente. «Avisos» es lo que pasó.',
    },
  ];
  if (!planifica) return pasos;
  pasos.push({
    ...MAS,
    texto: `Tocalo para mandar una ruta, repetir una${gestionaUsuarios ? ', agregar un conductor' : ''} o buscar una entrega. ${VOLVER_A_VER}`,
  });
  return pasos;
}

/**
 * La introducción de la pantalla principal: qué es cada cosa la primera vez que el cliente entra.
 *
 * Es lo primero que ve alguien que nunca usó un GPS —antes caía en un mapa con puntos y nadie le
 * decía qué significaba nada—, así que explica en el orden en que se usa: dónde están sus
 * vehículos, qué dice la tarjeta de cada uno, qué hacen los botones y dónde queda el historial.
 *
 * `servicios` dice qué tiene contratado esa cuenta para no prometer lo que no va a encontrar.
 */
export function pasosMapa({
  demo,
  conRutas,
  conTransporte,
  sensores = [],
  mostrarLista = () => {},
  mostrarTarjeta = () => {},
  ocultarTarjeta = () => {},
} = {}) {
  const pasos = [
    {
      etiqueta: demo ? 'Demo simulada' : 'Bienvenida',
      titulo: 'Acá ves tus vehículos en vivo',
      texto:
        'Cada vehículo manda su posición cada pocos segundos. En el mapa lo ves moverse, y de cada uno podés mirar por dónde anduvo, sus reportes y sus alertas.',
      consejo: demo
        ? 'Esta es una demo: los vehículos se mueven solos y lo que ves es simulado, para que veas cómo funciona con carros de verdad.'
        : null,
    },
    {
      etiqueta: 'Tus vehículos',
      titulo: 'La lista de la izquierda',
      texto:
        'Todos tus vehículos, con el color de su estado: en línea, sin reportar o detenido. Tocá uno y el mapa te lo muestra; el buscador de arriba sirve cuando son muchos.',
      objetivo: 'lista-vehiculos',
      // En el teléfono la lista no está a la izquierda: se abre con el botón de arriba. Se abre
      // de verdad para que se vea de qué se habla.
      tituloMovil: 'La lista de tus vehículos',
      textoMovil:
        'Todos tus vehículos, con el color de su estado: en línea, sin reportar o detenido. Tocá uno y el mapa te lo muestra.',
      consejoMovil: 'El botón de arriba a la izquierda cambia entre la lista y el mapa.',
      // La lista ocupa toda la pantalla: se resalta el primer vehículo, que es lo que se explica.
      objetivoMovil: [
        'css:[data-tour="lista-contenido"] .MuiListItemButton-root',
        'lista-contenido',
      ],
      alMostrar: ({ telefono }) => {
        ocultarTarjeta();
        mostrarLista(telefono);
      },
    },
    {
      etiqueta: 'La tarjeta',
      titulo: 'Qué dice cada dato',
      // Se abre la tarjeta de un vehículo de verdad y se explica encima de ella.
      alMostrar: () => mostrarTarjeta(),
      objetivo: 'tarjeta',
      texto: [
        'Al tocar un vehículo se abre su tarjeta: la franja de color dice si está en línea y a cuánto va. Tocá la franja para ver u ocultar el detalle:',
        '· Hora — cuándo mandó la última posición.',
        '· Velocidad — a cuánto iba en ese momento.',
        '· Encendido — si el motor estaba andando.',
        '· Energía — el voltaje de la batería del carro.',
        '· Bloqueado — si tiene puesto el corte de corriente.',
        '· Distancia total — lo que lleva recorrido.',
        sensores.includes('combustible') ? '· Combustible — el nivel del tanque.' : null,
        sensores.includes('temperatura') ? '· Temperatura — la del furgón o el contenedor.' : null,
      ]
        .filter(Boolean)
        .join('\n'),
      consejo: 'Tocá «Más detalles» para ver todo lo que manda el equipo.',
      // En el teléfono la tarjeta y la explicación comparten la pantalla: la tarjeta ya dice el
      // nombre de cada dato, así que alcanza con un párrafo corto que no la tape.
      textoMovil: [
        'La franja de color dice si está en línea y a cuánto va; tocala para ver u ocultar el detalle: cuándo mandó la última posición, si el motor está encendido, la batería del carro y lo que lleva recorrido',
        sensores.length ? `, además de ${sensores.join(' y ')}.` : '.',
      ].join(''),
      consejoMovil: null,
    },
    {
      etiqueta: 'Botones',
      titulo: 'Qué podés hacer con un vehículo',
      alMostrar: () => mostrarTarjeta(),
      objetivo: 'acciones-tarjeta',
      texto:
        'En la tarjeta: «Recorrido» para ver por dónde anduvo y «Más» para abrirlo en Google Maps o compartirlo. Si tenés corte de motor, arriba de esos botones ves si está bloqueado y lo podés cambiar; si tenés control de puertas, ahí las abrís o las cerrás.',
    },
    {
      etiqueta: 'Reportes',
      titulo: 'El historial y las gráficas',
      texto:
        'En Reportes está lo que pasó: viajes, paradas, eventos, un resumen por vehículo y la gráfica, donde se ve cómo cambió la velocidad, el combustible o la temperatura a lo largo del día.',
      alMostrar: () => ocultarTarjeta(),
      objetivo: 'menu-abajo-reportes',
    },
  ];
  if (conRutas || conTransporte) {
    pasos.push({
      etiqueta: 'Tus servicios',
      titulo: conRutas && conTransporte ? 'Rutas y Transporte' : conRutas ? 'Rutas' : 'Transporte',
      texto: [
        conRutas
          ? 'Rutas: armás la jornada de reparto, la mandás al conductor a su teléfono y ves si llegó a cada cliente.'
          : null,
        conTransporte
          ? 'Transporte: vigila que cada bus cumpla su recorrido fijo y deja que las familias o los pasajeros lo sigan con un enlace.'
          : null,
        'Cada uno tiene su propia introducción adentro.',
      ]
        .filter(Boolean)
        .join('\n'),
      objetivo: 'menu-abajo',
    });
  }
  return pasos;
}
