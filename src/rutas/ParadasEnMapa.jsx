// Las paradas sobre el mapa, numeradas y con el mismo color que en la lista. Se tocan: la elegida
// queda al centro y dice cómo se llama, la dirección y qué pasó ahí. La elección vive en la
// pantalla, así tocar el mapa, la tira o la lista es lo mismo.
//
// Los marcadores son botones de verdad y no una capa dibujada: se llega a ellos con el teclado y
// no dependen de que el estilo del mapa traiga un ícono.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import { makeStyles } from 'tss-react/mui';
import { Button, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { map } from '../map/core/MapView';
import { toMapCoordinates } from '../map/core/mapUtil';
import { useEffectAsync } from '../reactHelper';
import { AMARILLO, OSCURO, camino } from './visual';
import { enPractica } from '../practica/estado';

const ACERCAMIENTO = 16;

const useStyles = makeStyles()((theme) => ({
  marcador: {
    minWidth: 30,
    height: 30,
    padding: theme.spacing(0, 0.75),
    borderRadius: 15,
    boxSizing: 'border-box',
    border: `3px solid ${camino(theme)}`,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    font: 'inherit',
    fontSize: 13,
    fontWeight: 700,
    lineHeight: 1,
    cursor: 'pointer',
    boxShadow: theme.shadows[3],
    zIndex: 1,
    '&:focus-visible': { outline: `3px solid ${AMARILLO}`, outlineOffset: 2 },
    // El dedo necesita más que los 30 px que se ven.
    '&::after': { content: '""', position: 'absolute', inset: -7 },
  },
  hecha: { backgroundColor: camino(theme), color: theme.palette.background.paper },
  fallo: {
    backgroundColor: theme.palette.warning.main,
    borderColor: theme.palette.warning.main,
    color: theme.palette.background.paper,
  },
  siguiente: { backgroundColor: AMARILLO, borderColor: OSCURO, color: OSCURO },
  elegida: { zIndex: 2, outline: `4px solid ${AMARILLO}`, boxShadow: theme.shadows[8] },
  ficha: {
    zIndex: 3,
    '& .maplibregl-popup-content': {
      padding: theme.spacing(1.25, 1.5),
      borderRadius: theme.shape.borderRadius,
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
      fontFamily: theme.typography.fontFamily,
    },
    '&.maplibregl-popup-anchor-bottom .maplibregl-popup-tip': {
      borderTopColor: theme.palette.background.paper,
    },
    '&.maplibregl-popup-anchor-top .maplibregl-popup-tip': {
      borderBottomColor: theme.palette.background.paper,
    },
  },
  titulo: { display: 'flex', alignItems: 'flex-start', gap: theme.spacing(1) },
}));

/// La ficha de la parada elegida. La dirección se pide recién al abrirla: son paradas guardadas
/// por coordenadas, y pedir la de todas sería una consulta por punto que nadie mira.
const Ficha = ({ parada, onCerrar }) => {
  const { classes } = useStyles();
  const [direccion, setDireccion] = useState(null);

  useEffectAsync(async () => {
    // Practicando no se le pregunta nada al servidor.
    if (enPractica()) {
      setDireccion('');
      return;
    }
    try {
      const r = await fetch(
        `/api/server/geocode?latitude=${parada.latitud}&longitude=${parada.longitud}`,
      );
      setDireccion(r.ok ? await r.text() : '');
    } catch {
      setDireccion(''); // sin dirección la ficha sigue sirviendo: nombre, hora y mapa
    }
  }, [parada.latitud, parada.longitud]);

  return (
    <div>
      <div className={classes.titulo}>
        <Typography sx={{ fontWeight: 700, flexGrow: 1, overflowWrap: 'anywhere' }}>
          {parada.numero === 0 ? 'Salida' : parada.numero}. {parada.nombre}
        </Typography>
        <IconButton size="small" onClick={onCerrar} aria-label="Cerrar" sx={{ m: -0.5 }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </div>
      {direccion !== '' && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {direccion ?? 'Buscando la dirección…'}
        </Typography>
      )}
      {parada.detalle && <Typography variant="body2">{parada.detalle}</Typography>}
      <Button
        size="small"
        href={`https://www.google.com/maps/search/?api=1&query=${parada.latitud},${parada.longitud}`}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ ml: -0.625 }}
      >
        Abrir en Google Maps
      </Button>
    </div>
  );
};

///   paradas: [{ clave, numero, nombre, detalle, estado, latitud, longitud }]
///   elegida: la clave de la parada abierta, o null
const ParadasEnMapa = ({ paradas, elegida, onElegir }) => {
  const { classes, cx } = useStyles();
  const [contenedor] = useState(() => document.createElement('div'));
  const onElegirRef = useRef(onElegir);
  useEffect(() => {
    onElegirRef.current = onElegir;
  }, [onElegir]);

  const visibles = paradas.filter((p) => p.latitud != null && p.longitud != null);
  const abierta = visibles.find((p) => p.clave === elegida) ?? null;
  const latitud = abierta ? Number(abierta.latitud) : null;
  const longitud = abierta ? Number(abierta.longitud) : null;
  // La lista se arma de nuevo en cada dibujo; los marcadores solo si cambió algo que se ve.
  const dibujo = JSON.stringify(
    visibles.map((p) => [p.clave, p.numero, p.nombre, p.estado, p.longitud, p.latitud]),
  );

  useEffect(() => {
    const marcadores = JSON.parse(dibujo).map(([clave, numero, nombre, estado, lon, lat]) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = cx(
        classes.marcador,
        estado === 'hecha' && classes.hecha,
        estado === 'fallo' && classes.fallo,
        estado === 'siguiente' && classes.siguiente,
        clave === elegida && classes.elegida,
      );
      boton.textContent = numero === 0 ? '⌂' : String(numero);
      boton.title = nombre;
      boton.setAttribute(
        'aria-label',
        numero === 0 ? `Salida: ${nombre}` : `Parada ${numero}: ${nombre}`,
      );
      boton.onclick = (e) => {
        e.stopPropagation();
        onElegirRef.current(clave);
      };
      return new maplibregl.Marker({ element: boton })
        .setLngLat(toMapCoordinates(Number(lon), Number(lat)))
        .addTo(map);
    });
    return () => marcadores.forEach((m) => m.remove());
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [dibujo, elegida, classes.marcador]);

  useEffect(() => {
    if (latitud == null) return undefined;
    const centro = toMapCoordinates(longitud, latitud);
    const ficha = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      offset: 20,
      anchor: 'bottom',
      maxWidth: '280px',
      className: classes.ficha,
    })
      .setLngLat(centro)
      .setDOMContent(contenedor)
      .addTo(map);
    // Un poco abajo del centro: la ficha se abre hacia arriba y tiene que caber entera.
    const alto = map.getContainer().clientHeight;
    map.easeTo({
      center: centro,
      zoom: Math.max(map.getZoom(), ACERCAMIENTO),
      offset: [0, alto * 0.3],
    });
    return () => ficha.remove();
  }, [latitud, longitud, contenedor, classes.ficha]);

  return abierta
    ? createPortal(
        <Ficha key={abierta.clave} parada={abierta} onCerrar={() => onElegir(null)} />,
        contenedor,
      )
    : null;
};

export default ParadasEnMapa;
