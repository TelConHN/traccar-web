// Los enlaces de todas las familias de una vez: un Excel para mandarlos por donde la escuela ya les
// escribe, y renovar la fecha sin que nadie tenga que recibir otro.
import { useState } from 'react';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EventRepeatIcon from '@mui/icons-material/EventRepeat';
import transporteApi from './api';

/// De a cuántos se le piden al servidor.
const TANDA = 500;

/// Hasta cuándo se ofrece renovar: el fin del próximo ciclo escolar, o seis meses en lo demás.
const fechaPropuesta = (operacion) => {
  const hoy = new Date();
  if (operacion === 'escolar') return `${hoy.getFullYear() + (hoy.getMonth() >= 8 ? 1 : 0)}-11-30`;
  hoy.setMonth(hoy.getMonth() + 6);
  return hoy.toLocaleDateString('en-CA');
};

const armarExcel = async (filas) => {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Enlaces');
  hoja.columns = [
    { header: 'Nombre', width: 32 },
    { header: 'Contacto', width: 28 },
    { header: 'Teléfono', width: 16 },
    { header: 'Correo', width: 28 },
    { header: 'Enlace', width: 48 },
    { header: 'Mensaje', width: 60 },
    { header: 'WhatsApp', width: 14 },
  ];
  hoja.getRow(1).font = { bold: true };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
  filas.forEach((f) => {
    const fila = hoja.addRow([
      f.nombre,
      f.persona ?? '',
      f.telefono ?? '',
      f.correo ?? '',
      f.url,
      f.mensaje,
    ]);
    if (f.telefono) {
      fila.getCell(7).value = { text: 'Enviar', hyperlink: f.whatsapp };
      fila.getCell(7).font = { color: { argb: 'FF0563C1' }, underline: true };
    }
  });
  return libro.xlsx.writeBuffer();
};

const EnlacesEnLote = ({
  operacion,
  contactos,
  enlaces,
  palabras,
  mensajeDe,
  whatsappDe,
  onListo,
}) => {
  const [dialogo, setDialogo] = useState(null);
  const [avance, setAvance] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [venceEn, setVenceEn] = useState(() => fechaPropuesta(operacion));

  const conParada = contactos.filter((c) => !c.sinParada);
  const vigentes = new Map(
    enlaces.filter((e) => e.clase === 'personal' && e.vigente).map((e) => [e.contactoId, e]),
  );
  const sinEnlace = conParada.filter((c) => !vigentes.has(c.id));
  const sinAbrir = conParada.filter((c) => vigentes.get(c.id)?.usos === 0);
  const tienen = enlaces.some((e) => e.clase === 'personal' && !e.revocadoEn);

  const descargar = async (lista, rehacer) => {
    setDialogo(null);
    setError('');
    setAviso('');
    const porId = new Map(lista.map((c) => [c.id, c]));
    const filas = [];
    let fallo = '';
    for (let i = 0; i < lista.length && !fallo; i += TANDA) {
      setAvance(Math.round((i / lista.length) * 100));
      try {
        const r = await transporteApi.enlacesEnLote(
          lista.slice(i, i + TANDA).map((c) => c.id),
          rehacer,
        );
        r.enlaces.forEach((e) => {
          const c = porId.get(e.contactoId);
          const url = `${window.location.origin}/seguir/${e.codigo}`;
          const mensaje = mensajeDe(e.etiqueta, url);
          filas.push({ ...c, url, mensaje, whatsapp: whatsappDe(c.telefono, mensaje) });
        });
      } catch (e) {
        fallo = e.message;
      }
    }
    // Aunque una tanda falle, lo ya creado se entrega: esos códigos no se pueden volver a ver.
    try {
      if (filas.length) {
        saveAs(new Blob([await armarExcel(filas)]), `enlaces-${palabras.quienes}.xlsx`);
        setAviso(
          `Se bajó un Excel con ${filas.length} ${filas.length === 1 ? 'enlace' : 'enlaces'}. Guardalo: tiene el acceso de cada ${palabras.quien}.`,
        );
      }
    } catch {
      fallo = 'No se pudo armar el Excel. Usá «Volver a sacar los que nadie abrió».';
    }
    if (fallo) setError(fallo);
    setAvance(null);
    onListo();
  };

  const renovar = async () => {
    setDialogo(null);
    setError('');
    setAviso('');
    try {
      const { renovados } = await transporteApi.renovarEnlaces(venceEn);
      setAviso(
        renovados
          ? `Listo: ${renovados} ${renovados === 1 ? 'enlace dura' : 'enlaces duran'} hasta esa fecha. Nadie tiene que recibir otro.`
          : 'Todos los enlaces ya duraban hasta esa fecha o más.',
      );
      onListo();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
        {sinEnlace.length > 1 && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            disabled={avance !== null}
            onClick={() => setDialogo('nuevos')}
          >
            Excel con {sinEnlace.length} enlaces
          </Button>
        )}
        {sinAbrir.length > 1 && (
          <Button disabled={avance !== null} onClick={() => setDialogo('rehacer')}>
            Volver a sacar los que nadie abrió ({sinAbrir.length})
          </Button>
        )}
        {tienen && (
          <Button startIcon={<EventRepeatIcon />} onClick={() => setDialogo('renovar')}>
            Renovar la fecha
          </Button>
        )}
      </Stack>
      {avance !== null && <LinearProgress variant="determinate" value={avance} sx={{ mb: 1.5 }} />}
      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}
      {aviso && (
        <Alert severity="success" onClose={() => setAviso('')} sx={{ mb: 1.5 }}>
          {aviso}
        </Alert>
      )}

      <Dialog open={Boolean(dialogo)} onClose={() => setDialogo(null)} fullWidth maxWidth="xs">
        <DialogTitle>
          {dialogo === 'renovar'
            ? 'Renovar la fecha'
            : dialogo === 'rehacer'
              ? 'Volver a sacar los que nadie abrió'
              : 'Excel con los enlaces'}
        </DialogTitle>
        <DialogContent>
          {dialogo === 'nuevos' && (
            <Typography>
              Crea el enlace de {sinEnlace.length} {palabras.quienes} y baja un Excel con el mensaje
              de cada una, para mandarlo por el sistema de mensajes que ya usan o con el botón de
              WhatsApp de cada fila. Los enlaces no se pueden volver a ver: guardá el archivo.
            </Typography>
          )}
          {dialogo === 'rehacer' && (
            <Typography>
              Crea enlaces nuevos para {sinAbrir.length} {palabras.quienes} que tienen uno y no lo
              abrieron. El que ya les mandaste deja de funcionar. A quien ya lo abrió no se le
              cambia nada.
            </Typography>
          )}
          {dialogo === 'renovar' && (
            <Stack spacing={2}>
              <Typography>
                Los enlaces que ya tienen siguen siendo los mismos y duran hasta la fecha que
                elijas. No renueva los que cortaste ni los de quienes están de baja.
              </Typography>
              <TextField
                type="date"
                label="Duran hasta"
                value={venceEn}
                onChange={(e) => setVenceEn(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogo(null)}>Cancelar</Button>
          {dialogo === 'renovar' ? (
            <Button variant="contained" disabled={!venceEn} onClick={renovar}>
              Renovar
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={() =>
                dialogo === 'rehacer' ? descargar(sinAbrir, true) : descargar(sinEnlace, false)
              }
            >
              Crear y bajar
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};

export default EnlacesEnLote;
