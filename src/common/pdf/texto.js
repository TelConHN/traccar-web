// Cómo se escriben los datos en los PDF: los mismos valores que van al Excel, con el mismo formato.
import { SIN_DATO } from '../util/excelReport';

// La letra de los PDF solo trae los signos del español y del inglés: los demás saldrían como basura.
const CAMBIOS = { '≈': '~', '−': '-', '→': '->', '≥': '>=', '≤': '<=' };

export const limpio = (texto) =>
  String(texto)
    .replace(/[≈−→≥≤]/g, (signo) => CAMBIOS[signo])
    .replace(/[^\S\n]/g, ' ')
    .replace(/[^\n\x20-\x7e\u00a1-\u00ff–—‘’“”•…€]/g, '')
    .trim();

const dos = (n) => String(n).padStart(2, '0');
const numero = (decimales) => (valor) =>
  valor.toLocaleString('en-US', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
// Las fechas vienen corridas para Excel (fechaExcel): se leen en UTC.
const dia = (f) => `${dos(f.getUTCDate())}/${dos(f.getUTCMonth() + 1)}/${f.getUTCFullYear()}`;
const hora = (f) => `${dos(f.getUTCHours())}:${dos(f.getUTCMinutes())}`;

const FORMATOS = {
  fechaHora: (f) => `${dia(f)} ${hora(f)}`,
  fechaHoraSegundos: (f) => `${dia(f)} ${hora(f)}:${dos(f.getUTCSeconds())}`,
  hora,
  fecha: dia,
  entero: numero(0),
  decimal: numero(1),
  monto: numero(2),
  porcentaje: (valor) => `${numero(1)(valor * 100)}%`,
  duracion: (dias) => {
    const minutos = Math.floor(dias * 1440 + 1e-6);
    return `${Math.floor(minutos / 60)}:${dos(minutos % 60)}`;
  },
};

/** Un valor del informe, escrito como lo muestra Excel. */
export const escribir = (valor, tipo) => {
  if (valor === null || valor === undefined) return SIN_DATO;
  if (typeof valor === 'object' && !(valor instanceof Date)) return limpio(valor.text);
  const formato = FORMATOS[tipo];
  return formato && typeof valor !== 'string' ? formato(valor) : limpio(valor);
};

/** La fila de totales, con las mismas reglas que `ponerTotal` del Excel; null si no lleva. */
export const calcularTotales = (columnas, filas) => {
  if (!filas.length || !columnas.some((c) => c.total)) return null;
  const calcular = (columna) => {
    const numeros = filas.map((f) => f[columna.clave]).filter((v) => typeof v === 'number');
    if (!numeros.length) return null;
    return columna.total === 'maximo'
      ? numeros.reduce((a, b) => Math.max(a, b), -Infinity)
      : numeros.reduce((a, b) => a + b, 0);
  };
  return columnas.map((columna, i) => {
    if (i === 0) return 'Total';
    if (typeof columna.total === 'string') {
      const valor = calcular(columna);
      return valor === null ? '' : escribir(valor, columna.tipo);
    }
    if (!columna.total) return '';
    const [a, b] = columna.total.dividir.map((clave) => {
      const parte = columnas.find((c) => c.clave === clave);
      return parte ? calcular(parte) : null;
    });
    if (a === null || b === null) return '';
    return escribir(b ? (a / b) * columna.total.por : null, columna.tipo);
  });
};
