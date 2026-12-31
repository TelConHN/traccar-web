// Exportar el reporte de Transporte: Excel, PDF y CSV, armados en el navegador con lo que la
// pantalla ya tiene, igual que en Rutas. Sin endpoint nuevo ni memoria del servidor.
import { saveAs } from 'file-saver';
import { descargarInforme } from '../common/util/descargarInforme';
import { armarTransporte, EQUIPO, ESTADO } from './reporteExcel';

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : '';
const fecha = (iso) => (iso ? String(iso).slice(0, 10) : '');

const filasViajes = (viajes) =>
  viajes.map((v) => ({
    Fecha: fecha(v.fecha),
    Recorrido: v.linea,
    Variante: v.variante,
    Bus: v.vehiculo,
    Conductor: v.conductor ?? '',
    Programado: v.horaInicio,
    Inicio: hora(v.inicioEn),
    Fin: hora(v.finEn),
    Estado: ESTADO[v.estado] ?? v.estado,
    Equipo: EQUIPO[v.aptitudNivel] ?? '',
    Paradas: v.paradas,
    'Se detuvo': v.se_detuvo,
    'Sin detenerse': v.paso_sin_detenerse,
    'Sin datos': v.sin_datos,
    'Obligatorias saltadas': v.obligatoriasSaltadas,
    Desvíos: v.desvios,
    'Desvíos autorizados': v.desviosAutorizados,
    Excesos: v.excesos ?? 0,
    'Detenciones fuera de parada': v.detencionesFuera ?? 0,
  }));

const BOM = String.fromCharCode(0xfeff);
const SALTO = String.fromCharCode(13, 10);
const nombre = (r, ext) => `transporte-${r.desde}-a-${r.hasta}.${ext}`;

export const exportarInformeTransporte = async (reporte, datos, formato) => {
  const { reporte: informe, nombre: archivo } = armarTransporte({ reporte, ...datos });
  return descargarInforme(informe, archivo, formato);
};

export const exportarCsvTransporte = (reporte) => {
  const filas = filasViajes(reporte.viajes);
  if (filas.length === 0) return;
  const columnas = Object.keys(filas[0]);
  const escapar = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const texto = [
    columnas.join(','),
    ...filas.map((f) => columnas.map((c) => escapar(f[c])).join(',')),
  ].join(SALTO);
  saveAs(new Blob([BOM + texto], { type: 'text/csv;charset=utf-8' }), nombre(reporte, 'csv'));
};
