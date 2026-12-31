// Generador común de los Excel para presentar: una hoja «Resumen» (logo, contexto, cifras clave y
// tabla corta) y una hoja con el detalle. Los números y las fechas van como números y fechas, con la
// unidad en el título de la columna, para que en Excel se puedan sumar, ordenar y filtrar.
import { saveAs } from 'file-saver';

const NEGRO = 'FF000000';
const OSCURO = 'FF333333';
const AMARILLO = 'FFFFC800';
const GRIS = 'FF666666';
const CLARO = 'FFF2F2F2';
const LINEA = 'FFD9D9D9';
const ENLACE = 'FF0563C1';

export const SIN_DATO = 'Sin dato';

export const TIPOS = {
  texto: { ancho: 24, lado: 'left' },
  direccion: { ancho: 40, lado: 'left' },
  corto: { ancho: 14, lado: 'center' },
  fechaHora: { ancho: 17, lado: 'center', formato: 'dd/mm/yyyy hh:mm' },
  fechaHoraSegundos: { ancho: 20, lado: 'center', formato: 'dd/mm/yyyy hh:mm:ss' },
  hora: { ancho: 12, lado: 'center', formato: 'hh:mm' },
  fecha: { ancho: 13, lado: 'center', formato: 'dd/mm/yyyy' },
  entero: { ancho: 14, lado: 'right', formato: '#,##0' },
  decimal: { ancho: 14, lado: 'right', formato: '#,##0.0' },
  monto: { ancho: 16, lado: 'right', formato: '#,##0.00' },
  duracion: { ancho: 13, lado: 'right', formato: '[h]:mm' },
  porcentaje: { ancho: 15, lado: 'right', formato: '0.0%' },
};

// Sangría para que un texto no quede pegado al número de la columna anterior.
const sangria = (lado, columna) => (lado === 'left' && columna > 0 ? { indent: 1 } : {});

const FUNCIONES = { suma: 109, maximo: 104 };

// Excel no guarda zona horaria: se corre la fecha para que muestre la hora de quien descarga.
export const fechaExcel = (valor) => {
  if (!valor) return null;
  const fecha = new Date(valor);
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
};

// Excel mide el tiempo en días.
export const duracionExcel = (milisegundos) => milisegundos / 86400000;

const relleno = (color) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: color } });
const letra = (hoja, columna) => hoja.getColumn(columna).letter;
// Una cadena vacía es «no aplica» y queda en blanco; null es que falta el dato.
const falta = (valor) => valor === null || valor === undefined;

const crearHoja = (libro, nombre, columnas, total) => {
  const anchos = columnas.map((c) => c.ancho ?? TIPOS[c.tipo].ancho);
  while (anchos.length < total) anchos.push(14);
  const anchoTotal = anchos.reduce((a, b) => a + b, 0);
  const horizontal = anchos.length > 6 || anchoTotal > 105;
  const hoja = libro.addWorksheet(nombre, {
    pageSetup: {
      paperSize: 1, // Carta
      orientation: horizontal ? 'landscape' : 'portrait',
      fitToPage: true,
      // Una tabla muy ancha en una sola página saldría ilegible.
      fitToWidth: Math.max(1, Math.round(anchoTotal / 300)),
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
  });
  anchos.forEach((ancho, i) => {
    hoja.getColumn(i + 1).width = ancho;
  });
  return hoja;
};

const ponerPie = (hoja, generado) => {
  hoja.headerFooter.oddFooter = `&L&8TelConHN · Confidencial&C&8${generado}&R&8Página &P de &N`;
};

const textoAncho = (hoja, fila, columnas, texto, estilo = {}, alto = 15) => {
  if (columnas > 1) hoja.mergeCells(fila, 1, fila, columnas);
  const celda = hoja.getCell(fila, 1);
  celda.value = texto;
  celda.font = estilo.font ?? { size: 10 };
  celda.alignment = { vertical: 'middle', wrapText: true, ...estilo.alignment };
  // Excel no ajusta solo el alto de las celdas combinadas.
  const largo = typeof texto === 'string' ? texto : texto.richText.map((r) => r.text).join('');
  let ancho = 0;
  for (let i = 1; i <= columnas; i += 1) ancho += hoja.getColumn(i).width;
  hoja.getRow(fila).height = alto * Math.max(1, Math.ceil(largo.length / (ancho * 1.2)));
};

const lineaAmarilla = (hoja, fila, columnas) => {
  for (let i = 1; i <= columnas; i += 1) hoja.getCell(fila, i).fill = relleno(AMARILLO);
  hoja.getRow(fila).height = 3;
};

// Reparte las columnas entre las cifras clave según su ancho; a cada una le toca al menos una columna.
const repartir = (hoja, columnas, partes) => {
  const anchos = Array.from({ length: columnas }, (_, i) => hoja.getColumn(i + 1).width);
  const total = anchos.reduce((a, b) => a + b, 0);
  const tramos = [];
  let desde = 1;
  let acumulado = 0;
  for (let parte = 1; parte <= partes; parte += 1) {
    let hasta = desde;
    acumulado += anchos[hasta - 1];
    const maximo = columnas - (partes - parte);
    while (
      hasta < maximo &&
      (parte === partes || acumulado + anchos[hasta] / 2 <= (total * parte) / partes)
    ) {
      acumulado += anchos[hasta];
      hasta += 1;
    }
    tramos.push([desde, hasta]);
    desde = hasta + 1;
  }
  return tramos;
};

const ponerCifras = (hoja, fila, columnas, cifras) => {
  repartir(hoja, columnas, cifras.length).forEach(([desde, hasta], i) => {
    const { titulo, valor, tipo } = cifras[i];
    const esTexto = tipo === 'texto' || falta(valor);
    [
      [
        fila,
        falta(valor) ? SIN_DATO : valor,
        { bold: true, size: esTexto ? 11 : 18 },
        TIPOS[tipo].formato,
      ],
      [fila + 1, titulo, { size: 9, color: { argb: GRIS } }],
    ].forEach(([n, contenido, font, formato]) => {
      if (hasta > desde) hoja.mergeCells(n, desde, n, hasta);
      const celda = hoja.getCell(n, desde);
      celda.value = contenido;
      celda.font = font;
      celda.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      if (formato) celda.numFmt = formato;
      for (let c = desde; c <= hasta; c += 1) hoja.getCell(n, c).fill = relleno(CLARO);
    });
  });
  hoja.getRow(fila).height = 32;
  hoja.getRow(fila + 1).height = 26;
};

// `total` de una columna: 'suma', 'maximo' o { dividir: [clave, clave], por } para los promedios, que
// se calculan sobre los totales y nunca promediando promedios. Solo cuenta las filas que deja el filtro.
const ponerTotal = (hoja, columnas, filas, primera, etiqueta) => {
  const ultima = primera + filas.length - 1;
  const calcular = (columna) => {
    const numeros = filas.map((f) => f[columna.clave]).filter((v) => typeof v === 'number');
    if (!numeros.length) return null;
    const n = columnas.indexOf(columna) + 1;
    const rango = `${letra(hoja, n)}${primera}:${letra(hoja, n)}${ultima}`;
    return {
      formula: `SUBTOTAL(${FUNCIONES[columna.total]},${rango})`,
      result:
        columna.total === 'maximo'
          ? numeros.reduce((a, b) => Math.max(a, b), -Infinity)
          : numeros.reduce((a, b) => a + b, 0),
    };
  };

  const fila = hoja.getRow(ultima + 1);
  columnas.forEach((columna, i) => {
    const celda = fila.getCell(i + 1);
    const tipo = TIPOS[columna.tipo];
    if (i === 0) {
      celda.value = etiqueta;
    } else if (typeof columna.total === 'string') {
      celda.value = calcular(columna);
    } else if (columna.total) {
      const [a, b] = columna.total.dividir.map((clave) => columnas.find((c) => c.clave === clave));
      const [va, vb] = [a && calcular(a), b && calcular(b)];
      if (va && vb) {
        const [ca, cb] = [a, b].map((c) => `${letra(hoja, columnas.indexOf(c) + 1)}${ultima + 1}`);
        const { por } = columna.total;
        celda.value = {
          formula: `IF(${cb}=0,"${SIN_DATO}",${ca}/${cb}*${por})`,
          result: vb.result ? (va.result / vb.result) * por : SIN_DATO,
        };
      }
    }
    celda.font = { bold: true, size: 10 };
    celda.fill = relleno(CLARO);
    celda.border = { top: { style: 'medium', color: { argb: OSCURO } } };
    celda.alignment = { horizontal: i ? tipo.lado : 'left', vertical: 'middle' };
    if (i && tipo.formato) celda.numFmt = tipo.formato;
  });
  fila.height = 20;
  return ultima + 1;
};

const ponerTabla = (hoja, columnas, filas, inicio, etiquetaTotal) => {
  const encabezado = hoja.getRow(inicio);
  columnas.forEach((columna, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = columna.titulo;
    celda.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    celda.fill = relleno(OSCURO);
    celda.alignment = {
      horizontal: TIPOS[columna.tipo].lado,
      ...sangria(TIPOS[columna.tipo].lado, i),
      vertical: 'middle',
      wrapText: true,
    };
  });
  encabezado.height = 32;

  // Un solo objeto de estilo por columna: exceljs lo reconoce y no lo vuelve a armar celda por celda.
  const estilos = columnas.map(({ tipo }, i) => {
    const { lado, formato } = TIPOS[tipo];
    const estilo = {
      font: { size: 10 },
      alignment: {
        horizontal: lado,
        vertical: 'top',
        wrapText: lado === 'left',
        ...sangria(lado, i),
      },
      border: { bottom: { style: 'thin', color: { argb: LINEA } } },
      ...(formato && { numFmt: formato }),
    };
    return {
      estilo,
      enlace: { ...estilo, font: { size: 10, underline: true, color: { argb: ENLACE } } },
      sinDato: { ...estilo, font: { size: 10, color: { argb: GRIS } } },
    };
  });
  filas.forEach((datos, n) => {
    const fila = hoja.getRow(inicio + 1 + n);
    columnas.forEach((columna, i) => {
      const celda = fila.getCell(i + 1);
      const valor = datos[columna.clave];
      celda.value = falta(valor) ? SIN_DATO : valor === '' ? null : valor;
      const { estilo, enlace, sinDato } = estilos[i];
      celda.style = falta(valor) ? sinDato : valor.hyperlink ? enlace : estilo;
    });
  });

  hoja.autoFilter = {
    from: { row: inicio, column: 1 },
    to: { row: inicio + filas.length, column: columnas.length },
  };
  hoja.pageSetup.printTitlesRow = `${inicio}:${inicio}`;
  return columnas.some((c) => c.total)
    ? ponerTotal(hoja, columnas, filas, inicio + 1, etiquetaTotal)
    : inicio + filas.length;
};

/**
 * Arma el libro. `logo` es el PNG (ArrayBuffer o Buffer) y mide 3 de ancho por 1 de alto.
 *
 * reporte: { titulo, periodo, contexto: [[etiqueta, valor]], cifras: [{ titulo, valor, tipo }], notas,
 *   generado, resumen: { columnas, filas }, detalle: { hoja, titulo?, sujeto?, columnas, filas } }
 * `detalle` puede ser una lista, una hoja por cada uno; sin él sale una sola hoja.
 * columna: { clave, titulo, tipo, ancho?, total? }
 */
export const armarReporte = (ExcelJS, reporte, logo) => {
  const { titulo, periodo, contexto, cifras, notas, generado, resumen, detalle } = reporte;
  const libro = new ExcelJS.Workbook();
  libro.creator = 'TelConHN';
  libro.created = new Date();
  // Las fórmulas ya llevan su resultado; esto las recalcula al abrir.
  libro.calcProperties.fullCalcOnLoad = true;

  const ancho = Math.max(resumen.columnas.length, cifras.length);
  const hoja = crearHoja(libro, 'Resumen', resumen.columnas, ancho);
  hoja.views = [{ showGridLines: false }];
  ponerPie(hoja, generado);

  const derecha = { horizontal: 'right' };
  textoAncho(hoja, 1, ancho, titulo, { font: { bold: true, size: 18 }, alignment: derecha });
  textoAncho(hoja, 2, ancho, periodo, {
    font: { size: 11, color: { argb: GRIS } },
    alignment: derecha,
  });
  hoja.getRow(1).height = 28;
  hoja.getRow(2).height = 20;
  hoja.addImage(libro.addImage({ buffer: logo, extension: 'png' }), {
    tl: { col: 0.05, row: 0.1 },
    ext: { width: 168, height: 56 },
    editAs: 'absolute',
  });
  lineaAmarilla(hoja, 3, ancho);

  let fila = 4;
  contexto.forEach(([etiqueta, valor]) => {
    textoAncho(hoja, fila, ancho, {
      richText: [
        { text: `${etiqueta}: `, font: { size: 10, bold: true } },
        { text: String(valor), font: { size: 10 } },
      ],
    });
    fila += 1;
  });
  hoja.getRow(fila).height = 8;
  ponerCifras(hoja, fila + 1, ancho, cifras);
  hoja.getRow(fila + 3).height = 10;
  fila = ponerTabla(hoja, resumen.columnas, resumen.filas, fila + 4, 'Total') + 2;

  textoAncho(hoja, fila, ancho, 'Notas', { font: { size: 9, bold: true } });
  notas.forEach((nota, i) => {
    textoAncho(hoja, fila + 1 + i, ancho, nota, {
      font: { size: 9, color: { argb: GRIS } },
      alignment: { vertical: 'top' },
    });
  });

  [detalle ?? []].flat().forEach((parte) => {
    const { columnas, filas } = parte;
    const lista = crearHoja(libro, parte.hoja, columnas, columnas.length);
    lista.views = [{ state: 'frozen', ySplit: 3, showGridLines: false }];
    ponerPie(lista, generado);
    textoAncho(lista, 1, columnas.length, {
      richText: [
        {
          text: `${parte.titulo ?? titulo}  `,
          font: { size: 13, bold: true, color: { argb: NEGRO } },
        },
        {
          text: [parte.sujeto, periodo].filter(Boolean).join(' · '),
          font: { size: 10, color: { argb: GRIS } },
        },
      ],
    });
    lista.getRow(1).height *= 1.6;
    lineaAmarilla(lista, 2, columnas.length);
    ponerTabla(lista, columnas, filas, 3, 'Total');
  });
  return libro;
};

/**
 * Plantillas para llenar y volver a subir: el encabezado se queda en la fila 1, que es donde lo busca la
 * importación. `comoTexto`: columnas (desde 1) con números largos, que Excel cambiaría a 1.23E+14.
 */
export const vestirPlantilla = (hoja, anchos, comoTexto = []) => {
  anchos.forEach((ancho, i) => {
    hoja.getColumn(i + 1).width = ancho;
  });
  comoTexto.forEach((n) => {
    hoja.getColumn(n).numFmt = '@';
  });
  const encabezado = hoja.getRow(1);
  encabezado.height = 24;
  anchos.forEach((_, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    celda.fill = relleno(OSCURO);
    celda.alignment = { vertical: 'middle' };
    celda.border = { bottom: { style: 'thick', color: { argb: AMARILLO } } };
  });
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
};

const limpiar = (texto) =>
  String(texto)
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

// «TelConHN_Viajes_HBN-1234_2026-12-01_a_2026-12-31.xlsx»
export const nombreReporte = (titulo, sujeto, desde, hasta) => {
  const dia = (valor) => fechaExcel(valor).toISOString().slice(0, 10);
  const dias = dia(desde) === dia(hasta) ? dia(desde) : `${dia(desde)}_a_${dia(hasta)}`;
  const partes = ['TelConHN', limpiar(titulo), limpiar(sujeto ?? '').slice(0, 40), dias];
  return `${partes.filter(Boolean).join('_')}.xlsx`;
};

/** Lo que hace falta bajar antes de armar un Excel. */
export const cargarPiezas = async () => {
  const [{ default: ExcelJS }, { default: url }] = await Promise.all([
    import('exceljs'),
    import('../../resources/images/logo-negro.png'),
  ]);
  return { ExcelJS, logo: await (await fetch(url)).arrayBuffer() };
};

export const descargarReporte = async (reporte, nombre, piezas) => {
  const { ExcelJS, logo } = piezas ?? (await cargarPiezas());
  const contenido = await armarReporte(ExcelJS, reporte, logo).xlsx.writeBuffer();
  saveAs(
    new Blob([contenido], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    nombre,
  );
};
