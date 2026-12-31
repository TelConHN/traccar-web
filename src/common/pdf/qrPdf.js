// La hoja con el QR de un enlace, para imprimir y pegar.
import { GRIS, crearLienzo } from './lienzo';

/** `trazos`: los `d` del QR ya dibujado (fondo y cuadros); `lado`: cuántos cuadros mide. */
export const armarQr = (PDFDocument, { titulo, texto, url, trazos, lado }, logo) => {
  const lienzo = crearLienzo(PDFDocument, logo, titulo);
  const hoja = lienzo.nuevaHoja();
  const centro = { ancho: hoja.util, lado: 'center' };
  const tamano = 340;
  let y = lienzo.renglones(
    lienzo.cortar(titulo, 24, hoja.util, { negrita: true }),
    hoja.x,
    hoja.y + 34,
    { ...centro, tamano: 24, negrita: true },
  );
  y = lienzo.renglones(lienzo.cortar(texto, 13, hoja.util), hoja.x, y + 8, {
    ...centro,
    tamano: 13,
  });
  const { doc } = lienzo;
  doc.save();
  doc.translate(hoja.x + (hoja.util - tamano) / 2, y + 16).scale(tamano / lado);
  trazos.forEach((d, i) => doc.path(d).fill(i ? '#000000' : '#FFFFFF'));
  doc.restore();
  lienzo.renglones(lienzo.cortar(url, 9.5, hoja.util), hoja.x, y + tamano + 26, {
    ...centro,
    tamano: 9.5,
    color: GRIS,
  });
  return lienzo.terminar();
};
