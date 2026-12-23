// Las piezas que dibujan una ruta igual en Rutas, Transporte y el teléfono del conductor: la
// tira con el vehículo encima, la lista de paradas unida por una línea, el estado con su color y
// la barra de pasos del asistente.
//
// El lenguaje sale de la página de seguimiento de las familias (SeguirPage), que ya se entendía
// sin explicar nada: el vehículo amarillo, el camino azul, lo hecho en azul y lo que falló en
// naranja. Usa la letra y los colores del tema de Traccar; solo el amarillo y el azul del camino
// son fijos, los mismos de SeguirPage.
import { makeStyles } from 'tss-react/mui';
import { alpha } from '@mui/material/styles';
import { Box, Stack, Tooltip, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ScheduleIcon from '@mui/icons-material/Schedule';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import { AMARILLO, AZUL_CAMINO, OSCURO } from '../servicios/colores';

export { AMARILLO, OSCURO };

// Aire al encuadrar un recorrido: a la derecha van los botones del mapa, y una parada que quede
// debajo de ellos no se puede tocar.
export const MARGEN_MAPA = { top: 48, bottom: 48, left: 36, right: 76 };
export const camino = (theme) => (theme.palette.mode === 'dark' ? '#64a8f0' : AZUL_CAMINO);

/// Cómo se dibuja cada parada. Las claves vienen del servidor (cumplimiento.js) para Rutas; en
/// Transporte se traducen antes de llamar.
///   hecha · fallo · siguiente · pendiente
export const estadoParada = (estado) => {
  // `sin_pasajeros`: el bus pasó de largo porque ahí hoy no subía nadie. No es una falta.
  if (['entregado', 'visitada', 'se_detuvo', 'sin_pasajeros'].includes(estado)) return 'hecha';
  if (estado === 'no_entregado' || estado === 'paso_sin_detenerse') return 'fallo';
  return 'pendiente';
};

/// Una tarjeta que pide a alguien: fondo naranja suave y borde naranja. La misma en las dos
/// pantallas «Hoy», para que «esto necesita atención» se lea igual en todos lados.
export const sxAtencion = {
  borderColor: 'warning.main',
  borderWidth: 2,
  bgcolor: (theme) =>
    alpha(theme.palette.warning.main, theme.palette.mode === 'dark' ? 0.14 : 0.07),
};

const useStyles = makeStyles()((theme) => ({
  tira: { position: 'relative', height: 58, margin: theme.spacing(0.5, 1.75, 0) },
  riel: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 42,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.palette.divider,
  },
  avance: {
    position: 'absolute',
    left: 0,
    top: 42,
    height: 6,
    borderRadius: 3,
    backgroundColor: camino(theme),
    transition: 'width .6s',
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  },
  punto: {
    position: 'absolute',
    top: 36,
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: '50%',
    boxSizing: 'border-box',
    border: `3px solid ${theme.palette.text.disabled}`,
    backgroundColor: theme.palette.background.paper,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: 1,
  },
  // Cuando la tira se toca: el mismo punto, con lugar para el dedo alrededor.
  puntoBoton: {
    padding: 0,
    font: 'inherit',
    cursor: 'pointer',
    zIndex: 2,
    '&::after': { content: '""', position: 'absolute', inset: '-17px' },
    '&:focus-visible': { outline: `3px solid ${AMARILLO}`, outlineOffset: 2 },
  },
  puntoElegido: { outline: `4px solid ${AMARILLO}` },
  puntoHecho: { backgroundColor: camino(theme), borderColor: camino(theme) },
  puntoFallo: {
    backgroundColor: theme.palette.warning.main,
    borderColor: theme.palette.warning.main,
    color: theme.palette.background.paper,
  },
  // El vehículo es una gota apuntando hacia abajo, como el pin de un mapa: dice «está acá».
  vehiculo: {
    position: 'absolute',
    top: 0,
    width: 34,
    height: 34,
    marginLeft: -17,
    borderRadius: '50% 50% 50% 8px',
    transform: 'rotate(-45deg)',
    backgroundColor: AMARILLO,
    border: `2px solid ${OSCURO}`,
    color: OSCURO,
    display: 'grid',
    placeItems: 'center',
    zIndex: 1,
    transition: 'left .6s',
    '& svg': { fontSize: 19, transform: 'rotate(45deg)' },
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  },
  vehiculoSinSenal: { backgroundColor: theme.palette.grey[400] },
  puntas: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: theme.spacing(2.5),
    fontSize: '0.8125rem',
    color: theme.palette.text.secondary,
    marginTop: theme.spacing(0.5),
    '& span': { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    '& span:last-of-type': { textAlign: 'right' },
  },

  lista: { listStyle: 'none', margin: 0, padding: 0 },
  fila: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr) auto',
    columnGap: theme.spacing(1.5),
    paddingBottom: theme.spacing(2.25),
    minHeight: 48,
    position: 'relative',
    '&:last-of-type': { paddingBottom: 0 },
    // La línea que une una parada con la siguiente. Azul desde las que ya pasaron.
    '&:not(:last-of-type)::before': {
      content: '""',
      position: 'absolute',
      left: 15,
      top: 28,
      bottom: -2,
      width: 4,
      backgroundColor: theme.palette.divider,
    },
  },
  filaPasada: { '&:not(:last-of-type)::before': { backgroundColor: camino(theme) } },
  numero: {
    width: 34,
    height: 34,
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
    fontWeight: 700,
    fontSize: 14,
    boxSizing: 'border-box',
    border: `3px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    zIndex: 1,
    '& svg': { fontSize: 18 },
  },
  numeroHecho: {
    backgroundColor: camino(theme),
    borderColor: camino(theme),
    color: theme.palette.background.paper,
  },
  numeroFallo: {
    backgroundColor: theme.palette.warning.main,
    borderColor: theme.palette.warning.main,
    color: theme.palette.background.paper,
  },
  numeroSiguiente: { backgroundColor: AMARILLO, borderColor: OSCURO, color: OSCURO },
  numeroSalida: {
    backgroundColor: theme.palette.success.main,
    borderColor: theme.palette.success.main,
    color: theme.palette.background.paper,
  },
  centro: { alignSelf: 'center', minWidth: 0 },
  // Toda la fila es el botón, no solo el nombre.
  tituloBoton: {
    padding: 0,
    border: 0,
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 600,
    textAlign: 'left',
    cursor: 'pointer',
    overflowWrap: 'anywhere',
    '&::after': { content: '""', position: 'absolute', inset: '-11px 0 1px' },
    '&:focus-visible': { outline: 'none' },
    '&:focus-visible::after': { outline: `3px solid ${theme.palette.primary.main}` },
  },
  filaElegida: {
    '&::after': {
      content: '""',
      position: 'absolute',
      inset: '-6px -8px 6px',
      borderRadius: theme.shape.borderRadius,
      backgroundColor: theme.palette.action.selected,
      pointerEvents: 'none',
    },
  },

  pasos: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gap: theme.spacing(0.75),
  },
  paso: {
    borderTop: `5px solid ${theme.palette.divider}`,
    paddingTop: theme.spacing(0.75),
    fontSize: '0.875rem',
    color: theme.palette.text.secondary,
  },
  pasoActual: {
    borderColor: theme.palette.primary.main,
    color: theme.palette.text.primary,
    fontWeight: 700,
  },
  pasoHecho: { borderColor: camino(theme) },
}));

/// La ruta como una línea recta, con el vehículo encima de la última parada que pasó. Se lee de
/// un vistazo, sin mapa: cuánto lleva, cuánto le falta y dónde falló.
///   paradas: [{ nombre, estado: 'hecha' | 'fallo' | 'pendiente', clave }]
///   onElegir(clave): si viene, cada punto es un botón que dice su nombre y abre esa parada.
export const Tira = ({ paradas, bus = false, sinSenal = false, elegida, onElegir }) => {
  const { classes, cx } = useStyles();
  if (!paradas || paradas.length < 2) return null;
  const n = paradas.length - 1;
  let ultima = -1;
  paradas.forEach((p, i) => {
    if (p.estado !== 'pendiente') ultima = i;
  });
  const termino = ultima === n;
  let pos = 0;
  if (termino) pos = 100;
  else if (ultima >= 0) pos = ((ultima + 0.5) / n) * 100;
  const Icono = bus ? DirectionsBusIcon : LocalShippingIcon;
  return (
    <div>
      <div className={classes.tira} aria-hidden={onElegir ? undefined : 'true'}>
        <div className={classes.riel} />
        <div className={classes.avance} style={{ width: `${pos}%` }} />
        {paradas.map((p, i) => {
          const clase = cx(
            classes.punto,
            p.estado === 'hecha' && classes.puntoHecho,
            p.estado === 'fallo' && classes.puntoFallo,
            onElegir && classes.puntoBoton,
            onElegir && p.clave === elegida && classes.puntoElegido,
          );
          const lugar = { left: `${(i / n) * 100}%` };
          const marca = p.estado === 'fallo' ? '×' : '';
          return onElegir ? (
            <Tooltip key={p.clave} title={p.nombre}>
              <button
                type="button"
                className={clase}
                style={lugar}
                aria-label={`Ver ${p.nombre} en el mapa`}
                onClick={() => onElegir(p.clave)}
              >
                {marca}
              </button>
            </Tooltip>
          ) : (
            <span key={`${i}-${p.nombre}`} className={clase} style={lugar}>
              {marca}
            </span>
          );
        })}
        <span
          className={cx(classes.vehiculo, sinSenal && classes.vehiculoSinSenal)}
          style={{ left: `${pos}%` }}
        >
          <Icono />
        </span>
      </div>
      <div className={classes.puntas}>
        <span>{paradas[0].nombre}</span>
        <span>{paradas[n].nombre}</span>
      </div>
    </div>
  );
};

/// Las paradas una debajo de otra, unidas por una línea. El círculo dice cómo está cada una:
/// tilde azul hecha, × naranja falló, amarillo la que sigue, verde la salida.
///   items: [{ clave, titulo, detalle, detalleColor, derecha, estado, numero }]
///   estado: 'hecha' | 'fallo' | 'siguiente' | 'salida' | 'pendiente'
///   onElegir(clave): si viene, tocar la fila abre esa parada en el mapa.
export const LineaParadas = ({ items, elegida, onElegir }) => {
  const { classes, cx } = useStyles();
  return (
    <ol className={classes.lista}>
      {items.map((it, i) => {
        const pasada = it.estado === 'hecha' || it.estado === 'fallo';
        // El cero es la salida: una casita dice más que un «0».
        let marca = it.numero === 0 ? '⌂' : (it.numero ?? i + 1);
        if (it.estado === 'hecha') marca = <CheckIcon />;
        else if (it.estado === 'fallo') marca = '×';
        return (
          <li
            key={it.clave ?? i}
            className={cx(
              classes.fila,
              pasada && classes.filaPasada,
              onElegir && it.clave === elegida && classes.filaElegida,
            )}
          >
            <span
              className={cx(
                classes.numero,
                it.estado === 'hecha' && classes.numeroHecho,
                it.estado === 'fallo' && classes.numeroFallo,
                it.estado === 'siguiente' && classes.numeroSiguiente,
                it.estado === 'salida' && classes.numeroSalida,
              )}
            >
              {marca}
            </span>
            <div className={classes.centro}>
              <Typography
                sx={{
                  fontWeight: 600,
                  overflowWrap: 'anywhere',
                }}
              >
                {onElegir ? (
                  <button
                    type="button"
                    className={classes.tituloBoton}
                    onClick={() => onElegir(it.clave)}
                  >
                    {it.titulo}
                  </button>
                ) : (
                  it.titulo
                )}
              </Typography>
              {it.detalle && (
                <Typography variant="body2" color={it.detalleColor ?? 'text.secondary'}>
                  {it.detalle}
                </Typography>
              )}
            </div>
            <Box sx={{ alignSelf: 'center' }}>
              {typeof it.derecha === 'string' ? (
                <Typography variant="body2">{it.derecha}</Typography>
              ) : (
                it.derecha
              )}
            </Box>
          </li>
        );
      })}
    </ol>
  );
};

const TONO = {
  ok: { color: 'success.main', Icono: CheckCircleIcon },
  atencion: { color: 'warning.main', Icono: WarningAmberIcon },
  gris: { color: 'text.secondary', Icono: ScheduleIcon },
};

/// Cómo va, en dos o tres palabras con su color e ícono: «A tiempo», «1 sin entregar», «Sale
/// 07:30». El ícono repite lo que dice el color para quien no distingue colores.
export const Estado = ({ tono = 'ok', texto }) => {
  const { color, Icono } = TONO[tono] ?? TONO.ok;
  return (
    <Stack
      direction="row"
      spacing={0.75}
      sx={{
        alignItems: 'center',
        color,
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      <Icono sx={{ fontSize: 18 }} />
      <Typography
        variant="body2"
        sx={{
          fontWeight: 700,
          color: 'inherit',
        }}
      >
        {texto}
      </Typography>
    </Stack>
  );
};

/// La barra de pasos del asistente: una raya por paso, la actual resaltada y las hechas en azul.
export const PasosAsistente = ({ pasos, actual }) => {
  const { classes, cx } = useStyles();
  return (
    <ol
      className={classes.pasos}
      style={{ gridTemplateColumns: `repeat(${pasos.length}, minmax(0, 1fr))` }}
    >
      {pasos.map((p, i) => (
        <li
          key={p}
          className={cx(
            classes.paso,
            i === actual && classes.pasoActual,
            i < actual && classes.pasoHecho,
          )}
          aria-current={i === actual ? 'step' : undefined}
        >
          {i + 1}. {p}
        </li>
      ))}
    </ol>
  );
};
