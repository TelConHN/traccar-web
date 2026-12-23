// Alertas: por nivel, con la evidencia dibujada en el mapa y los botones de cada desvío.
//
//   Infracción  — desvío sin autorizar, parada obligatoria sin detenerse.
//   Informativo — viajes sin datos suficientes (no es infracción: se dice por qué).
// Tocar una alerta la dibuja en el mapa; el detalle completo está en el viaje.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { makeStyles } from 'tss-react/mui';
import {
  Alert,
  Box,
  Button,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import MapView from '../map/core/MapView';
import MapCamera from '../map/MapCamera';
import { MARGEN_MAPA } from '../rutas/visual';
import MapScale from '../map/MapScale';
import MapMarkers from '../map/MapMarkers';
import { useEffectAsync } from '../reactHelper';
import LineaEnMapa from './LineaEnMapa';
import DesvioAcciones from './DesvioAcciones';
import transporteApi from './api';
import { ROJO_MAPA } from '../servicios/colores';
import Espera from '../servicios/Espera';

const useStyles = makeStyles()((theme) => ({
  contenedor: {
    display: 'grid',
    gridTemplateColumns: 'minmax(360px, 520px) 1fr',
    flexGrow: 1,
    minHeight: 0,
    [theme.breakpoints.down('md')]: {
      display: 'block',
      minHeight: 'auto',
    },
  },
  panel: {
    minHeight: 0,
    overflow: 'auto',
    padding: theme.spacing(2),
    borderRight: `1px solid ${theme.palette.divider}`,
    [theme.breakpoints.down('md')]: { borderRight: 'none', overflow: 'visible', minHeight: 'auto' },
  },
  mapa: { position: 'relative', minHeight: 0 },
  // El mapa del teléfono: debajo de la alerta que se tocó, en vez de un mapamundi vacío arriba.
  mapaEnAlerta: {
    position: 'relative',
    width: '100%',
    height: 260,
    marginTop: theme.spacing(1),
    marginBottom: theme.spacing(0.5),
    borderRadius: theme.shape.borderRadius,
    overflow: 'hidden',
  },
}));

const hoy = () => new Date().toLocaleDateString('en-CA');
const haceDias = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toLocaleDateString('en-CA');
const cuando = (d) =>
  d
    ? new Date(d).toLocaleString('es-HN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const etiquetaDe = (a) => {
  if (a.tipo === 'desvio') {
    return { abierto: 'Desvío', autorizado: 'Desvío autorizado', descartado: 'Desvío descartado' }[
      a.estado
    ];
  }
  return {
    parada_saltada: 'Parada sin detenerse',
    exceso: 'Exceso de velocidad',
    detencion: 'Detención fuera de parada',
    sin_datos: 'Sin datos',
  }[a.tipo];
};

const colorDe = (a) => {
  if (a.tipo === 'desvio')
    return a.estado === 'abierto' ? 'error' : a.estado === 'autorizado' ? 'success' : 'default';
  return { parada_saltada: 'warning', exceso: 'error', detencion: 'info' }[a.tipo] ?? 'default';
};

/// Lo que pasó, en una frase con el bus adelante: se lee sin saber qué es una «infracción».
const fraseDe = (a) => {
  const v = a.vehiculo;
  switch (a.tipo) {
    case 'desvio':
      return {
        abierto: `${v} se salió del recorrido`,
        autorizado: `${v} se desvió con permiso`,
        descartado: `${v}: desvío descartado`,
      }[a.estado];
    case 'parada_saltada':
      return `${v} no paró en ${a.parada}`;
    case 'exceso':
      return `${v} iba a ${a.maxKmh} km/h`;
    case 'detencion':
      return `${v} se quedó parado fuera de parada`;
    default:
      return `${v}: ${etiquetaDe(a).toLowerCase()}`;
  }
};

/// El círculo de color de cada aviso: el mismo tono que su etiqueta.
const PUNTO = {
  error: 'error.main',
  warning: 'warning.main',
  success: 'success.main',
  info: 'info.main',
  default: 'text.disabled',
};

const detalleDe = (a) => {
  switch (a.tipo) {
    case 'desvio':
      return `${a.metrosFuera} m fuera del recorrido${a.motivo ? ` · ${a.motivo}` : ''}`;
    case 'parada_saltada':
      return `Pasó por ${a.parada} sin detenerse`;
    case 'exceso':
      return `${a.maxKmh} km/h en un tramo de ${a.limiteKmh} durante ${a.segundos} s`;
    case 'detencion':
      return `${Math.round(a.segundos / 60)} min detenido a ${a.metrosAParada} m de una parada${a.promedioLinea != null ? ` (los demás ~${a.promedioLinea} s)` : ' (ningún otro bus para ahí)'}`;
    default:
      return a.estado === 'sin_datos'
        ? 'El bus no reportó durante su horario'
        : 'El equipo reporta con poca frecuencia: no se evaluó';
  }
};

const Alertas = ({ puedeEditar }) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const telefono = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const [desde, setDesde] = useState(() => haceDias(6));
  const [hasta, setHasta] = useState(() => hoy());
  const [pestana, setPestana] = useState(0);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [activa, setActiva] = useState(null);

  const cargar = async () => {
    try {
      setDatos(await transporteApi.alertas(desde, hasta));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };
  useEffectAsync(cargar, [desde, hasta]);

  const lista =
    pestana === 0
      ? (datos?.infracciones ?? [])
      : pestana === 1
        ? (datos?.revisar ?? [])
        : (datos?.informativas ?? []);
  const elegida = lista.find((a) => a.id === activa) ?? null;
  const encuadre = elegida?.trazo
    ? elegida.trazo.map(([lat, lon]) => [lon, lat])
    : elegida?.latitud != null
      ? [[elegida.longitud, elegida.latitud]]
      : [];

  const mapa = (
    <>
      <MapView>
        {elegida?.trazo && (
          <LineaEnMapa coordenadas={elegida.trazo} paradas={[]} color={ROJO_MAPA} resaltada />
        )}
        {elegida?.latitud != null && (
          <MapMarkers markers={[{ latitude: elegida.latitud, longitude: elegida.longitud }]} />
        )}
      </MapView>
      <MapScale />
      {encuadre.length > 0 && (
        <MapCamera
          padding={MARGEN_MAPA}
          {...(encuadre.length > 1
            ? { coordinates: encuadre }
            : { latitude: encuadre[0][1], longitude: encuadre[0][0] })}
        />
      )}
    </>
  );

  return (
    <div className={classes.contenedor}>
      <div className={classes.panel}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
          {!datos
            ? 'Avisos'
            : datos.infracciones.length + (datos.revisar?.length ?? 0) === 0
              ? 'Todo en orden estos días'
              : `${datos.infracciones.length + (datos.revisar?.length ?? 0)} cosas para mirar`}
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{ my: 1.5, '& > *': { flex: '1 1 0', minWidth: 0 } }}
        >
          <TextField
            type="date"
            size="small"
            label="Desde"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            size="small"
            label="Hasta"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
        <Tabs
          value={pestana}
          onChange={(_, v) => {
            setPestana(v);
            setActiva(null);
          }}
          variant="fullWidth"
          // Las tres a la vista también en 320 px: una pestaña detrás de una flecha no se encuentra.
          sx={{ mb: 1, '& .MuiTab-root': { minWidth: 0, px: 0.5, lineHeight: 1.25 } }}
        >
          <Tab label={`Problemas · ${datos?.infracciones.length ?? 0}`} />
          <Tab label={`Para revisar · ${datos?.revisar?.length ?? 0}`} />
          <Tab label={`Para saber · ${datos?.informativas.length ?? 0}`} />
        </Tabs>
        {!datos && !error && <Espera />}
        {error && <Alert severity="error">{error}</Alert>}
        {datos && lista.length === 0 && <Alert severity="success">Nada en estos días.</Alert>}
        <List disablePadding>
          {lista.map((a) => (
            <ListItemButton
              key={a.id}
              selected={activa === a.id}
              onClick={() => setActiva(a.id)}
              divider
              sx={{ alignItems: 'flex-start', flexDirection: 'column' }}
            >
              <Stack direction="row" spacing={1.5} sx={{ width: '100%', alignItems: 'flex-start' }}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 14,
                    height: 14,
                    mt: 0.75,
                    flexShrink: 0,
                    borderRadius: '50%',
                    bgcolor: PUNTO[colorDe(a)],
                  }}
                />
                <ListItemText
                  sx={{ my: 0 }}
                  primary={fraseDe(a)}
                  secondary={
                    <>
                      <Box component="span" sx={{ display: 'block' }}>
                        {detalleDe(a)}
                      </Box>
                      {a.linea} · {a.variante} · {cuando(a.cuando)}
                    </>
                  }
                  slotProps={{ primary: { sx: { fontWeight: 700 } } }}
                />
              </Stack>
              {telefono && activa === a.id && (
                <div className={classes.mapaEnAlerta} onClick={(e) => e.stopPropagation()}>
                  {mapa}
                </div>
              )}
              {activa === a.id && (
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ mt: 0.5 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button size="small" onClick={() => navigate(`/transporte/viajes/${a.viajeId}`)}>
                    Ver el viaje
                  </Button>
                  {puedeEditar && a.tipo === 'desvio' && a.estado === 'abierto' && (
                    <DesvioAcciones viajeId={a.viajeId} desvio={{ id: a.id }} onHecho={cargar} />
                  )}
                </Stack>
              )}
            </ListItemButton>
          ))}
        </List>
      </div>
      {!telefono && <div className={classes.mapa}>{mapa}</div>}
    </div>
  );
};

export default Alertas;
