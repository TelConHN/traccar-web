import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Fab,
  IconButton,
  Paper,
  Slider,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import TuneIcon from '@mui/icons-material/Tune';
import DownloadIcon from '@mui/icons-material/Download';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import FastForwardIcon from '@mui/icons-material/FastForward';
import FastRewindIcon from '@mui/icons-material/FastRewind';
import NavigationIcon from '@mui/icons-material/Navigation';
import ZoomOutMapIcon from '@mui/icons-material/ZoomOutMap';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import MapView from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import MapRoutePoints from '../map/MapRoutePoints';
import MapPositionMarkers from '../map/MapPositionMarkers';
import { formatTime } from '../common/util/formatter';
import ReportFilter from '../reports/components/ReportFilter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useCatchCallback } from '../reactHelper';
import MapCamera from '../map/MapCamera';
import MapFollowPosition from '../map/MapFollowPosition';
import MapGeofence from '../map/MapGeofence';
import StatusCard from '../common/components/StatusCard';
import MapScale from '../map/MapScale';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';
import MapOverlay from '../map/overlay/MapOverlay';

// Tope de marcas ("ticks") dibujadas en el slider. Cada marca es un elemento
// del DOM: con un recorrido de 20.000 posiciones eran 20.000 <span>, que React
// además reconciliaba en CADA cambio de índice — cada click de avanzar y cada
// tick de la reproducción. Eso es lo que dejaba la pestaña sin responder, no
// el mapa. Pasado este tope las marcas se omiten: a esa cantidad ya se
// superponen en un borrón sin información, y `step={1}` deja exactamente los
// mismos valores seleccionables que tenía `step={null}` con una marca por
// posición, así que el slider se comporta igual.
const MAX_SLIDER_MARKS = 200;

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    zIndex: 3,
    left: 0,
    top: 0,
    margin: theme.spacing(1.5),
    width: theme.dimensions.drawerWidthDesktop,
    // El hueco al lado del botón de centrar no debe tapar el mapa.
    pointerEvents: 'none',
    '& > *': {
      pointerEvents: 'auto',
    },
    [theme.breakpoints.down('md')]: {
      width: '100%',
      margin: 0,
    },
  },
  // Debajo del panel, a la izquierda: ahí no lo tapan ni la tarjeta del vehículo (abajo) ni los
  // controles del mapa (derecha).
  follow: {
    alignSelf: 'flex-start',
    margin: theme.spacing(1.5, 0, 0, 0),
    textTransform: 'none',
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(0.5, 0, 0, 1),
    },
  },
  title: {
    flexGrow: 1,
  },
  slider: {
    width: '100%',
  },
  controls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formControlLabel: {
    height: '100%',
    width: '100%',
    paddingRight: theme.spacing(1),
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(2),
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(1),
    },
    [theme.breakpoints.up('md')]: {
      marginTop: theme.spacing(1),
    },
  },
}));

const ReplayPage = () => {
  const t = useTranslation();
  const { classes } = useStyles();
  const navigate = useNavigate();
  const timerRef = useRef();
  const panelRef = useRef(null);
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('md'));

  const [searchParams] = useSearchParams();

  const defaultDeviceId = useSelector((state) => state.devices.selectedId);

  const [positions, setPositions] = useState([]);
  const [index, setIndex] = useState(0);
  const [selectedDeviceId, setSelectedDeviceId] = useState(defaultDeviceId);
  const [showCard, setShowCard] = useState(false);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  // Cámara sobre el vehículo («Centrar en el vehículo»). Mover el mapa a mano la suelta.
  const [following, setFollowing] = useState(false);
  const [panelHeight, setPanelHeight] = useState(0);
  // Cada vuelta a «Ver todo el recorrido» monta de nuevo MapCamera, que encuadra la ruta entera.
  const [overview, setOverview] = useState(0);

  const loaded = Boolean(from && to && !loading && positions.length);

  const deviceName = useSelector((state) => {
    if (selectedDeviceId) {
      const device = state.devices.items[selectedDeviceId];
      if (device) {
        return device.name;
      }
    }
    return null;
  });

  useEffect(() => {
    if (!from && !to) {
      setPositions([]);
    }
  }, [from, to, setPositions]);

  useEffect(() => {
    if (playing && positions.length > 0) {
      timerRef.current = setInterval(() => {
        setIndex((index) => index + 1);
      }, 500);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [playing, positions]);

  useEffect(() => {
    if (index >= positions.length - 1) {
      clearInterval(timerRef.current);
      setPlaying(false);
    }
  }, [index, positions]);

  const onPointClick = useCallback(
    (_, index) => {
      setIndex(index);
    },
    [setIndex],
  );

  const onMarkerClick = useCallback(
    (positionId) => {
      setShowCard(!!positionId);
    },
    [setShowCard],
  );

  const onRelease = useCallback(() => setFollowing(false), []);

  const toggleFollow = () => {
    if (following) {
      setOverview((value) => value + 1);
    } else {
      // En el teléfono el panel ocupa el ancho arriba: el vehículo se centra en el mapa que queda libre.
      setPanelHeight(phone ? panelRef.current.offsetHeight : 0);
    }
    setFollowing(!following);
  };

  const onShow = useCatchCallback(
    async ({ deviceIds, from, to }) => {
      const deviceId = deviceIds.find(() => true);
      setLoading(true);
      setSelectedDeviceId(deviceId);
      const query = new URLSearchParams({ deviceId, from, to });
      try {
        const response = await fetchOrThrow(`api/positions?${query.toString()}`);
        setIndex(0);
        setFollowing(false);
        // Descarta fixes en "null island" (lat 0, lon 0): un solo punto así dibuja
        // una recta desde la ruta real hasta el Golfo de Guinea y obliga a la
        // cámara a alejarse para que quepa. Se filtra aquí, una vez, para que
        // ningún hijo (línea, puntos, cámara) lo vea.
        const positions = (await response.json()).filter(
          (position) => position.latitude !== 0 || position.longitude !== 0,
        );
        setPositions(positions);
        if (!positions.length) {
          throw Error(t('sharedNoData'));
        }
        setFilterOpen(false);
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  const handleDownload = () => {
    const query = new URLSearchParams({ deviceId: selectedDeviceId, from, to });
    window.location.assign(`api/positions/kml?${query.toString()}`);
  };

  return (
    <div className={classes.root}>
      <MapView>
        <MapOverlay />
        <MapGeofence />
        <MapRoutePath positions={positions} />
        <MapRoutePoints positions={positions} onClick={onPointClick} showSpeedControl />
        {index < positions.length && (
          <MapPositionMarkers
            positions={[positions[index]]}
            onMarkerClick={onMarkerClick}
            titleField="fixTime"
          />
        )}
      </MapView>
      <MapScale />
      <MapCamera key={overview} positions={positions} />
      {following && index < positions.length && (
        <MapFollowPosition
          latitude={positions[index].latitude}
          longitude={positions[index].longitude}
          offsetY={(panelHeight - (showCard ? theme.dimensions.popupMapOffset : 0)) / 2}
          onRelease={onRelease}
        />
      )}
      <div className={classes.sidebar} ref={panelRef}>
        <Paper elevation={3} square>
          <Toolbar>
            <IconButton edge="start" sx={{ mr: 2 }} onClick={() => navigate(-1)}>
              <BackIcon />
            </IconButton>
            <Typography variant="h6" className={classes.title}>
              {t('reportReplay')}
            </Typography>
            {loaded && (
              <>
                <IconButton onClick={handleDownload}>
                  <DownloadIcon />
                </IconButton>
                <IconButton edge="end" onClick={() => setFilterOpen((open) => !open)}>
                  <TuneIcon />
                </IconButton>
              </>
            )}
          </Toolbar>
        </Paper>
        <Paper className={classes.content} square>
          {loaded && !filterOpen && (
            <>
              <Typography variant="subtitle1" align="center">
                {deviceName}
              </Typography>
              <Slider
                className={classes.slider}
                max={positions.length - 1}
                step={1}
                marks={
                  positions.length <= MAX_SLIDER_MARKS
                    ? positions.map((_, index) => ({ value: index }))
                    : false
                }
                value={index}
                onChange={(_, index) => setIndex(index)}
              />
              <div className={classes.controls}>
                <Typography variant="caption">{`${index + 1}/${positions.length}`}</Typography>
                <IconButton
                  onClick={() => setIndex((index) => index - 1)}
                  disabled={playing || index <= 0}
                >
                  <FastRewindIcon />
                </IconButton>
                <IconButton
                  onClick={() => setPlaying(!playing)}
                  disabled={index >= positions.length - 1}
                >
                  {playing ? <PauseIcon /> : <PlayArrowIcon />}
                </IconButton>
                <IconButton
                  onClick={() => setIndex((index) => index + 1)}
                  disabled={playing || index >= positions.length - 1}
                >
                  <FastForwardIcon />
                </IconButton>
                <Typography variant="caption">
                  {formatTime(positions[index].fixTime, 'seconds')}
                </Typography>
              </div>
            </>
          )}
          <div style={{ display: loaded && !filterOpen ? 'none' : 'block' }}>
            <ReportFilter onShow={onShow} deviceType="single" loading={loading} />
          </div>
        </Paper>
        {loaded && !filterOpen && (
          <Fab
            variant="extended"
            size="medium"
            color={following ? 'default' : 'primary'}
            className={classes.follow}
            onClick={toggleFollow}
          >
            {following ? (
              <ZoomOutMapIcon fontSize="small" sx={{ mr: 1 }} />
            ) : (
              <NavigationIcon fontSize="small" sx={{ mr: 1 }} />
            )}
            {t(following ? 'replayShowRoute' : 'replayCenterVehicle')}
          </Fab>
        )}
      </div>
      {showCard && index < positions.length && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={positions[index]}
          onClose={() => setShowCard(false)}
          disableActions
        />
      )}
    </div>
  );
};

export default ReplayPage;
