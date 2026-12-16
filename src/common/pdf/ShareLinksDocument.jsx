import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PdfFooter, PdfHeader } from './PdfHeaderFooter';
import { ESTADOS, claveDe, fechaHora } from '../../settings/common/shareFormat';

const s = StyleSheet.create({
  page: {
    paddingTop: 18,
    paddingBottom: 50,
    paddingLeft: 40,
    paddingRight: 40,
    fontFamily: 'Helvetica',
    fontSize: 8.5,
    color: '#000',
  },
  title: { textAlign: 'center', fontFamily: 'Helvetica-Bold', fontSize: 14, marginBottom: 3 },
  item: { textAlign: 'center', fontFamily: 'Helvetica-Bold', fontSize: 10.5, marginBottom: 3 },
  subtitle: { textAlign: 'center', fontSize: 8.5, color: '#555', marginBottom: 2 },
  tabla: { marginTop: 10 },
  encabezado: {
    flexDirection: 'row',
    backgroundColor: '#333333',
    borderBottom: '2pt solid #FFC800',
    color: '#fff',
    fontFamily: 'Helvetica-Bold',
  },
  fila: { flexDirection: 'row', borderBottom: '0.5pt solid #ccc' },
  celda: { paddingVertical: 5, paddingHorizontal: 4 },
  negrita: { fontFamily: 'Helvetica-Bold' },
  chica: { fontSize: 7 },
});

const COLOR = { active: '#1b7f43', expired: '#555', removed: '#b3261e' };

// Un correo no tiene espacios donde cortar: el que no cabe en la columna se parte en la arroba.
const partir = (correo) => (correo.length > 34 ? correo.replace('@', '\n@') : correo);

// Más corta que en pantalla, para que quepa en un renglón de la columna.
const fechaCorta = (fecha) =>
  fecha
    ? new Date(fecha).toLocaleString('es-HN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '—';

const textoCorreos = (share) => share.emails.map(partir).join('\n') || '—';

// `peso` es el ancho relativo: se reparten el ancho de la hoja entre las columnas que haya.
const armarColumnas = ({ conVehiculo, conCuenta }) => [
  ...(conVehiculo
    ? [{ titulo: 'Vehículo o grupo', peso: 20, celda: (x) => x.objectName, negrita: true }]
    : []),
  ...(conCuenta ? [{ titulo: 'Compartido por', peso: 18, celda: (x) => x.ownerName }] : []),
  { titulo: 'Para quién', peso: 20, celda: (x) => x.name || 'Sin nombre', negrita: !conVehiculo },
  { titulo: 'Enviado por correo a', peso: 31, celda: textoCorreos },
  { titulo: 'Creado', peso: 21, celda: (x) => fechaCorta(x.created) },
  { titulo: 'Vence o venció', peso: 21, celda: (x) => fechaCorta(x.expiration) },
];

const ShareLinksDocument = ({
  titulo,
  filtros,
  generadoPor,
  generadoEl,
  shares,
  conVehiculo = false,
  conCuenta = false,
}) => {
  const columnas = armarColumnas({ conVehiculo, conCuenta });
  const pesoEstado = 16;
  const total = columnas.reduce((suma, c) => suma + c.peso, pesoEstado);
  const ancho = (peso) => ({ width: `${(peso / total) * 100}%` });

  return (
    <Document title={`Enlaces compartidos - ${titulo}`} author="TelConHN">
      <Page size="LETTER" orientation={conVehiculo ? 'landscape' : 'portrait'} style={s.page}>
        <PdfHeader />
        <Text style={s.title}>ENLACES COMPARTIDOS</Text>
        <Text style={s.item}>{titulo}</Text>
        <Text style={s.subtitle}>{filtros}</Text>
        <Text style={s.subtitle}>
          {shares.length} enlace(s) · Generado por {generadoPor} el {fechaHora(generadoEl)}
        </Text>
        <View style={s.tabla}>
          <View style={s.encabezado} fixed>
            {columnas.map((c) => (
              <Text key={c.titulo} style={[s.celda, ancho(c.peso)]}>
                {c.titulo}
              </Text>
            ))}
            <Text style={[s.celda, ancho(pesoEstado)]}>Estado</Text>
          </View>
          {shares.map((share) => (
            <View key={claveDe(share)} style={s.fila} wrap={false}>
              {columnas.map((c) => (
                <Text
                  key={c.titulo}
                  style={[s.celda, ancho(c.peso), ...(c.negrita ? [s.negrita] : [])]}
                >
                  {c.celda(share)}
                </Text>
              ))}
              <View style={[s.celda, ancho(pesoEstado)]}>
                <Text style={[s.negrita, { color: COLOR[share.status] }]}>
                  {ESTADOS[share.status]}
                </Text>
                {share.removed && <Text style={s.chica}>{fechaCorta(share.removed)}</Text>}
              </View>
            </View>
          ))}
        </View>
        <PdfFooter />
      </Page>
    </Document>
  );
};

export default ShareLinksDocument;
