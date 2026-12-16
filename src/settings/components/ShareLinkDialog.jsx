// Cómo mandar un enlace de Compartir. Es el mismo diálogo al crearlo y después, desde la lista de
// activos: WhatsApp, copiar, correo o QR. Todo lo de enviar está acá para no repartirlo en la página.
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import EmailIcon from '@mui/icons-material/Email';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SendIcon from '@mui/icons-material/Send';
import QrCodeIcon from '@mui/icons-material/QrCode';
import { QRCode } from 'react-qr-code';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { esCorreo } from '../common/useLinkedPeople';

const MAX_CORREOS = 5;

const separar = (texto) => texto.split(/[\s,;]+/).filter(Boolean);

const sinRepetir = (correos) => {
  const vistos = new Set();
  return correos.filter((correo) => {
    const clave = correo.toLowerCase();
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
};

// `personas`: [{ email, name }] de las cuentas enlazadas. `recientes`: correos usados antes.
const ShareLinkDialog = ({
  share,
  endpoint,
  itemName,
  nuevo,
  hasta,
  personas,
  recientes,
  onEnviado,
  onClose,
}) => {
  const emailEnabled = useSelector((state) => state.session.server.emailEnabled);

  const [correos, setCorreos] = useState([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [verQr, setVerQr] = useState(false);
  const campoRef = useRef(null);

  const link = `${document.baseURI}?token=${share.token}`;
  const mensaje = `Le comparto la ubicación en vivo de ${itemName}. Toque el enlace para verla (funciona hasta el ${hasta}): ${link}`;

  const nombres = new Map(personas.map((p) => [p.email.toLowerCase(), p.name]));
  const opciones = sinRepetir([...personas.map((p) => p.email), ...recientes]);

  const agregar = (valores) => {
    setCorreos(sinRepetir(valores.flatMap(separar)));
    setTexto('');
    setResultado(null);
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
    } catch {
      // Sin permiso para copiar (pasa dentro de algunas apps): queda seleccionado para copiarlo a mano.
      campoRef.current?.focus();
      campoRef.current?.select();
    }
  };

  const enviar = async () => {
    const destinos = sinRepetir([...correos, ...separar(texto)]);
    setCorreos(destinos);
    setTexto('');
    const malo = destinos.find((correo) => !esCorreo(correo));
    if (malo) {
      setResultado({ tipo: 'error', texto: `Revise este correo, no está bien escrito: ${malo}` });
      return;
    }
    if (destinos.length > MAX_CORREOS) {
      setResultado({ tipo: 'error', texto: `Puede enviar a ${MAX_CORREOS} correos a la vez.` });
      return;
    }
    setEnviando(true);
    setResultado(null);
    try {
      const body = new URLSearchParams();
      destinos.forEach((correo) => body.append('email', correo));
      const response = await fetchOrThrow(`${endpoint}/${share.id}/email`, {
        method: 'POST',
        body,
      });
      const { sent, failed } = await response.json();
      setCorreos(failed);
      setResultado(
        failed.length
          ? {
              tipo: 'warning',
              texto: `${sent.length ? `Enviado a ${sent.join(', ')}. ` : ''}No se pudo enviar a ${failed.join(', ')}. Puede intentar de nuevo o mandarlo por WhatsApp.`,
            }
          : { tipo: 'success', texto: `Enviado a ${sent.join(', ')}` },
      );
      onEnviado();
    } catch (error) {
      setResultado({ tipo: 'error', texto: error.message });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {nuevo ? (
          <CheckCircleIcon color="success" fontSize="large" />
        ) : (
          <SendIcon color="primary" fontSize="large" />
        )}
        {nuevo ? '¡Enlace listo! Ahora mándelo' : 'Mandar el enlace'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="textSecondary">
            Quien lo reciba solo lo toca y ve {itemName} en el mapa, sin usuario ni contraseña.
            Funciona hasta el {hasta}.
          </Typography>
          <Button
            fullWidth
            size="large"
            variant="contained"
            startIcon={<WhatsAppIcon />}
            href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ bgcolor: '#1b8f4c', color: '#fff', '&:hover': { bgcolor: '#15713c' } }}
          >
            Mandar por WhatsApp
          </Button>
          <Button
            fullWidth
            size="large"
            variant="outlined"
            color={copiado ? 'success' : 'primary'}
            startIcon={<ContentCopyIcon />}
            onClick={copiar}
          >
            {copiado ? 'Copiado. Ya puede pegarlo' : 'Copiar enlace'}
          </Button>
          <TextField
            size="small"
            fullWidth
            value={link}
            inputRef={campoRef}
            onFocus={(e) => e.target.select()}
            slotProps={{ htmlInput: { readOnly: true, 'aria-label': 'Enlace' } }}
          />

          {emailEnabled && (
            <>
              <Divider>o por correo</Divider>
              <Autocomplete
                multiple
                freeSolo
                options={opciones}
                value={correos}
                inputValue={texto}
                filterSelectedOptions
                onInputChange={(_, valor, motivo) => {
                  if (motivo === 'input' && /[\s,;]$/.test(valor) && valor.trim()) {
                    agregar([...correos, valor]);
                  } else {
                    setTexto(valor);
                  }
                }}
                onChange={(_, valores) => agregar(valores)}
                groupBy={(correo) =>
                  nombres.has(correo.toLowerCase()) ? 'Sus personas enlazadas' : 'Usados antes'
                }
                filterOptions={(lista, { inputValue }) => {
                  const buscado = inputValue.trim().toLowerCase();
                  return lista.filter((correo) =>
                    `${correo} ${nombres.get(correo.toLowerCase()) || ''}`
                      .toLowerCase()
                      .includes(buscado),
                  );
                }}
                getOptionLabel={(correo) => correo}
                renderOption={({ key, ...props }, correo) => (
                  <Box component="li" key={key} {...props}>
                    <div>
                      <Typography variant="body2">
                        {nombres.get(correo.toLowerCase()) || correo}
                      </Typography>
                      {nombres.has(correo.toLowerCase()) && (
                        <Typography variant="caption" color="textSecondary">
                          {correo}
                        </Typography>
                      )}
                    </div>
                  </Box>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="¿A qué correo?"
                    placeholder={correos.length ? '' : 'nombre@correo.com'}
                    helperText={
                      personas.length
                        ? 'Toque para elegir a una de sus personas, o escriba un correo.'
                        : 'Puede escribir varios, separados por un espacio.'
                    }
                  />
                )}
              />
              <Button
                fullWidth
                size="large"
                variant="outlined"
                startIcon={<EmailIcon />}
                loading={enviando}
                loadingPosition="start"
                disabled={!correos.length && !texto.trim()}
                onClick={enviar}
              >
                {enviando ? 'Enviando…' : 'Enviar correo'}
              </Button>
              {resultado && <Alert severity={resultado.tipo}>{resultado.texto}</Alert>}
            </>
          )}

          <Button startIcon={<QrCodeIcon />} onClick={() => setVerQr(!verQr)}>
            {verQr ? 'Ocultar código QR' : 'Mostrar código QR'}
          </Button>
          {verQr && (
            <Box sx={{ textAlign: 'center' }}>
              <QRCode
                value={link}
                size={220}
                style={{ backgroundColor: 'white', padding: 16, maxWidth: '100%', height: 'auto' }}
              />
              <Typography variant="body2" color="textSecondary">
                La otra persona lo abre apuntando con la cámara de su teléfono.
              </Typography>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Listo</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ShareLinkDialog;
