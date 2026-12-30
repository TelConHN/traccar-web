// Descargar los enlaces compartidos en Excel o PDF, con lo que la pantalla tiene filtrado.
// Las librerías pesan: se cargan solo al descargar.
import { createElement } from 'react';
import { saveAs } from 'file-saver';
import { descargarReporte, fechaExcel } from '../../common/util/excelReport';
import { generacion } from '../../reports/common/reportExcel';
import { ESTADOS } from './shareFormat';

// `conVehiculo` y `conCuenta`: solo en el reporte; en Compartir todos son del mismo vehículo y cuenta.
export const armarEnlaces = ({ titulo, filtros, generadoPor, shares, conVehiculo, conCuenta }) => {
  const generado = generacion(generadoPor);
  const con = (estado) => shares.filter((s) => s.status === estado).length;
  return {
    titulo: 'Enlaces compartidos',
    periodo: titulo,
    generado: generado.pie,
    contexto: [['Filtros', filtros], generado.contexto],
    cifras: [
      { titulo: 'Enlaces', valor: shares.length, tipo: 'entero' },
      { titulo: 'Activos', valor: con('active'), tipo: 'entero' },
      { titulo: 'Vencidos', valor: con('expired'), tipo: 'entero' },
      { titulo: 'Quitados', valor: con('removed'), tipo: 'entero' },
    ],
    resumen: {
      columnas: [
        { clave: 'paraQuien', titulo: 'Para quién', tipo: 'texto', ancho: 28 },
        ...(conVehiculo
          ? [{ clave: 'vehiculo', titulo: 'Vehículo o grupo', tipo: 'texto', ancho: 28 }]
          : []),
        ...(conCuenta
          ? [{ clave: 'cuenta', titulo: 'Compartido por', tipo: 'texto', ancho: 26 }]
          : []),
        { clave: 'correos', titulo: 'Enviado por correo a', tipo: 'texto', ancho: 36 },
        { clave: 'creado', titulo: 'Creado', tipo: 'fechaHora' },
        { clave: 'vence', titulo: 'Vence o venció', tipo: 'fechaHora' },
        { clave: 'quitado', titulo: 'Quitado el', tipo: 'fechaHora' },
        { clave: 'estado', titulo: 'Estado', tipo: 'corto' },
      ],
      filas: shares.map((s) => ({
        paraQuien: s.name || 'Sin nombre',
        vehiculo: s.objectName,
        cuenta: s.ownerName,
        correos: s.emails.join('\n'),
        creado: fechaExcel(s.created),
        vence: fechaExcel(s.expiration) ?? '',
        quitado: fechaExcel(s.removed) ?? '',
        estado: ESTADOS[s.status],
      })),
    },
    notas: ['«Enviado por correo a» queda en blanco si el enlace solo se copió.'],
  };
};

const nombreArchivo = (titulo, extension) =>
  `enlaces-${titulo
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()}.${extension}`;

export const descargarExcel = (datos) =>
  descargarReporte(armarEnlaces(datos), `TelConHN_${nombreArchivo(datos.titulo, 'xlsx')}`);

export const descargarPdf = async (datos) => {
  const [{ pdf }, { default: ShareLinksDocument }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('../../common/pdf/ShareLinksDocument'),
  ]);
  const contenido = await pdf(createElement(ShareLinksDocument, datos)).toBlob();
  saveAs(contenido, nombreArchivo(datos.titulo, 'pdf'));
};
