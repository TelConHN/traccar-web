// Las piezas del panel de «Ahora», iguales en Rutas y Transporte: la frase de arriba, la tarjeta de
// un vehículo, la tira de paradas y las caras de quienes suben.
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckIcon from '@mui/icons-material/Check';
import { Estado, camino, sxAtencion } from '../rutas/visual';
import { AMARILLO, OSCURO } from './colores';
import { Vehiculo } from './dibujos';

export const Frase = ({ children }) => (
  <Typography
    variant="h5"
    component="h1"
    role="status"
    sx={{ fontWeight: 700, lineHeight: 1.2, mb: 2, overflowWrap: 'anywhere' }}
  >
    {children}
  </Typography>
);

export const Subtitulo = ({ children }) => (
  <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>
    {children}
  </Typography>
);

export const Volver = ({ onClick }) => (
  <Button color="inherit" startIcon={<ArrowBackIcon />} onClick={onClick} sx={{ ml: -1, mb: 1 }}>
    Volver
  </Button>
);

/// El número que se busca con los ojos: «4 min», «1 de 3».
export const Grande = ({ numero, unidad }) => (
  <Box component="span" sx={{ whiteSpace: 'nowrap', flexShrink: 0, textAlign: 'right' }}>
    <Box component="span" sx={{ fontSize: '2.25rem', lineHeight: 1, fontWeight: 900 }}>
      {numero}
    </Box>
    <Box component="span" sx={{ fontSize: '1rem', fontWeight: 700 }}>
      {' '}
      {unidad}
    </Box>
  </Box>
);

/// El camino en una línea: azul lo que ya pasó y un punto donde va. `lugares`: de 0 a 1.
///   puntos: [{ clave, lugar, estado }] · avance: 0 a 1, o null si no se sabe
export const Avance = ({ puntos, avance }) => (
  <Box aria-hidden="true" sx={{ position: 'relative', height: 24, mx: 1.5, mt: 1.5 }}>
    <Box
      sx={{
        position: 'absolute',
        inset: '9px 0',
        borderRadius: 1,
        bgcolor: 'action.selected',
      }}
    />
    {avance != null && (
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          top: 9,
          height: 6,
          borderRadius: 1,
          bgcolor: camino,
          width: `${avance * 100}%`,
          transition: 'width 1s linear',
        }}
      />
    )}
    {puntos.map((p) => (
      <Box
        key={p.clave}
        sx={{
          position: 'absolute',
          top: 4,
          left: `${p.lugar * 100}%`,
          width: 16,
          height: 16,
          ml: '-8px',
          borderRadius: '50%',
          boxSizing: 'border-box',
          border: 4,
          bgcolor: p.estado === 'fallo' ? 'warning.main' : 'background.paper',
          borderColor:
            { hecha: camino, fallo: 'warning.main' }[p.estado] ??
            ((theme) => theme.palette.text.disabled),
        }}
      />
    ))}
    {avance != null && (
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: `${avance * 100}%`,
          width: 24,
          height: 24,
          ml: '-12px',
          borderRadius: '50%',
          boxSizing: 'border-box',
          bgcolor: AMARILLO,
          border: `4px solid ${OSCURO}`,
          transition: 'left 1s linear',
        }}
      />
    )}
  </Box>
);

/// Una tarjeta con su vehículo. Toda la tarjeta se toca; lo que hay que resolver lleva además su
/// botón, y solo el primero de la pantalla va lleno.
export const TarjetaVehiculo = ({
  tipo,
  gente,
  nombre,
  detalle,
  tono,
  estado,
  grande,
  tira,
  pie,
  lineas = [],
  onAbrir,
  acciones,
  marca,
}) => (
  <Box
    sx={{
      mb: 1.5,
      borderRadius: 3,
      border: 2,
      overflow: 'hidden',
      borderColor: 'divider',
      bgcolor: 'background.paper',
      ...(tono === 'atencion' && sxAtencion),
    }}
  >
    <ButtonBase
      data-aprender={marca}
      onClick={onAbrir}
      sx={{ display: 'block', width: '100%', textAlign: 'left', p: 1.75 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Vehiculo
          tipo={tipo}
          gente={gente}
          ancho={76}
          sx={{ '@media (max-width: 359px)': { width: 56 } }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
            {nombre}
          </Typography>
          {detalle && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {detalle}
            </Typography>
          )}
          {/* Un estado largo baja de renglón: no se mete debajo del número. */}
          <Box sx={{ '& > *': { flexShrink: 1, whiteSpace: 'normal' } }}>
            <Estado tono={tono} texto={estado} />
          </Box>
        </Box>
        {grande && <Grande {...grande} />}
      </Box>
      {tira}
      {lineas.map((l) => (
        <Typography key={l} variant="body2" sx={{ mt: 1 }}>
          {l}
        </Typography>
      ))}
      {pie && (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {pie}
        </Typography>
      )}
    </ButtonBase>
    {acciones && <Box sx={{ display: 'flex', gap: 1, px: 1.75, pb: 1.75 }}>{acciones}</Box>}
  </Box>
);

const TONOS = ['#f7b267', '#8ecae6', '#a9d98f', '#e5a4cb', '#c9b6f2', '#ffd166', '#8fd6c4'];
const iniciales = (nombre) =>
  nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
/// El mismo color siempre para la misma persona: se la reconoce antes de leer.
const colorDe = (id) => {
  const n = [...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0);
  return TONOS[n % TONOS.length];
};

export const Cara = ({ persona, lado = 36, sx }) => (
  <Box
    component="span"
    aria-hidden="true"
    sx={{
      width: lado,
      height: lado,
      flexShrink: 0,
      borderRadius: '50%',
      display: 'grid',
      placeItems: 'center',
      fontSize: lado * 0.4,
      fontWeight: 700,
      color: OSCURO,
      bgcolor: colorDe(persona.id),
      ...sx,
    }}
  >
    {iniciales(persona.nombre)}
  </Box>
);

/// Quiénes suben, en caras encimadas; con más de cuatro, cuántas faltan.
export const Caras = ({ gente }) => {
  if (!gente.length) return null;
  const vistas = gente.length > 4 ? gente.slice(0, 3) : gente;
  const borde = { ml: -1, border: 2, borderColor: 'background.default', boxSizing: 'border-box' };
  return (
    <Box
      component="span"
      role="img"
      aria-label={`Suben ${gente.length}`}
      sx={{ display: 'flex', pl: 1, flexShrink: 0 }}
    >
      {vistas.map((g) => (
        <Cara key={g.id} persona={g} sx={borde} />
      ))}
      {gente.length > vistas.length && (
        <Box
          component="span"
          sx={{
            ...borde,
            width: 36,
            height: 36,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            fontSize: 13,
            fontWeight: 700,
            bgcolor: 'action.selected',
          }}
        >
          +{gente.length - vistas.length}
        </Box>
      )}
    </Box>
  );
};

/// Las paradas una debajo de otra, unidas por el camino. Tocar una la muestra en el mapa.
///   items: [{ clave, titulo, detalle, estado, derecha, dentro }] — `dentro` se ve al abrirla.
///   estado: 'hecha' | 'fallo' | 'siguiente' | 'pendiente'
export const Paradas = ({ items, elegida, onElegir }) => (
  <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
    {items.map((it, i) => {
      const hecha = it.estado === 'hecha' || it.estado === 'fallo';
      const abierta = it.clave === elegida;
      return (
        <Box component="li" key={it.clave} sx={{ position: 'relative' }}>
          {/* El tramo que baja hasta la parada de abajo. */}
          {i < items.length - 1 && (
            <Box
              aria-hidden="true"
              sx={{
                position: 'absolute',
                left: 16,
                top: 30,
                bottom: -30,
                width: 5,
                bgcolor: hecha ? camino : 'action.selected',
              }}
            />
          )}
          <ButtonBase
            onClick={() => onElegir(abierta ? null : it.clave)}
            aria-expanded={it.dentro ? abierta : undefined}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              width: '100%',
              minHeight: 60,
              px: 0.5,
              borderRadius: 2,
              textAlign: 'left',
              bgcolor: abierta ? (theme) => alpha(theme.palette.marca.main, 0.18) : 'transparent',
            }}
          >
            <Box
              component="span"
              sx={{
                zIndex: 1,
                width: 29,
                height: 29,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                boxSizing: 'border-box',
                borderRadius: '50%',
                border: 5,
                bgcolor: 'background.default',
                borderColor: 'text.disabled',
                '& svg': { fontSize: 18 },
                ...(it.estado === 'hecha' && {
                  bgcolor: camino,
                  borderColor: camino,
                  color: 'background.paper',
                }),
                ...(it.estado === 'fallo' && {
                  bgcolor: 'warning.main',
                  borderColor: 'warning.main',
                  color: 'warning.contrastText',
                  fontWeight: 700,
                }),
                ...(it.estado === 'siguiente' && { bgcolor: AMARILLO, borderColor: OSCURO }),
              }}
            >
              {it.estado === 'hecha' && <CheckIcon />}
              {it.estado === 'fallo' && '×'}
            </Box>
            <Box component="span" sx={{ flexGrow: 1, minWidth: 0, py: 0.75 }}>
              <Typography
                component="span"
                sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}
              >
                {it.titulo}
              </Typography>
              <Typography
                component="span"
                variant="body2"
                sx={{ color: it.estado === 'fallo' ? 'warning.main' : 'text.secondary' }}
              >
                {it.detalle}
              </Typography>
            </Box>
            {it.derecha}
          </ButtonBase>
          {abierta && it.dentro && <Box sx={{ pl: 6, pb: 1 }}>{it.dentro}</Box>}
        </Box>
      );
    })}
  </Box>
);

/// La forma de un recorrido en chiquito, con su salida (amarillo) y su llegada. `puntos` llega del
/// servidor ya en un cuadro de 0 a 100. Sin forma, un cuadro vacío del mismo tamaño.
export const Silueta = ({ puntos, lado = 72 }) => (
  <Box
    component="svg"
    viewBox="-10 -10 120 120"
    aria-hidden="true"
    sx={{
      width: lado,
      height: lado,
      flexShrink: 0,
      borderRadius: 2,
      bgcolor: 'action.hover',
      color: camino,
    }}
  >
    {puntos?.length > 1 && (
      <>
        <polyline
          points={puntos.map((p) => p.join(',')).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={puntos[puntos.length - 1][0]}
          cy={puntos[puntos.length - 1][1]}
          r="8"
          fill="currentColor"
        />
        <circle
          cx={puntos[0][0]}
          cy={puntos[0][1]}
          r="9"
          fill={AMARILLO}
          stroke={OSCURO}
          strokeWidth="4"
        />
      </>
    )}
  </Box>
);

/// Lo mismo que hace el servidor con un recorrido, para formas que ya están en la pantalla
/// (las paradas de una ruta guardada): `[[lat, lon], …]` → puntos en un cuadro de 0 a 100.
export const siluetaDe = (coordenadas) => {
  if (!coordenadas || coordenadas.length < 2) return [];
  const cos = Math.cos((coordenadas[0][0] * Math.PI) / 180);
  const xy = coordenadas.map(([lat, lon]) => [lon * cos, -lat]);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const lado = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) || 1;
  return xy.map(([x, y]) => [
    Math.round(((x - x0) / lado) * 100),
    Math.round(((y - y0) / lado) * 100),
  ]);
};

/// Lo que dice la tarjeta del conductor (RFID) de un viaje o una ruta, en una línea. Manda la
/// tarjeta: si la pasó otra persona, maneja ella.
///   tarjeta: { estado: 'confirmada' | 'otro' | 'desconocida', codigo, en } · quien: quién la pasó
///   asignado: a quién se le había asignado
export const LineaTarjeta = ({ tarjeta, quien, asignado }) => {
  if (!tarjeta) return null;
  const a = new Date(tarjeta.en).toLocaleTimeString('es-HN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const texto = {
    confirmada: `Pasó su tarjeta a las ${a}`,
    otro: `Maneja ${quien ?? 'otra persona'}: pasó su tarjeta a las ${a}${asignado ? `. Estaba asignado ${asignado}` : ''}`,
    desconocida: `Se pasó una tarjeta sin registrar (${tarjeta.codigo}) a las ${a}. Escribila en la ficha de su conductor.`,
  }[tarjeta.estado];
  return (
    <Typography
      variant="body2"
      sx={{
        color: tarjeta.estado === 'confirmada' ? 'text.secondary' : 'warning.main',
        fontWeight: tarjeta.estado === 'confirmada' ? 400 : 600,
      }}
    >
      {texto}
    </Typography>
  );
};
