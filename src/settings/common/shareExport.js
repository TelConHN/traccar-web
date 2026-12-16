// Descargar los enlaces compartidos en Excel o PDF, con lo que la pantalla tiene filtrado.
// Las dos librerías pesan: se cargan solo al descargar.
import { createElement } from 'react';
import { saveAs } from 'file-saver';
import { ESTADOS } from './shareFormat';

const AZUL = 'FF1A237E';
const CELESTE = 'FFDDE6F7';
const GRIS = 'FFD9D9D9';
const FECHA = 'dd/mm/yyyy hh:mm AM/PM';

// Excel no guarda zona horaria: se corre la fecha para que muestre la hora de quien descarga.
const fechaExcel = (valor) => {
  if (!valor) return null;
  const fecha = new Date(valor);
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
};

// `conVehiculo` y `conCuenta`: solo en el reporte; en Compartir todos son del mismo vehículo y cuenta.
const armarColumnas = ({ conVehiculo, conCuenta }) => [
  ...(conVehiculo ? [{ titulo: 'Vehículo o grupo', ancho: 30, valor: (s) => s.objectName }] : []),
  ...(conCuenta ? [{ titulo: 'Compartido por', ancho: 28, valor: (s) => s.ownerName }] : []),
  { titulo: 'Para quién', ancho: 28, valor: (s) => s.name || 'Sin nombre' },
  { titulo: 'Enviado por correo a', ancho: 42, valor: (s) => s.emails.join('\n') },
  { titulo: 'Creado', ancho: 22, valor: (s) => fechaExcel(s.created) },
  { titulo: 'Vence o venció', ancho: 22, valor: (s) => fechaExcel(s.expiration) },
  { titulo: 'Quitado el', ancho: 22, valor: (s) => fechaExcel(s.removed) },
  { titulo: 'Estado', ancho: 12, valor: (s) => ESTADOS[s.status] },
];

const relleno = (color) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: color } });

// Mismo formato que el Excel de Combustible: título azul, datos en celeste, encabezado fijo con filtros.
export const armarLibro = (ExcelJS, datos) => {
  const { titulo, filtros, generadoPor, generadoEl, shares } = datos;
  const columnas = armarColumnas(datos);
  const libro = new ExcelJS.Workbook();
  libro.creator = 'TelConHN';
  const hoja = libro.addWorksheet('Enlaces compartidos', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  columnas.forEach(({ ancho }, i) => {
    hoja.getColumn(i + 1).width = ancho;
  });

  [
    'TelConHN · Enlaces compartidos',
    titulo,
    filtros,
    `${shares.length} enlace(s) · Generado por ${generadoPor} el ${generadoEl.toLocaleString('es-HN')}`,
  ].forEach((texto, i) => {
    const fila = hoja.addRow([texto]);
    hoja.mergeCells(i + 1, 1, i + 1, columnas.length);
    const celda = fila.getCell(1);
    celda.fill = relleno(i ? CELESTE : AZUL);
    celda.font = i ? { bold: i === 1 } : { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    if (!i) fila.height = 26;
  });

  const encabezado = hoja.addRow(columnas.map((c) => c.titulo));
  encabezado.eachCell((celda) => {
    celda.font = { bold: true };
    celda.fill = relleno(GRIS);
    celda.border = { bottom: { style: 'thin' } };
  });
  hoja.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: columnas.length } };

  shares.forEach((share) => {
    const fila = hoja.addRow(columnas.map((c) => c.valor(share)));
    fila.height = 15 * Math.max(1, share.emails.length);
    fila.eachCell({ includeEmpty: true }, (celda) => {
      celda.alignment = { vertical: 'top', wrapText: true };
      if (celda.value instanceof Date) celda.numFmt = FECHA;
    });
  });
  return libro;
};

const nombreArchivo = (titulo, extension) =>
  `enlaces-${titulo
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()}.${extension}`;

export const descargarExcel = async (datos) => {
  const { default: ExcelJS } = await import('exceljs');
  const contenido = await armarLibro(ExcelJS, datos).xlsx.writeBuffer();
  saveAs(
    new Blob([contenido], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    nombreArchivo(datos.titulo, 'xlsx'),
  );
};

export const descargarPdf = async (datos) => {
  const [{ pdf }, { default: ShareLinksDocument }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('../../common/pdf/ShareLinksDocument'),
  ]);
  const contenido = await pdf(createElement(ShareLinksDocument, datos)).toBlob();
  saveAs(contenido, nombreArchivo(datos.titulo, 'pdf'));
};
