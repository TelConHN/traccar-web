// El PDF de Combustible sale del mismo Excel que arma el servidor (FuelReportExcel.java): se lee el archivo
// y se dibuja lo que dice, celda por celda. Así los dos no pueden decir cosas distintas.
import { escribir } from '../../common/pdf/texto';

const ROJO = 'C00000';
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const LADOS = { left: 'texto', center: 'corto', right: 'decimal' };

const esRoja = (celda) => Boolean(celda.font?.color?.argb?.endsWith(ROJO));

// Lo mismo que se ve en Excel, según el formato de la celda.
const leerTexto = (celda) => {
  const { value: valor, numFmt: formato = '' } = celda;
  if (valor === null || valor === undefined) return '';
  if (valor instanceof Date) {
    if (formato === '[h]:mm') {
      // La librería entrega las horas trabajadas como fecha: se devuelven a días de Excel.
      return escribir(Math.round(valor.getTime() / 60000 + 25569 * 1440) / 1440, 'duracion');
    }
    if (formato === 'hh:mm') return escribir(valor, 'hora');
    if (formato.includes('hh:mm')) return escribir(valor, 'fechaHora');
    return `${DIAS[valor.getUTCDay()]} ${escribir(valor, 'fecha')}`;
  }
  if (typeof valor === 'number') {
    const numero = escribir(valor, formato.includes('0.0') ? 'decimal' : 'entero');
    return formato.includes('≈') ? `≈ ${numero}` : numero;
  }
  return celda.text;
};

const leerCelda = (celda) => {
  const texto = leerTexto(celda);
  return texto && esRoja(celda) ? { text: texto, rojo: true } : texto;
};

// El encabezado de la tabla es la fila que Excel repite en cada página, y la tabla llega hasta donde
// llega el filtro; una hoja sin filas no lleva filtro.
const leerTabla = (hoja) => {
  const encabezado = Number(hoja.pageSetup.printTitlesRow.split(':')[0]);
  const columnas = [];
  hoja.getRow(encabezado).eachCell((celda, n) => {
    columnas.push({
      clave: `c${n}`,
      titulo: celda.text,
      tipo: LADOS[celda.alignment?.horizontal] ?? 'texto',
      ancho: hoja.getColumn(n).width,
    });
  });
  const ultima = hoja.autoFilter ? Number(hoja.autoFilter.match(/\d+$/)[0]) : encabezado;
  const filas = [];
  for (let n = encabezado + 1; n <= ultima; n += 1) {
    const fila = hoja.getRow(n);
    filas.push(
      Object.fromEntries(columnas.map(({ clave }, i) => [clave, leerCelda(fila.getCell(i + 1))])),
    );
  }
  return { encabezado, ultima, columnas, filas };
};

/** `contenido` es el Excel (ArrayBuffer). Devuelve el informe que recibe `armarPdf`. */
export const leerCombustible = async (ExcelJS, contenido) => {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido);
  const [hoja, ...otras] = libro.worksheets;
  const { encabezado, ultima, columnas, filas } = leerTabla(hoja);

  const contexto = [];
  for (let n = 4; n < encabezado - 4; n += 1) {
    const [etiqueta, valor] = hoja.getCell(n, 1).value.richText;
    contexto.push([etiqueta.text.replace(/: $/, ''), valor.text]);
  }
  const cifras = [];
  hoja.getRow(encabezado - 2).eachCell((celda, n) => {
    if (celda.master !== celda) return;
    const valor = hoja.getCell(encabezado - 3, n);
    cifras.push({
      titulo: celda.text,
      valor: leerTexto(valor),
      tipo: typeof valor.value === 'string' ? 'texto' : 'decimal',
      rojo: esRoja(valor),
    });
  });
  const total = hoja.getRow(ultima + 1);
  const notas = [];
  for (let n = ultima + 2; n <= hoja.rowCount; n += 1) {
    if (hoja.getCell(n, 1).text) notas.push(hoja.getCell(n, 1).text);
  }

  const detalle = otras.map((otra) => {
    const tabla = leerTabla(otra);
    if (!tabla.filas.length) {
      // «Sin cargas ni pérdidas en el periodo»: en el PDF no ocupa una hoja entera.
      const aviso = otra.getCell(tabla.encabezado + 1, 1).text;
      if (aviso) notas.push(aviso);
    }
    return { ...tabla, titulo: otra.getCell(1, 1).value.richText[0].text.trim() };
  });

  return {
    titulo: hoja.getCell(1, 1).text,
    periodo: hoja.getCell(2, 1).text,
    contexto,
    cifras,
    notas,
    resumen: {
      columnas,
      filas,
      totales: columnas.map((_, i) => leerTexto(total.getCell(i + 1))),
    },
    detalle,
  };
};
