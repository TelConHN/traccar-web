import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import {
  Alert,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  SvgIcon,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import { useTranslation } from './LocalizationProvider';
import { useAsyncTask } from '../../reactHelper';
import { useAttributePreference } from '../util/preferences';
import { speedUnitString } from '../util/converter';
import engineBlocked from '../util/engineBlocked';
import movingSpeed from '../util/movingSpeed';
import fetchOrThrow from '../util/fetchOrThrow';
import { messagesActions } from '../../store';

// Cuánto se espera a que el GPS reporte el cambio antes de avisar que no lo ha confirmado.
const CONFIRM_TIMEOUT = 90000;

const RED = '#b3261e';
const GREEN = '#1b7a36';
const NEUTRAL = '#12324a';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 1.5),
    borderTop: `1px solid ${theme.palette.divider}`,
  },
  control: {
    flex: '1 1 0',
    // Nunca más angosto que su palabra más larga: «Desbloqueado» se partía.
    minWidth: 'min-content',
    minHeight: 56,
    display: 'flex',
    justifyContent: 'flex-start',
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.75),
    borderRadius: 12,
    border: `1px solid ${theme.palette.divider}`,
    textAlign: 'start',
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
    '&.Mui-focusVisible': {
      backgroundColor: theme.palette.action.focus,
    },
  },
  icon: {
    position: 'relative',
    width: 36,
    height: 36,
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    borderRadius: '50%',
    color: theme.palette.common.white,
  },
  badge: {
    position: 'absolute',
    right: -5,
    bottom: -5,
    width: 18,
    height: 18,
    display: 'grid',
    placeItems: 'center',
    borderRadius: '50%',
    color: theme.palette.common.white,
    backgroundColor: 'inherit',
    border: `1.5px solid ${theme.palette.background.paper}`,
    '& svg': {
      fontSize: 11,
    },
  },
  text: {
    minWidth: 'min-content',
    lineHeight: 1.25,
  },
  state: {
    fontSize: 13,
    fontWeight: 600,
    lineHeight: 1.25,
  },
  note: {
    display: 'block',
    fontSize: 12,
    lineHeight: 1.25,
  },
}));

// «engine» de Material Design Icons (Pictogrammers, licencia Apache 2.0).
const EngineIcon = (props) => (
  <SvgIcon {...props}>
    <path d="M7,4V6H10V8H7L5,10V13H3V10H1V18H3V15H5V18H8L10,20H18V16H20V19H23V9H20V12H18V8H12V6H15V4H7Z" />
  </SvgIcon>
);

const Control = ({ icon, badge, color, stateColor, label, state, note, onClick }) => {
  const { classes } = useStyles();
  return (
    <ButtonBase className={classes.control} onClick={onClick}>
      <span className={classes.icon} style={{ backgroundColor: color ?? '#6b7378' }}>
        {icon}
        {badge && <span className={classes.badge}>{badge}</span>}
      </span>
      <span className={classes.text}>
        <Typography component="span" color="textSecondary" className={classes.note}>
          {label}
        </Typography>
        <Typography component="span" className={classes.state} sx={{ color: stateColor }}>
          {state}
        </Typography>
        {note && (
          <Typography component="span" color="textSecondary" className={classes.note}>
            {note}
          </Typography>
        )}
      </span>
    </ButtonBase>
  );
};

// Motor y puertas en la tarjeta del vehículo. Cada uno sale solo si el vehículo tiene asignados esos
// comandos guardados. El estado del motor es el que reporta el GPS; las puertas solo reciben un pulso y
// no avisan cómo quedaron: ahí no se dice un estado, solo qué se puede pedir y cuál fue la última orden.
const QuickControls = ({ device, position }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  const dispatch = useDispatch();
  const speedUnit = useAttributePreference('speedUnit');
  const deviceId = device.id;

  // Vehículo simulado: no tiene GPS ni comandos guardados; el simulador obedece el corte.
  const demo = device.attributes?.demo === true;

  const [commands, setCommands] = useState({});
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);

  useAsyncTask(
    async ({ signal }) => {
      if (demo) return;
      const response = await fetchOrThrow(`api/commands/quick?deviceId=${deviceId}`, { signal });
      setCommands(await response.json());
    },
    [deviceId, demo, version],
  );

  const blocked = engineBlocked(position);
  const waiting = pending && pending.blocked !== blocked ? pending : null;

  useEffect(() => {
    if (!pending || pending.late) return undefined;
    const timeout = setTimeout(
      () => setPending((value) => value && { ...value, late: true }),
      CONFIRM_TIMEOUT,
    );
    return () => clearTimeout(timeout);
  }, [pending]);

  const hasEngine = demo || commands.ENGINE_STOP || commands.ENGINE_RESUME;
  const hasDoors = commands.DOORS_OPEN || commands.DOORS_CLOSE;
  const online = useSelector((state) => state.devices.items[deviceId]?.status === 'online');
  if (!hasEngine && !hasDoors) return null;

  const speed = online ? movingSpeed(position, device, speedUnit) : null;

  const send = async (key) => {
    setSending(true);
    setError(null);
    try {
      if (demo) {
        await fetchOrThrow(`api/rutas/vehiculos/${deviceId}/motor`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bloquear: key === 'ENGINE_STOP' }),
        });
      } else {
        await fetchOrThrow('api/commands/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // Si el equipo no está conectado no queda en cola: no se abre ni se apaga nada más tarde.
          body: JSON.stringify({ id: commands[key], deviceId, attributes: { noQueue: true } }),
        });
      }
      if (key.startsWith('ENGINE')) {
        setPending({ blocked: key === 'ENGINE_STOP' });
      } else {
        setVersion((value) => value + 1);
      }
      dispatch(messagesActions.push({ message: t('commandSent'), severity: 'success' }));
      setDialog(null);
    } catch (failure) {
      setError(
        failure.message.includes('Failed to send command') ? t('quickNotSent') : failure.message,
      );
    } finally {
      setSending(false);
    }
  };

  const open = (type) => {
    setError(null);
    setDialog(type);
  };

  let engineState = t('quickUnknown');
  if (blocked !== null) engineState = t(blocked ? 'quickBlocked' : 'quickUnblocked');
  let engineNote = null;
  if (waiting?.late) engineNote = t('quickNotConfirmed');
  else if (waiting) engineNote = t(waiting.blocked ? 'quickBlocking' : 'quickUnblocking');

  const { lastDoors } = commands;
  let doorsAction = t('quickOpenOrClose');
  if (!commands.DOORS_CLOSE) doorsAction = t('quickOpen');
  else if (!commands.DOORS_OPEN) doorsAction = t('quickClose');

  // Motor: solo lo contrario de como está (las dos si no se sabe). Puertas: siempre las dos, porque
  // pudieron abrirse o cerrarse con la llave.
  const actions = (
    dialog === 'engine'
      ? [
          blocked !== false && { key: 'ENGINE_RESUME', label: t('quickUnblock') },
          blocked !== true && { key: 'ENGINE_STOP', label: t('quickBlock'), danger: true },
        ]
      : [
          { key: 'DOORS_OPEN', label: t('quickOpenDoors') },
          { key: 'DOORS_CLOSE', label: t('quickCloseDoors') },
        ]
  ).filter((action) => action && (demo || commands[action.key]));

  return (
    <>
      <div className={classes.root}>
        {hasEngine && (
          <Control
            icon={<EngineIcon fontSize="small" />}
            badge={blocked !== null && (blocked ? <LockIcon /> : <LockOpenIcon />)}
            color={blocked === null ? undefined : blocked ? RED : GREEN}
            stateColor={blocked === null ? undefined : blocked ? RED : GREEN}
            label={t('quickEngine')}
            state={engineState}
            note={engineNote}
            onClick={() => open('engine')}
          />
        )}
        {hasDoors && (
          <Control
            icon={<VpnKeyIcon fontSize="small" />}
            color={NEUTRAL}
            label={t('quickDoors')}
            state={doorsAction}
            note={
              lastDoors &&
              `${t('quickLastOrder')}: ${t(lastDoors.closed ? 'quickClose' : 'quickOpen').toLowerCase()}, ${dayjs(lastDoors.time).fromNow()}`
            }
            onClick={() => open('doors')}
          />
        )}
      </div>
      <Dialog open={Boolean(dialog)} onClose={() => !sending && setDialog(null)} maxWidth="xs">
        <DialogTitle>
          {dialog === 'engine' ? `${t('quickEngine')}: ${engineState}` : t('quickDoors')}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>{device.name}</DialogContentText>
          <DialogContentText sx={{ mt: 1 }}>
            {t(dialog === 'engine' ? 'quickEngineHelp' : 'quickDoorsHelp')}
          </DialogContentText>
          {speed && (dialog === 'doors' || blocked !== true) && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {`${t('quickMoving')} ${speed} ${speedUnitString(speedUnit, t)}. ${t(dialog === 'engine' ? 'quickMovingEngine' : 'quickMovingDoors')}`}
            </Alert>
          )}
          {!online && (
            <Alert severity="info" sx={{ mt: 2 }}>
              {t('quickOffline')}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button color="inherit" onClick={() => setDialog(null)} disabled={sending}>
            {t('sharedCancel')}
          </Button>
          {actions.map(({ key, label, danger }) => (
            <Button
              key={key}
              variant="contained"
              color={danger ? 'error' : 'primary'}
              onClick={() => send(key)}
              disabled={sending}
            >
              {label}
            </Button>
          ))}
        </DialogActions>
      </Dialog>
    </>
  );
};

export default QuickControls;
