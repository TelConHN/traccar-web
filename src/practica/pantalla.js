// Lo que las lecciones miran de la pantalla: lo marcado con `data-aprender` y lo que hay escrito.
export const el = (nombre) => document.querySelector(`[data-aprender="${nombre}"]`);
export const valor = (nombre) => el(nombre)?.querySelector('input')?.value.trim() ?? '';
export const escrito = (nombre) => Boolean(valor(nombre));
export const primeroVacio = (...nombres) => nombres.find((n) => el(n) && !escrito(n));
