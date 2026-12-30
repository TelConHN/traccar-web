import { useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { Rnd } from 'react-rnd';
import dayjs from 'dayjs';
import { ButtonBase, IconButton, Link, Menu, MenuItem, Paper, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import CloseIcon from '@mui/icons-material/Close';
import RouteIcon from '@mui/icons-material/Route';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SpeedIcon from '@mui/icons-material/Speed';
import PlaceIcon from '@mui/icons-material/Place';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import KeyIcon from '@mui/icons-material/Key';
import BoltIcon from '@mui/icons-material/Bolt';
import BatteryStdIcon from '@mui/icons-material/BatteryStd';
import PersonIcon from '@mui/icons-material/Person';
import TimerIcon from '@mui/icons-material/Timer';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import LockIcon from '@mui/icons-material/Lock';
import NotificationsIcon from '@mui/icons-material/Notifications';
import SensorsIcon from '@mui/icons-material/Sensors';

import { useTranslation } from './LocalizationProvider';
import RemoveDialog from './RemoveDialog';
import PositionValue from './PositionValue';
import AttributeName from './AttributeName';
import CargaResumen from './CargaResumen';
import QuickControls from './QuickControls';
import StoppedTime from './StoppedTime';
import {
  useAdministrator,
  useDeviceReadonly,
  useReportAllowed,
  useFeatureDenied,
  useRestriction,
} from '../util/permissions';
import usePositionAttributes from '../attributes/usePositionAttributes';
import { withDeviceLabels } from '../util/deviceKind';
import { devicesActions } from '../../store';
import { useCatch, useCatchCallback } from '../../reactHelper';
import { useAttributePreference } from '../util/preferences';
import usePersistedState from '../util/usePersistedState';
import movingSpeed from '../util/movingSpeed';
import speedLimit from '../util/speedLimit';
import { speedUnitString, volumeFromLiters, volumeUnitString } from '../util/converter';
import { formatStatus, formatTime } from '../util/formatter';
import { dibujo3d, esColor3d, gira3d, svg3dColor } from '../../map/core/vehiculos3d';
import fetchOrThrow from '../util/fetchOrThrow';

// Ícono de cada dato del detalle; los que no están aquí llevan uno genérico.
const ICONS = {
  fixTime: AccessTimeIcon,
  deviceTime: AccessTimeIcon,
  serverTime: AccessTimeIcon,
  speed: SpeedIcon,
  obdSpeed: SpeedIcon,
  distance: RouteIcon,
  totalDistance: RouteIcon,
  odometer: RouteIcon,
  obdOdometer: RouteIcon,
  fuel: LocalGasStationIcon,
  fuelLevel: LocalGasStationIcon,
  fuelUsed: LocalGasStationIcon,
  fuelConsumption: LocalGasStationIcon,
  ignition: KeyIcon,
  power: BoltIcon,
  battery: BatteryStdIcon,
  batteryLevel: BatteryStdIcon,
  io113: BatteryStdIcon,
  driverUniqueId: PersonIcon,
  hours: TimerIcon,
  temp1: ThermostatIcon,
  temp2: ThermostatIcon,
  temp3: ThermostatIcon,
  temp4: ThermostatIcon,
  geofenceIds: PlaceIcon,
  blocked: LockIcon,
};

// Franja de arriba: verde en línea, rojo sin conexión. Gris si no se sabe o si la posición es de un
// momento pasado (recorrido, evento), donde el estado de ahora no dice nada.
const STATUS_COLORS = { online: '#1b7a36', offline: '#b3261e' };
const NEUTRAL_COLOR = '#4a5660';

// Menos que esto entre tocar y soltar la franja es un toque, no un arrastre.
const TAP_DISTANCE = 5;

const useStyles = makeStyles()((theme, { desktopPadding }) => ({
  card: {
    pointerEvents: 'auto',
    width: theme.dimensions.popupMaxWidth,
    maxWidth: `calc(100vw - ${theme.spacing(2.5)})`,
    borderRadius: 20,
  },
  strip: {
    position: 'relative',
    display: 'block',
    width: '100%',
    minHeight: 84,
    padding: theme.spacing(1.5, 17, 1.5, 2),
    borderRadius: '20px 20px 0 0',
    color: theme.palette.common.white,
    textAlign: 'start',
    '&.Mui-focusVisible': {
      outline: `3px solid ${theme.palette.common.white}`,
      outlineOffset: -6,
    },
  },
  vehicle: {
    position: 'absolute',
    right: 32,
    top: -14,
    width: 108,
    height: 108,
    pointerEvents: 'none',
    filter: 'drop-shadow(0 5px 5px rgba(0, 0, 0, 0.4))',
  },
  photo: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: '50%',
    height: '100%',
    objectFit: 'cover',
    borderTopRightRadius: 20,
    // Se funde con la franja del estado.
    maskImage: 'linear-gradient(to right, transparent, black 35%)',
    pointerEvents: 'none',
  },
  stripPhoto: {
    minHeight: 112,
    paddingRight: '46%',
  },
  chevronPhoto: {
    borderRadius: '50%',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  chevron: {
    position: 'absolute',
    right: 6,
    top: '50%',
    transform: 'translateY(-50%)',
  },
  headline: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.1,
  },
  speed: {
    fontSize: 34,
    letterSpacing: '-0.02em',
  },
  unit: {
    fontSize: 15,
    fontWeight: 500,
  },
  stopped: {
    fontSize: 17,
    fontWeight: 500,
    lineHeight: 1.3,
  },
  chips: {
    // Pasa por encima del borde del dibujo o la foto, para ir en una sola línea.
    position: 'relative',
    marginRight: theme.spacing(-9),
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.5),
    marginTop: theme.spacing(0.75),
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '2px 8px 2px 6px',
    borderRadius: 99,
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 1.3,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    '& svg': {
      fontSize: 15,
    },
  },
  chipOver: {
    color: '#b3261e',
    backgroundColor: theme.palette.common.white,
  },
  name: {
    marginTop: theme.spacing(0.5),
    fontWeight: 500,
    lineHeight: 1.25,
    overflowWrap: 'anywhere',
  },
  // En pantallas bajas (teléfono acostado) se desliza todo lo que va bajo la franja.
  body: {
    maxHeight: 'max(96px, calc(100dvh - 375px))',
    overflow: 'auto',
    borderRadius: '0 0 20px 20px',
  },
  location: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 0.5, 1, 1.75),
  },
  locationText: {
    flexGrow: 1,
    minWidth: 0,
    paddingTop: theme.spacing(0.25),
    overflowWrap: 'anywhere',
    // «Mostrar dirección» (AddressValue, archivo original de Traccar) es un enlace de una línea:
    // 16 px de alto para el dedo. Se agranda solo el área que se toca (40 px); el margen negativo
    // deja el texto exactamente donde estaba.
    '& a': {
      display: 'inline-block',
      padding: '12px 0',
      margin: '-12px 0',
    },
  },
  close: {
    width: 44,
    height: 44,
    flexShrink: 0,
  },
  details: {
    // En teléfonos bajos cede alto para que el vehículo siga a la vista arriba de la tarjeta.
    maxHeight: 'clamp(110px, calc(100dvh - 590px), 240px)',
    overflow: 'auto',
    padding: theme.spacing(1.5, 2),
    borderTop: `1px solid ${theme.palette.divider}`,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(1.5),
  },
  item: {
    display: 'flex',
    gap: theme.spacing(1),
    minWidth: 0,
  },
  itemText: {
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
  itemName: {
    display: 'block',
    lineHeight: 1.25,
    fontSize: 13,
  },
  actions: {
    display: 'flex',
    padding: theme.spacing(0.5),
    borderTop: `1px solid ${theme.palette.divider}`,
  },
  action: {
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 56,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing(0.25),
    borderRadius: 12,
    fontFamily: theme.typography.fontFamily,
    fontSize: 13,
    color: theme.palette.primary.main,
    '&.Mui-focusVisible': {
      backgroundColor: theme.palette.action.focus,
    },
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
    '&.Mui-disabled': {
      color: theme.palette.text.disabled,
    },
  },
  root: {
    pointerEvents: 'none',
    position: 'fixed',
    zIndex: 5,
    left: '50%',
    [theme.breakpoints.up('md')]: {
      left: `calc(50% + ${desktopPadding} / 2)`,
      bottom: theme.spacing(3),
    },
    [theme.breakpoints.down('md')]: {
      left: '50%',
      bottom: `calc(${theme.spacing(3)} + ${theme.dimensions.bottomBarHeight}px)`,
    },
    transform: 'translateX(-50%)',
  },
}));

const StatusItem = ({ attribute, name, content }) => {
  const { classes } = useStyles({ desktopPadding: 0 });
  const Icon = ICONS[attribute] ?? SensorsIcon;

  return (
    <div className={classes.item}>
      <Icon fontSize="small" color="action" aria-hidden />
      <div className={classes.itemText}>
        <Typography component="span" color="textSecondary" className={classes.itemName}>
          {name}
        </Typography>
        <Typography component="div" variant="body2" fontWeight={500}>
          {content}
        </Typography>
      </div>
    </div>
  );
};

const CardAction = ({ icon, label, ...props }) => {
  const { classes } = useStyles({ desktopPadding: 0 });
  return (
    <ButtonBase className={classes.action} {...props}>
      {icon}
      {label}
    </ButtonBase>
  );
};

// `disableActions`: la posición es de un momento pasado (recorrido, evento, informe).
// `forceExpanded`: la introducción guiada explica el detalle, así que lo necesita a la vista.
const StatusCard = ({
  deviceId,
  position,
  onClose,
  disableActions,
  forceExpanded,
  desktopPadding = 0,
}) => {
  const { classes, cx } = useStyles({ desktopPadding });
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const administrator = useAdministrator();
  const readonly = useRestriction('readonly');
  const deviceReadonly = useDeviceReadonly();
  // Lo que el cliente no tiene no se le muestra, ni apagado.
  const replayAllowed = useReportAllowed('replay');
  const replayDenied = useFeatureDenied('sinRecorrido', deviceId);
  const commandsDenied = useFeatureDenied('sinComandos', deviceId);

  const shareDisabled = useSelector((state) => state.session.server.attributes.disableShare);
  const user = useSelector((state) => state.session.user);

  const canShowDetails = administrator || !!user.attributes?.showDetails;
  const device = useSelector((state) => state.devices.items[deviceId]);

  const deviceImage = device?.attributes?.deviceImage;
  const showEngineHours = [true, 'true'].includes(device?.attributes?.showEngineHours);
  // Lo que no se mueve (generador, bomba…): velocidad y distancia no dicen nada. Se elige por
  // vehículo en el admin (Permisos en la app), sin tocar la cuenta (que puede tener también carros).
  const fixedEquipment = [true, 'true'].includes(device?.attributes?.sinMovimiento);
  const motionItems = [
    'speed',
    'course',
    'motion',
    'odometer',
    'totalDistance',
    'distance',
    'obdOdometer',
    'obdSpeed',
  ];

  const positionAttributes = withDeviceLabels(usePositionAttributes(t), device, t);
  const positionItems = useAttributePreference(
    'positionItems',
    'fixTime,address,speed,totalDistance',
  );

  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const speedUnit = useAttributePreference('speedUnit');
  const volumeUnit = useAttributePreference('volumeUnit');

  const [anchorEl, setAnchorEl] = useState(null);

  // En el mapa se recuerda cómo la dejó la persona; sobre una posición pasada empieza cerrada.
  // MapSelectedDevice lee la misma clave para acomodar el mapa.
  const [savedExpanded, setSavedExpanded] = usePersistedState('statusCardExpanded', false);
  const [pastExpanded, setPastExpanded] = useState(false);
  const expanded = forceExpanded || (disableActions ? pastExpanded : savedExpanded);
  const toggle = () => (disableActions ? setPastExpanded : setSavedExpanded)(!expanded);

  // La franja también sirve para arrastrar la tarjeta, y al arrastrar el navegador no manda «click»
  // en el teléfono: el toque se reconoce al soltar sin haberla movido.
  const dragStartRef = useRef(null);
  const onDragStart = (_, { x, y }) => {
    dragStartRef.current = { x, y };
  };
  const onDragStop = (_, { x, y }) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (start && Math.hypot(x - start.x, y - start.y) < TAP_DISTANCE) toggle();
  };

  const category = device?.category;
  const iconColor = device?.attributes?.icono3dColor;
  const vehicleImage = useMemo(() => {
    // Sin color elegido va en blanco: el color del estado ya lo dice la franja.
    const svg = svg3dColor(dibujo3d(category), esColor3d(iconColor) ? iconColor : 'blanco', null);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [category, iconColor]);

  const connected = disableActions || device?.status === 'online';
  // Equipo fijo (generador…): «estacionado» no le dice nada.
  const stopped = connected && !fixedEquipment && position?.attributes.stoppedTime !== undefined;
  const speed = connected ? movingSpeed(position, device, speedUnit) : null;
  const headline = () => {
    if (!connected || !position) return formatStatus(device.status, t);
    const ignition = position.attributes.ignition;
    if (fixedEquipment) {
      if (ignition === undefined)
        return disableActions ? t('cardStopped') : formatStatus(device.status, t);
      return t(ignition ? 'cardOn' : 'cardOff');
    }
    return t(ignition === false ? 'cardParked' : 'cardStopped');
  };

  // Límite de velocidad, solo en marcha y sobre lo que pasa ahora. Con limitador instalado el equipo no
  // deja pasar; sin él, solo se avisa.
  const limit = speed && !disableActions ? speedLimit(device, speedUnit) : null;

  // Combustible en pequeño, si la cuenta lo tiene entre sus datos: litros o, si no, el porcentaje.
  const fuelKey = ['fuel', 'fuelLevel'].find(
    (key) =>
      positionItems.split(',').includes(key) && typeof position?.attributes[key] === 'number',
  );
  const fuelValue = fuelKey && position.attributes[fuelKey];
  const fuel =
    fuelKey === 'fuel'
      ? `${Math.round(volumeFromLiters(fuelValue, volumeUnit))} ${volumeUnitString(volumeUnit, t)}`
      : `${Math.round(fuelValue)} %`;

  // Lo que ya va en la tarjeta cerrada no se repite en el detalle.
  const shownAbove = ['address', ...(speed ? ['speed'] : []), ...(fuelKey ? [fuelKey] : [])];

  const [removing, setRemoving] = useState(false);
  // Bloquear el arranque del vehículo: comando al GPS en un carro real, y en una demo simulada
  // una marca que el simulador obedece (ver BloqueoMotorDialog).

  const handleRemove = useCatch(async (removed) => {
    if (removed) {
      const response = await fetchOrThrow('api/devices');
      dispatch(devicesActions.refresh(await response.json()));
    }
    setRemoving(false);
  });

  const handleGeofence = useCatchCallback(async () => {
    const newItem = {
      name: t('sharedGeofence'),
      area: `CIRCLE (${position.latitude} ${position.longitude}, 50)`,
    };
    const response = await fetchOrThrow('api/geofences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
    const item = await response.json();
    await fetchOrThrow('api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: position.deviceId, geofenceId: item.id }),
    });
    navigate(`/settings/geofence/${item.id}`);
  }, [navigate, position, t]);

  return (
    <>
      <div className={classes.root}>
        {device && (
          <Rnd
            default={{ x: 0, y: 0, width: 'auto', height: 'auto' }}
            enableResizing={false}
            dragHandleClassName="draggable-header"
            onDragStart={onDragStart}
            onDragStop={onDragStop}
            style={{ position: 'relative' }}
          >
            <Paper elevation={6} className={classes.card} data-tour="tarjeta">
              <ButtonBase
                component="div"
                role="button"
                disableRipple
                className={cx('draggable-header', classes.strip, deviceImage && classes.stripPhoto)}
                style={{
                  backgroundColor:
                    (!disableActions && STATUS_COLORS[device.status]) || NEUTRAL_COLOR,
                }}
                aria-expanded={Boolean(expanded)}
                aria-label={`${device.name}. ${t('cardDetails')}`}
                // Con el ratón y el dedo ya lo resuelve onDragStop; aquí llega el teclado.
                onClick={(event) => event.detail === 0 && toggle()}
              >
                {deviceImage ? (
                  <img
                    className={classes.photo}
                    src={`api/media/${device.uniqueId}/${deviceImage}`}
                    alt=""
                  />
                ) : (
                  <img
                    className={classes.vehicle}
                    style={gira3d(dibujo3d(category)) ? { transform: 'rotate(90deg)' } : undefined}
                    src={vehicleImage}
                    alt=""
                  />
                )}
                <div className={classes.headline}>
                  {speed ? (
                    <>
                      <SpeedIcon />
                      <span className={classes.speed}>{speed}</span>
                      <span className={classes.unit}>{speedUnitString(speedUnit, t)}</span>
                    </>
                  ) : (
                    headline()
                  )}
                </div>
                {!speed && stopped && (
                  <div className={classes.stopped}>
                    <StoppedTime position={position} live={!disableActions} />
                  </div>
                )}
                <Typography variant="body2" className={classes.name}>
                  {device.name}
                </Typography>
                {(limit || fuelKey) && (
                  <div className={classes.chips}>
                    {limit && (
                      <span className={cx(classes.chip, speed > limit.value && classes.chipOver)}>
                        {limit.limiter ? <SpeedIcon /> : <NotificationsIcon />}
                        {`${t(limit.limiter ? 'cardLimited' : 'cardAlertAt')} ${limit.value} ${speedUnitString(speedUnit, t)}`}
                      </span>
                    )}
                    {fuelKey && (
                      <span className={classes.chip}>
                        <LocalGasStationIcon />
                        {fuel}
                      </span>
                    )}
                  </div>
                )}
                {expanded ? (
                  <ExpandMoreIcon
                    className={cx(classes.chevron, deviceImage && classes.chevronPhoto)}
                  />
                ) : (
                  <ExpandLessIcon
                    className={cx(classes.chevron, deviceImage && classes.chevronPhoto)}
                  />
                )}
              </ButtonBase>
              <div className={classes.body}>
                <div className={classes.location}>
                  <PlaceIcon fontSize="small" color="action" aria-hidden sx={{ mt: 0.25 }} />
                  <div className={classes.locationText}>
                    {position ? (
                      <>
                        {/* Pedir la dirección al mapa («Mostrar dirección») es solo de administración. */}
                        {(administrator || position.address) && (
                          <Typography variant="body2">
                            <PositionValue position={position} property="address" />
                          </Typography>
                        )}
                        <Typography variant="body2" color="textSecondary" fontSize={13}>
                          {disableActions
                            ? formatTime(position.fixTime, 'seconds')
                            : `${t('cardLocationFrom')} ${dayjs(position.fixTime).fromNow()}`}
                        </Typography>
                      </>
                    ) : (
                      <Typography variant="body2" color="textSecondary">
                        {t('sharedNoData')}
                      </Typography>
                    )}
                  </div>
                  <IconButton
                    className={classes.close}
                    onClick={onClose}
                    aria-label={t('sharedHide')}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>
                {expanded && position && (
                  <div className={classes.details}>
                    <div className={classes.grid}>
                      {[
                        ...positionItems.split(','),
                        // El conductor identificado por tarjeta se muestra siempre que lo haya,
                        // aunque la cuenta no lo tenga en Preferencias → Atributos de posición.
                        ...(position.attributes.driverUniqueId &&
                        !positionItems.split(',').includes('driverUniqueId')
                          ? ['driverUniqueId']
                          : []),
                        // Horas de funcionamiento: las activa Telcon por vehículo desde el admin
                        // (Calibrar combustible → Horas de motor), sin tocar la cuenta. Traccar
                        // no las guarda hasta el primer rato encendido: mientras tanto salen en 0.
                        ...(showEngineHours && !positionItems.split(',').includes('hours')
                          ? ['hours']
                          : []),
                      ]
                        .filter((key) => !fixedEquipment || !motionItems.includes(key))
                        .filter(
                          (key) =>
                            position.hasOwnProperty(key) ||
                            position.attributes.hasOwnProperty(key) ||
                            (key === 'hours' && showEngineHours),
                        )
                        .filter((key) => !shownAbove.includes(key))
                        .map((key) => (
                          <StatusItem
                            key={key}
                            attribute={key}
                            name={
                              <AttributeName attribute={positionAttributes[key]} fallback={key} />
                            }
                            content={
                              <PositionValue
                                position={
                                  key === 'hours' && !position.attributes.hasOwnProperty('hours')
                                    ? {
                                        ...position,
                                        attributes: { ...position.attributes, hours: 0 },
                                      }
                                    : position
                                }
                                property={position.hasOwnProperty(key) ? key : null}
                                attribute={position.hasOwnProperty(key) ? null : key}
                              />
                            }
                          />
                        ))}
                    </div>
                    {canShowDetails && (
                      <Typography variant="body2" sx={{ mt: 1.5 }}>
                        <Link component={RouterLink} to={`/position/${position.id}`}>
                          {t('sharedShowDetails')}
                        </Link>
                      </Typography>
                    )}
                    <CargaResumen deviceId={deviceId} />
                  </div>
                )}
                {expanded && !disableActions && !commandsDenied && (
                  <QuickControls key={deviceId} device={device} position={position} />
                )}
                {expanded && (
                  <div className={classes.actions} data-tour="acciones-tarjeta">
                    {replayAllowed && !replayDenied && (
                      <CardAction
                        icon={<RouteIcon />}
                        label={t('cardReplay')}
                        onClick={() => navigate(`/replay?deviceId=${deviceId}`)}
                        disabled={disableActions || !position}
                      />
                    )}
                    {/* La lista completa de comandos es de TelConHN; el cliente usa motor y puertas de arriba. */}
                    {administrator && !commandsDenied && (
                      <CardAction
                        icon={<SendIcon />}
                        label={t('cardCommands')}
                        onClick={() => navigate(`/settings/device/${deviceId}/command`)}
                        disabled={disableActions}
                      />
                    )}
                    {/* Editar y borrar el vehículo es de TelConHN: el cliente no los ve, ni apagados.
                        Un botón que nunca se puede usar solo enseña a no mirar la barra. */}
                    {!deviceReadonly && (
                      <>
                        <CardAction
                          icon={<EditIcon />}
                          label={t('sharedEdit')}
                          onClick={() => navigate(`/settings/device/${deviceId}`)}
                          disabled={disableActions}
                        />
                        <CardAction
                          icon={<DeleteIcon color={disableActions ? 'disabled' : 'error'} />}
                          label={t('sharedRemove')}
                          onClick={() => setRemoving(true)}
                          disabled={disableActions}
                        />
                      </>
                    )}
                    <CardAction
                      icon={<MoreHorizIcon />}
                      label={t('cardMore')}
                      onClick={(e) => setAnchorEl(e.currentTarget)}
                      disabled={!position}
                    />
                  </div>
                )}
              </div>
            </Paper>
          </Rnd>
        )}
      </div>
      {position && (
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
          <MenuItem
            onClick={() => navigate(`/stream?deviceId=${deviceId}`)}
            disabled={position.protocol !== 'jt808'}
          >
            {t('linkLiveVideo')}
          </MenuItem>
          {!readonly && <MenuItem onClick={handleGeofence}>{t('sharedCreateGeofence')}</MenuItem>}
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/search/?api=1&query=${position.latitude}%2C${position.longitude}`}
          >
            {t('linkGoogleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://maps.apple.com/?ll=${position.latitude},${position.longitude}`}
          >
            {t('linkAppleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position.latitude}%2C${position.longitude}&heading=${position.course}`}
          >
            {t('linkStreetView')}
          </MenuItem>
          {navigationAppTitle && navigationAppLink && (
            <MenuItem
              component="a"
              target="_blank"
              href={navigationAppLink
                .replace('{latitude}', position.latitude)
                .replace('{longitude}', position.longitude)}
            >
              {navigationAppTitle}
            </MenuItem>
          )}
          {!shareDisabled && !user.temporary && (
            <MenuItem onClick={() => navigate(`/settings/device/${deviceId}/share`)}>
              <Typography color="secondary">{t('sharedShare')}</Typography>
            </MenuItem>
          )}
        </Menu>
      )}
      <RemoveDialog
        open={removing}
        endpoint="devices"
        itemId={deviceId}
        onResult={(removed) => handleRemove(removed)}
      />
    </>
  );
};

export default StatusCard;
