// Lo que usan las dos empresas de ejemplo (mundo.js y mundoRutas.js).
import { recortar } from '../transporte/geo';
import { leerPractica } from './estado';

export const uuid = () => crypto.randomUUID();
export const dia = (fecha) => fecha.toLocaleDateString('en-CA');
export const hhmm = (fecha) =>
  fecha.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const puntoEn = (linea, metro) => {
  const [latitud, longitud] = recortar(linea, metro, metro)[0];
  return { latitud, longitud };
};

export const rechazar = (error, estado = 400) => {
  throw Object.assign(new Error(error), { estado, cuerpo: { error } });
};

/// La empresa de esta práctica. Al empezar de nuevo cambia la versión y se arma otra.
export const empresa = (crear) => {
  let actual = { version: null, datos: null };
  return () => {
    const { version } = leerPractica();
    if (actual.version !== version) actual = { version, datos: crear() };
    return actual.datos;
  };
};

/// Una parte de la dirección que cambia: el id de algo.
export const ID = '([^/]+)';

/// Contesta según una tabla de `[servicio, metodo, ruta, fn]`. Lo que no está, se rechaza.
export const contestador = (tabla) => {
  const respuestas = tabla.map(([servicio, metodo, ruta, fn]) => ({
    servicio,
    metodo,
    ruta: new RegExp(`^${ruta}$`),
    fn,
  }));
  return (servicio, ruta, opciones = {}) => {
    const [camino, consulta] = ruta.split('?');
    const metodo = opciones.method ?? 'GET';
    // Primero las direcciones escritas enteras: `/lineas/viajes` también calza con `/lineas/:id`.
    const respuesta = respuestas.find(
      (r) => r.servicio === servicio && r.metodo === metodo && r.ruta.test(camino),
    );
    if (!respuesta) return rechazar('Esto todavía no está en la práctica. No se cambió nada.');
    // Copia a la salida: la pantalla no puede tocar la empresa de ejemplo por accidente.
    return structuredClone(
      respuesta.fn({
        partes: camino.match(respuesta.ruta).slice(1),
        consulta: new URLSearchParams(consulta),
        datos: opciones.body ? JSON.parse(opciones.body) : null,
      }) ?? null,
    );
  };
};
