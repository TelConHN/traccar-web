// El PDF de un informe. Recibe lo mismo que el Excel (ver armarReporte en common/util/excelReport.js),
// así los dos dicen siempre lo mismo: primero el resumen y, en hojas aparte, el detalle.
import { SIN_DATO, TIPOS } from '../util/excelReport';
import {
  AMARILLO,
  BLANCO,
  CLARO,
  GRIS,
  LINEA,
  NEGRO,
  OSCURO,
  ROJO,
  altoTexto,
  crearLienzo,
  ponerPortada,
} from './lienzo';
import { calcularTotales, escribir, limpio } from './texto';

const RELLENO = 3.5;
const AZUL = '#0563C1';

// De la más cómoda a la más apretada: se usa la primera donde cabe la tabla.
const HOJAS = [
  { util: 540, letra: 8.5 },
  { util: 720, letra: 8.5, horizontal: true },
  { util: 720, letra: 7.5, horizontal: true },
  { util: 936, letra: 7.5, horizontal: true, tamano: 'LEGAL' },
  { util: 936, letra: 6.5, horizontal: true, tamano: 'LEGAL' },
  { util: 936, letra: 5.5, horizontal: true, tamano: 'LEGAL' },
];

// Qué hoja y qué ancho por columna. Un número, una fecha o un título nunca se parten; un texto ocupa lo
// que necesita, hasta el ancho que tiene en el Excel, y si es más largo sigue en otro renglón.
const acomodar = (lienzo, { columnas, textos, totales }) => {
  const mayor = (lista) => lista.reduce((a, b) => Math.max(a, b), 0);
  const medidas = columnas.map((columna, i) => {
    const { ancho, lado } = TIPOS[columna.tipo];
    const palabras = limpio(columna.titulo).split(/\s+/);
    const contenido = mayor(textos.map((fila) => lienzo.medir(fila[i], 1)));
    const total = totales ? lienzo.medir(totales[i], 1, true) : 0;
    return {
      titulo: mayor(palabras.map((palabra) => lienzo.medir(palabra, 1, true))),
      contenido: Math.max(
        total,
        lado === 'left' ? Math.min(contenido, (columna.ancho ?? ancho) * 0.5) : contenido,
      ),
    };
  });
  const pedir = (letra) =>
    medidas.map((m) => Math.max(m.titulo, m.contenido) * letra + 2 * RELLENO + 0.5);
  const suma = (lista) => lista.reduce((a, b) => a + b, 0);
  const forma =
    HOJAS.find((hoja) => suma(pedir(hoja.letra)) <= hoja.util) ?? HOJAS[HOJAS.length - 1];
  const pedidos = pedir(forma.letra);
  const escala = forma.util / suma(pedidos);
  return { ...forma, anchos: pedidos.map((ancho) => ancho * escala) };
};

// `totales`: la fila ya escrita, para lo que viene sumado del servidor.
const prepararTabla = (lienzo, { columnas, filas, totales: escritos }) => {
  const textos = filas.map((fila) =>
    columnas.map(({ clave, tipo }) => escribir(fila[clave], tipo)),
  );
  const totales = escritos ?? calcularTotales(columnas, filas);
  return {
    columnas,
    filas,
    textos,
    totales,
    forma: acomodar(lienzo, { columnas, textos, totales }),
  };
};

const ponerTabla = (lienzo, tabla, hojaInicial) => {
  const { columnas, filas, textos, totales, forma } = tabla;
  const { letra, anchos } = forma;
  let hoja = hojaInicial;
  let { y } = hoja;

  const cortarFila = (fila, negrita) =>
    fila.map((texto, i) => lienzo.cortar(texto, letra, anchos[i] - 2 * RELLENO, { negrita }));
  const altoFila = (celdas) =>
    altoTexto(Math.max(...celdas.map((c) => c.length)), letra) + 2 * RELLENO;
  const escribirFila = (celdas, arriba, opciones) => {
    let { x } = hoja;
    celdas.forEach((renglones, i) => {
      lienzo.renglones(renglones, x + RELLENO, arriba + RELLENO, {
        tamano: letra,
        ancho: anchos[i] - 2 * RELLENO,
        lado: TIPOS[columnas[i].tipo].lado,
        ...opciones(i),
      });
      x += anchos[i];
    });
  };

  const encabezado = cortarFila(
    columnas.map((c) => limpio(c.titulo)),
    true,
  );
  const altoEncabezado = altoFila(encabezado) + 2;
  const ponerEncabezado = () => {
    lienzo.caja(hoja.x, y, hoja.util, altoEncabezado, OSCURO);
    lienzo.caja(hoja.x, y + altoEncabezado - 2, hoja.util, 2, AMARILLO);
    escribirFila(encabezado, y, () => ({ negrita: true, color: BLANCO }));
    y += altoEncabezado;
  };
  const otraHoja = () => {
    hoja = lienzo.nuevaHoja(forma);
    ({ y } = hoja);
    ponerEncabezado();
  };

  const total = totales && cortarFila(totales, true);
  const altoTotal = total ? altoFila(total) + 1.2 : 0;
  // Lo más que cabe en una hoja entera: una fila más alta que eso se reparte en varias.
  const caben = (h) =>
    Math.floor((h.fondo - 95 - altoEncabezado - altoTotal - 2 * RELLENO) / altoTexto(1, letra));

  const primera = filas.length ? altoFila(cortarFila(textos[0])) : 24;
  if (y + altoEncabezado + primera + (filas.length > 1 ? 0 : altoTotal) > hoja.fondo) otraHoja();
  else ponerEncabezado();

  if (!filas.length) {
    lienzo.renglon('Sin datos', hoja.x, y + 9, {
      tamano: 8.5,
      color: GRIS,
      ancho: hoja.util,
      lado: 'center',
    });
    return { hoja, y: y + 26 };
  }

  filas.forEach((datos, n) => {
    const celdas = cortarFila(textos[n]);
    const maximo = caben(hoja);
    const partes = Math.ceil(Math.max(...celdas.map((c) => c.length)) / maximo);
    for (let parte = 0; parte < partes; parte += 1) {
      const trozo =
        partes === 1 ? celdas : celdas.map((c) => c.slice(parte * maximo, (parte + 1) * maximo));
      const alto = altoFila(trozo);
      // El total nunca queda solo en una hoja.
      const reserva = n === filas.length - 1 && parte === partes - 1 ? altoTotal : 0;
      if (y + alto + reserva > hoja.fondo) otraHoja();
      escribirFila(trozo, y, (i) => {
        if (datos[columnas[i].clave]?.hyperlink) return { color: AZUL };
        if (datos[columnas[i].clave]?.rojo) return { color: ROJO };
        return { color: textos[n][i] === SIN_DATO ? GRIS : NEGRO };
      });
      let { x } = hoja;
      columnas.forEach(({ clave }, i) => {
        const destino = datos[clave]?.hyperlink;
        if (destino) lienzo.enlazar(x, y, anchos[i], alto, destino);
        x += anchos[i];
      });
      y += alto;
      lienzo.caja(hoja.x, y - 0.5, hoja.util, 0.5, LINEA);
    }
  });

  if (total) {
    lienzo.caja(hoja.x, y, hoja.util, altoTotal, CLARO);
    lienzo.caja(hoja.x, y, hoja.util, 1.2, OSCURO);
    escribirFila(total, y + 1.2, () => ({ negrita: true }));
    y += altoTotal;
  }
  return { hoja, y };
};

const ponerCifras = (lienzo, hoja, arriba, cifras) => {
  const espacio = 6;
  const ancho = (hoja.util - espacio * (cifras.length - 1)) / cifras.length;
  const dentro = ancho - 10;
  const cajas = cifras.map(({ titulo, valor, tipo, rojo }) => {
    const texto = escribir(valor, tipo);
    const grande = tipo !== 'texto' && valor !== null && valor !== undefined;
    const tamano = grande ? Math.min(15, dentro / lienzo.medir(texto, 1, true)) : 9.5;
    return {
      tamano,
      color: rojo ? ROJO : NEGRO,
      valor: lienzo.cortar(texto, tamano, dentro, { negrita: true }),
      titulo: lienzo.cortar(titulo, 7.5, dentro),
    };
  });
  const altoValor = Math.max(...cajas.map((c) => altoTexto(c.valor.length, c.tamano)));
  const alto = altoValor + Math.max(...cajas.map((c) => altoTexto(c.titulo.length, 7.5))) + 17;
  cajas.forEach((c, i) => {
    const x = hoja.x + i * (ancho + espacio);
    const caja = { ancho: dentro, lado: 'center' };
    lienzo.caja(x, arriba, ancho, alto, CLARO);
    const bajar = (altoValor - altoTexto(c.valor.length, c.tamano)) / 2;
    lienzo.renglones(c.valor, x + 5, arriba + 7 + bajar, {
      ...caja,
      tamano: c.tamano,
      negrita: true,
      color: c.color,
    });
    lienzo.renglones(c.titulo, x + 5, arriba + 11 + altoValor, {
      ...caja,
      tamano: 7.5,
      color: GRIS,
    });
  });
  return arriba + alto;
};

const ponerNotas = (lienzo, forma, lugar, notas) => {
  if (!notas.length) return;
  let { hoja } = lugar;
  let y = lugar.y + 12;
  const cortadas = notas.map((nota) => lienzo.cortar(nota, 7.5, hoja.util));
  const alto = 12 + cortadas.reduce((a, c) => a + altoTexto(c.length, 7.5) + 1.5, 0);
  if (y + alto > hoja.fondo) {
    hoja = lienzo.nuevaHoja(forma);
    ({ y } = hoja);
  }
  lienzo.renglon('Notas', hoja.x, y, { tamano: 8, negrita: true });
  y += 12;
  cortadas.forEach((renglones) => {
    y = lienzo.renglones(renglones, hoja.x, y, { tamano: 7.5, color: GRIS }) + 1.5;
  });
};

// Esta nota explica los filtros del Excel: en un papel no hay nada que filtrar.
const soloExcel = (nota) => nota.startsWith('Los totales se recalculan al filtrar');

/** Dibuja el informe y devuelve el archivo (Blob). */
export const armarPdf = (PDFDocument, reporte, logo) => {
  const { titulo, periodo, contexto, cifras, notas, resumen, detalle } = reporte;
  const lienzo = crearLienzo(PDFDocument, logo, `${titulo} - ${periodo}`);

  const corto = prepararTabla(lienzo, resumen);
  const hoja = lienzo.nuevaHoja(corto.forma);
  let y = ponerPortada(lienzo, hoja, { titulo, periodo, contexto });
  if (cifras.length) y = ponerCifras(lienzo, hoja, y + 6, cifras);
  const fin = ponerTabla(lienzo, corto, { ...hoja, y: y + 12 });
  ponerNotas(
    lienzo,
    corto.forma,
    fin,
    notas.filter((nota) => !soloExcel(nota)),
  );

  [detalle ?? []]
    .flat()
    .filter((parte) => parte.filas.length)
    .forEach((parte) => {
      const tabla = prepararTabla(lienzo, parte);
      const otra = lienzo.nuevaHoja(tabla.forma);
      const desde = ponerPortada(lienzo, otra, {
        titulo: parte.titulo ?? titulo,
        periodo: [parte.sujeto, periodo].filter(Boolean).join(' · '),
      });
      ponerTabla(lienzo, tabla, { ...otra, y: desde });
    });
  return lienzo.terminar();
};
