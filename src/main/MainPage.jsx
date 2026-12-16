import { lazy, Suspense, useState, useCallback, useEffect, useRef } from 'react';
import { Paper } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import DeviceList from './DeviceList';
import TourGuiado, { useTour } from '../servicios/TourGuiado';
import BotonIntroduccion from '../servicios/BotonIntroduccion';
import { pasosMapa } from '../servicios/pasosTour';
import BottomMenu from '../common/components/BottomMenu';
import StatusCard from '../common/components/StatusCard';
import { devicesActions } from '../store';
import usePersistedState from '../common/util/usePersistedState';
import EventsDrawer from './EventsDrawer';
import useFilter from './useFilter';
import useDeviceOwners from './useDeviceOwners';
import MainToolbar from './MainToolbar';
import { useAttributePreference } from '../common/util/preferences';
import useFeatures from '../common/util/useFeatures';

const MainMap = lazy(() => import('./MainMap'));

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    [theme.breakpoints.up('md')]: {
      position: 'fixed',
      left: 0,
      top: 0,
      height: `calc(100% - ${theme.spacing(3)})`,
      width: theme.dimensions.drawerWidthDesktop,
      margin: theme.spacing(1.5),
      zIndex: 3,
    },
    [theme.breakpoints.down('md')]: {
      height: '100%',
      width: '100%',
    },
  },
  header: {
    pointerEvents: 'auto',
    zIndex: 6,
  },
  footer: {
    pointerEvents: 'auto',
    zIndex: 5,
  },
  middle: {
    flex: 1,
    display: 'grid',
    minHeight: 0,
  },
  contentMap: {
    pointerEvents: 'auto',
    gridArea: '1 / 1',
  },
  contentList: {
    pointerEvents: 'auto',
    gridArea: '1 / 1',
    zIndex: 4,
    display: 'flex',
    minHeight: 0,
  },
}));

const MainPage = () => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const theme = useTheme();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const mapOnSelect = useAttributePreference('mapOnSelect', true);

  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  // Para la introducción: qué tiene esta cuenta, para no explicarle lo que no va a encontrar.
  const vehiculos = useSelector((state) => Object.values(state.devices.items));
  const esDemo = vehiculos.some((d) => d.attributes?.demo === true);
  const posiciones = useSelector((state) => Object.values(state.session.positions));
  const posicionesConSensor = {
    fuel: posiciones.some((p) => p?.attributes?.fuel !== undefined),
    temp1: posiciones.some((p) => p?.attributes?.temp1 !== undefined),
  };
  const tour = useTour('mapa', vehiculos.length > 0);
  // Si la introducción abrió una tarjeta para explicarla, la cierra al terminar: la pantalla
  // queda como la persona la tenía.
  const tarjetaDelTourRef = useRef(false);
  const mostrarTarjeta = () => {
    if (!desktop) setDevicesOpen(false);
    if (selectedDeviceId) return;
    const conPosicion = vehiculos.find((d) => positions[d.id]) ?? vehiculos[0];
    if (!conPosicion) return;
    tarjetaDelTourRef.current = true;
    dispatch(devicesActions.selectId(conPosicion.id));
  };
  const ocultarTarjeta = () => {
    if (tarjetaDelTourRef.current) {
      tarjetaDelTourRef.current = false;
      dispatch(devicesActions.selectId(null));
    }
  };
  const cerrarTour = () => {
    ocultarTarjeta();
    if (!desktop) setDevicesOpen(false);
    tour.cerrar();
  };
  const positions = useSelector((state) => state.session.positions);
  const [filteredPositions, setFilteredPositions] = useState([]);
  const selectedPosition = filteredPositions.find(
    (position) => selectedDeviceId && position.deviceId === selectedDeviceId,
  );

  const [filteredDevices, setFilteredDevices] = useState([]);

  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = usePersistedState('deviceFilter', {
    statuses: [],
    groups: [],
    geofences: [],
  });
  const [filterSort, setFilterSort] = usePersistedState('filterSort', '');
  const [filterMap, setFilterMap] = usePersistedState('filterMap', false);

  const [devicesOpen, setDevicesOpen] = useState(desktop);
  const [eventsOpen, setEventsOpen] = useState(false);

  const onEventsClick = useCallback(() => setEventsOpen(true), [setEventsOpen]);

  useEffect(() => {
    if (!desktop && mapOnSelect && selectedDeviceId) {
      setDevicesOpen(false);
    }
  }, [desktop, mapOnSelect, selectedDeviceId]);

  const owners = useDeviceOwners();

  useFilter(
    keyword,
    filter,
    filterSort,
    filterMap && !features.disableDeviceList,
    positions,
    setFilteredDevices,
    setFilteredPositions,
    owners,
  );

  return (
    <div className={classes.root}>
      {desktop && (
        <Suspense fallback={null}>
          <MainMap
            filteredPositions={filteredPositions}
            selectedPosition={selectedPosition}
            onEventsClick={onEventsClick}
          />
        </Suspense>
      )}
      <div className={classes.sidebar} data-tour="lista-vehiculos">
        {!features.disableDeviceList && (
          <Paper square elevation={3} className={classes.header}>
            <MainToolbar
              filteredDevices={filteredDevices}
              devicesOpen={devicesOpen}
              setDevicesOpen={setDevicesOpen}
              keyword={keyword}
              setKeyword={setKeyword}
              filter={filter}
              setFilter={setFilter}
              filterSort={filterSort}
              setFilterSort={setFilterSort}
              filterMap={filterMap}
              setFilterMap={setFilterMap}
              owners={owners}
            />
          </Paper>
        )}
        <div className={classes.middle}>
          {!desktop && (
            <div className={classes.contentMap}>
              <Suspense fallback={null}>
                <MainMap
                  filteredPositions={filteredPositions}
                  selectedPosition={selectedPosition}
                  onEventsClick={onEventsClick}
                />
              </Suspense>
            </div>
          )}
          {!features.disableDeviceList && (
            <Paper
              square
              className={classes.contentList}
              style={devicesOpen ? {} : { visibility: 'hidden' }}
              data-tour="lista-contenido"
            >
              <DeviceList devices={filteredDevices} />
            </Paper>
          )}
        </div>
        {desktop && !features.disableTabs && (
          <div className={classes.footer}>
            <BottomMenu />
          </div>
        )}
      </div>
      {/* La primera vez que alguien entra, la introducción se abre sola: antes caía en un mapa
          con puntos y nadie le decía qué era cada cosa. Después queda en «Ver introducción». */}
      <BotonIntroduccion onAbrir={tour.abrir} />
      <TourGuiado
        abierto={tour.abierto}
        onCerrar={cerrarTour}
        pasos={pasosMapa({
          mostrarLista: (telefono) => telefono && setDevicesOpen(true),
          mostrarTarjeta,
          ocultarTarjeta,
          demo: Boolean(esDemo),
          conRutas: vehiculos.some((d) => d.attributes?.rutas === true),
          conTransporte: vehiculos.some((d) => d.attributes?.transporte === true),
          sensores: [
            posicionesConSensor.fuel ? 'combustible' : null,
            posicionesConSensor.temp1 ? 'temperatura' : null,
          ].filter(Boolean),
        })}
      />
      <EventsDrawer open={eventsOpen} onClose={() => setEventsOpen(false)} />
      {selectedDeviceId && !features.disableStatusCard && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={selectedPosition}
          forceExpanded={tour.abierto}
          onClose={() => dispatch(devicesActions.selectId(null))}
          desktopPadding={features.disableDeviceList ? 0 : theme.dimensions.drawerWidthDesktop}
        />
      )}
    </div>
  );
};

export default MainPage;
