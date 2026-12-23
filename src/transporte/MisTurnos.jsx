// Los turnos de Transporte de hoy del conductor, para «Mi ruta»: cada uno con su hora, su bus
// y la lista de paradas con lo que ya pasó. Si no tiene ninguno, no dibuja nada.
import { useEffect, useRef, useState } from 'react';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Vehiculo } from '../servicios/dibujos';
import { Caras } from '../servicios/panel';
import transporteApi from './api';
import AbordajeConductor from './AbordajeConductor';
import RevisionBus from './RevisionBus';
import { RESULTADO, ESTADO_VIAJE } from './ViajeDetalle';
import { LineaParadas, estadoParada } from '../rutas/visual';

const hora = (d) =>
  d ? new Date(d).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : '—';

/// La que sigue: la primera pendiente después de la última que ya pasó. La primera pendiente a secas
/// podía ser una que quedó atrás sin registrar.
const siguienteDe = (v) => {
  if (v.estado !== 'en_curso') return null;
  const ultima = v.paradas.findLastIndex((p) => p.resultado !== 'pendiente');
  return v.paradas[ultima + 1] ?? null;
};

/// «No va hoy: Ana López» o, si avisaron todos los de esa parada, que ahí no sube nadie. No se
/// quita de la lista: el conductor tiene que saber que la parada existe y por qué está vacía.
const faltanEn = (v, { id: paradaId, resultado }) => {
  const nombres = v.noVan.filter((x) => x.paradaId === paradaId).map((x) => x.nombre);
  if (nombres.length === 0) return null;
  const quienes = nombres.join(', ');
  // Después de pasar ya lo dice el resultado («No paró: hoy no subía nadie ahí»).
  if (resultado === 'pendiente' && v.paradasSinNadie.includes(paradaId))
    return `Hoy no sube nadie: no va ${quienes}`;
  return `Hoy no va ${quienes}`;
};

const paradasDe = (v) => {
  const siguiente = siguienteDe(v);
  return v.paradas.map((p) => {
    const paso =
      p.id === siguiente?.id
        ? 'Vas para acá'
        : p.resultado === 'pendiente'
          ? null
          : RESULTADO[p.resultado]?.texto;
    return {
      clave: p.id,
      numero: p.orden,
      titulo: p.nombre,
      estado: p.id === siguiente?.id ? 'siguiente' : estadoParada(p.resultado),
      detalle: [paso, faltanEn(v, p)].filter(Boolean).join(' · ') || null,
    };
  });
};

/// Lo único que el conductor necesita mirar manejando: a qué parada va y quién sube ahí.
const VasPara = ({ v }) => {
  const s = siguienteDe(v);
  if (!s) return null;
  const suben = s.suben ?? [];
  return (
    <Box
      role="status"
      sx={{
        mt: 1.5,
        p: 1.5,
        borderRadius: 3,
        bgcolor: (theme) => alpha(theme.palette.marca.main, 0.2),
      }}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Vas para la parada {s.orden} de {v.paradas.length}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography
          component="p"
          variant="h5"
          sx={{ fontWeight: 800, lineHeight: 1.2, flexGrow: 1, overflowWrap: 'anywhere' }}
        >
          {s.nombre}
        </Typography>
        <Caras gente={suben} />
      </Box>
      <Typography variant="body2" sx={{ mt: 0.5 }}>
        {suben.length
          ? `Sube${suben.length > 1 ? 'n' : ''} ${suben.map((x) => x.nombre).join(', ')}`
          : 'Hoy no sube nadie acá'}
      </Typography>
    </Box>
  );
};

const MisTurnos = ({ onRecorrido }) => {
  const [viajes, setViajes] = useState([]);
  const claveRef = useRef(null);
  const cargarRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      transporteApi
        .viajesMios()
        .then((r) => {
          if (!vivo) return;
          setViajes(r);
          const v = r.find((x) => x.estado === 'en_curso') ?? r[0];
          // El mismo arreglo si nada cambió: uno nuevo volvería a encuadrar el mapa cada 30 s.
          const clave = v ? `${v.linea}-${v.variante}` : null;
          if (clave !== claveRef.current) {
            claveRef.current = clave;
            onRecorrido?.(v ? v.geometria.map(([lat, lon]) => [lon, lat]) : null);
          }
        })
        .catch(() => vivo && setViajes([]));
    cargarRef.current = cargar;
    cargar();
    const t = setInterval(cargar, 30_000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [onRecorrido]);

  if (viajes.length === 0) return null;

  return (
    <Stack spacing={1.5}>
      {viajes.map((v) => {
        return (
          <Paper key={v.id ?? v.turnoId} variant="outlined" sx={{ p: 1.5 }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{
                alignItems: 'center',
                mb: 0.5,
              }}
            >
              <Vehiculo gente={2} ancho={44} />
              <Typography
                sx={{
                  fontWeight: 600,
                  flexGrow: 1,
                }}
              >
                {v.linea} · {v.variante}
              </Typography>
              <Chip
                size="small"
                color={ESTADO_VIAJE[v.estado]?.color}
                label={ESTADO_VIAJE[v.estado]?.texto ?? v.estado}
              />
            </Stack>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
              }}
            >
              {hora(v.inicio)}–{hora(v.fin)} · {v.vehiculo} · {v.paradas.length} paradas
            </Typography>
            <VasPara v={v} />
            {v.revision && (
              <Box sx={{ mt: 1.5 }}>
                <RevisionBus
                  viajeId={v.id}
                  revision={v.revision}
                  conductor
                  onHecho={() => cargarRef.current()}
                />
              </Box>
            )}
            <Box sx={{ mt: 1.5 }}>
              <LineaParadas items={paradasDe(v)} />
            </Box>
            {v.id && v.estado === 'en_curso' && (
              <AbordajeConductor viajeId={v.id} paradas={v.paradas} marca={v.marcaAbordaje} />
            )}
          </Paper>
        );
      })}
    </Stack>
  );
};

export default MisTurnos;
