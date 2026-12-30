// «Aprender»: practicar en las pantallas de verdad con una empresa inventada que existe solo en este
// navegador. Acá está si se está practicando y en qué lección.
//
// La regla que manda: practicando, NINGUNA petición del servicio sale a la red. `transporte/api.js` y
// `rutas/api.js` le preguntan a `enPractica()` antes de cada una y contesta `mundo.js` o
// `mundoRutas.js`; lo que esos archivos no saben contestar se rechaza, nunca se le pasa al servidor.
//
// Vive en memoria a propósito: recargar la página o irse del servicio termina la práctica. Guardado
// en el navegador, alguien podría volver al otro día y creer que está cargando datos de verdad.
import { useSyncExternalStore } from 'react';

const INICIAL = {
  activa: false,
  // Qué se practica: 'transporte' o 'rutas'. Cada uno tiene su empresa de ejemplo.
  servicio: null,
  saliendo: false,
  // Cambia al empezar de nuevo: la empresa de ejemplo se arma otra vez y las pantallas se recargan.
  version: 0,
  leccion: null,
  // Lo que la persona ya hizo en esta lección (lo anota mundo.js): { recorrido: id, pasajero: id }.
  hechos: {},
  terminada: false,
  terminadas: [],
  // Lo que hay que hacer ahora, para mostrarlo en la franja y dentro de los formularios.
  paso: null,
};

let estado = INICIAL;
const oyentes = new Set();

const cambiar = (cambios) => {
  estado = { ...estado, ...cambios };
  oyentes.forEach((avisar) => avisar());
};

const suscribir = (avisar) => {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
};

export const leerPractica = () => estado;
export const usePractica = () => useSyncExternalStore(suscribir, leerPractica);

export const enServicio = (servicio) => `${window.location.pathname}/`.startsWith(`/${servicio}/`);

/// Se mira también la dirección: fuera de su servicio no hay práctica aunque haya quedado encendida.
export const enPractica = () => estado.activa && enServicio(estado.servicio);

export const entrar = (servicio) =>
  cambiar({ ...INICIAL, activa: true, servicio, version: estado.version + 1 });
export const salir = () => cambiar({ ...INICIAL, version: estado.version });
/// Primero se vuelve a «Ahora» y recién ahí se apaga: si no, la pantalla real pediría al servidor el
/// estudiante o el recorrido inventado que quedó en la dirección.
export const pedirSalida = () => cambiar({ saliendo: true });
export const empezarLeccion = (leccion) =>
  cambiar({ leccion, terminada: false, hechos: {}, paso: null });
export const reiniciar = () =>
  cambiar({ version: estado.version + 1, terminada: false, hechos: {}, paso: null });
export const anotar = (hecho) => cambiar({ hechos: { ...estado.hechos, ...hecho } });
export const mostrarPaso = (paso) => cambiar({ paso });
export const terminarLeccion = (leccion) =>
  cambiar({
    terminada: true,
    terminadas: [...new Set([...estado.terminadas, leccion])],
    paso: null,
  });

/// Lo que contesta la empresa de ejemplo. Se carga recién al practicar.
/// `servicio` es a quién se le pide: Transporte le pide los conductores a Rutas, y al revés.
export const responder = async (servicio, ruta, opciones) => {
  let mundo;
  try {
    mundo = estado.servicio === 'rutas' ? await import('./mundoRutas') : await import('./mundo');
  } catch {
    throw new Error('No se pudo abrir la práctica. Recargá la página y probá de nuevo.');
  }
  return mundo.contestar(servicio, ruta, opciones);
};
