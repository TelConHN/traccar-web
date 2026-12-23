// «Mi respaldo»: un archivo por mes con todo lo de la cuenta (servicio «Reportes y respaldo»).
//
// Traccar arma cada día de madrugada y lo guarda (TaskBackups); acá solo se listan los meses guardados y se
// descargan. Sin el servicio, la misma página cuenta qué trae y cómo pedirlo: nunca un menú que lleva a un error.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { saveAs } from 'file-saver';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import PlayCircleFilledIcon from '@mui/icons-material/PlayCircleFilled';
import PauseCircleFilledIcon from '@mui/icons-material/PauseCircleFilled';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import TimelineIcon from '@mui/icons-material/Timeline';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PageLayout from '../common/components/PageLayout';
import { allowedReportKeys } from '../common/util/permissions';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useAsyncTask } from '../reactHelper';
import { whatsappTelcon } from '../servicios/contacto';
import ReportsMenu from './components/ReportsMenu';

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const ESPERA_MS = 5000;
const INTENTOS = 12;

const nombreMes = (clave) => {
  const [anio, mes] = clave.split('-').map(Number);
  const nombre = MESES[mes - 1];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`;
};

// «Mes completo», «Del 3 al 30 de noviembre» o, el mes en curso, «Del 1 al 22 · se completa cada noche».
const detalleMes = ({ month, days, firstDay, lastDay }) => {
  const [anio, mes] = month.split('-').map(Number);
  const hoy = new Date();
  const enCurso = hoy.getFullYear() === anio && hoy.getMonth() + 1 === mes;
  if (enCurso) {
    return `Del ${firstDay} al ${lastDay} · se completa cada noche`;
  }
  const diasDelMes = new Date(anio, mes, 0).getDate();
  if (days === diasDelMes) {
    return 'Mes completo';
  }
  const rango = `Del ${firstDay} al ${lastDay} de ${MESES[mes - 1]}`;
  return days === lastDay - firstDay + 1 ? rango : `${rango} (${days} días)`;
};

const megas = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

const QUE_TRAE = [
  [
    <PlayCircleFilledIcon key="i" />,
    'Viajes',
    'Salida, llegada, duración y distancia de cada viaje.',
  ],
  [<PauseCircleFilledIcon key="i" />, 'Paradas', 'Dónde se detuvo cada vehículo y cuánto tiempo.'],
  [
    <NotificationsActiveIcon key="i" />,
    'Eventos',
    'Alertas y avisos: encendido, geocercas, velocidad.',
  ],
  [
    <FormatListBulletedIcon key="i" />,
    'Resumen por día',
    'Distancia, velocidades y horas de motor.',
  ],
  [<TimelineIcon key="i" />, 'Recorridos', 'Cada punto que mandó el GPS, un archivo por vehículo.'],
];

const INFORMES_PLAN = [
  [
    <PlayCircleFilledIcon key="i" />,
    'Viajes y paradas',
    'Cuándo salió, a dónde llegó y cuánto se detuvo.',
  ],
  [
    <FormatListBulletedIcon key="i" />,
    'Resumen',
    'Distancia y horas de motor por día o por vehículo.',
  ],
  [
    <NotificationsActiveIcon key="i" />,
    'Eventos',
    'Todas las alertas, para revisarlas cuando quieras.',
  ],
  [
    <TrendingUpIcon key="i" />,
    'Gráficas y posiciones',
    'Velocidad, voltaje y cada punto del recorrido.',
  ],
  [
    <SaveAltIcon key="i" />,
    'Mi respaldo',
    'Cada mes, todo en un archivo para guardar. Te avisamos por correo.',
  ],
];

const Lista = ({ filas }) => (
  <Stack spacing={1.5}>
    {filas.map(([icono, titulo, texto]) => (
      <Stack key={titulo} direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
        <Box sx={{ color: 'primary.main', display: 'flex', pt: 0.25 }}>{icono}</Box>
        <div>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {titulo}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {texto}
          </Typography>
        </div>
      </Stack>
    ))}
  </Stack>
);

const SinServicio = ({ soloRecorrido }) => (
  <Stack spacing={2}>
    <div>
      <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
        Más informes y tu respaldo
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {soloRecorrido ? 'Hoy tenés el recorrido. ' : ''}
        Con «Reportes y respaldo» tenés todos estos informes y una copia de cada mes para guardar.
      </Typography>
    </div>
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Lista filas={INFORMES_PLAN} />
    </Paper>
    <div>
      <Button
        variant="contained"
        startIcon={<WhatsAppIcon />}
        href={whatsappTelcon('Hola, quiero agregar «Reportes y respaldo» a mi cuenta.')}
        target="_blank"
        rel="noreferrer"
        sx={{ width: { xs: '100%', sm: 'auto' } }}
      >
        Pedirlo por WhatsApp
      </Button>
    </div>
  </Stack>
);

const ConServicio = () => {
  const user = useSelector((state) => state.session.user);
  const [meses, setMeses] = useState(null);
  const [bajando, setBajando] = useState(null);
  const [listos, setListos] = useState([]);
  const [error, setError] = useState(null);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/reports/backup/months', { signal });
    setMeses(await response.json());
  }, []);

  const retencion = Number(user.attributes?.['data.positionRetentionDays'] ?? 30);

  const descargar = async (mes) => {
    setError(null);
    setBajando({ mes, bytes: 0, espera: false });
    try {
      for (let intento = 0; intento < INTENTOS; intento += 1) {
        const response = await fetch(`api/reports/backup?month=${mes}`);
        if (response.status === 503) {
          setBajando({ mes, bytes: 0, espera: true });
          await new Promise((resolve) => {
            setTimeout(resolve, ESPERA_MS);
          });
        } else if (!response.ok) {
          throw new Error((await response.text()) || 'No se pudo descargar el respaldo.');
        } else {
          const reader = response.body.getReader();
          const partes = [];
          let bytes = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            partes.push(value);
            bytes += value.length;
            setBajando({ mes, bytes, espera: false });
          }
          saveAs(new Blob(partes, { type: 'application/zip' }), `respaldo-${mes}.zip`);
          setListos((actual) => [...actual, mes]);
          return;
        }
      }
      throw new Error('Hay muchas descargas al mismo tiempo. Probá de nuevo en un rato.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBajando(null);
    }
  };

  return (
    <Stack spacing={2}>
      <div>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
          Mi respaldo
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Todo lo de un mes en un solo archivo. Se abre con Excel.
        </Typography>
      </div>

      <Alert severity="info">
        {retencion < 0
          ? 'Tus recorridos se guardan sin límite. Igual conviene tener tu copia de cada mes.'
          : `La plataforma guarda los recorridos ${retencion} días. Descargá tu respaldo cada mes y guardalo: es tu copia y no vence.`}{' '}
        Te avisamos por correo cuando esté listo el de cada mes.
      </Alert>

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {!meses && <LinearProgress />}
      {meses?.length === 0 && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            Tu primer respaldo se prepara esta noche
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Mañana lo encontrás aquí, con los días que la plataforma todavía guarda.
          </Typography>
        </Paper>
      )}
      {meses?.length > 0 && (
        <Stack spacing={1}>
          {meses.map((m, i) => {
            const esteBajando = bajando?.mes === m.month;
            const listo = listos.includes(m.month);
            let texto = 'Descargar';
            let icono = listo ? <CheckCircleIcon /> : <SaveAltIcon />;
            if (esteBajando) {
              icono = <CircularProgress size={16} color="inherit" />;
              if (bajando.espera) {
                texto = 'En fila…';
              } else {
                texto = bajando.bytes > 0 ? megas(bajando.bytes) : 'Preparando…';
              }
            }
            return (
              <Paper
                key={m.month}
                variant="outlined"
                sx={{
                  p: 2,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  alignItems: 'center',
                }}
              >
                <Box sx={{ flex: '1 1 12rem', minWidth: 0 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {nombreMes(m.month)}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {detalleMes(m)}
                    {listo && ' · ya lo descargaste'}
                  </Typography>
                </Box>
                <Button
                  variant={i === 0 && !listo ? 'contained' : 'outlined'}
                  startIcon={icono}
                  disabled={bajando != null}
                  onClick={() => descargar(m.month)}
                  sx={{ flex: { xs: '1 1 100%', sm: '0 0 auto' }, minWidth: '10rem' }}
                >
                  {texto}
                </Button>
              </Paper>
            );
          })}
        </Stack>
      )}
      {bajando?.espera && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Hay muchas descargas al mismo tiempo. Se intenta de nuevo solo, no cierres esta pantalla.
        </Typography>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
          Qué trae el archivo
        </Typography>
        <Lista filas={QUE_TRAE} />
      </Paper>
    </Stack>
  );
};

const BackupPage = () => {
  const user = useSelector((state) => state.session.user);
  const informes = allowedReportKeys(user);
  const conServicio = informes.includes('backup');

  return (
    <PageLayout
      menu={<ReportsMenu />}
      breadcrumbs={['reportTitle', conServicio ? 'Mi respaldo' : 'Más informes']}
    >
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 3 } }}>
        {conServicio ? <ConServicio /> : <SinServicio soloRecorrido={informes.length <= 1} />}
      </Container>
    </PageLayout>
  );
};

export default BackupPage;
