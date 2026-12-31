// La hoja de los PDF de los informes: logo arriba, pie de TelConHN y lo básico para escribir y dibujar.
//
// Se dibuja directo con el motor que usa @react-pdf por dentro. Con sus componentes, un informe de 200
// filas tardaba más de 10 segundos y uno de 3000 no terminaba; así sale en un par. Los documentos cortos
// (los enlaces compartidos) siguen con PdfHeaderFooter.jsx: si cambia el pie, hay que cambiar los dos.
import { limpio } from './texto';

export const NEGRO = '#000000';
export const OSCURO = '#333333';
export const AMARILLO = '#FFC800';
export const GRIS = '#666666';
export const CLARO = '#F2F2F2';
export const LINEA = '#D9D9D9';
export const BLANCO = '#FFFFFF';
export const ROJO = '#C00000';

export const MARGEN = 36;
const ALTO_PIE = 37;
const INTERLINEA = 1.22;

const TELEFONO =
  'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z';
const CORREO =
  'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z';
const MUNDO =
  'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.91-4.33-3.56zm2.95-8H5.08c.96-1.65 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z';

const CONTACTO = [
  { dibujo: (doc) => doc.path(TELEFONO).fill(BLANCO), texto: '9316-0446' },
  { dibujo: (doc) => doc.path(CORREO).fill(BLANCO, 'even-odd'), texto: 'info@telconhn.com' },
  {
    dibujo: (doc) => {
      doc.roundedRect(1, 1, 22, 22, 4).fill(BLANCO);
      doc.circle(7, 8, 1.8).fill(OSCURO);
      doc.lineWidth(2.5).lineCap('round');
      doc.path('M7 12v6M12 12v6M12 15c0-3 7.5-3 7.5 0v3').stroke(OSCURO);
    },
    texto: '@TelConHN',
  },
  { dibujo: (doc) => doc.path(MUNDO).fill(BLANCO), texto: 'www.telconhn.com' },
];

const componentes = (color) =>
  [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

// Los signos que en la letra de los PDF no están en el mismo lugar que en Unicode.
const LUGAR = {
  '€': 0x80,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
};
const codificar = (texto) =>
  [...texto]
    .map((letra) => {
      const codigo = LUGAR[letra] ?? letra.charCodeAt(0);
      return codigo > 126 || '()\\'.includes(letra)
        ? `\\${codigo.toString(8).padStart(3, '0')}`
        : letra;
    })
    .join('');

/**
 * `logo` es el PNG (ArrayBuffer o Buffer). Las medidas van en puntos y `y` es siempre el borde de arriba.
 * Lo que se escribe pasa por `limpio`: hay que medir y cortar con las funciones de aquí.
 */
export const crearLienzo = (PDFDocument, logo, titulo) => {
  const doc = new PDFDocument({
    autoFirstPage: false,
    bufferPages: true,
    info: { Title: limpio(titulo), Author: 'TelConHN' },
  });
  const partes = [];
  doc.on('data', (parte) => partes.push(parte));
  const terminado = new Promise((listo) => {
    doc.on('end', listo);
  });
  const imagen = doc.openImage(logo);

  // Medir es lo que más tarda: el ancho de cada letra se pregunta una sola vez.
  const anchos = { normal: new Map(), negrita: new Map() };
  const anchoLetra = (letra, negrita) => {
    const medidos = anchos[negrita ? 'negrita' : 'normal'];
    if (!medidos.has(letra)) {
      doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(1000);
      medidos.set(letra, doc.widthOfString(letra));
    }
    return medidos.get(letra);
  };
  const medir = (texto, tamano, negrita = false) => {
    let total = 0;
    for (const letra of texto) total += anchoLetra(letra, negrita);
    return (total * tamano) / 1000;
  };

  // Una palabra que no cabe (un correo, un enlace) se corta sin inventarle un guion.
  const partirPalabra = (palabra, tamano, negrita, ancho) => {
    const trozos = [];
    let actual = '';
    for (const letra of palabra) {
      if (actual && medir(actual + letra, tamano, negrita) > ancho) {
        const signo = actual.search(/[@._/-][^@._/-]*$/) + 1;
        const corte = signo > actual.length / 3 ? signo : actual.length;
        trozos.push(actual.slice(0, corte));
        actual = actual.slice(corte);
      }
      actual += letra;
    }
    return [...trozos, actual];
  };

  /** Reparte un texto en renglones. `sangria` es lo que ya está ocupado en el primero. */
  const cortar = (contenido, tamano, ancho, { negrita = false, sangria = 0 } = {}) => {
    const renglones = [];
    limpio(contenido)
      .split('\n')
      .forEach((parrafo) => {
        let actual = '';
        const cabe = (texto) =>
          medir(texto, tamano, negrita) <= ancho - (renglones.length ? 0 : sangria) + 0.01;
        parrafo.split(/ +/).forEach((palabra) => {
          const junto = actual ? `${actual} ${palabra}` : palabra;
          if (cabe(junto)) {
            actual = junto;
            return;
          }
          if (actual || (!renglones.length && sangria)) renglones.push(actual);
          const trozos = partirPalabra(palabra, tamano, negrita, ancho);
          actual = trozos.pop();
          renglones.push(...trozos);
        });
        renglones.push(actual);
      });
    return renglones;
  };

  /** Un renglón ya cortado. `ancho` y `lado` lo acomodan dentro de su caja. */
  const renglon = (texto, x, y, opciones) => {
    if (!texto) return;
    const { tamano, negrita = false, color = NEGRO, ancho = 0, lado = 'left' } = opciones;
    const libre = lado === 'left' ? 0 : ancho - medir(texto, tamano, negrita);
    const desde = x + (lado === 'center' ? libre / 2 : libre);
    doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica');
    const letra = doc._font;
    doc.page.fonts[letra.id] ??= letra.ref();
    const base = y + tamano * 0.93;
    doc.addContent(
      `BT ${componentes(color)} rg /${letra.id} ${tamano.toFixed(2)} Tf ` +
        `1 0 0 -1 ${desde.toFixed(2)} ${base.toFixed(2)} Tm (${codificar(texto)}) Tj ET`,
    );
  };
  const renglones = (lista, x, y, opciones) => {
    const alto = opciones.tamano * INTERLINEA;
    lista.forEach((texto, i) => renglon(texto, x, y + i * alto, opciones));
    return y + lista.length * alto;
  };
  const caja = (x, y, ancho, alto, color) => doc.rect(x, y, ancho, alto).fill(color);

  /** Empieza una hoja con su logo; devuelve por dónde se puede escribir. */
  const nuevaHoja = ({ tamano = 'LETTER', horizontal = false } = {}) => {
    doc.addPage({ size: tamano, layout: horizontal ? 'landscape' : 'portrait', margin: 0 });
    const { width, height } = doc.page;
    const util = width - 2 * MARGEN;
    doc.image(imagen, MARGEN, 17, { width: 168, height: 58 });
    const derecha = { ancho: util, lado: 'right' };
    renglon('TELEMETRÍA Y CONTROLES DE HONDURAS', MARGEN, 37, {
      ...derecha,
      tamano: 9,
      negrita: true,
    });
    renglon('S. de R.L. de C.V.', MARGEN, 49, { ...derecha, tamano: 7.5, color: '#444444' });
    caja(MARGEN, 79, util, 2, NEGRO);
    return { x: MARGEN, y: 95, util, fondo: height - ALTO_PIE - 12 };
  };

  const ponerPie = (numero, total) => {
    const { width, height } = doc.page;
    caja(0, height - ALTO_PIE, width, ALTO_PIE, OSCURO);
    caja(0, height - ALTO_PIE, width, 3, AMARILLO);
    const alto = 13;
    const espacio = 12;
    const tamanos = CONTACTO.map(({ texto }) => alto + 5 + medir(texto, 8));
    const medio = height - (ALTO_PIE - 3) / 2;
    const ocupado = tamanos.reduce((a, b) => a + b, 0) + espacio * 2 * (CONTACTO.length - 1);
    let x = (width - ocupado) / 2;
    CONTACTO.forEach(({ dibujo, texto }, i) => {
      if (i) {
        caja(x - espacio, medio - 7, 0.6, 14, GRIS);
      }
      doc.save();
      doc.translate(x, medio - alto / 2).scale(alto / 24);
      dibujo(doc);
      doc.restore();
      renglon(texto, x + alto + 5, medio - 4.6, { tamano: 8, color: '#EEEEEE' });
      x += tamanos[i] + espacio * 2;
    });
    renglon(`Pag. ${numero}/${total}`, 0, medio - 4.3, {
      tamano: 7.5,
      negrita: true,
      color: '#EEEEEE',
      ancho: width - 14,
      lado: 'right',
    });
  };

  /** Pone los pies y devuelve el archivo. */
  const terminar = async () => {
    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i += 1) {
      doc.switchToPage(i);
      ponerPie(i + 1, count);
    }
    doc.end();
    await terminado;
    return new Blob(partes, { type: 'application/pdf' });
  };

  const enlazar = (x, y, ancho, alto, destino) => doc.link(x, y, ancho, alto, destino);
  return { doc, medir, cortar, renglon, renglones, caja, enlazar, nuevaHoja, terminar };
};

export const altoTexto = (renglones, tamano) => renglones * tamano * INTERLINEA;

/** Título, periodo y contexto; devuelve hasta dónde llegó. */
export const ponerPortada = (lienzo, hoja, { titulo, periodo, contexto = [] }) => {
  const centro = { ancho: hoja.util, lado: 'center' };
  let y = lienzo.renglones(
    lienzo.cortar(titulo.toUpperCase(), 14, hoja.util, { negrita: true }),
    hoja.x,
    hoja.y,
    { ...centro, tamano: 14, negrita: true },
  );
  y = lienzo.renglones(lienzo.cortar(periodo, 9.5, hoja.util), hoja.x, y + 2, {
    ...centro,
    tamano: 9.5,
    color: GRIS,
  });
  y += 8;
  contexto.forEach(([etiqueta, valor]) => {
    const nombre = `${limpio(etiqueta)}:`;
    const sangria = lienzo.medir(nombre, 8.5, true) + 3;
    const [primero, ...resto] = lienzo.cortar(valor, 8.5, hoja.util, { sangria });
    lienzo.renglon(nombre, hoja.x, y, { tamano: 8.5, negrita: true });
    lienzo.renglon(primero, hoja.x + sangria, y, { tamano: 8.5 });
    y = lienzo.renglones(resto, hoja.x, y + altoTexto(1, 8.5), { tamano: 8.5 }) + 2;
  });
  return y;
};
