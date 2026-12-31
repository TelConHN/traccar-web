// Descargar un informe en Excel o en PDF, con los mismos datos. Las librerías pesan: se cargan solo al
// descargar.
import { saveAs } from 'file-saver';
import { descargarReporte } from './excelReport';

const cargarPdf = async (documento) => {
  const [armar, { default: PDFDocument }, { default: url }] = await Promise.all([
    documento,
    import('@react-pdf/pdfkit'),
    import('../../resources/images/logo-pdf.png'),
  ]);
  const logo = await (await fetch(url)).arrayBuffer();
  return (datos) => armar(PDFDocument, datos, logo);
};

/** `nombre` viene de `nombreReporte`, con la extensión del Excel. */
export const descargarInforme = async (reporte, nombre, formato) => {
  if (formato !== 'pdf') {
    await descargarReporte(reporte, nombre);
    return;
  }
  const armar = await cargarPdf(import('../pdf/reportePdf').then((m) => m.armarPdf));
  saveAs(await armar(reporte), nombre.replace(/\.xlsx$/, '.pdf'));
};

/** El Excel de Combustible lo arma el servidor; el PDF sale de ese mismo archivo. */
export const descargarCombustible = async (archivo, nombre, formato) => {
  if (formato !== 'pdf') {
    saveAs(archivo, nombre);
    return;
  }
  const [{ default: ExcelJS }, { leerCombustible }, contenido] = await Promise.all([
    import('exceljs'),
    import('../../reports/common/fuelPdf'),
    archivo.arrayBuffer(),
  ]);
  await descargarInforme(await leerCombustible(ExcelJS, contenido), nombre, formato);
};

export const descargarGrafica = async (datos, nombre) => {
  const armar = await cargarPdf(import('../pdf/graficaPdf').then((m) => m.armarGrafica));
  saveAs(await armar(datos), nombre.replace(/\.xlsx$/, '.pdf'));
};

export const descargarQr = async (datos, nombre) => {
  const armar = await cargarPdf(import('../pdf/qrPdf').then((m) => m.armarQr));
  saveAs(await armar(datos), nombre);
};
