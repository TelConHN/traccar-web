import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Menu,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import DownloadIcon from '@mui/icons-material/Download';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import PauseCircleFilledIcon from '@mui/icons-material/PauseCircleFilled';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import usePersistedState from '../common/util/usePersistedState';
import { useAttributePreference } from '../common/util/preferences';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { nombreReporte } from '../common/util/excelReport';
import { descargarCombustible } from '../common/util/descargarInforme';
import { useCatch } from '../reactHelper';
import MapView from '../map/core/MapView';
import MapPositionMarkers from '../map/MapPositionMarkers';
import MapCamera from '../map/MapCamera';
import { devicesActions } from '../store';

dayjs.extend(utc);
dayjs.extend(timezone);

// Informe de Combustible (vehículos y equipos fijos como generadores). Solo aparece para unidades con
// combustible calibrado. Lo más fino que muestra es un día: los totales por día los arma el servidor
// (/api/reports/fuel, FuelReportProvider); el estado de ahora sale de las posiciones en vivo.

const GALLON = 3.785411784;
const STATE = {
  on: { label: 'Encendido', color: '#1b5e20', bg: '#e8f5e9' },
  off: { label: 'Apagado', color: '#424242', bg: '#eeeeee' },
  nr: { label: 'Sin reportar', color: '#7a3300', bg: '#fff3e0' },
  unknown: { label: 'Reportando', color: '#0d47a1', bg: '#e3f2fd' },
};
const PERIODS = [
  ['today', 'Hoy'],
  ['yesterday', 'Ayer'],
  ['7d', 'Últimos 7 días'],
  ['30d', 'Últimos 30 días'],
  ['prevMonth', 'Mes anterior'],
  ['custom', 'Elegir fechas'],
];
const MAX_DAYS = 92;

const periodRange = (period, custom, zone) => {
  const today = dayjs().tz(zone).startOf('day');
  switch (period) {
    case 'yesterday':
      return [today.subtract(1, 'day'), today];
    case '7d':
      return [today.subtract(6, 'day'), today.add(1, 'day')];
    case '30d':
      return [today.subtract(29, 'day'), today.add(1, 'day')];
    case 'prevMonth':
      return [today.subtract(1, 'month').startOf('month'), today.startOf('month')];
    case 'custom': {
      const first = dayjs.tz(`${custom.from}T00:00:00`, zone);
      const last = dayjs.tz(`${custom.to}T00:00:00`, zone);
      const length = last.diff(first, 'day') + 1;
      if (
        first.isValid() &&
        last.isValid() &&
        length >= 1 &&
        length <= MAX_DAYS &&
        !last.isAfter(today)
      ) {
        return [first, last.add(1, 'day')];
      }
      return null;
    }
    default:
      return [today, today.add(1, 'day')];
  }
};

// La raya más baja de los avisos: por encima de ella el tanque va bajando, pero no está bajo.
const lowestLevel = (attributes) => {
  const levels = String(attributes?.fuelLowLevels || attributes?.fuelLowThreshold || '')
    .split(/[,; ]+/)
    .map(Number)
    .filter((value) => value > 0 && value < 100);
  return levels.length ? Math.min(...levels) : 0;
};

// La capacidad es el último punto de la calibración ("cm:litros,cm:litros,...").
const curveCapacity = (attributes) =>
  Number(
    String(attributes?.fuelSensorCurve || '')
      .split(',')
      .pop()
      .split(':')[1],
  ) || null;

const hoursText = (ms) => {
  const minutes = Math.round(ms / 60000);
  if (!minutes) return '0 h';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
};

const Pill = ({ selected, onClick, children }) => (
  <Button
    size="small"
    variant={selected ? 'contained' : 'outlined'}
    disableElevation
    onClick={onClick}
    aria-pressed={selected}
    sx={{ borderRadius: 5, minHeight: 40, textTransform: 'none' }}
  >
    {children}
  </Button>
);

// Sin porcentaje (no se sabe de cuánto es el tanque) no se dibuja vacío: se dice que no se sabe.
const Tank = ({ percent, low }) => (
  <Box
    aria-hidden
    sx={{
      width: 40,
      height: 64,
      border: 2,
      borderStyle: percent == null ? 'dashed' : 'solid',
      borderColor: 'grey.500',
      borderRadius: 1.5,
      position: 'relative',
      overflow: 'hidden',
      bgcolor: 'action.hover',
      flex: 'none',
      display: 'grid',
      placeItems: 'center',
      color: 'text.secondary',
      fontSize: 22,
    }}
  >
    {percent == null && '?'}
    <Box
      sx={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: `${Math.max(0, Math.min(100, percent ?? 0))}%`,
        bgcolor: low ? 'error.main' : 'primary.light',
      }}
    />
  </Box>
);

const FuelReportPage = () => {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const user = useSelector((state) => state.session.user);

  const preferredZone = useAttributePreference('timezone');
  const zone = preferredZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [period, setPeriod] = usePersistedState('fuelReportPeriod', '7d');
  const [unit, setUnit] = usePersistedState('fuelReportUnit', 'L');
  const [view, setView] = useState('list');
  const [mode, setMode] = useState('spent');
  const [filter, setFilter] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [hoverDay, setHoverDay] = useState(null);
  const [showTable, setShowTable] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  // El botón que abrió el menú de unidades y en qué formato se va a descargar.
  const [downloadMenu, setDownloadMenu] = useState(null);
  const [custom, setCustom] = useState(() => {
    const today = dayjs().tz(zone);
    return {
      from: today.subtract(6, 'day').format('YYYY-MM-DD'),
      to: today.format('YYYY-MM-DD'),
    };
  });
  const local = (value) => dayjs(value).tz(zone);

  // Unidades con combustible: calibradas por Telcon o que ya mandan litros.
  const units = useMemo(
    () =>
      Object.values(devices)
        .filter((device) => !device.disabled)
        .filter(
          (device) =>
            device.attributes?.fuelSensorCurve != null ||
            positions[device.id]?.attributes?.fuel != null,
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((device) => {
          const position = positions[device.id];
          const fuel = position?.attributes?.fuel;
          const level = position?.attributes?.fuelLevel;
          const capacity =
            curveCapacity(device.attributes) ||
            (fuel != null && level > 0 ? (fuel / level) * 100 : null);
          const lowThreshold = lowestLevel(device.attributes);
          let state = 'unknown';
          if (device.status !== 'online') {
            state = 'nr';
          } else if (position?.attributes?.ignition != null) {
            state = position.attributes.ignition ? 'on' : 'off';
          }
          return {
            device,
            position,
            fuel,
            level,
            capacity,
            state,
            low: lowThreshold > 0 && level != null && level < lowThreshold,
            lowThreshold,
            calibrated: device.attributes?.fuelSensorCurve != null,
            demo: Boolean(device.attributes?.demo),
            // Sin calibrar y sin el aviso de carga, un 0 no quiere decir que no cargó.
            loadsKnown:
              device.attributes?.fuelSensorCurve != null ||
              Number(device.attributes?.fuelIncreaseThreshold) > 0,
          };
        }),
    [devices, positions],
  );

  const selected = units.find((u) => u.device.id === selectedId) || units[0];
  // Fechas elegidas que no sirven: se sigue mostrando la última semana y se dice qué falta.
  const chosen = useMemo(() => periodRange(period, custom, zone), [period, custom, zone]);
  const [from, to] = useMemo(
    () => chosen || periodRange('7d', custom, zone),
    [chosen, custom, zone],
  );
  const deviceKey = units.map((u) => u.device.id).join(',');

  useEffect(() => {
    if (!deviceKey) return undefined;
    let cancelled = false;
    const load = async () => {
      const query = new URLSearchParams({
        from: from.toISOString(),
        to: to.toISOString(),
        timezone: zone,
      });
      deviceKey.split(',').forEach((id) => query.append('deviceId', id));
      setLoading(true);
      setFailed(false);
      try {
        const response = await fetchOrThrow(`api/reports/fuel?${query.toString()}`, {
          headers: { Accept: 'application/json' },
        });
        const data = await response.json();
        if (!cancelled) setItems(data);
      } catch {
        // Un error no es «sin datos»: se dice y no se deja descargar.
        if (!cancelled) {
          setItems([]);
          setFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [deviceKey, from, to, zone, retry]);

  const format = (liters, capacity) => {
    if (liters == null) return '—';
    if (unit === 'gal') return `${(liters / GALLON).toFixed(1)} gal`;
    if (unit === 'pct') return capacity > 0 ? `${Math.round((liters / capacity) * 100)} %` : '—';
    return `${Math.round(liters)} L`;
  };
  const signed = (liters, capacity) =>
    `${liters < 0 ? '−' : '+'}${format(Math.abs(liters), capacity)}`;
  // El gasto que ve el cliente. «≈»: uso corto, calculado con el tiempo que trabajó.
  const usedText = (item, capacity) => {
    if (item.used === 0 && item.engineTime > 0 && item.step > 0) return '—';
    if (!item.estimated) return format(item.used, capacity);
    // En pocos litros un decimal sí dice algo.
    if (unit === 'L' && item.used < 5) return `≈ ${Number(item.used.toFixed(1))} L`;
    return `≈ ${format(item.used, capacity)}`;
  };
  // Solo administradores (el servidor no se lo manda al cliente): de dónde salió el gasto de ese día.
  const calculationText = (item, capacity) => {
    if (!item.engineTime) return '—';
    if (!item.estimated)
      return item.used ? 'Lo midió el sensor' : 'Falta un uso largo para saberlo';
    const rate = `${hoursText(item.engineTime)} × ${Number(item.rate.toFixed(1))} L por hora = ${usedText(item, capacity)}`;
    return item.rateHours
      ? `${rate} (el sensor midió ${Math.round(item.rateLiters)} L en ${hoursText(item.rateHours * 3600000)})`
      : rate;
  };
  const loadedText = (loaded, known, capacity) =>
    known || loaded > 0 ? format(loaded, capacity) : 'sin medición';

  // Días del periodo y sus renglones por unidad.
  const days = useMemo(() => {
    const list = [];
    for (let d = from; d.isBefore(to); d = d.add(1, 'day')) list.push(d);
    return list;
  }, [from, to]);
  const rowsFor = (deviceId) => {
    const byDay = new Map(
      items
        .filter((item) => item.deviceId === deviceId)
        .map((item) => [local(item.day).format('YYYY-MM-DD'), item]),
    );
    return days.map((day) => ({ day, item: byDay.get(day.format('YYYY-MM-DD')) }));
  };
  const totalsFor = (deviceId) =>
    items
      .filter((item) => item.deviceId === deviceId)
      .reduce(
        (sum, item) => ({
          used: sum.used + item.used,
          estimated: sum.estimated || item.estimated,
          loaded: sum.loaded + item.loaded,
          lost: sum.lost + item.lost,
          engine: sum.engine + item.engineTime,
          loads: sum.loads + item.loads.length,
          ignition: sum.ignition || item.ignitionKnown,
          days: sum.days + 1,
        }),
        {
          used: 0,
          estimated: false,
          loaded: 0,
          lost: 0,
          engine: 0,
          loads: 0,
          ignition: false,
          days: 0,
        },
      );

  // Días que guarda el plan del cliente (admin: actualizarRetencionTraccar). -1 = ilimitado.
  const retentionSetting = Number(user?.attributes?.['data.positionRetentionDays']);
  const retentionDays = retentionSetting > 0 ? retentionSetting : null;
  const outOfPlan = (day) =>
    retentionDays != null &&
    day.isBefore(
      dayjs()
        .tz(zone)
        .startOf('day')
        .subtract(retentionDays - 1, 'day'),
    );

  const counts = {
    on: units.filter((u) => u.state === 'on').length,
    off: units.filter((u) => u.state === 'off').length,
    nr: units.filter((u) => u.state === 'nr').length,
    low: units.filter((u) => u.low).length,
  };
  const visible = units.filter((u) => !filter || (filter === 'low' ? u.low : u.state === filter));
  const mapPositions = visible.filter((u) => u.position).map((u) => u.position);
  // MapCamera encuadra cada vez que recibe otro arreglo: se le pasa uno nuevo solo cuando cambian
  // las unidades visibles, no con cada reporte en vivo (si no, el mapa le quitaría el zoom al cliente).
  const cameraKey = `${view}|${mapPositions.map((p) => p.deviceId).join(',')}`;
  const [camera, setCamera] = useState({ key: null, positions: [] });
  if (camera.key !== cameraKey) {
    setCamera({ key: cameraKey, positions: mapPositions });
  }
  const periodLabel = PERIODS.find(([key]) => key === period)[1];
  const isDay = days.length === 1;

  const measureLabel = { gal: 'Galones', L: 'Litros', pct: '% del tanque' }[unit];
  const rangeText = isDay
    ? from.format('D MMM YYYY')
    : `${from.format('D MMM')} – ${to.subtract(1, 'day').format('D MMM YYYY')}`;
  const ongoing = to.isAfter(dayjs());
  const zoneText = zone === 'America/Tegucigalpa' ? 'Hora de Honduras' : zone;
  const incomplete = units.filter((u) => totalsFor(u.device.id).days < days.length).length;

  const onDownload = useCatch(async (chosenUnits, fileFormat) => {
    setDownloadMenu(null);
    const query = new URLSearchParams({
      from: from.toISOString(),
      to: to.toISOString(),
      timezone: zone,
      unit,
    });
    chosenUnits.forEach((u) => query.append('deviceId', u.device.id));
    // Con fetch (y no un enlace) para que un error del servidor salga como aviso.
    const response = await fetchOrThrow(`api/reports/fuel/xlsx?${query.toString()}`);
    const name = nombreReporte(
      'Combustible',
      chosenUnits.length === 1 ? chosenUnits[0].device.name : user?.name,
      from.format('YYYY-MM-DDT12:00'),
      to.subtract(1, 'day').format('YYYY-MM-DDT12:00'),
    );
    await descargarCombustible(await response.blob(), name, fileFormat);
  });

  const showOnMainMap = (deviceId) => {
    dispatch(devicesActions.selectId(deviceId));
    navigate('/');
  };

  const downloadOptions = [
    [`Todas las unidades (${units.length})`, units],
    ...(filter && visible.length > 0 && visible.length < units.length
      ? [[`Solo las filtradas (${visible.length})`, visible]]
      : []),
    ...(selected ? [[`Solo ${selected.device.name}`, [selected]]] : []),
  ];

  const tiles = [
    ['on', counts.on, 'Encendidos', '#2e7d32', '#e8f5e9', <PowerSettingsNewIcon key="i" />],
    ['off', counts.off, 'Apagados', '#616161', '#eeeeee', <PauseCircleFilledIcon key="i" />],
    ['nr', counts.nr, 'Sin reportar', '#b34700', '#fff3e0', <WifiOffIcon key="i" />],
    ['low', counts.low, 'Combustible bajo', '#c62828', '#ffebee', <WarningAmberIcon key="i" />],
  ];

  // Detalle de la unidad elegida.
  const detailRows = selected ? rowsFor(selected.device.id) : [];
  const capacityOf = (item) => (item?.capacity > 0 ? item.capacity : selected?.capacity);
  const barValue = (item) => (mode === 'spent' ? item.used + item.lost : item.endFuel);
  const barMax =
    mode === 'level'
      ? Math.max(1, ...detailRows.map(({ item }) => capacityOf(item) || 0))
      : Math.max(1, ...detailRows.filter(({ item }) => item).map(({ item }) => barValue(item)));
  const dayItem = isDay ? detailRows[0]?.item : null;
  // El texto junta los tramos separados por apagones cortos (menos de 5 min) y, si aun así quedan
  // muchos, resume en vez de listarlos todos. La barra de abajo sigue mostrando cada tramo tal cual
  // y el total de horas es el del servidor, así que no se pierde ni se inventa tiempo.
  const SHORT_GAP = 5 * 60 * 1000;
  // Si pasó de medianoche encendido, ese día no se apagó.
  const endText = (s, open) => {
    if (s.open) return open;
    return local(s.end).isSame(local(s.start), 'day') ? local(s.end).format('HH:mm') : 'medianoche';
  };
  const segmentsText = (item) => {
    if (!item.segments.length) {
      return 'No encendió';
    }
    const joined = [];
    item.segments.forEach((s) => {
      const last = joined[joined.length - 1];
      if (last && !last.open && new Date(s.start) - new Date(last.end) < SHORT_GAP) {
        last.end = s.end;
        last.open = s.open;
      } else {
        joined.push({ ...s });
      }
    });
    const range = (s) => `${local(s.start).format('HH:mm')} – ${endText(s, 'ahora')}`;
    if (joined.length <= 3) {
      return joined.map(range).join(' · ');
    }
    return `${joined.length} veces, entre ${local(joined[0].start).format('HH:mm')} y ${endText(joined[joined.length - 1], 'ahora')}`;
  };
  const hovered = hoverDay != null ? detailRows[hoverDay] : null;
  const totals = selected ? totalsFor(selected.device.id) : null;
  const hasAdjusted = detailRows.some(({ item }) => item?.adjusted);
  const hasEstimated = detailRows.some(({ item }) => item?.estimated);
  const hasLost = detailRows.some(({ item }) => item?.lost);
  const admin = Boolean(user?.administrator);

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'Combustible']}>
      <Box
        sx={{
          p: { xs: 1.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          maxWidth: 1600,
        }}
      >
        <Paper
          variant="outlined"
          sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-end' }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary">
              Periodo
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {PERIODS.map(([key, label]) => (
                <Pill
                  key={key}
                  selected={period === key}
                  onClick={() => {
                    setPeriod(key);
                    setHoverDay(null);
                  }}
                >
                  {label}
                </Pill>
              ))}
            </Box>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Ver en
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.75 }}>
              {[
                ['gal', 'Galones'],
                ['L', 'Litros'],
                ['pct', '%'],
              ].map(([key, label]) => (
                <Pill key={key} selected={unit === key} onClick={() => setUnit(key)}>
                  {label}
                </Pill>
              ))}
            </Box>
          </Box>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {[
              ['xlsx', 'Descargar Excel'],
              ['pdf', 'Descargar PDF'],
            ].map(([fileFormat, label]) => (
              <Button
                key={fileFormat}
                variant="outlined"
                startIcon={<DownloadIcon />}
                disabled={loading || failed || !chosen || units.length === 0}
                onClick={(event) =>
                  units.length > 1
                    ? setDownloadMenu({ anchor: event.currentTarget, fileFormat })
                    : onDownload(units, fileFormat)
                }
                aria-haspopup={units.length > 1 ? 'menu' : undefined}
                sx={{ minHeight: 40 }}
              >
                {label}
              </Button>
            ))}
          </Box>
          <Menu
            anchorEl={downloadMenu?.anchor}
            open={Boolean(downloadMenu)}
            onClose={() => setDownloadMenu(null)}
          >
            {downloadOptions.map(([label, list]) => (
              <MenuItem key={label} onClick={() => onDownload(list, downloadMenu.fileFormat)}>
                {label}
              </MenuItem>
            ))}
          </Menu>
          {period === 'custom' && (
            <Box
              sx={{
                width: '100%',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1.5,
                alignItems: 'center',
              }}
            >
              {[
                ['from', 'Desde'],
                ['to', 'Hasta'],
              ].map(([key, label]) => (
                <TextField
                  key={key}
                  size="small"
                  type="date"
                  label={label}
                  value={custom[key]}
                  onChange={(event) => {
                    setCustom({ ...custom, [key]: event.target.value });
                    setHoverDay(null);
                  }}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              ))}
              {!chosen && (
                <Typography variant="body2" color="error">
                  Revisa las fechas: «Desde» va antes que «Hasta», hasta hoy y máximo {MAX_DAYS}{' '}
                  días.
                </Typography>
              )}
            </Box>
          )}
          {units.length > 0 && chosen && (
            <Typography variant="body2" color="text.secondary" sx={{ width: '100%' }}>
              <b>{rangeText}</b>
              {ongoing ? ' (hoy va incompleto)' : ''} · {units.length}{' '}
              {units.length === 1 ? 'unidad' : 'unidades'} · {measureLabel} · {zoneText}
              {!loading && !failed && incomplete > 0 ? ` · ${incomplete} con días sin datos` : ''}
            </Typography>
          )}
        </Paper>

        {units.length === 0 && (
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography>Ninguna de tus unidades tiene medición de combustible.</Typography>
          </Paper>
        )}

        {failed && (
          <Paper
            variant="outlined"
            sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
          >
            <Typography color="error">
              No se pudo cargar el informe. No quiere decir que falten datos.
            </Typography>
            <Button size="small" variant="outlined" onClick={() => setRetry(retry + 1)}>
              Intentar otra vez
            </Button>
          </Paper>
        )}

        {units.length > 0 && (
          <>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
                gap: 1.5,
              }}
            >
              {tiles.map(([key, count, label, color, bg, icon]) => (
                <ButtonBase
                  key={key}
                  onClick={() => setFilter(filter === key ? null : key)}
                  aria-pressed={filter === key}
                  sx={{
                    justifyContent: 'flex-start',
                    gap: 1.5,
                    p: 2,
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                    border:
                      filter === key ? `2px solid ${color}` : `1px solid ${theme.palette.divider}`,
                    textAlign: 'left',
                    '& > *': { opacity: count === 0 ? 0.6 : 1 },
                  }}
                >
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      bgcolor: bg,
                      color,
                      display: 'grid',
                      placeItems: 'center',
                      flex: 'none',
                    }}
                  >
                    {icon}
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>
                      {count}
                    </Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{label}</Typography>
                  </Box>
                </ButtonBase>
              ))}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Toca un cuadro para filtrar · Ver como
              </Typography>
              <Pill selected={view === 'list'} onClick={() => setView('list')}>
                Lista
              </Pill>
              <Pill selected={view === 'map'} onClick={() => setView('map')}>
                Mapa
              </Pill>
              {filter && (
                <>
                  <Typography sx={{ ml: 1 }}>
                    Mostrando: <b>{tiles.find(([key]) => key === filter)[2]}</b> ({visible.length})
                  </Typography>
                  <Button size="small" onClick={() => setFilter(null)}>
                    Ver todas
                  </Button>
                </>
              )}
            </Box>

            {view === 'map' && (
              <Paper
                variant="outlined"
                sx={{ height: phone ? 360 : 440, position: 'relative', overflow: 'hidden' }}
              >
                <MapView>
                  <MapPositionMarkers
                    positions={mapPositions}
                    onMarkerClick={(positionId, deviceId) => setSelectedId(deviceId)}
                    showStatus
                    titleField="name"
                  />
                </MapView>
                <MapCamera positions={camera.positions} />
              </Paper>
            )}

            {view === 'list' && (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: 1.5,
                }}
              >
                {visible.map((u) => {
                  const st = STATE[u.state];
                  const t = totalsFor(u.device.id);
                  const active = selected?.device.id === u.device.id;
                  return (
                    <ButtonBase
                      key={u.device.id}
                      onClick={() => {
                        setSelectedId(u.device.id);
                        setHoverDay(null);
                      }}
                      aria-pressed={active}
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: 1.5,
                        p: 2,
                        borderRadius: 2,
                        textAlign: 'left',
                        bgcolor: 'background.paper',
                        border: active
                          ? `2px solid ${theme.palette.primary.main}`
                          : `1px solid ${theme.palette.divider}`,
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                        <Typography sx={{ fontWeight: 500 }}>{u.device.name}</Typography>
                        <Chip
                          size="small"
                          label={st.label}
                          sx={{ bgcolor: st.bg, color: st.color, fontWeight: 500 }}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                        <Tank percent={u.level} low={u.low} />
                        <Box>
                          <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>
                            {format(u.fuel, u.capacity)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {u.level != null
                              ? `${Math.round(u.level)} %${u.capacity && unit !== 'pct' ? ` de ${format(u.capacity)}` : ' del tanque'}`
                              : u.fuel != null
                                ? 'No se sabe de cuánto es el tanque'
                                : 'Sin lectura'}
                            {u.state === 'nr' && u.position
                              ? ` · último ${local(u.position.fixTime).format('DD/MM HH:mm')}`
                              : ''}
                          </Typography>
                          {u.low && (
                            <Typography
                              variant="body2"
                              sx={{ color: 'error.main', fontWeight: 500 }}
                            >
                              Por debajo del {u.lowThreshold} %
                            </Typography>
                          )}
                        </Box>
                      </Box>
                      <Box
                        sx={{
                          borderTop: 1,
                          borderColor: 'divider',
                          pt: 1,
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '4px 14px',
                          fontSize: 13,
                        }}
                      >
                        <span>{periodLabel}:</span>
                        {loading || failed || t.days === 0 ? (
                          <span>
                            {loading ? 'cargando…' : failed ? 'no se pudo cargar' : 'sin datos'}
                          </span>
                        ) : (
                          <>
                            <span>
                              Gastó{' '}
                              <b>
                                {t.estimated ? '≈ ' : ''}
                                {format(t.used, u.capacity)}
                              </b>
                            </span>
                            <span>
                              Cargó <b>{loadedText(t.loaded, u.loadsKnown, u.capacity)}</b>
                            </span>
                            {t.days < days.length && (
                              <span>
                                Datos de {t.days} de {days.length} días
                              </span>
                            )}
                          </>
                        )}
                        {t.lost > 0 && (
                          <span style={{ color: theme.palette.error.main }}>
                            Pérdida <b>{format(t.lost, u.capacity)}</b>
                          </span>
                        )}
                      </Box>
                    </ButtonBase>
                  );
                })}
              </Box>
            )}

            {selected && (
              <Paper
                variant="outlined"
                sx={{ p: { xs: 1.5, sm: 2.5 }, display: 'flex', flexDirection: 'column', gap: 2 }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Typography variant="h6">{selected.device.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {isDay
                        ? from.format('dddd D [de] MMMM')
                        : `${from.format('D MMM')} al ${to.subtract(1, 'day').format('D MMM YYYY')} · un dato por día`}
                    </Typography>
                    <Button
                      size="small"
                      onClick={() => showOnMainMap(selected.device.id)}
                      sx={{ px: 0 }}
                    >
                      Ver en el mapa
                    </Button>
                  </Box>
                  {!isDay && (
                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                      <Pill selected={mode === 'spent'} onClick={() => setMode('spent')}>
                        Gasto por día
                      </Pill>
                      <Pill selected={mode === 'level'} onClick={() => setMode('level')}>
                        Nivel al cerrar el día
                      </Pill>
                    </Box>
                  )}
                </Box>

                {loading && <Typography color="text.secondary">Cargando…</Typography>}

                {!loading && !failed && isDay && !dayItem && (
                  <Box sx={{ bgcolor: '#fff3e0', color: '#7a3300', p: 2, borderRadius: 2 }}>
                    {outOfPlan(days[0])
                      ? `Ese día ya no está en tu plan (guarda ${retentionDays} días).`
                      : 'No hay reportes con combustible de este día. El equipo pudo estar sin corriente o sin señal.'}
                  </Box>
                )}

                {!loading && !failed && isDay && dayItem && (
                  <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {[
                        [
                          'Trabajó',
                          dayItem.ignitionKnown ? hoursText(dayItem.engineTime) : 'Sin dato',
                          '',
                          'background.paper',
                        ],
                        ['Gastó', usedText(dayItem, capacityOf(dayItem)), '', '#e8eaf6'],
                        [
                          'Cargó',
                          loadedText(dayItem.loaded, selected.loadsKnown, capacityOf(dayItem)),
                          dayItem.loads.length
                            ? `a las ${dayItem.loads.map((c) => local(c.time).format('HH:mm')).join(', ')}`
                            : dayItem.loaded > 0
                              ? 'sin hora exacta'
                              : selected.loadsKnown
                                ? 'sin cargas'
                                : 'esta unidad no mide cargas',
                          '#e0f2f1',
                        ],
                        ...(dayItem.lost > 0
                          ? [
                              [
                                'Pérdida',
                                format(dayItem.lost, capacityOf(dayItem)),
                                'bajó de golpe',
                                '#ffebee',
                              ],
                            ]
                          : []),
                      ].map(([label, value, note, bg]) => (
                        <Box
                          key={label}
                          sx={{
                            bgcolor: bg,
                            color: bg.startsWith('#') ? '#212121' : undefined,
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 2,
                            px: 2,
                            py: 1.5,
                            minWidth: 130,
                          }}
                        >
                          <Typography variant="body2">{label}</Typography>
                          <Typography sx={{ fontSize: 24, fontWeight: 700 }}>{value}</Typography>
                          {note && (
                            <Typography
                              variant="caption"
                              sx={{ color: bg.startsWith('#') ? '#424242' : 'text.secondary' }}
                            >
                              {note}
                            </Typography>
                          )}
                        </Box>
                      ))}
                    </Box>
                    {dayItem.ignitionKnown ? (
                      <Box>
                        <Typography variant="body2">
                          Encendido: <b>{segmentsText(dayItem)}</b> · total{' '}
                          <b>{hoursText(dayItem.engineTime)}</b>
                        </Typography>
                        <Box
                          aria-hidden
                          sx={{
                            position: 'relative',
                            height: 24,
                            bgcolor: 'action.selected',
                            borderRadius: 1,
                            mt: 0.75,
                          }}
                        >
                          {dayItem.segments.map((s) => {
                            const start = days[0].valueOf();
                            const left = ((new Date(s.start).getTime() - start) / 864e5) * 100;
                            const width =
                              ((new Date(s.end).getTime() - new Date(s.start).getTime()) / 864e5) *
                              100;
                            return (
                              <Box
                                key={s.start}
                                title={`${local(s.start).format('HH:mm')} – ${endText(s, 'ahora')}`}
                                sx={{
                                  position: 'absolute',
                                  top: 0,
                                  bottom: 0,
                                  left: `${left}%`,
                                  width: `${Math.max(0.6, width)}%`,
                                  bgcolor: 'success.main',
                                  borderRadius: 1,
                                }}
                              />
                            );
                          })}
                        </Box>
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 11,
                            color: 'text.secondary',
                          }}
                        >
                          <span>00:00</span>
                          <span>06:00</span>
                          <span>12:00</span>
                          <span>18:00</span>
                          <span>24:00</span>
                        </Box>
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Sin dato de encendido para esta unidad.
                      </Typography>
                    )}
                    {(dayItem.loads.length > 0 || dayItem.drops.length > 0) && (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                        <Typography variant="subtitle2">Lo que pasó en el día</Typography>
                        {[
                          ...dayItem.loads.map((c) => [c, 'Carga', '#e0f2f1']),
                          ...dayItem.drops.map((c) => [c, 'Pérdida (revisar)', '#ffebee']),
                        ]
                          .sort((a, b) => new Date(a[0].time) - new Date(b[0].time))
                          .map(([c, label, bg]) => (
                            <Box
                              key={`${label}${c.time}`}
                              sx={{
                                display: 'flex',
                                gap: 1.5,
                                bgcolor: bg,
                                color: '#212121',
                                px: 1.5,
                                py: 1,
                                borderRadius: 1.5,
                              }}
                            >
                              <b>{local(c.time).format('HH:mm')}</b>
                              <span>
                                {label} de{' '}
                                {format(Math.abs(c.after - c.before), capacityOf(dayItem))} (
                                {format(c.before, capacityOf(dayItem))} →{' '}
                                {format(c.after, capacityOf(dayItem))})
                              </span>
                            </Box>
                          ))}
                      </Box>
                    )}
                  </>
                )}

                {!loading && !failed && !isDay && (
                  <>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
                        gap: 1.5,
                      }}
                    >
                      {[
                        [
                          'Gastó en total',
                          `${totals.estimated ? '≈ ' : ''}${format(totals.used, selected.capacity)}`,
                          '',
                        ],
                        [
                          'Promedio por día',
                          totals.days
                            ? `${totals.estimated ? '≈ ' : ''}${format(totals.used / totals.days, selected.capacity)}`
                            : '—',
                          `en ${totals.days} de ${days.length} días con datos`,
                        ],
                        [
                          'Cargó en total',
                          loadedText(totals.loaded, selected.loadsKnown, selected.capacity),
                          totals.loads > 0
                            ? `${totals.loads} ${totals.loads === 1 ? 'aviso' : 'avisos'} de carga`
                            : '',
                        ],
                        ['Trabajó', totals.ignition ? hoursText(totals.engine) : 'Sin dato', ''],
                      ].map(([label, value, note]) => (
                        <Box
                          key={label}
                          sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5 }}
                        >
                          <Typography variant="body2" color="text.secondary">
                            {label}
                          </Typography>
                          <Typography sx={{ fontSize: 20, fontWeight: 700 }}>{value}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {note}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                    <Box
                      sx={{
                        bgcolor: 'action.hover',
                        borderRadius: 1.5,
                        px: 1.5,
                        py: 1,
                        minHeight: 40,
                        fontSize: 14,
                      }}
                    >
                      {hovered
                        ? hovered.item
                          ? [
                              hovered.day.format('ddd D MMM'),
                              hovered.item.ignitionKnown &&
                                (hovered.item.segments.length
                                  ? `Trabajó ${hoursText(hovered.item.engineTime)} (${segmentsText(hovered.item)})`
                                  : 'No trabajó'),
                              mode === 'level'
                                ? `En el tanque al cerrar ${format(hovered.item.endFuel, capacityOf(hovered.item))}`
                                : `Gastó ${usedText(hovered.item, capacityOf(hovered.item))}`,
                              hovered.item.loaded > 0 &&
                                `Cargó ${format(hovered.item.loaded, capacityOf(hovered.item))}`,
                              hovered.item.lost > 0 &&
                                `Pérdida ${format(hovered.item.lost, capacityOf(hovered.item))}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : `${hovered.day.format('ddd D MMM')}: ${outOfPlan(hovered.day) ? 'fuera de los días que guarda tu plan' : 'sin datos'}`
                        : 'Toca un día para ver sus números.'}
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Box
                        aria-hidden
                        sx={{
                          height: 220,
                          pt: '22px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          textAlign: 'right',
                          fontSize: 11,
                          color: 'text.secondary',
                          whiteSpace: 'nowrap',
                          flex: 'none',
                        }}
                      >
                        {[1, 0.5, 0].map((part) => (
                          <span key={part}>{format(barMax * part, selected.capacity)}</span>
                        ))}
                      </Box>
                      <Box sx={{ overflowX: 'auto', flex: 1, minWidth: 0 }}>
                        <Box
                          sx={{ minWidth: Math.max(280, days.length * 18), position: 'relative' }}
                        >
                          <Box
                            sx={{
                              display: 'flex',
                              gap: '2px',
                              alignItems: 'flex-end',
                              height: 220,
                              borderBottom: 1,
                              borderColor: 'divider',
                            }}
                          >
                            {detailRows.map(({ day, item }, index) => {
                              const lost = !item;
                              const value = item ? barValue(item) : 0;
                              // Un día en 0 no dibuja barra; uno sin datos, una franja baja: lo que resalta es el consumo.
                              const height = lost
                                ? 10
                                : value > 0
                                  ? Math.max(3, Math.round((value / barMax) * 190))
                                  : 0;
                              const lostHeight =
                                item && mode === 'spent' && value > 0
                                  ? Math.round((item.lost / value) * height)
                                  : 0;
                              const low =
                                mode === 'level' &&
                                item &&
                                selected.lowThreshold > 0 &&
                                capacityOf(item) > 0 &&
                                (item.endFuel / capacityOf(item)) * 100 < selected.lowThreshold;
                              return (
                                <ButtonBase
                                  key={day.valueOf()}
                                  onClick={() => setHoverDay(index)}
                                  onMouseEnter={() => setHoverDay(index)}
                                  aria-label={day.format('ddd D MMM')}
                                  sx={{
                                    flex: '1 1 0',
                                    maxWidth: 56,
                                    height: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'flex-end',
                                  }}
                                >
                                  {item?.loaded > 0 && (
                                    <Typography
                                      sx={{
                                        fontSize: 10,
                                        color: 'success.main',
                                        fontWeight: 700,
                                        lineHeight: 1,
                                      }}
                                    >
                                      ▲
                                    </Typography>
                                  )}
                                  {lostHeight > 0 && (
                                    <Box
                                      sx={{
                                        width: '100%',
                                        height: lostHeight,
                                        borderRadius: '4px 4px 0 0',
                                        bgcolor: 'error.main',
                                      }}
                                    />
                                  )}
                                  <Box
                                    sx={{
                                      width: '100%',
                                      height: height - lostHeight,
                                      borderRadius: lostHeight > 0 ? 0 : '4px 4px 0 0',
                                      opacity: lost ? 0.5 : 1,
                                      background: lost
                                        ? `repeating-linear-gradient(45deg,${theme.palette.text.disabled} 0 2px,transparent 2px 5px)`
                                        : hoverDay === index
                                          ? theme.palette.primary.dark
                                          : low
                                            ? theme.palette.error.main
                                            : theme.palette.primary.main,
                                    }}
                                  />
                                </ButtonBase>
                              );
                            })}
                          </Box>
                          <Box sx={{ display: 'flex', gap: '2px' }}>
                            {detailRows.map(({ day }) => (
                              <Typography
                                key={day.valueOf()}
                                sx={{
                                  flex: '1 1 0',
                                  maxWidth: 56,
                                  textAlign: 'center',
                                  fontSize: 11,
                                  color: 'text.secondary',
                                  overflow: 'hidden',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {days.length > 7 ? day.format('D') : day.format('ddd D')}
                              </Typography>
                            ))}
                          </Box>
                        </Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, fontSize: 13 }}>
                      <span>
                        <Box component="span" sx={{ color: 'primary.main' }}>
                          ■
                        </Box>{' '}
                        {mode === 'spent'
                          ? 'Combustible gastado ese día'
                          : 'Combustible en el tanque al cerrar el día'}
                      </span>
                      {mode === 'spent' && totals.lost > 0 && (
                        <span>
                          <Box component="span" sx={{ color: 'error.main' }}>
                            ■
                          </Box>{' '}
                          Pérdida: bajó de golpe
                        </span>
                      )}
                      <span>
                        <Box component="span" sx={{ color: 'success.main' }}>
                          ▲
                        </Box>{' '}
                        Día con carga
                      </span>
                      <span>▨ Sin datos</span>
                    </Box>
                    <Box sx={{ overflowX: 'auto' }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            {[
                              'Día',
                              'Trabajó',
                              'Gastó',
                              'Cargó',
                              ...(hasLost ? ['Pérdida'] : []),
                            ].map((h) => (
                              <TableCell key={h} align={h === 'Día' ? 'left' : 'right'}>
                                {h}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {[...detailRows].reverse().map(({ day, item }) => (
                            <TableRow key={day.valueOf()}>
                              <TableCell>{day.format('ddd D MMM')}</TableCell>
                              {item ? (
                                <>
                                  <TableCell align="right">
                                    {!item.ignitionKnown
                                      ? 'Sin dato'
                                      : item.engineTime
                                        ? hoursText(item.engineTime)
                                        : 'No trabajó'}
                                  </TableCell>
                                  <TableCell
                                    align="right"
                                    sx={{ fontWeight: item.used ? 700 : 400 }}
                                  >
                                    {usedText(item, capacityOf(item))}
                                  </TableCell>
                                  <TableCell align="right">
                                    {item.loaded ? format(item.loaded, capacityOf(item)) : '—'}
                                  </TableCell>
                                  {hasLost && (
                                    <TableCell align="right" sx={{ color: 'error.main' }}>
                                      {item.lost ? format(item.lost, capacityOf(item)) : ''}
                                    </TableCell>
                                  )}
                                </>
                              ) : (
                                <TableCell
                                  colSpan={hasLost ? 4 : 3}
                                  align="right"
                                  sx={{ color: 'text.secondary' }}
                                >
                                  {outOfPlan(day)
                                    ? 'Fuera de los días que guarda tu plan'
                                    : 'Sin datos'}
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                    {admin && (
                      <Button
                        size="small"
                        onClick={() => setShowTable(!showTable)}
                        sx={{ alignSelf: 'flex-start' }}
                      >
                        {showTable
                          ? 'Ocultar lo que marcó el sensor'
                          : 'Lo que marcó el sensor y cómo se calculó (solo Telcon)'}
                      </Button>
                    )}
                    {admin && showTable && (
                      <Box sx={{ overflowX: 'auto' }}>
                        <Table size="small" sx={{ minWidth: 960 }}>
                          <TableHead>
                            <TableRow>
                              {[
                                'Día',
                                'Inició',
                                'Cargó',
                                'Pérdida',
                                'Bajó por uso',
                                ...(hasAdjusted ? ['Ajuste'] : []),
                                'Cerró',
                                'Primer encendido',
                                'Último apagado',
                                'Veces',
                                'Horas',
                                'Cómo se calculó',
                              ].map((h) => (
                                <TableCell key={h} align={h === 'Día' ? 'left' : 'right'}>
                                  {h}
                                </TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {detailRows.map(({ day, item }) => {
                              const c = capacityOf(item);
                              const segs = item?.segments || [];
                              const lastSeg = segs[segs.length - 1];
                              return (
                                <TableRow key={day.valueOf()}>
                                  <TableCell>{day.format('ddd D MMM')}</TableCell>
                                  {item ? (
                                    <>
                                      <TableCell align="right">
                                        {format(item.startFuel, c)}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.loaded ? format(item.loaded, c) : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.lost ? format(item.lost, c) : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.spent ? format(item.spent, c) : '—'}
                                      </TableCell>
                                      {hasAdjusted && (
                                        <TableCell align="right">
                                          {item.adjusted ? signed(item.adjusted, c) : '—'}
                                        </TableCell>
                                      )}
                                      <TableCell align="right">{format(item.endFuel, c)}</TableCell>
                                      <TableCell align="right">
                                        {!item.ignitionKnown
                                          ? 'Sin dato'
                                          : segs.length
                                            ? local(segs[0].start).format('HH:mm')
                                            : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {!item.ignitionKnown
                                          ? ''
                                          : lastSeg
                                            ? endText(lastSeg, 'sigue')
                                            : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.ignitionKnown ? segs.length || '—' : ''}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.ignitionKnown ? hoursText(item.engineTime) : ''}
                                      </TableCell>
                                      <TableCell align="right">
                                        {calculationText(item, c)}
                                      </TableCell>
                                    </>
                                  ) : (
                                    <TableCell
                                      colSpan={hasAdjusted ? 11 : 10}
                                      align="left"
                                      sx={{ color: 'text.secondary' }}
                                    >
                                      {outOfPlan(day)
                                        ? 'Fuera de los días que guarda tu plan'
                                        : 'Sin datos'}
                                    </TableCell>
                                  )}
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </Box>
                    )}
                  </>
                )}
              </Paper>
            )}
            {hasEstimated && (
              <Typography variant="caption" color="text.secondary">
                ≈ calculado con el tiempo que trabajó.
              </Typography>
            )}
          </>
        )}
      </Box>
    </PageLayout>
  );
};

export default FuelReportPage;
