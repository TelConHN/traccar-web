import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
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
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';
import MapView from '../map/core/MapView';
import MapPositionMarkers from '../map/MapPositionMarkers';
import MapCamera from '../map/MapCamera';
import { devicesActions } from '../store';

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
];

const periodRange = (period) => {
  const today = dayjs().startOf('day');
  switch (period) {
    case 'yesterday':
      return [today.subtract(1, 'day'), today];
    case '7d':
      return [today.subtract(6, 'day'), today.add(1, 'day')];
    case '30d':
      return [today.subtract(29, 'day'), today.add(1, 'day')];
    case 'prevMonth':
      return [today.subtract(1, 'month').startOf('month'), today.startOf('month')];
    default:
      return [today, today.add(1, 'day')];
  }
};

const hoursText = (ms) => {
  const minutes = Math.round(ms / 60000);
  if (!minutes) return '0 h';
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

const Tank = ({ percent, low }) => (
  <Box
    aria-hidden
    sx={{
      width: 40,
      height: 64,
      border: 2,
      borderColor: 'grey.500',
      borderRadius: 1.5,
      position: 'relative',
      overflow: 'hidden',
      bgcolor: 'grey.100',
      flex: 'none',
    }}
  >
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
          const capacity = fuel != null && level > 0 ? (fuel / level) * 100 : null;
          const lowThreshold = Number(device.attributes?.fuelLowThreshold) || 0;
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
          };
        }),
    [devices, positions],
  );

  const selected = units.find((u) => u.device.id === selectedId) || units[0];
  const [from, to] = useMemo(() => periodRange(period), [period]);
  const deviceKey = units.map((u) => u.device.id).join(',');

  useEffect(() => {
    if (!deviceKey) return undefined;
    let cancelled = false;
    const load = async () => {
      const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
      deviceKey.split(',').forEach((id) => query.append('deviceId', id));
      setLoading(true);
      try {
        const response = await fetchOrThrow(`api/reports/fuel?${query.toString()}`, {
          headers: { Accept: 'application/json' },
        });
        const data = await response.json();
        if (!cancelled) setItems(data);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [deviceKey, from, to]);

  const format = (liters, capacity) => {
    if (liters == null) return '—';
    if (unit === 'gal') return `${(liters / GALLON).toFixed(1)} gal`;
    if (unit === 'pct') return capacity > 0 ? `${Math.round((liters / capacity) * 100)} %` : '—';
    return `${Math.round(liters)} L`;
  };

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
        .map((item) => [dayjs(item.day).format('YYYY-MM-DD'), item]),
    );
    return days.map((day) => ({ day, item: byDay.get(day.format('YYYY-MM-DD')) }));
  };
  const totalsFor = (deviceId) =>
    items
      .filter((item) => item.deviceId === deviceId)
      .reduce(
        (sum, item) => ({
          spent: sum.spent + item.spent,
          loaded: sum.loaded + item.loaded,
          lost: sum.lost + item.lost,
          engine: sum.engine + item.engineTime,
          loads: sum.loads + item.loads.length,
          ignition: sum.ignition || item.ignitionKnown,
          days: sum.days + 1,
        }),
        { spent: 0, loaded: 0, lost: 0, engine: 0, loads: 0, ignition: false, days: 0 },
      );

  // Días que guarda el plan del cliente (admin: actualizarRetencionTraccar). -1 = ilimitado.
  const retentionSetting = Number(user?.attributes?.['data.positionRetentionDays']);
  const retentionDays = retentionSetting > 0 ? retentionSetting : null;
  const outOfPlan = (day) =>
    retentionDays != null &&
    day.isBefore(
      dayjs()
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

  const onExcel = useCatch(async () => {
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), unit });
    units.forEach((u) => query.append('deviceId', u.device.id));
    // Con fetch (y no un enlace) para que un error del servidor salga como aviso.
    const response = await fetchOrThrow(`api/reports/fuel/xlsx?${query.toString()}`);
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = 'combustible.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const showOnMainMap = (deviceId) => {
    dispatch(devicesActions.selectId(deviceId));
    navigate('/');
  };

  const tiles = [
    ['on', counts.on, 'Encendidos', '#2e7d32', '#e8f5e9', <PowerSettingsNewIcon key="i" />],
    ['off', counts.off, 'Apagados', '#616161', '#eeeeee', <PauseCircleFilledIcon key="i" />],
    ['nr', counts.nr, 'Sin reportar', '#b34700', '#fff3e0', <WifiOffIcon key="i" />],
    ['low', counts.low, 'Combustible bajo', '#c62828', '#ffebee', <WarningAmberIcon key="i" />],
  ];

  // Detalle de la unidad elegida.
  const detailRows = selected ? rowsFor(selected.device.id) : [];
  const capacityOf = (item) => (item?.capacity > 0 ? item.capacity : selected?.capacity);
  const barValue = (item) => (mode === 'spent' ? item.spent + item.lost : item.endFuel);
  const barMax =
    mode === 'level'
      ? Math.max(1, ...detailRows.map(({ item }) => capacityOf(item) || 0))
      : Math.max(1, ...detailRows.filter(({ item }) => item).map(({ item }) => barValue(item)));
  const dayItem = isDay ? detailRows[0]?.item : null;
  // El texto junta los tramos separados por apagones cortos (menos de 5 min) y, si aun así quedan
  // muchos, resume en vez de listarlos todos. La barra de abajo sigue mostrando cada tramo tal cual
  // y el total de horas es el del servidor, así que no se pierde ni se inventa tiempo.
  const SHORT_GAP = 5 * 60 * 1000;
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
    const range = (s) =>
      `${dayjs(s.start).format('HH:mm')} – ${s.open ? 'ahora' : dayjs(s.end).format('HH:mm')}`;
    if (joined.length <= 3) {
      return joined.map(range).join(' · ');
    }
    return `${joined.length} veces, de ${dayjs(joined[0].start).format('HH:mm')} a ${
      joined[joined.length - 1].open
        ? 'ahora'
        : dayjs(joined[joined.length - 1].end).format('HH:mm')
    }`;
  };
  const hovered = hoverDay != null ? detailRows[hoverDay] : null;
  const totals = selected ? totalsFor(selected.device.id) : null;

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'Combustible']}>
      <Box
        sx={{
          p: { xs: 1.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          maxWidth: 1180,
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
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={onExcel}
            sx={{ minHeight: 40 }}
          >
            Descargar Excel
          </Button>
        </Paper>

        {units.length === 0 && (
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography>Ninguna de tus unidades tiene medición de combustible.</Typography>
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
                    <Typography sx={{ fontSize: 14, fontWeight: 500, color }}>{label}</Typography>
                  </Box>
                </ButtonBase>
              ))}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Ver como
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
                              ? `${Math.round(u.level)} % del tanque`
                              : 'Sin lectura'}
                            {u.state === 'nr' && u.position
                              ? ` · último ${dayjs(u.position.fixTime).format('DD/MM HH:mm')}`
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
                        <span>
                          Gastó <b>{format(t.spent, u.capacity)}</b>
                        </span>
                        <span>
                          Cargó <b>{format(t.loaded, u.capacity)}</b>
                        </span>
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

                {!loading && isDay && !dayItem && (
                  <Box sx={{ bgcolor: '#fff3e0', color: '#7a3300', p: 2, borderRadius: 2 }}>
                    {outOfPlan(days[0])
                      ? `Ese día ya no está en tu plan (guarda ${retentionDays} días).`
                      : 'No hay reportes con combustible de este día. El equipo pudo estar sin corriente o sin señal.'}
                  </Box>
                )}

                {!loading && isDay && dayItem && (
                  <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                      {[
                        [
                          '',
                          'Inició el día con',
                          dayItem.startFuel,
                          dayjs(dayItem.startTime).format('HH:mm'),
                          'background.paper',
                        ],
                        [
                          '+',
                          'Cargó',
                          dayItem.loaded,
                          dayItem.loads.length
                            ? `a las ${dayItem.loads.map((c) => dayjs(c.time).format('HH:mm')).join(', ')}`
                            : 'sin cargas',
                          '#e0f2f1',
                        ],
                        ['−', 'Gastó', dayItem.spent, 'trabajando', '#e8eaf6'],
                        ...(dayItem.lost > 0
                          ? [['−', 'Pérdida', dayItem.lost, 'bajó de golpe', '#ffebee']]
                          : []),
                        [
                          '=',
                          period === 'today' ? 'Tiene ahora' : 'Cerró el día con',
                          dayItem.endFuel,
                          dayjs(dayItem.endTime).format('HH:mm'),
                          'background.paper',
                        ],
                      ].map(([sign, label, value, note, bg]) => (
                        <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {sign && (
                            <Typography sx={{ fontSize: 26, color: 'text.disabled' }}>
                              {sign}
                            </Typography>
                          )}
                          <Box
                            sx={{
                              bgcolor: bg,
                              border: 1,
                              borderColor: 'divider',
                              borderRadius: 2,
                              px: 2,
                              py: 1.5,
                              minWidth: 130,
                            }}
                          >
                            <Typography variant="body2">{label}</Typography>
                            <Typography sx={{ fontSize: 24, fontWeight: 700 }}>
                              {format(value, capacityOf(dayItem))}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {note}
                            </Typography>
                          </Box>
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
                            bgcolor: 'grey.200',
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
                                title={`${dayjs(s.start).format('HH:mm')} – ${
                                  s.open ? 'ahora' : dayjs(s.end).format('HH:mm')
                                }`}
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
                                px: 1.5,
                                py: 1,
                                borderRadius: 1.5,
                              }}
                            >
                              <b>{dayjs(c.time).format('HH:mm')}</b>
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

                {!loading && !isDay && (
                  <>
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
                          ? `${hovered.day.format('ddd D MMM')} · Inició ${format(hovered.item.startFuel, capacityOf(hovered.item))} · Cargó ${format(hovered.item.loaded, capacityOf(hovered.item))} · Gastó ${format(hovered.item.spent, capacityOf(hovered.item))}${hovered.item.lost > 0 ? ` · Pérdida ${format(hovered.item.lost, capacityOf(hovered.item))}` : ''} · Cerró ${format(hovered.item.endFuel, capacityOf(hovered.item))}${hovered.item.ignitionKnown ? ` · Encendido ${segmentsText(hovered.item)}` : ''}`
                          : `${hovered.day.format('ddd D MMM')}: ${outOfPlan(hovered.day) ? 'fuera de los días que guarda tu plan' : 'sin datos'}`
                        : 'Toca un día para ver sus números.'}
                    </Box>
                    <Box sx={{ overflowX: 'auto' }}>
                      <Box sx={{ minWidth: Math.max(320, days.length * 18), position: 'relative' }}>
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
                            const height = lost
                              ? 200
                              : Math.max(3, Math.round((value / barMax) * 200));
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
                                {item?.loads.length > 0 && (
                                  <Typography
                                    sx={{
                                      fontSize: 10,
                                      color: '#00695c',
                                      fontWeight: 700,
                                      lineHeight: 1,
                                    }}
                                  >
                                    ▲
                                  </Typography>
                                )}
                                <Box
                                  sx={{
                                    width: '100%',
                                    height,
                                    borderRadius: '4px 4px 0 0',
                                    opacity: lost ? 0.6 : 1,
                                    background: lost
                                      ? 'repeating-linear-gradient(45deg,#e0e0e0 0 3px,#fff 3px 6px)'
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
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, fontSize: 13 }}>
                      <span>
                        ■{' '}
                        {mode === 'spent'
                          ? 'Combustible gastado ese día'
                          : 'Combustible en el tanque al cerrar el día'}
                      </span>
                      <span style={{ color: '#00695c' }}>▲ Día con carga</span>
                      <span>▨ Sin datos</span>
                    </Box>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
                        gap: 1.5,
                      }}
                    >
                      {[
                        ['Gastó en total', format(totals.spent, selected.capacity)],
                        [
                          'Promedio por día',
                          format(totals.days ? totals.spent / totals.days : 0, selected.capacity),
                        ],
                        ['Cargas', `${totals.loads} · ${format(totals.loaded, selected.capacity)}`],
                        [
                          'Horas encendido',
                          totals.ignition ? hoursText(totals.engine) : 'Sin dato',
                        ],
                      ].map(([label, value]) => (
                        <Box
                          key={label}
                          sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5 }}
                        >
                          <Typography variant="body2" color="text.secondary">
                            {label}
                          </Typography>
                          <Typography sx={{ fontSize: 20, fontWeight: 700 }}>{value}</Typography>
                        </Box>
                      ))}
                    </Box>
                    <Button
                      size="small"
                      onClick={() => setShowTable(!showTable)}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      {showTable ? 'Ocultar tabla día por día' : 'Ver tabla día por día'}
                    </Button>
                    {showTable && (
                      <Box sx={{ overflowX: 'auto' }}>
                        <Table size="small" sx={{ minWidth: 720 }}>
                          <TableHead>
                            <TableRow>
                              {[
                                'Día',
                                'Inició',
                                'Cargó',
                                'Pérdida',
                                'Gastó',
                                'Cerró',
                                'Encendió',
                                'Apagó',
                                'Horas',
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
                                      <TableCell align="right">{format(item.spent, c)}</TableCell>
                                      <TableCell align="right">{format(item.endFuel, c)}</TableCell>
                                      <TableCell align="right">
                                        {!item.ignitionKnown
                                          ? 'Sin dato'
                                          : segs.length
                                            ? dayjs(segs[0].start).format('HH:mm')
                                            : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {!item.ignitionKnown
                                          ? ''
                                          : lastSeg
                                            ? lastSeg.open
                                              ? 'sigue'
                                              : dayjs(lastSeg.end).format('HH:mm')
                                            : '—'}
                                      </TableCell>
                                      <TableCell align="right">
                                        {item.ignitionKnown ? hoursText(item.engineTime) : ''}
                                      </TableCell>
                                    </>
                                  ) : (
                                    <TableCell
                                      colSpan={8}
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
            <Typography variant="caption" color="text.secondary">
              Un galón = 3.785 litros. Lo más fino que muestra la gráfica es un día.
            </Typography>
          </>
        )}
      </Box>
    </PageLayout>
  );
};

export default FuelReportPage;
