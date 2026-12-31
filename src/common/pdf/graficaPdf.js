// El PDF del informe Gráfica: las mismas líneas de la pantalla, con letras y colores para papel (en la
// pantalla pueden ser claros sobre fondo oscuro).
import { GRIS, LINEA, OSCURO, crearLienzo, ponerPortada } from './lienzo';
import { limpio } from './texto';

const COLORES = ['#1565C0', '#C62828', '#2E7D32', '#EF6C00', '#6A1B9A', '#00838F', '#5D4037'];
const MINUTO = 60000;
const DIA = 1440 * MINUTO;
const PASOS_TIEMPO = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720]
  .map((n) => n * MINUTO)
  .concat([1, 2, 5, 7, 14, 30].map((n) => n * DIA));

const dos = (n) => String(n).padStart(2, '0');
const horaTexto = (f) => `${dos(f.getHours())}:${dos(f.getMinutes())}`;
const diaTexto = (f) => `${dos(f.getDate())}/${dos(f.getMonth() + 1)}`;

const pasoRedondo = (rango, partes) => {
  const bruto = rango / partes;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 5, 10].map((n) => n * base).find((paso) => paso >= bruto);
};

/** series: [{ nombre, puntos: [[momento, valor]] }], ordenados por momento. */
export const armarGrafica = (PDFDocument, { titulo, periodo, contexto, series }, logo) => {
  const lienzo = crearLienzo(PDFDocument, logo, `${titulo} - ${periodo}`);
  const { doc } = lienzo;
  const hoja = lienzo.nuevaHoja({ horizontal: true });
  let y = ponerPortada(lienzo, hoja, { titulo, periodo, contexto }) + 8;

  let x = hoja.x;
  series.forEach(({ nombre }, i) => {
    const texto = limpio(nombre);
    const ancho = 24 + lienzo.medir(texto, 8.5);
    if (x > hoja.x && x + ancho > hoja.x + hoja.util) {
      x = hoja.x;
      y += 13;
    }
    lienzo.caja(x, y + 3.5, 12, 2.5, COLORES[i % COLORES.length]);
    lienzo.renglon(texto, x + 16, y, { tamano: 8.5 });
    x += ancho + 8;
  });
  y += 20;

  const extremo = (indice, elegir, inicial) =>
    series.reduce((a, { puntos }) => puntos.reduce((b, p) => elegir(b, p[indice]), a), inicial);
  const desde = extremo(0, Math.min, Infinity);
  const hasta = Math.max(extremo(0, Math.max, -Infinity), desde + 1);
  const menor = extremo(1, Math.min, Infinity);
  const mayor = extremo(1, Math.max, -Infinity);
  const margen = (mayor - menor || Math.abs(mayor) || 1) / 10;
  const abajo = menor - margen;
  const arriba = mayor + margen;

  const paso = pasoRedondo(arriba - abajo, 6);
  const decimales = Math.max(0, -Math.floor(Math.log10(paso)));
  const marcas = [];
  for (let n = Math.ceil(abajo / paso); n * paso <= arriba; n += 1) marcas.push(n * paso || 0);
  const etiquetas = marcas.map((v) =>
    v.toLocaleString('en-US', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }),
  );
  const izquierda =
    hoja.x + 6 + etiquetas.reduce((a, texto) => Math.max(a, lienzo.medir(texto, 7.5)), 0);
  const derecha = hoja.x + hoja.util - 6;
  const piso = hoja.fondo - 26;
  const enX = (t) => izquierda + ((t - desde) / (hasta - desde)) * (derecha - izquierda);
  const enY = (v) => piso - ((v - abajo) / (arriba - abajo)) * (piso - y);

  marcas.forEach((v, i) => {
    lienzo.caja(izquierda, enY(v), derecha - izquierda, 0.5, LINEA);
    lienzo.renglon(etiquetas[i], hoja.x, enY(v) - 4.2, {
      tamano: 7.5,
      color: GRIS,
      ancho: izquierda - hoja.x - 5,
      lado: 'right',
    });
  });

  const rango = hasta - desde;
  const cada = PASOS_TIEMPO.find((p) => rango / p <= 12) ?? Math.ceil(rango / 12 / DIA) * DIA;
  const variosDias = diaTexto(new Date(desde)) !== diaTexto(new Date(hasta));
  const medianoche = new Date(desde).setHours(0, 0, 0, 0);
  for (let t = medianoche; t <= hasta; t += cada) {
    if (t >= desde) {
      const momento = new Date(t);
      lienzo.caja(enX(t), y, 0.5, piso - y, LINEA);
      const centro = { tamano: 7.5, color: GRIS, ancho: 60, lado: 'center' };
      if (cada < DIA) lienzo.renglon(horaTexto(momento), enX(t) - 30, piso + 4, centro);
      if (variosDias) {
        lienzo.renglon(diaTexto(momento), enX(t) - 30, piso + (cada < DIA ? 14 : 4), centro);
      }
    }
  }
  lienzo.caja(izquierda, piso, derecha - izquierda, 1, OSCURO);

  series.forEach(({ puntos }, i) => {
    // Miles de puntos caen en la misma columna: se dibujan el menor y el mayor de cada una.
    const columnas = new Map();
    puntos.forEach(([t, v]) => {
      const columna = Math.round(enX(t) * 3);
      const c = columnas.get(columna);
      if (!c) {
        columnas.set(columna, { primero: v, menor: v, mayor: v, ultimo: v });
      } else {
        c.menor = Math.min(c.menor, v);
        c.mayor = Math.max(c.mayor, v);
        c.ultimo = v;
      }
    });
    if (!columnas.size) return;
    const color = COLORES[i % COLORES.length];
    if (columnas.size === 1) {
      const [[columna, c]] = columnas;
      doc.circle(columna / 3, enY(c.ultimo), 2).fill(color);
      return;
    }
    let empezo = false;
    columnas.forEach((c, columna) => {
      [c.primero, c.menor, c.mayor, c.ultimo].forEach((v) => {
        if (empezo) doc.lineTo(columna / 3, enY(v));
        else doc.moveTo(columna / 3, enY(v));
        empezo = true;
      });
    });
    doc.lineWidth(1.1).lineJoin('round').stroke(color);
  });
  return lienzo.terminar();
};
