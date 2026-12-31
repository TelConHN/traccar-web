// Compartir seguimiento: los tres tipos de enlace (TRANSPORTE.md §1b).
//
//   Personal  — una familia, un colaborador, un pasajero: su bus, en horario, su parada.
//   De grupo  — la empresa atendida o el supervisor: los buses de su grupo, sin paradas privadas.
//   Recorrido — público: para redes o un QR en la parada. Solo si ninguna parada es privada.
//
// El código se ve UNA vez, al crear o regenerar: el servidor guarda solo su hash. Por eso la
// pantalla lo muestra en un diálogo con WhatsApp, copiar y QR para imprimir, y avisa que después
// no se puede volver a ver (se regenera).
import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import PrintIcon from '@mui/icons-material/Print';
import { useEffectAsync } from '../reactHelper';
import { useConfirmar } from '../servicios/Confirmar';
import { OPERACIONES } from './operaciones';
import EnviarEnlaces from './EnviarEnlaces';
import EnlacesEnLote from './EnlacesEnLote';
import { useGuia } from './GuiaPasos';
import transporteApi from './api';
import { descargarQr } from '../common/util/descargarInforme';
import Espera from '../servicios/Espera';
import { enPractica } from '../practica/estado';
import { EnviarDePrueba, PasoDePractica } from '../practica/Practica';

const CLASE = {
  // Queda en la lista si la cuenta llevaba pasajeros y pasó a ruta pública.
  personal: 'De una persona',
  grupo: 'De grupo',
  recorrido: 'Recorrido público',
};

/// El número como lo pide WhatsApp: con código de país. Uno de ocho cifras es de Honduras. Sin
/// teléfono, WhatsApp pregunta a quién mandárselo.
const telefonoWhatsApp = (t) => {
  const n = String(t ?? '').replace(/\D/g, '');
  if (n.length === 8) return `504${n}`;
  return n.length > 8 ? n : '';
};

const fecha = (d) =>
  new Date(d).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' });

/// El mensaje de WhatsApp, con las palabras de la operación.
const mensaje = (operacion, clase, etiqueta, url) => {
  if (clase === 'recorrido') return `Seguí en vivo el bus de ${etiqueta}: ${url}`;
  if (clase === 'grupo')
    return `Este enlace muestra en vivo los buses que atienden a ${etiqueta}, en su horario: ${url}`;
  if (operacion === 'escolar')
    return `Hola. Con este enlace ves en vivo el bus de ${etiqueta} mientras va en ruta, y cuánto falta para su parada: ${url}`;
  return `Hola. Con este enlace ves en vivo tu bus mientras va en ruta y cuánto falta para tu parada: ${url}`;
};

const enlaceWhatsApp = (telefono, texto) =>
  `https://wa.me/${telefonoWhatsApp(telefono)}?text=${encodeURIComponent(texto)}`;

const Compartir = ({ operacion }) => {
  const { manda } = useGuia();
  const op = OPERACIONES[operacion];
  const hayPasajeros = Boolean(op?.pasajeros);
  const [enlaces, setEnlaces] = useState(null);
  const [pasajeros, setPasajeros] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [lineas, setLineas] = useState([]);
  const [avisos, setAvisos] = useState(null);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState(null);
  const [recienCreado, setRecienCreado] = useState(null);
  // A quién se le está mandando y quiénes siguen: «Siguiente» crea el enlace de la próxima familia.
  const [envio, setEnvio] = useState({ actual: null, cola: [] });
  const [guardando, setGuardando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const campoEnlaceRef = useRef(null);
  const qrRef = useRef(null);
  const [confirmar, dialogoConfirmar] = useConfirmar();

  const cargar = async () => {
    try {
      const [e, l] = await Promise.all([transporteApi.enlaces(), transporteApi.lineas()]);
      setEnlaces(e);
      setLineas(l);
      if (hayPasajeros) {
        const [p, g] = await Promise.all([transporteApi.pasajeros(), transporteApi.grupos()]);
        setPasajeros(p);
        setGrupos(g);
        // Es solo un dato de más: si falla, la pantalla sigue.
        setAvisos(await transporteApi.avisosDeHoy().catch(() => null));
      }
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };
  useEffectAsync(cargar, []);

  // Un contacto por fila: los hermanos comparten enlace.
  const porContacto = new Map();
  pasajeros.forEach((p) =>
    porContacto.set(p.contactoId, [...(porContacto.get(p.contactoId) ?? []), p]),
  );
  const contactos = [...porContacto].map(([id, suyos]) => {
    const personas = suyos[0].contacto?.personas ?? [];
    return {
      id,
      nombre: suyos.map((x) => x.nombre).join(', '),
      sinParada: suyos.every((x) => x.asignaciones.length === 0),
      persona: personas[0]?.nombre ?? null,
      telefono: personas.find((x) => x.telefono)?.telefono ?? null,
      correo: personas.find((x) => x.correo)?.correo ?? null,
    };
  });
  const otros = (enlaces ?? []).filter((e) => !hayPasajeros || e.clase !== 'personal');

  const enviar = async (lista) => {
    const [actual, ...cola] = lista;
    setGuardando(true);
    setError('');
    try {
      const e = await transporteApi.crearEnlace({ clase: 'personal', contactoId: actual.id });
      setCopiado(false);
      setEnvio({ actual, cola });
      setRecienCreado(e);
      await cargar();
    } catch (err) {
      setRecienCreado(null);
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };
  const variantes = lineas.flatMap((l) =>
    l.variantes.map((v) => ({ id: v.id, nombre: `${l.nombre} · ${v.nombre}` })),
  );

  const crear = async () => {
    setGuardando(true);
    setError('');
    try {
      const datos = { clase: nuevo.clase };
      if (nuevo.clase === 'grupo') datos.grupoId = nuevo.destino;
      if (nuevo.clase === 'recorrido') datos.varianteId = nuevo.destino;
      if (nuevo.venceEn) datos.venceEn = nuevo.venceEn;
      const e = await transporteApi.crearEnlace(datos);
      setNuevo(null);
      setEnvio({ actual: null, cola: [] });
      setCopiado(false);
      setRecienCreado(e);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const regenerar = async (e, actual = null) => {
    // Reactivar uno vencido no le quita nada a nadie; regenerar uno vigente, sí.
    if (e.vigente) {
      const ok = await confirmar({
        titulo: 'Mandar un enlace nuevo',
        detalle: `El enlace que ya tiene ${e.etiqueta} deja de funcionar y hay que mandarle el nuevo.`,
        accion: 'Crear el nuevo',
      });
      if (!ok) return;
    }
    try {
      setCopiado(false);
      setEnvio({ actual, cola: [] });
      setRecienCreado(await transporteApi.regenerarEnlace(e.id));
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const revocar = async (e) => {
    const ok = await confirmar({
      titulo: 'Cortar este enlace',
      detalle: `${e.etiqueta} deja de ver el seguimiento al instante.`,
      accion: 'Cortar',
    });
    if (!ok) return;
    try {
      await transporteApi.revocarEnlace(e.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  // El portapapeles falla sin HTTPS o sin permiso: entonces se deja el enlace seleccionado, listo
  // para copiarlo a mano, en vez de un botón que parece no hacer nada.
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    } catch {
      campoEnlaceRef.current?.select();
    }
  };

  const url = recienCreado ? `${window.location.origin}/seguir/${recienCreado.codigo}` : '';
  const textoWhatsApp = mensaje(operacion, recienCreado?.clase, recienCreado?.etiqueta, url);
  // El mismo QR que se ve en pantalla, en una hoja con el nombre del recorrido o de la persona.
  const descargarHojaQr = () => {
    const svg = qrRef.current.querySelector('svg');
    descargarQr(
      {
        titulo: recienCreado.etiqueta,
        texto: 'Escaneá este código con la cámara del teléfono para ver el bus en vivo.',
        url,
        trazos: [...svg.querySelectorAll('path')].map((trazo) => trazo.getAttribute('d')),
        lado: svg.viewBox.baseVal.width,
      },
      `TelConHN_QR_${recienCreado.etiqueta.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60)}.pdf`,
    ).catch((e) => setError(e.message));
  };
  const opcionesDestino = !nuevo ? [] : nuevo.clase === 'grupo' ? grupos : variantes;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{
          justifyContent: 'space-between',
          alignItems: { sm: 'center' },
          mb: 2,
        }}
      >
        <div>
          <Typography
            variant="h5"
            component="h1"
            sx={{
              fontWeight: 600,
            }}
          >
            {hayPasajeros ? 'Enlaces para seguir el bus' : 'Enlace público'}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
            }}
          >
            {hayPasajeros
              ? `Cada ${op.pasajeros.quien} recibe el suyo por WhatsApp y ve por dónde viene su bus, sin instalar nada. Solo funciona en horario de ruta.`
              : 'Cualquiera con el enlace ve por dónde viene el bus, sin instalar nada. Solo funciona en horario de ruta.'}
          </Typography>
        </div>
        {!hayPasajeros && (
          <Button
            variant={manda ? 'outlined' : 'contained'}
            onClick={() => setNuevo({ clase: 'recorrido', destino: '', venceEn: '' })}
          >
            Crear enlace
          </Button>
        )}
      </Stack>

      {!enlaces && !error && <Espera />}
      {error && !nuevo && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1 }}>
          {error}
        </Alert>
      )}
      {enlaces && hayPasajeros && contactos.length === 0 && (
        <Alert severity="info">
          Primero cargá {op.pasajeros.plural.toLowerCase()}: acá aparece cada {op.pasajeros.quien}{' '}
          con su botón para mandarle el enlace.
        </Alert>
      )}
      {avisos?.omitidos > 0 && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Hoy {avisos.omitidos} avisos por correo no salieron porque se llegó al tope por hora. A
          quien toca «Avisarme en este teléfono» en su enlace le llegan siempre.
        </Alert>
      )}
      {enlaces && contactos.length > 0 && (
        <EnlacesEnLote
          operacion={operacion}
          contactos={contactos}
          enlaces={enlaces}
          palabras={op.pasajeros}
          mensajeDe={(etiqueta, direccion) => mensaje(operacion, 'personal', etiqueta, direccion)}
          whatsappDe={enlaceWhatsApp}
          onListo={cargar}
        />
      )}
      {enlaces && contactos.length > 0 && (
        <EnviarEnlaces
          contactos={contactos}
          enlaces={enlaces}
          palabras={op.pasajeros}
          onEnviar={enviar}
          onCambiar={regenerar}
          onCortar={revocar}
        />
      )}
      {enlaces && hayPasajeros && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mt: 4, mb: 1 }}
        >
          <div>
            <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
              Otros enlaces
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Para un supervisor o una empresa que ve todos sus buses, o uno público del recorrido.
            </Typography>
          </div>
          <Button
            variant="outlined"
            onClick={() => setNuevo({ clase: 'grupo', destino: '', venceEn: '' })}
          >
            Crear otro enlace
          </Button>
        </Stack>
      )}
      {enlaces && !hayPasajeros && otros.length === 0 && (
        <Alert severity="info">
          Todavía no publicaste ningún recorrido. Creá el enlace y pegalo en tus redes, o imprimí el
          QR para las paradas.
        </Alert>
      )}

      {otros.length > 0 && (
        <List disablePadding component={Paper} variant="outlined">
          {otros.map((e, i) => (
            <ListItem key={e.id} divider={i < otros.length - 1} sx={{ flexWrap: 'wrap', gap: 1 }}>
              <ListItemText
                primary={e.etiqueta}
                secondary={`${CLASE[e.clase]} · ${e.vigente ? `vence el ${fecha(e.venceEn)}` : e.revocadoEn ? 'cortado' : 'vencido'} · ${e.usos} ${e.usos === 1 ? 'visita' : 'visitas'}${e.ultimoUsoEn ? `, última el ${fecha(e.ultimoUsoEn)}` : ''}`}
                sx={{ minWidth: 220 }}
              />
              <Stack direction="row" spacing={1}>
                <Chip
                  size="small"
                  color={e.vigente ? 'success' : 'default'}
                  label={e.vigente ? 'Funciona' : 'No funciona'}
                />
                <Button size="small" onClick={() => regenerar(e)}>
                  {e.vigente ? 'Cambiar' : 'Volver a activar'}
                </Button>
                {e.vigente && (
                  <Button size="small" color="error" onClick={() => revocar(e)}>
                    Cortar
                  </Button>
                )}
              </Stack>
            </ListItem>
          ))}
        </List>
      )}

      <Dialog open={Boolean(nuevo)} onClose={() => setNuevo(null)} fullWidth maxWidth="sm">
        <DialogTitle>Nuevo enlace</DialogTitle>
        <DialogContent>
          {nuevo && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              {/* Acá y no en la página: quedaría detrás de este diálogo, sin que nadie lo vea. */}
              {error && (
                <Alert severity="error" onClose={() => setError('')}>
                  {error}
                </Alert>
              )}
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                value={nuevo.clase}
                onChange={(_, v) => v && setNuevo({ ...nuevo, clase: v, destino: '' })}
              >
                {hayPasajeros && <ToggleButton value="grupo">Para un grupo</ToggleButton>}
                <ToggleButton value="recorrido">Recorrido público</ToggleButton>
              </ToggleButtonGroup>
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {nuevo.clase === 'grupo' &&
                  'Todos los buses que atienden a ese grupo, en su horario. Nunca muestra paradas privadas.'}
                {nuevo.clase === 'recorrido' &&
                  'Cualquiera con el enlace ve los buses de ese recorrido y cuánto falta a cada parada. Solo se puede si ninguna parada es privada.'}
              </Typography>
              <TextField
                select
                size="small"
                label={nuevo.clase === 'grupo' ? 'Grupo' : 'Recorrido'}
                value={nuevo.destino}
                onChange={(e) => setNuevo({ ...nuevo, destino: e.target.value })}
              >
                {opcionesDestino.map((o) => (
                  <MenuItem key={o.id} value={o.id}>
                    {o.nombre}
                  </MenuItem>
                ))}
              </TextField>
              {opcionesDestino.length === 0 && (
                <Alert severity="info">
                  {nuevo.clase === 'grupo' && 'Primero creá un grupo.'}
                  {nuevo.clase === 'recorrido' && 'Primero creá un recorrido.'}
                </Alert>
              )}
              <TextField
                type="date"
                size="small"
                label="Vence (opcional)"
                helperText="Si lo dejás vacío, dura lo normal para tu tipo de transporte."
                value={nuevo.venceEn}
                onChange={(e) => setNuevo({ ...nuevo, venceEn: e.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNuevo(null)}>Cancelar</Button>
          <Button variant="contained" disabled={guardando || !nuevo?.destino} onClick={crear}>
            Crear enlace
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(recienCreado)}
        onClose={() => setRecienCreado(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Enlace listo
          {envio.cola.length > 0 && (
            <Typography component="span" sx={{ color: 'text.secondary', ml: 1 }}>
              · faltan {envio.cola.length}
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          <PasoDePractica />
          {recienCreado && (
            <Stack
              spacing={1.5}
              sx={{
                alignItems: 'center',
              }}
            >
              <Typography
                sx={{
                  fontWeight: 600,
                  textAlign: 'center',
                }}
              >
                {recienCreado.etiqueta}
              </Typography>
              <Box ref={qrRef} sx={{ p: 1.5, bgcolor: '#fff', borderRadius: 1 }}>
                <QRCodeSVG value={url} size={200} includeMargin />
              </Box>
              <TextField
                size="small"
                fullWidth
                value={url}
                inputRef={campoEnlaceRef}
                slotProps={{ htmlInput: { readOnly: true } }}
                onFocus={(e) => e.target.select()}
              />
              <Alert severity="warning" sx={{ width: '100%' }}>
                Mandalo ahora: al cerrar no se puede volver a ver. Si se pierde, se crea otro y este
                deja de funcionar.
              </Alert>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, p: 2 }}>
          {enPractica() ? (
            <EnviarDePrueba key={recienCreado?.codigo} texto={textoWhatsApp} />
          ) : (
            <Button
              variant="contained"
              size="large"
              startIcon={<WhatsAppIcon />}
              href={enlaceWhatsApp(envio.actual?.telefono, textoWhatsApp)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {envio.actual?.telefono
                ? `Enviar al ${envio.actual.telefono}`
                : 'Enviar por WhatsApp'}
            </Button>
          )}
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'center' }}>
            <Button startIcon={<ContentCopyIcon />} onClick={copiar}>
              {copiado ? 'Copiado' : 'Copiar'}
            </Button>
            <Button startIcon={<PrintIcon />} onClick={descargarHojaQr}>
              QR para imprimir (PDF)
            </Button>
          </Stack>
          {envio.cola.length > 0 && (
            <Button variant="outlined" disabled={guardando} onClick={() => enviar(envio.cola)}>
              Siguiente: {envio.cola[0].nombre}
            </Button>
          )}
          <Button data-aprender="cerrar-enlace" onClick={() => setRecienCreado(null)}>
            {envio.cola.length > 0 ? 'Seguir después' : 'Listo'}
          </Button>
        </DialogActions>
      </Dialog>
      {dialogoConfirmar}
    </Box>
  );
};

export default Compartir;
