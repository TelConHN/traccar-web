// Compartir un vehículo o un grupo. Se puede tener varios enlaces a la vez, cada uno con su nombre y su
// vencimiento: quitar el del mecánico no le corta el suyo a la familia. Abajo quedan los que ya terminaron.
import { useCallback, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import ShareLocationIcon from '@mui/icons-material/ShareLocation';
import AddLinkIcon from '@mui/icons-material/AddLink';
import AssessmentIcon from '@mui/icons-material/Assessment';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import ActiveShareCard from './components/ActiveShareCard';
import ShareHistoryPanel from './components/ShareHistoryPanel';
import ShareLinkDialog from './components/ShareLinkDialog';
import { useAsyncTask, useCatch } from '../reactHelper';
import { useConfirmar } from '../servicios/Confirmar';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { falta, fechaHora, nombreDe } from './common/shareFormat';
import useLinkedPeople from './common/useLinkedPeople';

// El ejemplo de cada una ayuda a elegir a quien no sabe cuánto poner.
const duraciones = [
  { key: 'hora', label: '1 hora', ejemplo: 'Una grúa', sumar: [1, 'hour'] },
  { key: 'dia', label: '1 día', ejemplo: 'El taller', sumar: [1, 'day'] },
  { key: 'semana', label: '1 semana', ejemplo: 'Un viaje', sumar: [1, 'week'] },
  { key: 'mes', label: '1 mes', ejemplo: 'La familia', sumar: [1, 'month'] },
  { key: 'otra', label: 'Otra fecha', ejemplo: 'Usted la elige' },
];

const formatoInput = (fecha) => fecha.locale('en').format('YYYY-MM-DDTHH:mm');

const SharePage = () => {
  const navigate = useNavigate();
  const { classes } = useSettingsStyles();

  const { type, id } = useParams();
  const endpoint = `api/share/${type}/${id}`;

  const item = useSelector((state) =>
    type === 'group' ? state.groups.items[id] : state.devices.items[id],
  );

  const [shares, setShares] = useState(null);
  const personas = useLinkedPeople();
  const [duracion, setDuracion] = useState('dia');
  const [otraFecha, setOtraFecha] = useState(() => formatoInput(dayjs().add(1, 'week')));
  const [nombre, setNombre] = useState('');
  const [creando, setCreando] = useState(false);
  const [abierto, setAbierto] = useState(null);
  const [vista, setVista] = useState('activos');
  const [confirmar, dialogoConfirmar] = useConfirmar();

  const itemName = item?.name ?? '';

  const cargar = useCallback(
    async (signal) => {
      const response = await fetchOrThrow(endpoint, { signal });
      setShares(await response.json());
    },
    [endpoint],
  );
  const recargar = useCatch(() => cargar());

  useAsyncTask(({ signal }) => cargar(signal), [cargar]);

  const vencimiento = () => {
    const { sumar } = duraciones.find((d) => d.key === duracion);
    return sumar ? dayjs().add(...sumar) : dayjs(otraFecha);
  };
  const vence = vencimiento();
  const fechaValida = vence.isValid() && vence.isAfter(dayjs());

  const crear = useCatch(async () => {
    setCreando(true);
    try {
      const response = await fetchOrThrow(endpoint, {
        method: 'POST',
        body: new URLSearchParams({ expiration: vencimiento().toISOString(), name: nombre }),
      });
      setAbierto({ share: await response.json(), nuevo: true });
      setNombre('');
      recargar();
    } finally {
      setCreando(false);
    }
  });

  const quitar = useCatch(async (share) => {
    const seguro = await confirmar({
      titulo: `¿Quitar «${nombreDe(share)}»?`,
      detalle: `Quien tenga este enlace ya no podrá ver ${itemName}. Los demás enlaces siguen funcionando.`,
      accion: 'Quitar',
    });
    if (seguro) {
      await fetchOrThrow(`${endpoint}/${share.id}`, { method: 'DELETE' });
      recargar();
    }
  });

  const activos = shares?.filter((s) => s.status === 'active') ?? [];
  const primero = activos.reduce(
    (a, b) => (!a || new Date(b.expiration) < new Date(a.expiration) ? b : a),
    null,
  );
  const recientes = shares?.flatMap((s) => s.emails) ?? [];

  const resumen = () => {
    if (!shares) return 'Revisando sus enlaces…';
    if (!activos.length) return 'Ahora nadie lo puede ver con un enlace';
    const uno = activos.length === 1;
    return `${uno ? '1 enlace activo · vence' : `${activos.length} enlaces activos · el primero vence`} en ${falta(primero.expiration)}`;
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['sharedShare']}>
      <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <ShareLocationIcon sx={{ fontSize: { xs: 40, md: 52 } }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2">Compartir ubicación</Typography>
              <Typography
                variant="h5"
                component="h1"
                sx={{ fontWeight: 600, lineHeight: 1.2, overflowWrap: 'anywhere' }}
              >
                {itemName}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {resumen()}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" className={classes.container}>
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            alignItems: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          <Paper elevation={2} sx={{ p: { xs: 2, md: 3 } }}>
            <Stack spacing={2.5}>
              <div>
                <Typography variant="h6" component="h2">
                  Nuevo enlace
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Quien lo reciba solo puede ver la ubicación: no puede cambiar nada.
                </Typography>
              </div>
              <div>
                <Typography variant="subtitle1" gutterBottom>
                  1. ¿Por cuánto tiempo?
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1,
                    gridTemplateColumns: 'repeat(auto-fit, minmax(104px, 1fr))',
                  }}
                >
                  {duraciones.map((d) => {
                    const elegida = duracion === d.key;
                    return (
                      <ButtonBase
                        key={d.key}
                        aria-pressed={elegida}
                        onClick={() => setDuracion(d.key)}
                        sx={{
                          flexDirection: 'column',
                          p: 1.25,
                          borderRadius: 1,
                          border: 2,
                          borderColor: elegida ? 'primary.main' : 'divider',
                          bgcolor: elegida ? 'primary.main' : 'transparent',
                          color: elegida ? 'primary.contrastText' : 'text.primary',
                          '&:focus-visible': { outline: '2px solid', outlineOffset: 2 },
                        }}
                      >
                        <Typography sx={{ fontWeight: 600 }}>{d.label}</Typography>
                        <Typography variant="caption">{d.ejemplo}</Typography>
                      </ButtonBase>
                    );
                  })}
                </Box>
              </div>
              {duracion === 'otra' && (
                <TextField
                  label="Funciona hasta"
                  type="datetime-local"
                  value={otraFecha}
                  onChange={(e) => setOtraFecha(e.target.value)}
                  error={!fechaValida}
                  helperText={fechaValida ? '' : 'Elija una fecha que no haya pasado.'}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              )}
              {fechaValida && (
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <EventBusyIcon color="action" />
                  <Typography variant="body2">
                    Deja de funcionar solo el <strong>{fechaHora(vence)}</strong>. También puede
                    quitarlo antes.
                  </Typography>
                </Stack>
              )}
              <div>
                <Typography variant="subtitle1" gutterBottom>
                  2. ¿Para quién es? (opcional)
                </Typography>
                <TextField
                  fullWidth
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Mi esposa, el mecánico…"
                  helperText="Quien lo recibe no lo ve. Le sirve para saber después cuál quitar."
                  slotProps={{ htmlInput: { maxLength: 60, 'aria-label': '¿Para quién es?' } }}
                />
              </div>
              <Button
                size="large"
                variant="contained"
                startIcon={<AddLinkIcon />}
                loading={creando}
                loadingPosition="start"
                onClick={crear}
                disabled={!fechaValida}
              >
                Crear enlace
              </Button>
            </Stack>
          </Paper>

          <div>
            <Tabs
              value={vista}
              onChange={(_, valor) => setVista(valor)}
              variant="fullWidth"
              sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
            >
              <Tab value="activos" label={`Activos (${activos.length})`} />
              <Tab value="historial" label={`Historial (${shares?.length ?? 0})`} />
            </Tabs>
            {!shares && <LinearProgress />}
            {shares && vista === 'activos' && (
              <Stack spacing={1.5}>
                {!activos.length && (
                  <Alert severity="info">
                    Ahora nadie puede ver {itemName} con un enlace. Cree uno y aparecerá aquí.
                  </Alert>
                )}
                {activos.map((share) => (
                  <ActiveShareCard
                    key={share.id}
                    share={share}
                    onMandar={() => setAbierto({ share, nuevo: false })}
                    onQuitar={() => quitar(share)}
                  />
                ))}
              </Stack>
            )}
            {shares && vista === 'historial' && (
              <ShareHistoryPanel shares={shares} titulo={itemName} personas={personas} />
            )}
            <Button
              fullWidth
              sx={{ mt: 2 }}
              startIcon={<AssessmentIcon />}
              onClick={() => navigate('/reports/shares')}
            >
              Ver los enlaces de todos los vehículos
            </Button>
          </div>
        </Box>

        <div className={classes.buttons}>
          <Button variant="outlined" onClick={() => navigate(-1)}>
            Volver
          </Button>
        </div>
      </Container>
      {abierto && (
        <ShareLinkDialog
          key={abierto.share.id}
          share={abierto.share}
          endpoint={endpoint}
          itemName={itemName}
          nuevo={abierto.nuevo}
          hasta={fechaHora(abierto.share.expiration)}
          personas={personas}
          recientes={recientes}
          onEnviado={recargar}
          onClose={() => setAbierto(null)}
        />
      )}
      {dialogoConfirmar}
    </PageLayout>
  );
};

export default SharePage;
