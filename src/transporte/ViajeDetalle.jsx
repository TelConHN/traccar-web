// Un viaje: el recorrido real del bus contra la línea, qué pasó en cada parada y cada desvío
// con su evidencia. Es la pantalla a la que llevan las alertas y los buses de «Hoy».
import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { makeStyles } from 'tss-react/mui';
import { Alert, Box, Button, Chip, IconButton, Link, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import MapView from '../map/core/MapView';
import MapCamera from '../map/MapCamera';
import MapScale from '../map/MapScale';
import MapPositionMarkers from '../map/MapPositionMarkers';
import { useEffectAsync } from '../reactHelper';
import LineaEnMapa from './LineaEnMapa';
import DesvioAcciones from './DesvioAcciones';
import RevisionBus from './RevisionBus';
import transporteApi from './api';
import ParadasEnMapa from '../rutas/ParadasEnMapa';
import { LineaParadas, Tira, estadoParada, MARGEN_MAPA } from '../rutas/visual';
import { ROJO_MAPA } from '../servicios/colores';
import Espera from '../servicios/Espera';
import { conTeclado } from '../servicios/teclado';
import { LineaTarjeta } from '../servicios/panel';

const useStyles = makeStyles()((theme) => ({
  contenedor: {
    display: 'grid',
    gridTemplateColumns: 'minmax(360px, 520px) 1fr',
    flexGrow: 1,
    minHeight: 0,
    [theme.breakpoints.down('md')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
      gridTemplateRows: 'minmax(260px, 42vh) auto',
      minHeight: 'auto',
    },
  },
  panel: {
    minHeight: 0,
    overflow: 'auto',
    padding: theme.spacing(2),
    borderRight: `1px solid ${theme.palette.divider}`,
    [theme.breakpoints.down('md')]: {
      borderRight: 'none',
      order: 2,
      overflow: 'visible',
      minHeight: 'auto',
    },
  },
  mapa: { position: 'relative', minHeight: 0, [theme.breakpoints.down('md')]: { order: 1 } },
}));

export const RESULTADO = {
  se_detuvo: { texto: 'Se detuvo', color: 'success' },
  paso_sin_detenerse: { texto: 'Pasó sin detenerse', color: 'warning' },
  sin_pasajeros: { texto: 'No paró: hoy no subía nadie ahí', color: 'default' },
  sin_datos: { texto: 'Sin datos suficientes', color: 'default' },
  pendiente: { texto: 'Pendiente', color: 'default' },
};

export const ESTADO_VIAJE = {
  programado: { texto: 'Programado', color: 'default' },
  en_curso: { texto: 'En curso', color: 'primary' },
  terminado: { texto: 'Terminado', color: 'success' },
  sin_datos: { texto: 'Sin datos', color: 'default' },
};

export const APTITUD = {
  completo: { texto: 'Funciona bien', color: 'success' },
  desvios_y_paradas: { texto: 'Funciona, pero no mide velocidad', color: 'info' },
  insuficiente: { texto: 'El GPS manda pocos datos', color: 'warning' },
};

const hora = (d) =>
  d ? new Date(d).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : '—';
const fecha = (d) =>
  new Date(d).toLocaleDateString('es-HN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

/// Las paradas del viaje para la lista: la que sigue en amarillo mientras el viaje va en curso.
const paradasDelViaje = (viaje) => {
  const ultima = viaje.paradas.reduce(
    (u, p, i) => (estadoParada(p.paso.resultado) !== 'pendiente' ? i : u),
    -1,
  );
  return viaje.paradas.map((p, i) => {
    let estado = estadoParada(p.paso.resultado);
    if (viaje.estado === 'en_curso' && estado === 'pendiente' && i === ultima + 1) {
      estado = 'siguiente';
    }
    const detenido =
      p.paso.segundosDetenido != null
        ? ` · detenido ~${p.paso.segundosDetenido} s${p.paso.inferido ? ' (inferido por el tiempo entre posiciones)' : ''}`
        : '';
    return {
      clave: p.id,
      numero: p.orden,
      estado,
      titulo: p.nombre,
      detalle: `${
        estado === 'siguiente'
          ? 'Va para acá'
          : (RESULTADO[p.paso.resultado]?.texto ?? p.paso.resultado)
      }${detenido}${p.obligatoria ? '' : ' · opcional'}`,
      detalleColor: p.paso.resultado === 'paso_sin_detenerse' ? 'warning.main' : undefined,
      derecha: hora(p.paso.horaPaso),
    };
  });
};

const ViajeDetalle = ({ viajeId, puedeEditar }) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const theme = { error: ROJO_MAPA };
  const [viaje, setViaje] = useState(null);
  const [error, setError] = useState('');
  const [desvioActivo, setDesvioActivo] = useState(null);
  // El bus en vivo, con el mismo ícono que en el mapa principal. Terminado el viaje ya no: estaría
  // dibujado donde está ahora, no donde terminó.
  const posicion = useSelector((state) =>
    viaje?.estado === 'en_curso' ? state.session.positions[viaje.turno.traccarDeviceId] : null,
  );
  const mapaRef = useRef(null);
  const [elegida, setElegida] = useState(null);
  // En el teléfono el mapa queda arriba: al tocar una parada de la lista hay que volver a verlo.
  const elegir = (clave) => {
    setElegida(clave);
    if (clave) mapaRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const cargar = async () => {
    try {
      setViaje(await transporteApi.viaje(viajeId));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };
  useEffectAsync(cargar, [viajeId]);

  const items = viaje ? paradasDelViaje(viaje) : [];
  const paradasMapa = items.map((it, i) => {
    const p = viaje.paradas[i];
    return {
      clave: it.clave,
      numero: p.terminal ? `${it.numero} · Salida` : it.numero,
      nombre: it.titulo,
      estado: it.estado,
      detalle: `${it.detalle}${p.paso.horaPaso ? ` · ${it.derecha}` : ''}`,
      latitud: p.latitud,
      longitud: p.longitud,
    };
  });
  const trazoReal = (viaje?.trazo ?? []).map(([lat, lon]) => [lat, lon]);
  const encuadre = useMemo(
    () => (viaje?.variante.geometria ?? []).map(([lat, lon]) => [lon, lat]),
    [viaje],
  );
  const aptitud = viaje?.aptitudNivel ? APTITUD[viaje.aptitudNivel] : null;

  return (
    <div className={classes.contenedor}>
      <div className={classes.panel}>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: 'center',
            mb: 1,
          }}
        >
          <IconButton size="small" onClick={() => navigate(-1)} aria-label="Volver">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography
            variant="h6"
            component="h1"
            sx={{
              fontWeight: 600,
              flexGrow: 1,
            }}
          >
            {viaje ? `${viaje.linea.nombre} · ${viaje.variante.nombre}` : 'Viaje'}
          </Typography>
        </Stack>
        {!viaje && !error && <Espera />}
        {error && <Alert severity="error">{error}</Alert>}
        {viaje && (
          <Stack spacing={2}>
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <Chip size="small" label={viaje.turno.vehiculo} />
              {viaje.conductor && (
                <Typography variant="body2">
                  Lo maneja{' '}
                  {puedeEditar ? (
                    <Link
                      component={RouterLink}
                      to={`/transporte/conductores/${viaje.turno.conductorUserId}`}
                    >
                      {viaje.conductor}
                    </Link>
                  ) : (
                    viaje.conductor
                  )}
                </Typography>
              )}
              {puedeEditar && (
                <LineaTarjeta
                  tarjeta={viaje.tarjeta}
                  quien={viaje.conductor}
                  asignado={viaje.asignado}
                />
              )}
              <Chip
                size="small"
                color={ESTADO_VIAJE[viaje.estado]?.color}
                label={ESTADO_VIAJE[viaje.estado]?.texto ?? viaje.estado}
              />
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {fecha(viaje.fecha)} · {viaje.turno.horaInicio}–{viaje.turno.horaFin}
                {viaje.inicioEn &&
                  ` · real ${hora(viaje.inicioEn)}${viaje.finEn ? `–${hora(viaje.finEn)}` : ''}`}
              </Typography>
            </Stack>
            {aptitud && (
              <Alert severity={aptitud.color === 'warning' ? 'warning' : 'info'} sx={{ py: 0 }}>
                {aptitud.texto}
                {viaje.aptitud &&
                  ` · reporta cada ~${viaje.aptitud.medianaSeg} s andando (p90 ${viaje.aptitud.p90Seg} s)`}
              </Alert>
            )}

            <RevisionBus
              viajeId={viaje.id}
              revision={viaje.revision}
              puedeConfirmar={puedeEditar}
              onHecho={cargar}
            />
            {viaje.noVan?.length > 0 && (
              <Typography variant="body2">
                Avisaron que no iban: <strong>{viaje.noVan.join(', ')}</strong>.
              </Typography>
            )}

            {/* El viaje como en «Hoy» y en la página de las familias: la tira con el bus encima
                y las paradas una debajo de otra, azul las que pasó y naranja la que se saltó. */}
            <Tira
              bus
              sinSenal={viaje.estado === 'sin_datos'}
              paradas={viaje.paradas.map((p) => ({
                clave: p.id,
                nombre: p.nombre,
                estado: estadoParada(p.paso.resultado),
              }))}
              elegida={elegida}
              onElegir={elegir}
            />
            <Box
              data-aprender="paradas-viaje"
              data-elegida={items.find((it) => it.clave === elegida)?.titulo}
            >
              <LineaParadas items={items} elegida={elegida} onElegir={elegir} />
            </Box>

            <Typography variant="subtitle2">Desvíos · {viaje.desvios.length}</Typography>
            {viaje.desvios.length === 0 && (
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                }}
              >
                Ninguno en este viaje.
              </Typography>
            )}
            {viaje.desvios.map((d) => (
              <Stack
                key={d.id}
                spacing={0.5}
                sx={{
                  p: 1.25,
                  border: '1px solid',
                  borderColor: desvioActivo === d.id ? 'error.main' : 'divider',
                  borderRadius: 1,
                  cursor: 'pointer',
                }}
                {...conTeclado(() => setDesvioActivo(desvioActivo === d.id ? null : d.id))}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    alignItems: 'center',
                  }}
                >
                  <Chip
                    size="small"
                    color={
                      { abierto: 'error', autorizado: 'success', descartado: 'default' }[d.estado]
                    }
                    label={
                      {
                        abierto: 'Sin resolver',
                        autorizado: 'Autorizado',
                        descartado: 'Descartado',
                      }[d.estado]
                    }
                  />
                  <Typography variant="body2">
                    {hora(d.desde)}
                    {d.hasta ? `–${hora(d.hasta)}` : ' (sigue fuera)'} · {d.metrosFuera} m fuera
                  </Typography>
                </Stack>
                {d.motivo && (
                  <Typography
                    variant="caption"
                    sx={{
                      color: 'text.secondary',
                    }}
                  >
                    {d.motivo}
                  </Typography>
                )}
                {puedeEditar && d.estado === 'abierto' && (
                  <DesvioAcciones viajeId={viaje.id} desvio={d} onHecho={cargar} />
                )}
              </Stack>
            ))}
            <Typography variant="subtitle2">
              Excesos de velocidad · {viaje.excesos?.length ?? 0}
            </Typography>
            {(viaje.excesos ?? []).map((x) => (
              <Typography key={x.id} variant="body2">
                {hora(x.desde)} · {x.maxKmh} km/h en tramo de {x.limiteKmh} durante {x.segundos} s
              </Typography>
            ))}
            {viaje.aptitudNivel && viaje.aptitudNivel !== 'completo' && (
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                }}
              >
                La velocidad no se evaluó: el equipo no reporta cada 15 s o menos.
              </Typography>
            )}

            <Typography variant="subtitle2">
              Detenciones fuera de parada ·{' '}
              {(viaje.detenciones ?? []).filter((d) => !d.habitual).length}
            </Typography>
            {(viaje.detenciones ?? []).map((d) => (
              <Typography
                key={d.id}
                variant="body2"
                color={d.habitual ? 'text.secondary' : 'text.primary'}
              >
                {hora(d.desde)} · {Math.round(d.segundos / 60)} min a {d.metrosAParada} m de una
                parada
                {d.habitual
                  ? ' · lugar donde se detienen todos (semáforo, peaje)'
                  : d.promedioLinea != null
                    ? ` · los demás buses paran ~${d.promedioLinea} s ahí`
                    : ' · ningún otro bus del recorrido se detiene ahí'}
              </Typography>
            ))}

            <Button size="small" onClick={() => navigate('/transporte/alertas')}>
              Ver todas las alertas
            </Button>
          </Stack>
        )}
      </div>

      <div className={classes.mapa} ref={mapaRef}>
        <MapView>
          {viaje && (
            <>
              <LineaEnMapa
                coordenadas={viaje.variante.geometria}
                crudo={trazoReal}
                paradas={viaje.paradas}
                soloRadios
                resaltada
              />
              <ParadasEnMapa paradas={paradasMapa} elegida={elegida} onElegir={elegir} />
              <MapPositionMarkers positions={posicion ? [posicion] : []} titleField="name" />
              {viaje.desvios
                .filter((d) => desvioActivo === null || d.id === desvioActivo)
                .map((d) => (
                  <LineaEnMapa
                    key={d.id}
                    coordenadas={d.trazo}
                    paradas={[]}
                    color={theme.error}
                    resaltada={d.id === desvioActivo}
                  />
                ))}
            </>
          )}
        </MapView>
        <MapScale />
        {encuadre.length > 1 && !elegida && (
          <MapCamera padding={MARGEN_MAPA} coordinates={encuadre} />
        )}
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
    </div>
  );
};

export default ViajeDetalle;
