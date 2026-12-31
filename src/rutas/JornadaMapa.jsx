// Una jornada en el mapa: el recorrido por calle y sus paradas, junto al detalle.
//
// Reutiliza los componentes de mapa de Traccar —MapView, MapRouteCoordinates, MapCamera— en vez de traer otra librería. Así la ruta se ve con el mismo trazo, el mismo
// grosor y la misma capa base que el resto de la aplicación, y el cliente no siente que entró
// a otro programa.
import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link as RouterLink } from 'react-router-dom';
import { makeStyles } from 'tss-react/mui';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Chip,
  Typography,
  Alert,
  LinearProgress,
  Link,
  Stack,
  Button,
  Menu,
  MenuItem,
  Box,
  useMediaQuery,
} from '@mui/material';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PersonIcon from '@mui/icons-material/Person';
import MapView from '../map/core/MapView';
import MapRouteCoordinates from '../map/MapRouteCoordinates';
import MapCamera from '../map/MapCamera';
import MapScale from '../map/MapScale';
import MapPositionMarkers from '../map/MapPositionMarkers';
import { useEffectAsync } from '../reactHelper';
import rutasApi from './api';
import ParadasEnMapa from './ParadasEnMapa';
import { Estado, LineaParadas, Tira, estadoParada, MARGEN_MAPA } from './visual';
import { exportarInforme, exportarCsv, exportarKml } from './exportar';
import { enPractica } from '../practica/estado';

// Cómo se supo que llegó, dicho para el encargado.
const LLEGADA_POR = {
  motor_apagado: 'apagó el motor',
  estacionado: 'se estacionó',
  conductor: 'lo marcó el conductor',
};

const useStyles = makeStyles()((theme) => ({
  contenedor: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
    [theme.breakpoints.down('md')]: { minHeight: 'auto' },
  },
  mapa: {
    flexBasis: '40%',
    flexShrink: 0,
    position: 'relative',
    minHeight: 240,
    [theme.breakpoints.down('md')]: { flexBasis: '42vh' },
  },
  detalle: {
    flexGrow: 1,
    minHeight: 0,
    overflow: 'auto',
    [theme.breakpoints.down('md')]: { minHeight: 'auto', overflow: 'visible' },
  },
}));

// Fuera del componente: llamar a new Date() dentro del render rompe la pureza que exige
// React 19, y el linter lo marca. Acá es una función pura sobre su argumento.
const fechaLarga = (f) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-HN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : '—';

const ETIQUETA = {
  pendiente: { texto: 'Pendiente', color: 'default' },
  en_sitio: { texto: 'En el punto', color: 'info' },
  // El GPS lo vio entrar y salir, pero el conductor no dijo qué pasó. No es lo mismo que una
  // entrega confirmada y el reporte no puede tratarlos igual.
  visitada: { texto: 'Llegó, sin confirmar', color: 'warning' },
  entregado: { texto: 'Entregado', color: 'success' },
  no_entregado: { texto: 'No se pudo', color: 'warning' },
};

// Las celdas de la tabla de la computadora. En el teléfono las paradas van una debajo de otra,
// unidas por una línea, con lo mismo dicho en una frase.
const llegadaDeParada = (p) => (
  <>
    {hora(p.horaLlegada)}
    {/* Qué confirmó la llegada. Si alguna vez una hora parece rara, acá se ve de dónde salió. */}
    {p.llegadaPor && (
      <Typography
        variant="caption"
        sx={{
          display: 'block',
          color: 'text.secondary',
        }}
      >
        {LLEGADA_POR[p.llegadaPor] ?? p.llegadaPor}
      </Typography>
    )}
    {p.minutosAtraso != null && (
      <Typography
        variant="caption"
        color={p.minutosAtraso > 0 ? 'warning.main' : 'success.main'}
        sx={{
          display: 'block',
        }}
      >
        {p.minutosAtraso > 0
          ? `${p.minutosAtraso} min tarde`
          : `${Math.abs(p.minutosAtraso)} min antes`}
      </Typography>
    )}
  </>
);

// Lo que el GPS vio va en «Llegó»; esto es lo que dijo la persona. Un reporte que mezcle las dos
// cosas no sirve para reclamar nada.
const confirmoParada = (p) =>
  p.confirmada ? (
    <Typography variant="caption">Sí · {hora(p.confirmadaEn)}</Typography>
  ) : (
    <Typography variant="caption" color={p.sinConfirmar ? 'warning.main' : 'text.secondary'}>
      {p.sinConfirmar ? 'No confirmó' : '—'}
    </Typography>
  );

/// La salida no se entrega: decir «Pendiente» ahí hacía pensar que faltaba algo.
const textoEstado = (p) =>
  p.orden === 0 && p.estado === 'pendiente'
    ? 'Salida'
    : (ETIQUETA[p.estado] ?? { texto: p.estado }).texto;

const estadoDeParada = (p) => (
  <>
    <Chip
      size="small"
      label={textoEstado(p)}
      color={(ETIQUETA[p.estado] ?? {}).color ?? 'default'}
    />
    {/* El motivo al lado del estado: «No se pudo» sin explicación obliga a llamar al conductor,
        que es lo que este módulo viene a evitar. */}
    {p.motivo && (
      <Typography
        variant="caption"
        sx={{
          color: 'text.secondary',
          display: 'block',
        }}
      >
        {p.motivo}
      </Typography>
    )}
  </>
);

/// Lo que pasó en la parada, en una frase: para la lista del teléfono y la ficha del mapa.
const resumenDeParada = (p) => {
  const tarde = p.minutosAtraso > 0 ? ` (${p.minutosAtraso} min tarde)` : '';
  return [
    `Debía llegar ${hora(p.horaEstimada)}`,
    p.horaLlegada && `llegó ${hora(p.horaLlegada)}${tarde}`,
    p.minutosEnSitio != null && `estuvo ${p.minutosEnSitio} min`,
    p.motivo,
    p.sinConfirmar && 'el conductor no confirmó',
  ]
    .filter(Boolean)
    .join(' · ');
};

/// Cómo va la ruta, con el mismo tono que en «Hoy»: naranja si hay algo que mirar.
const tonoDe = (c) => {
  const fallidas = c.paradas.filter((p) => p.orden > 0 && p.estado === 'no_entregado').length;
  if (fallidas) {
    return { tono: 'atencion', texto: `${fallidas} sin entregar` };
  }
  if (c.conAtraso > 0) return { tono: 'atencion', texto: `${c.atrasoMaximoMinutos} min tarde` };
  if (c.sinConfirmar > 0) return { tono: 'atencion', texto: 'Falta confirmar' };
  if (c.situacion?.clave === 'finalizada') return { tono: 'ok', texto: 'Terminó' };
  if (!c.paradas.some((p) => p.estado !== 'pendiente')) {
    return { tono: 'gris', texto: c.situacion?.texto ?? 'Todavía no sale' };
  }
  return { tono: 'ok', texto: 'A tiempo' };
};

const JornadaMapa = ({ jornadaId }) => {
  const telefono = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const { classes } = useStyles();
  const userName = useSelector((state) => state.session.user?.name);

  const [cumplimiento, setCumplimiento] = useState(null);
  const [coordenadas, setCoordenadas] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [jornada, setJornada] = useState(null);
  const [menuExportar, setMenuExportar] = useState(null);
  // El vehículo en vivo mientras la ruta está en la calle, con su ícono de siempre.
  const posicion = useSelector((state) =>
    jornada?.estado === 'despachada' ? state.session.positions[jornada.traccarDeviceId] : null,
  );
  const esConductor = useSelector(
    (state) => state.session.user?.attributes?.['rutas.rol'] === 'conductor',
  );
  const mapaRef = useRef(null);
  const [elegida, setElegida] = useState(null);
  // En el teléfono el mapa queda arriba: al tocar una parada de la lista hay que volver a verlo.
  const elegir = (clave) => {
    setElegida(clave);
    if (clave) mapaRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  useEffectAsync(async () => {
    setCargando(true);
    try {
      // El trazo puede fallar por su cuenta —motor de ruteo caído— sin que eso impida ver
      // el cumplimiento, que es el dato importante. Por eso van por separado.
      const [datos, ficha] = await Promise.all([
        rutasApi.cumplimiento(jornadaId),
        rutasApi.jornada(jornadaId),
      ]);
      setCumplimiento(datos);
      setJornada(ficha);
      try {
        const trazo = await rutasApi.trazo(jornadaId);
        setCoordenadas(trazo.coordenadas.map((c) => [c.longitud, c.latitud]));
      } catch {
        /* sin trazo el mapa muestra solo las paradas */
      }
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [jornadaId]);

  const arranco = (cumplimiento?.paradas ?? []).some((p) => p.estado !== 'pendiente');
  const estadoEnRuta = (p, i) => (i === 0 && arranco ? 'hecha' : estadoParada(p.estado));
  const paradasMapa = (cumplimiento?.paradas ?? []).map((p, i) => ({
    clave: p.id,
    numero: p.orden,
    nombre: p.punto.nombre,
    estado: estadoEnRuta(p, i),
    detalle: resumenDeParada(p),
    latitud: p.punto.latitud,
    longitud: p.punto.longitud,
  }));
  // Para «Aprender»: cuál se tocó.
  const marca = {
    'data-aprender': 'paradas-ruta',
    'data-elegida': paradasMapa.find((p) => p.clave === elegida)?.nombre,
  };
  // Con memoria: un arreglo nuevo en cada dibujo volvería a encuadrar el mapa solo.
  const encuadre = useMemo(
    () =>
      coordenadas.length
        ? coordenadas
        : (cumplimiento?.paradas ?? [])
            .filter((p) => p.punto.latitud != null)
            .map((p) => [p.punto.longitud, p.punto.latitud]),
    [coordenadas, cumplimiento],
  );

  return (
    <div className={classes.contenedor}>
      <div className={classes.mapa} ref={mapaRef}>
        <MapView>
          <MapRouteCoordinates name="Ruta planificada" coordinates={coordenadas} />
          <ParadasEnMapa paradas={paradasMapa} elegida={elegida} onElegir={elegir} />
          <MapPositionMarkers positions={posicion ? [posicion] : []} titleField="name" />
        </MapView>
        <MapScale />
        {/* Al soltar la parada se vuelve a montar, y con eso encuadra otra vez la ruta entera. */}
        {!elegida && <MapCamera padding={MARGEN_MAPA} coordinates={encuadre} />}
        {elegida && (
          <Button
            variant="contained"
            size="small"
            onClick={() => setElegida(null)}
            sx={{ position: 'absolute', left: 8, bottom: 36, zIndex: 4 }}
          >
            Ver todo el recorrido
          </Button>
        )}
      </div>

      <div className={classes.detalle}>
        {cargando && <LinearProgress />}
        {error && (
          <Alert severity="error" sx={{ m: 2 }}>
            {error}
          </Alert>
        )}

        {cumplimiento && (
          <>
            {/* Lo primero que se pregunta de una ruta: cuál es, en qué va y quién la lleva. */}
            {jornada && (
              <Box sx={{ px: 2, pt: 2 }}>
                <Typography variant="h6" component="h1" sx={{ fontWeight: 600 }}>
                  {jornada.nombre || 'Ruta sin nombre'}
                </Typography>
                <Stack
                  direction="row"
                  useFlexGap
                  sx={{ flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, mt: 0.5 }}
                >
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <LocalShippingIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Typography variant="body2">{jornada.vehiculo}</Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <PersonIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Typography variant="body2">
                      {!jornada.conductor && 'Sin conductor: solo la vigila el GPS'}
                      {jornada.conductor &&
                        (esConductor ? (
                          jornada.conductor
                        ) : (
                          <Link
                            component={RouterLink}
                            to={`/rutas/usuarios/${jornada.conductorUserId}`}
                          >
                            {jornada.conductor}
                          </Link>
                        ))}
                    </Typography>
                  </Stack>
                </Stack>
              </Box>
            )}
            <Stack
              direction="row"
              spacing={2}
              sx={{ p: 2, flexWrap: 'wrap', alignItems: 'center' }}
            >
              <Estado {...tonoDe(cumplimiento)} />
              <Typography variant="body2">
                <strong>{cumplimiento.cumplidas}</strong> de {cumplimiento.total} paradas
              </Typography>
              {jornada && (
                <Typography
                  variant="body2"
                  sx={{
                    color: 'text.secondary',
                  }}
                >
                  {fechaLarga(jornada.fecha)}
                </Typography>
              )}
              {cumplimiento.sinConfirmar > 0 && (
                <Typography
                  variant="body2"
                  sx={{
                    color: 'warning.main',
                  }}
                >
                  {cumplimiento.sinConfirmar} sin confirmar por el conductor
                </Typography>
              )}
              <Typography
                variant="body2"
                color={cumplimiento.conAtraso ? 'warning.main' : 'text.secondary'}
              >
                {cumplimiento.conAtraso} con atraso
                {cumplimiento.atrasoMaximoMinutos > 0 &&
                  ` · máximo ${cumplimiento.atrasoMaximoMinutos} min`}
              </Typography>
              {/* Practicando no: saldría un archivo con entregas inventadas que parece de verdad. */}
              {!enPractica() && (
                <Button size="small" onClick={(e) => setMenuExportar(e.currentTarget)}>
                  Exportar
                </Button>
              )}
              <Menu
                anchorEl={menuExportar}
                open={Boolean(menuExportar)}
                onClose={() => setMenuExportar(null)}
              >
                <MenuItem
                  onClick={() => {
                    exportarInforme(jornada, cumplimiento, userName, 'xlsx').catch((e) =>
                      setError(e.message),
                    );
                    setMenuExportar(null);
                  }}
                >
                  Detalle de la jornada (Excel)
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    exportarCsv(jornada, cumplimiento);
                    setMenuExportar(null);
                  }}
                >
                  Paradas y tiempos (CSV)
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    exportarKml(jornada, cumplimiento, coordenadas);
                    setMenuExportar(null);
                  }}
                >
                  Recorrido para Google Earth (KML)
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    exportarInforme(jornada, cumplimiento, userName, 'pdf').catch((e) =>
                      setError(e.message),
                    );
                    setMenuExportar(null);
                  }}
                >
                  Comprobante para el cliente (PDF)
                </MenuItem>
              </Menu>
            </Stack>

            <Box sx={{ px: 2, pb: 2 }}>
              <Tira paradas={paradasMapa} elegida={elegida} onElegir={elegir} />
            </Box>

            {telefono ? (
              <Box {...marca} sx={{ p: 2, pt: 0 }}>
                <LineaParadas
                  elegida={elegida}
                  onElegir={elegir}
                  items={cumplimiento.paradas.map((p, i) => {
                    let estado = estadoEnRuta(p, i);
                    if (p.estado === 'visitada') estado = 'pendiente';
                    return {
                      clave: p.id,
                      numero: p.orden,
                      estado,
                      titulo: p.punto.nombre,
                      detalle: resumenDeParada(p),
                      detalleColor:
                        p.sinConfirmar || p.minutosAtraso > 0 ? 'warning.main' : undefined,
                      derecha: (
                        <Chip
                          size="small"
                          label={textoEstado(p)}
                          color={(ETIQUETA[p.estado] ?? {}).color ?? 'default'}
                        />
                      ),
                    };
                  })}
                />
              </Box>
            ) : (
              <Table {...marca} size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>#</TableCell>
                    <TableCell>Punto</TableCell>
                    <TableCell align="right">Debía llegar</TableCell>
                    <TableCell align="right">Llegó</TableCell>
                    <TableCell align="right">Salió</TableCell>
                    <TableCell align="right">Estuvo</TableCell>
                    <TableCell>Confirmó</TableCell>
                    <TableCell>Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cumplimiento.paradas.map((p) => (
                    <TableRow
                      key={p.id}
                      hover
                      selected={p.id === elegida}
                      onClick={() => elegir(p.id)}
                      sx={{ cursor: 'pointer' }}
                    >
                      <TableCell>{p.orden || '⌂'}</TableCell>
                      <TableCell>
                        {/* El clic sube a la fila; el botón está para llegar con el teclado. */}
                        <Link component="button" type="button" sx={{ textAlign: 'left' }}>
                          {p.punto.nombre}
                        </Link>
                      </TableCell>
                      <TableCell align="right">{hora(p.horaEstimada)}</TableCell>
                      <TableCell align="right">{llegadaDeParada(p)}</TableCell>
                      <TableCell align="right">{hora(p.horaSalida)}</TableCell>
                      <TableCell align="right">
                        {p.minutosEnSitio != null ? `${p.minutosEnSitio} min` : '—'}
                      </TableCell>
                      <TableCell>{confirmoParada(p)}</TableCell>
                      <TableCell>{estadoDeParada(p)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default JornadaMapa;
