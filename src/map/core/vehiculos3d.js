// Íconos 3D del mapa: vehículos vistos desde arriba, con volumen y sombra, que giran hacia donde
// van (el mismo rumbo que dibuja la flecha del ícono clásico). El admin los activa por unidad con
// el atributo `icono3d` del device (admin: Servicios → Íconos, o al editar el vehículo).
//
// Cada dibujo ocupa una caja de 64×64 con el frente hacia arriba (rumbo 0 = norte). La carrocería
// va del color del estado (en línea, desconectado, desconocido), en tres tonos para dar volumen.
// Si el admin eligió un color para la unidad (atributo `icono3dColor`), la carrocería va de ese color
// y el estado pasa a un halo alrededor.

export const TAMANO_3D = 64;
// Se dibuja a 64 px para que quede nítido y en el mapa se muestra más chico, según el zoom:
// [zoom, escala]. A nivel de barrio (15) mide lo que el círculo del ícono clásico; alejado se achica
// para no tapar el mapa cuando hay muchas unidades, y muy de cerca crece un poco. Entre un punto y
// otro MapLibre interpola en la GPU: no rearma nada al hacer zoom.
export const ESCALAS_3D = [
  [10, 0.45],
  [15, 0.6],
  [18, 0.8],
];

// Colores de carrocería que se pueden elegir en el admin (api/src/services/iconosMapa.js: mismas claves).
const COLORES = {
  blanco: '#f2f4f5',
  negro: '#25282b',
  plata: '#b9c0c5',
  gris: '#6b7378',
  rojo: '#c62828',
  azul: '#1f5fbf',
  verde: '#2f7d3b',
  amarillo: '#f2c018',
  naranja: '#ee7a1a',
  cafe: '#75492c',
};

// El halo usa tonos más vivos que los del tema: tiene que distinguirse de una carrocería del mismo color.
const HALOS = { success: '#1fbf3a', error: '#ff2a2a', neutral: '#8c969c' };

// Aire alrededor del dibujo para que el halo no se corte. La caja crece, el vehículo mide lo mismo.
const MARGEN_HALO = 8;
export const TAMANO_3D_COLOR = TAMANO_3D + 2 * MARGEN_HALO;

// Categoría de Traccar → dibujo. Una categoría desconocida (o sin categoría) usa el genérico.
const DIBUJO = {
  car: 'car',
  offroad: 'car',
  pickup: 'pickup',
  van: 'van',
  truck: 'truck',
  bus: 'bus',
  trolleybus: 'bus',
  motorcycle: 'moto',
  scooter: 'moto',
  generator: 'gen',
  bicycle: 'bici',
  trailer: 'remolque',
  tractor: 'tractor',
  crane: 'grua',
  camper: 'camper',
  boat: 'lancha',
  ship: 'barco',
  plane: 'avion',
  helicopter: 'heli',
  train: 'tren',
  tram: 'tranvia',
  person: 'persona',
  animal: 'animal',
  default: 'generico',
};

// Lo que no se mueve queda derecho.
const NO_GIRA = new Set(['gen']);

export const dibujo3d = (category) => DIBUJO[category] ?? 'generico';
export const gira3d = (dibujo) => !NO_GIRA.has(dibujo);
export const esDibujo3d = (dibujo) => Object.hasOwn(PIEZAS, dibujo);
export const esColor3d = (color) => Object.hasOwn(COLORES, color);

const mezclar = (hex, con, t) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const m = Number.parseInt(con.slice(1), 16);
  const canal = (s) => Math.round(((n >> s) & 255) * (1 - t) + ((m >> s) & 255) * t);
  return `#${((canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).padStart(6, '0')}`;
};

const rueda = (x, y, h = 9) =>
  `<rect x="${x}" y="${y}" width="3.4" height="${h}" rx="1.4" fill="#151515"/>`;
const sombra = (x, y, w, h, r) =>
  `<rect x="${x + 1.5}" y="${y + 2.5}" width="${w}" height="${h}" rx="${r}" fill="#000" opacity=".38" filter="url(#sh)"/>`;
const borde = 'stroke="rgba(0,0,0,.45)" stroke-width=".6"';
const faros = (y, x1 = 20, x2 = 39, w = 5) =>
  `<rect x="${x1}" y="${y}" width="${w}" height="2.4" rx="1.2" fill="#fffbe6"/><rect x="${x2}" y="${y}" width="${w}" height="2.4" rx="1.2" fill="#fffbe6"/>`;
const espejos = (y, x1, x2) =>
  `<ellipse cx="${x1}" cy="${y}" rx="2.2" ry="1.5" fill="url(#bd)"/><ellipse cx="${x2}" cy="${y}" rx="2.2" ry="1.5" fill="url(#bd)"/>`;

// Silueta del avión (para su sombra): alas, cola y fuselaje.
const AVION =
  'M29 24 4 36V40L29 34ZM35 24 60 36V40L35 34ZM30 51 20 58V60L30 57ZM34 51 44 58V60L34 57ZM32 2C35 2 35.8 6 35.8 12V54Q35.8 61 32 62Q28.2 61 28.2 54V12C28.2 6 29 2 32 2Z';

const PIEZAS = {
  car: () => `${sombra(18, 4, 28, 56, 11)}${rueda(16.6, 13)}${rueda(44, 13)}${rueda(16.6, 42)}${rueda(44, 42)}${espejos(22, 16.8, 47.2)}
<path d="M32 4C40.5 4 45.3 6.5 45.8 13L46.2 50C46.2 57.5 41 60 32 60S17.8 57.5 17.8 50L18.2 13C18.7 6.5 23.5 4 32 4Z" fill="url(#bd)" ${borde}/>
<path d="M25 6.5Q32 5 39 6.5" stroke="rgba(255,255,255,.5)" stroke-width=".8" fill="none"/>
<path d="M27 9V18M37 9V18" stroke="rgba(0,0,0,.18)" stroke-width=".6"/>
<path d="M20.8 21Q32 16.5 43.2 21L41.6 29.5Q32 27.6 22.4 29.5Z" fill="url(#gl)"/>
<rect x="22.4" y="29.2" width="19.2" height="15.6" rx="3" fill="url(#rf)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<path d="M19.6 24 21.9 30V44.5L19.6 48ZM44.4 24 42.1 30V44.5L44.4 48Z" fill="url(#gl)"/>
<path d="M22.4 44.8Q32 46.6 41.6 44.8L42.8 51Q32 53.6 21.2 51Z" fill="url(#gl)"/>
${faros(5.2)}<rect x="20" y="57" width="5.5" height="1.8" rx=".9" fill="#ff2b2b"/><rect x="38.5" y="57" width="5.5" height="1.8" rx=".9" fill="#ff2b2b"/>
<path d="M24 31.5Q32 30 40 31.5" stroke="rgba(255,255,255,.55)" stroke-width="1" fill="none"/>`,

  pickup:
    () => `${sombra(17.5, 3, 29, 58, 8)}${rueda(16, 11)}${rueda(44.6, 11)}${rueda(16, 44)}${rueda(44.6, 44)}${espejos(20.5, 16, 48)}
<path d="M32 3C41 3 46 5 46.4 11.5V57.5Q46.4 61 42.5 61H21.5Q17.6 61 17.6 57.5V11.5C18 5 23 3 32 3Z" fill="url(#bd)" ${borde}/>
<path d="M27 7V15M37 7V15" stroke="rgba(0,0,0,.2)" stroke-width=".6"/>
<path d="M20.4 18.5Q32 14.5 43.6 18.5L42 26Q32 24.5 22 26Z" fill="url(#gl)"/>
<rect x="22" y="25.8" width="20" height="10" rx="2.4" fill="url(#rf)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<path d="M22 36Q32 37.5 42 36L42.4 38.6H21.6Z" fill="url(#gl)"/>
<rect x="20.2" y="40.5" width="23.6" height="18.2" rx="1.5" fill="#1e2326" stroke="rgba(255,255,255,.25)" stroke-width=".6"/>
<path d="M24 42V57M28 42V57M32 42V57M36 42V57M40 42V57" stroke="#2f363a" stroke-width="1"/>
${faros(4.2, 19.6, 39.4)}<rect x="18.6" y="59" width="4" height="1.6" fill="#ff2b2b"/><rect x="41.4" y="59" width="4" height="1.6" fill="#ff2b2b"/>`,

  van: () => `${sombra(17, 3, 30, 58, 7)}${rueda(15.6, 9)}${rueda(45, 9)}${rueda(15.6, 46)}${rueda(45, 46)}${espejos(15.5, 15.4, 48.6)}
<path d="M32 3C42 3 47 4.5 47 10V57.5Q47 61 43 61H21Q17 61 17 57.5V10C17 4.5 22 3 32 3Z" fill="url(#bd)" ${borde}/>
<path d="M19.6 12.5Q32 9 44.4 12.5L43 20Q32 18.5 21 20Z" fill="url(#gl)"/>
<rect x="21" y="21" width="22" height="36" rx="2.5" fill="url(#rf)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<path d="M23 27H41M23 33H41M23 39H41M23 45H41M23 51H41" stroke="rgba(0,0,0,.12)" stroke-width=".8"/>
${faros(3.8, 19.5, 39, 5.5)}<rect x="18" y="59" width="4" height="1.6" fill="#ff2b2b"/><rect x="42" y="59" width="4" height="1.6" fill="#ff2b2b"/>`,

  truck:
    () => `${sombra(16, 2, 32, 61, 4)}${rueda(14.6, 7, 8)}${rueda(46, 7, 8)}${rueda(14.6, 44, 7)}${rueda(46, 44, 7)}${rueda(14.6, 52, 7)}${rueda(46, 52, 7)}
<path d="M32 2C41 2 45.5 3 45.5 7V18.5H18.5V7C18.5 3 23 2 32 2Z" fill="url(#bd)" ${borde}/>
<path d="M20.5 7.5Q32 5 43.5 7.5L42.5 12.5Q32 11.3 21.5 12.5Z" fill="url(#gl)"/>
<rect x="21.5" y="13" width="21" height="5" rx="1" fill="url(#rf)"/>${espejos(11, 16.4, 47.6)}
<rect x="16.8" y="20" width="30.4" height="42" rx="1.6" fill="url(#wb)" ${borde}/>
<path d="M18.5 25H45.5M18.5 31H45.5M18.5 37H45.5M18.5 43H45.5M18.5 49H45.5M18.5 55H45.5" stroke="rgba(0,0,0,.13)" stroke-width=".8"/>
<rect x="16.8" y="20" width="30.4" height="3.2" fill="url(#bd)"/>
<rect x="20.5" y="2.6" width="4.5" height="1.8" rx=".9" fill="#fffbe6"/><rect x="39" y="2.6" width="4.5" height="1.8" rx=".9" fill="#fffbe6"/>`,

  bus: () => `${sombra(18, 1.5, 28, 61, 5)}${rueda(16.6, 9, 8)}${rueda(44, 9, 8)}${rueda(16.6, 47, 8)}${rueda(44, 47, 8)}
<rect x="18" y="1.5" width="28" height="61" rx="5" fill="url(#bd)" ${borde}/>
<path d="M20 4.5Q32 2.8 44 4.5L43.2 9.5H20.8Z" fill="url(#gl)"/>
<path d="M19.2 12V58M44.8 12V58" stroke="url(#gl)" stroke-width="2.2"/>
<rect x="22" y="12" width="20" height="48" rx="2" fill="url(#rf)" stroke="rgba(0,0,0,.22)" stroke-width=".5"/>
<rect x="25" y="20" width="14" height="11" rx="1.5" fill="#dfe3e5" stroke="rgba(0,0,0,.3)" stroke-width=".5"/>
<path d="M27 23H37M27 25.5H37M27 28H37" stroke="#9aa1a5" stroke-width=".7"/>
<rect x="27" y="40" width="10" height="7" rx="1" fill="url(#gl)" opacity=".85"/><rect x="27" y="51" width="10" height="5" rx="1" fill="url(#gl)" opacity=".85"/>
<rect x="20.5" y="2.3" width="4" height="1.6" rx=".8" fill="#fffbe6"/><rect x="39.5" y="2.3" width="4" height="1.6" rx=".8" fill="#fffbe6"/>`,

  moto: () => `<ellipse cx="33.5" cy="35" rx="9" ry="26" fill="#000" opacity=".33" filter="url(#sh)"/>
<rect x="29.6" y="4" width="4.8" height="15" rx="2.4" fill="#151515"/><rect x="29.4" y="45" width="5.2" height="17" rx="2.6" fill="#151515"/>
<path d="M18 20.5H46" stroke="#2a2a2a" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="18.5" cy="20.5" r="1.8" fill="#444"/><circle cx="45.5" cy="20.5" r="1.8" fill="#444"/>
<path d="M32 14C37 14 39 18 39 24L38 40Q37 47 32 47T26 40L25 24C25 18 27 14 32 14Z" fill="url(#bd)" ${borde}/>
<ellipse cx="32" cy="27" rx="4" ry="6" fill="url(#rf)" stroke="rgba(0,0,0,.2)" stroke-width=".4"/>
<path d="M26 32Q22 38 24 42M38 32Q42 38 40 42" stroke="#2b3238" stroke-width="3.4" stroke-linecap="round" fill="none"/>
<ellipse cx="32" cy="40" rx="6.5" ry="5.5" fill="#2b3238"/>
<circle cx="32" cy="34.5" r="5" fill="url(#wb)" stroke="rgba(0,0,0,.4)" stroke-width=".6"/>
<path d="M28.6 32.5Q32 30.6 35.4 32.5" stroke="#1c2a36" stroke-width="1.6" fill="none"/>
<rect x="30.3" y="12" width="3.4" height="2" rx="1" fill="#fffbe6"/>`,

  gen: (t) => `<ellipse cx="33" cy="55" rx="23" ry="5" fill="#000" opacity=".3" filter="url(#sh)"/>
<path d="M10 22 32 12 54 22 54 46 32 57 10 46Z" fill="#2a2f33"/>
<path d="M12 24 32 15 52 24 32 33Z" fill="url(#rf)" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
<path d="M12 24V44L32 54V33Z" fill="url(#bd)" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
<path d="M52 24V44L32 54V33Z" fill="${t.d}" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
<path d="M15 29V41M18.5 30.6V42.6M22 32.2V44.2" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>
<path d="M37 33.8 47 29V41L37 46Z" fill="#e8ecee" stroke="rgba(0,0,0,.35)" stroke-width=".5"/>
<path d="M43 31.2 39.2 38H41.6L40.4 43.6 44.8 36.4H42.2Z" fill="#f4b400"/>
<path d="M22 19.5 32 15 42 19.5" stroke="#1d2226" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<path d="M10 46 32 57 54 46" stroke="#1d2226" stroke-width="2" fill="none"/>`,
  bici: (t) => `<ellipse cx="33" cy="34" rx="8" ry="27" fill="#000" opacity=".3" filter="url(#sh)"/>
<rect x="30.6" y="3" width="2.8" height="17" rx="1.4" fill="#151515"/><rect x="30.6" y="44" width="2.8" height="17" rx="1.4" fill="#151515"/>
<path d="M32 18V46" stroke="${t.b}" stroke-width="3"/>
<path d="M21 17H43" stroke="#2a2a2a" stroke-width="2.2" stroke-linecap="round"/>
<ellipse cx="32" cy="43" rx="4" ry="5" fill="#2b3238"/>
<path d="M25 33Q23 24 22 17.5M39 33Q41 24 42 17.5" stroke="${t.d}" stroke-width="3" stroke-linecap="round" fill="none"/>
<ellipse cx="32" cy="35" rx="9.5" ry="5.5" fill="url(#bd)" ${borde}/>
<circle cx="32" cy="31" r="4.6" fill="url(#wb)" stroke="rgba(0,0,0,.4)" stroke-width=".6"/>
<path d="M29.5 29.5Q32 28 34.5 29.5" stroke="#1c2a36" stroke-width="1.2" fill="none"/>`,

  remolque: () => `${sombra(17, 6, 30, 56, 3)}
<path d="M32 3L22 15M32 3L42 15" stroke="#2a2f33" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="3.5" r="2" fill="#555"/>
${rueda(14.6, 38, 8)}${rueda(46, 38, 8)}${rueda(14.6, 48, 8)}${rueda(46, 48, 8)}
<rect x="16.5" y="14" width="31" height="48" rx="2" fill="url(#bd)" ${borde}/>
<rect x="19.5" y="17" width="25" height="42" rx="1.5" fill="url(#rf)" stroke="rgba(0,0,0,.2)" stroke-width=".5"/>
<path d="M19.5 24H44.5M19.5 31H44.5M19.5 38H44.5M19.5 45H44.5M19.5 52H44.5" stroke="rgba(0,0,0,.14)" stroke-width=".8"/>
<rect x="18" y="60.5" width="4" height="1.5" fill="#ff2b2b"/><rect x="42" y="60.5" width="4" height="1.5" fill="#ff2b2b"/>`,

  tractor: () => `${sombra(12, 4, 40, 56, 6)}
<rect x="9.5" y="36" width="10" height="23" rx="3" fill="#151515"/><rect x="44.5" y="36" width="10" height="23" rx="3" fill="#151515"/>
<path d="M10.5 48H18.5M10.5 51.5H18.5M10.5 55H18.5M45.5 48H53.5M45.5 51.5H53.5M45.5 55H53.5" stroke="#3a3a3a" stroke-width="1.2"/>
<rect x="17" y="7" width="5" height="11" rx="2" fill="#151515"/><rect x="42" y="7" width="5" height="11" rx="2" fill="#151515"/>
<path d="M19.5 12.5H44.5" stroke="#2a2a2a" stroke-width="2"/>
<path d="M26 4H38Q40 4 40 6V32H24V6Q24 4 26 4Z" fill="url(#bd)" ${borde}/>
<path d="M28 7V27M32 7V27M36 7V27" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
<rect x="34.5" y="21" width="2.6" height="5" rx="1" fill="#2a2a2a"/>
<rect x="9" y="34" width="11" height="12" rx="3" fill="url(#bd)" ${borde}/><rect x="44" y="34" width="11" height="12" rx="3" fill="url(#bd)" ${borde}/>
<rect x="21" y="30" width="22" height="24" rx="3" fill="#1e2a33" ${borde}/>
<rect x="22.5" y="31.5" width="19" height="21" rx="2" fill="url(#rf)"/>
<path d="M22.5 31.5H41.5L40 34.5H24Z" fill="url(#gl)"/>
<rect x="26" y="4.6" width="3" height="1.6" rx=".8" fill="#fffbe6"/><rect x="35" y="4.6" width="3" height="1.6" rx=".8" fill="#fffbe6"/>`,

  grua: () => `${sombra(17, 2, 30, 61, 4)}
<path d="M11 12H53M11 52H53" stroke="#3a3f44" stroke-width="2.4"/>
<rect x="8.5" y="9.5" width="5" height="5" rx="1" fill="#5b6268"/><rect x="50.5" y="9.5" width="5" height="5" rx="1" fill="#5b6268"/>
<rect x="8.5" y="49.5" width="5" height="5" rx="1" fill="#5b6268"/><rect x="50.5" y="49.5" width="5" height="5" rx="1" fill="#5b6268"/>
${rueda(15.6, 17, 7)}${rueda(45, 17, 7)}${rueda(15.6, 28, 7)}${rueda(45, 28, 7)}${rueda(15.6, 39, 7)}${rueda(45, 39, 7)}
<rect x="18" y="4" width="28" height="56" rx="2.5" fill="#3a4147" ${borde}/>
<rect x="19.5" y="2" width="12" height="11" rx="2.5" fill="url(#bd)" ${borde}/><path d="M20.5 4H30.5L29.8 7H21.2Z" fill="url(#gl)"/>
<rect x="21" y="33" width="22" height="22" rx="3" fill="url(#bd)" ${borde}/>
<rect x="22" y="54" width="20" height="7" rx="1.5" fill="url(#rf)" ${borde}/>
<rect x="34.5" y="35.5" width="6.5" height="8" rx="1.5" fill="url(#gl)"/>
<rect x="27" y="6" width="9" height="38" rx="1" fill="#f2c200" ${borde}/>
<path d="M27 7 36 12 27 17 36 22 27 27 36 32 27 37 36 42" stroke="rgba(0,0,0,.45)" stroke-width=".8" fill="none"/>
<rect x="29.5" y="3.5" width="4" height="4" rx=".8" fill="#222"/>`,

  camper: (
    t,
  ) => `${sombra(17, 2, 30, 60, 6)}${rueda(15.6, 10)}${rueda(45, 10)}${rueda(15.6, 46)}${rueda(45, 46)}${espejos(16, 15.4, 48.6)}
<path d="M32 2C42 2 47 3.5 47 9V58Q47 62 43 62H21Q17 62 17 58V9C17 3.5 22 2 32 2Z" fill="url(#wb)" ${borde}/>
<path d="M32 2C42 2 47 3.5 47 9V20H17V9C17 3.5 22 2 32 2Z" fill="url(#bd)"/>
<path d="M19.6 11.5Q32 8 44.4 11.5L43 19Q32 17.5 21 19Z" fill="url(#gl)"/>
<rect x="17.4" y="20" width="3" height="40" fill="${t.b}"/><rect x="43.6" y="20" width="3" height="40" fill="${t.b}"/>
<rect x="26" y="25" width="12" height="9" rx="1.5" fill="#dfe3e5" stroke="rgba(0,0,0,.3)" stroke-width=".5"/>
<path d="M28 27.5H36M28 29.5H36M28 31.5H36" stroke="#9aa1a5" stroke-width=".6"/>
<rect x="27" y="39" width="10" height="8" rx="1.5" fill="url(#gl)" opacity=".85"/>
<rect x="22.5" y="51" width="19" height="6" rx="1" fill="#1d2e4a" stroke="#8fa3b0" stroke-width=".4"/>
${faros(3, 19.5, 39, 5.5)}<rect x="18" y="60" width="4" height="1.6" fill="#ff2b2b"/><rect x="42" y="60" width="4" height="1.6" fill="#ff2b2b"/>`,

  lancha:
    () => `<path d="M33.5 6C42.5 16 46.5 27 46.5 40V58Q46.5 63 41.5 63H25.5Q20.5 63 20.5 58V40C20.5 27 24.5 16 33.5 6Z" fill="#000" opacity=".3" filter="url(#sh)"/>
<path d="M21 63Q32 58.5 43 63" stroke="rgba(255,255,255,.75)" stroke-width="1.6" fill="none"/>
<path d="M32 3C41 13 45 24 45 37V55Q45 60 40 60H24Q19 60 19 55V37C19 24 23 13 32 3Z" fill="url(#bd)" ${borde}/>
<path d="M32 9C38.5 17 41.5 26 41.5 37V54Q41.5 57 38.5 57H25.5Q22.5 57 22.5 54V37C22.5 26 25.5 17 32 9Z" fill="url(#wb)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<path d="M32 10V22" stroke="rgba(0,0,0,.2)" stroke-width=".6"/>
<path d="M24.5 30Q32 25.5 39.5 30L38.5 34Q32 31 25.5 34Z" fill="url(#gl)"/>
<rect x="28" y="35" width="8" height="6" rx="1.5" fill="url(#bd)"/>
<rect x="24.5" y="45" width="15" height="6" rx="2" fill="#2b3238"/>
<rect x="28.5" y="59" width="7" height="4.5" rx="1.2" fill="#1f2326"/>`,

  barco:
    () => `<path d="M33.5 3C41.5 10 47.5 19 47.5 30V60Q47.5 64 43 64H24Q19.5 64 19.5 60V30C19.5 19 25.5 10 33.5 3Z" fill="#000" opacity=".3" filter="url(#sh)"/>
<path d="M32 1C40 8 46 17 46 28V58Q46 63 41 63H23Q18 63 18 58V28C18 17 24 8 32 1Z" fill="url(#bd)" ${borde}/>
<path d="M32 5C38 11 42.5 19 42.5 28V57Q42.5 60 39.5 60H24.5Q21.5 60 21.5 57V28C21.5 19 26 11 32 5Z" fill="#5b6268"/>
<rect x="23" y="17" width="8.5" height="5" rx=".6" fill="url(#rf)"/><rect x="32.5" y="17" width="8.5" height="5" rx=".6" fill="#dfe3e5"/>
<rect x="23" y="23" width="8.5" height="5" rx=".6" fill="#8a949b"/><rect x="32.5" y="23" width="8.5" height="5" rx=".6" fill="url(#rf)"/>
<rect x="23" y="29" width="8.5" height="5" rx=".6" fill="#dfe3e5"/><rect x="32.5" y="29" width="8.5" height="5" rx=".6" fill="#8a949b"/>
<rect x="23" y="35" width="8.5" height="5" rx=".6" fill="url(#rf)"/><rect x="32.5" y="35" width="8.5" height="5" rx=".6" fill="#dfe3e5"/>
<rect x="23" y="41" width="8.5" height="5" rx=".6" fill="#8a949b"/><rect x="32.5" y="41" width="8.5" height="5" rx=".6" fill="url(#rf)"/>
<rect x="23" y="49" width="18" height="8" rx="1.5" fill="url(#wb)" stroke="rgba(0,0,0,.35)" stroke-width=".5"/>
<rect x="24.5" y="49.8" width="15" height="2.2" rx=".8" fill="url(#gl)"/>
<rect x="29.5" y="57.5" width="5" height="3" rx="1" fill="#1f2326"/>`,

  avion: (
    t,
  ) => `<g transform="translate(2 3)" opacity=".3" filter="url(#sh)"><path d="${AVION}" fill="#000"/></g>
<path d="M29 24 4 36V40L29 34ZM35 24 60 36V40L35 34Z" fill="url(#bd)" ${borde}/>
<rect x="13.5" y="30" width="4" height="7" rx="1.8" fill="#9aa3a8" stroke="rgba(0,0,0,.4)" stroke-width=".5"/><rect x="46.5" y="30" width="4" height="7" rx="1.8" fill="#9aa3a8" stroke="rgba(0,0,0,.4)" stroke-width=".5"/>
<path d="M30 51 20 58V60L30 57ZM34 51 44 58V60L34 57Z" fill="url(#bd)" ${borde}/>
<path d="M32 2C35 2 35.8 6 35.8 12V54Q35.8 61 32 62Q28.2 61 28.2 54V12C28.2 6 29 2 32 2Z" fill="url(#wb)" ${borde}/>
<path d="M29.6 7Q32 5 34.4 7L34 9.5H30Z" fill="url(#gl)"/>
<path d="M32 50V60.5" stroke="${t.b}" stroke-width="1.4"/>`,

  heli: () => `<ellipse cx="34" cy="30" rx="10" ry="16" fill="#000" opacity=".3" filter="url(#sh)"/>
<path d="M20.5 16V44M43.5 16V44" stroke="#2a2a2a" stroke-width="1.8" stroke-linecap="round"/>
<path d="M20.5 22H24M20.5 38H24M43.5 22H40M43.5 38H40" stroke="#2a2a2a" stroke-width="1.4"/>
<rect x="30.6" y="38" width="2.8" height="22" rx="1.2" fill="url(#bd)" ${borde}/>
<path d="M30 55H34L33.5 61H30.5Z" fill="url(#bd)" ${borde}/><path d="M27.5 58.5H36.5" stroke="#222" stroke-width="1.4"/>
<path d="M32 10C38.5 10 41.5 16 41.5 24V32Q41.5 41 32 42Q22.5 41 22.5 32V24C22.5 16 25.5 10 32 10Z" fill="url(#bd)" ${borde}/>
<path d="M32 11.5C37 11.5 39.5 15.5 39.5 21Q32 18.5 24.5 21C24.5 15.5 27 11.5 32 11.5Z" fill="url(#gl)"/>
<rect x="28.5" y="26" width="7" height="12" rx="2.5" fill="url(#rf)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<circle cx="32" cy="32" r="24" fill="rgba(30,34,38,.06)" stroke="rgba(30,34,38,.15)" stroke-width=".8"/>
<path d="M15 15 49 49M49 15 15 49" stroke="#1d2226" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
<circle cx="32" cy="32" r="2.6" fill="#555" stroke="#222" stroke-width=".6"/>`,

  tren: () => `${sombra(19, 1, 26, 62, 5)}
<path d="M32 1C40 1 45 3 45 9V60Q45 63 42 63H22Q19 63 19 60V9C19 3 24 1 32 1Z" fill="url(#bd)" ${borde}/>
<path d="M21.5 6Q32 2.5 42.5 6L41.5 11.5Q32 9.5 22.5 11.5Z" fill="url(#gl)"/>
<rect x="22" y="14" width="20" height="46" rx="2" fill="url(#rf)" stroke="rgba(0,0,0,.22)" stroke-width=".5"/>
<circle cx="32" cy="21" r="4.2" fill="#2b3238" stroke="#aaa" stroke-width=".5"/><path d="M28 21H36M32 17V25" stroke="#666" stroke-width=".8"/>
<circle cx="32" cy="52" r="4.2" fill="#2b3238" stroke="#aaa" stroke-width=".5"/><path d="M28 52H36M32 48V56" stroke="#666" stroke-width=".8"/>
<path d="M24.5 30H39.5M24.5 33H39.5M24.5 36H39.5M24.5 39H39.5M24.5 42H39.5" stroke="rgba(0,0,0,.22)" stroke-width="1"/>
<path d="M19.8 14V60M44.2 14V60" stroke="#f4d03f" stroke-width="1.2"/>
${faros(2.4, 23, 37, 4)}`,

  tranvia: () => `${sombra(20, 1, 24, 62, 8)}
<rect x="20" y="1" width="24" height="62" rx="8" fill="url(#bd)" ${borde}/>
<path d="M22.5 6Q32 1.5 41.5 6L40.8 10H23.2Z" fill="url(#gl)"/><path d="M22.5 58Q32 62.5 41.5 58L40.8 54H23.2Z" fill="url(#gl)"/>
<path d="M20.8 12V52M43.2 12V52" stroke="url(#gl)" stroke-width="1.6"/>
<rect x="23" y="12" width="18" height="40" rx="2" fill="url(#wb)" stroke="rgba(0,0,0,.25)" stroke-width=".5"/>
<path d="M20 32H44" stroke="#2b3238" stroke-width="2"/>
<path d="M26 21 32 16 38 21 32 26Z" fill="none" stroke="#2b3238" stroke-width="1.2"/><path d="M24 16H40" stroke="#2b3238" stroke-width="1.6" stroke-linecap="round"/>
<rect x="27" y="38" width="10" height="9" rx="1.5" fill="#cfd4d7" stroke="rgba(0,0,0,.3)" stroke-width=".5"/>
${faros(2.4, 23.5, 36.5, 4)}`,

  persona:
    () => `<ellipse cx="33.5" cy="35" rx="14" ry="11" fill="#000" opacity=".28" filter="url(#sh)"/>
<ellipse cx="27.5" cy="20" rx="3" ry="4.5" fill="#2b2f33"/><ellipse cx="36.5" cy="45" rx="3" ry="4.5" fill="#2b2f33"/>
<ellipse cx="18.5" cy="37" rx="3.2" ry="6" fill="url(#bd)" ${borde} transform="rotate(12 18.5 37)"/>
<ellipse cx="45.5" cy="29" rx="3.2" ry="6" fill="url(#bd)" ${borde} transform="rotate(-12 45.5 29)"/>
<ellipse cx="32" cy="33" rx="13" ry="7.5" fill="url(#bd)" ${borde}/>
<circle cx="32" cy="32" r="6.5" fill="#3b2a20" stroke="rgba(0,0,0,.4)" stroke-width=".6"/>
<path d="M28.5 29Q32 26.5 35.5 29" stroke="rgba(255,255,255,.25)" stroke-width="1" fill="none"/>
<ellipse cx="32" cy="25.6" rx="1.7" ry="1.2" fill="#e0b48f"/>`,

  animal: (
    t,
  ) => `<ellipse cx="33.5" cy="35" rx="12" ry="25" fill="#000" opacity=".28" filter="url(#sh)"/>
<ellipse cx="24" cy="24" rx="3" ry="4" fill="${t.d}"/><ellipse cx="40" cy="24" rx="3" ry="4" fill="${t.d}"/>
<ellipse cx="24" cy="47" rx="3" ry="4" fill="${t.d}"/><ellipse cx="40" cy="47" rx="3" ry="4" fill="${t.d}"/>
<path d="M32 51Q29.5 57 34 62" stroke="${t.d}" stroke-width="3" stroke-linecap="round" fill="none"/>
<ellipse cx="32" cy="36" rx="9.5" ry="17" fill="url(#bd)" ${borde}/>
<ellipse cx="32" cy="35" rx="4" ry="11" fill="url(#rf)" opacity=".6"/>
<ellipse cx="24.8" cy="16" rx="2.6" ry="4.5" fill="${t.d}" transform="rotate(-15 24.8 16)"/>
<ellipse cx="39.2" cy="16" rx="2.6" ry="4.5" fill="${t.d}" transform="rotate(15 39.2 16)"/>
<ellipse cx="32" cy="15" rx="7" ry="7.5" fill="url(#bd)" ${borde}/>
<ellipse cx="32" cy="8.5" rx="3.6" ry="3.2" fill="url(#rf)" ${borde}/><ellipse cx="32" cy="6.4" rx="1.6" ry="1.1" fill="#1a1a1a"/>
<circle cx="29" cy="12.5" r=".9" fill="#111"/><circle cx="35" cy="12.5" r=".9" fill="#111"/>`,

  generico: (t) => `<circle cx="33.5" cy="34.5" r="21" fill="#000" opacity=".3" filter="url(#sh)"/>
<circle cx="32" cy="32" r="21" fill="url(#wb)" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
<circle cx="32" cy="32" r="17" fill="none" stroke="${t.b}" stroke-width="2" opacity=".35"/>
<path d="M32 13 44 45 32 38.5 20 45Z" fill="url(#bd)" ${borde}/>
<path d="M32 13V38.5L20 45Z" fill="rgba(255,255,255,.22)"/>`,
};

/** El SVG completo de un dibujo en el color de un estado (p. ej. '#2e7d32'). */
export function svg3d(dibujo, color) {
  const t = { b: color, l: mezclar(color, '#ffffff', 0.5), d: mezclar(color, '#000000', 0.45) };
  const defs = `<defs>
<linearGradient id="bd" x1="0" x2="1"><stop offset="0" stop-color="${t.d}"/><stop offset=".22" stop-color="${t.b}"/><stop offset=".5" stop-color="${t.l}"/><stop offset=".78" stop-color="${t.b}"/><stop offset="1" stop-color="${t.d}"/></linearGradient>
<linearGradient id="rf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${t.l}"/><stop offset="1" stop-color="${t.b}"/></linearGradient>
<linearGradient id="gl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8fb3c9"/><stop offset=".45" stop-color="#25394a"/><stop offset="1" stop-color="#101a24"/></linearGradient>
<linearGradient id="wb" x1="0" x2="1"><stop offset="0" stop-color="#b8bdc0"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#b8bdc0"/></linearGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
</defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TAMANO_3D}" height="${TAMANO_3D}" viewBox="0 0 64 64">${defs}${PIEZAS[dibujo](t)}</svg>`;
}

/**
 * El dibujo con el color elegido para la unidad. `estado`: 'success', 'error' o 'neutral' → halo de
 * ese color; null → sin halo (pantallas que no muestran el estado, como la reproducción de ruta).
 */
export function svg3dColor(dibujo, color, estado) {
  const caja = `${-MARGEN_HALO} ${-MARGEN_HALO} ${TAMANO_3D_COLOR} ${TAMANO_3D_COLOR}`;
  const svg = svg3d(dibujo, COLORES[color]).replace(
    /width="\d+" height="\d+" viewBox="0 0 64 64"/,
    `width="${TAMANO_3D_COLOR}" height="${TAMANO_3D_COLOR}" viewBox="${caja}"`,
  );
  if (!estado) return svg;
  // Silueta del vehículo (la curva del alfa descarta su sombra), ensanchada: un borde nítido y otro difuso.
  const halo = `<filter id="halo" filterUnits="userSpaceOnUse" x="${-MARGEN_HALO}" y="${-MARGEN_HALO}" width="${TAMANO_3D_COLOR}" height="${TAMANO_3D_COLOR}" color-interpolation-filters="sRGB">
<feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="4" intercept="-1.9"/></feComponentTransfer>
<feMorphology in="a" operator="dilate" radius="2.4" result="g"/>
<feGaussianBlur in="g" stdDeviation=".7" result="n"/><feGaussianBlur in="g" stdDeviation="2.4" result="s"/>
<feFlood flood-color="${HALOS[estado] ?? HALOS.neutral}" result="c"/>
<feComposite in="c" in2="n" operator="in" result="cn"/><feComposite in="c" in2="s" operator="in" result="cs"/>
<feMerge><feMergeNode in="cs"/><feMergeNode in="cn"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  return svg
    .replace('</defs>', `${halo}</defs><g filter="url(#halo)">`)
    .replace('</svg>', '</g></svg>');
}
