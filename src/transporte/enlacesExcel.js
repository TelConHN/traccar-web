// El Excel con el enlace personal de cada familia o pasajero, para mandarlos por donde ya les escriben.
import { nombreReporte } from '../common/util/excelReport';
import { generacion } from '../reports/common/reportExcel';

export const armarEnlacesEnLote = (filas, palabras) => {
  const generado = generacion();
  const hoy = new Date();
  const con = (campo) => filas.filter((f) => f[campo]).length;
  return {
    nombre: nombreReporte('Enlaces', palabras.quienes, hoy, hoy),
    reporte: {
      titulo: 'Enlaces para ver el bus',
      periodo: `Un enlace por ${palabras.quien}`,
      generado: generado.pie,
      contexto: [generado.contexto],
      cifras: [
        { titulo: 'Enlaces', valor: filas.length, tipo: 'entero' },
        { titulo: 'Con teléfono', valor: con('telefono'), tipo: 'entero' },
        { titulo: 'Con correo', valor: con('correo'), tipo: 'entero' },
      ],
      resumen: {
        columnas: [
          { clave: 'nombre', titulo: 'Nombre', tipo: 'texto', ancho: 28 },
          { clave: 'persona', titulo: 'Contacto', tipo: 'texto', ancho: 26 },
          { clave: 'telefono', titulo: 'Teléfono', tipo: 'corto', ancho: 16 },
          { clave: 'whatsapp', titulo: 'WhatsApp', tipo: 'corto', ancho: 12 },
          { clave: 'correo', titulo: 'Correo', tipo: 'texto', ancho: 28 },
          { clave: 'url', titulo: 'Enlace', tipo: 'texto', ancho: 46 },
          { clave: 'mensaje', titulo: 'Mensaje', tipo: 'texto', ancho: 56 },
        ],
        filas: filas.map((f) => ({
          nombre: f.nombre,
          persona: f.persona ?? '',
          telefono: f.telefono ?? '',
          whatsapp: f.telefono ? { text: 'Enviar', hyperlink: f.whatsapp } : '',
          correo: f.correo ?? '',
          url: f.url,
          mensaje: f.mensaje,
        })),
      },
      notas: [
        'Guardalo en un lugar seguro: quien tenga un enlace puede ver ese recorrido.',
        '«Enviar» abre WhatsApp con el mensaje ya escrito.',
      ],
    },
  };
};
