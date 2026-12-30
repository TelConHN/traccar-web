// El tablero de «Ahora»: el mapa vivo y, al lado o encima, un panel con lo que está pasando.
//
// Lo usan Rutas y Transporte. En una pantalla ancha el panel va a la izquierda del mapa; en el
// teléfono es una hoja que sube desde abajo y se agranda o se achica con el dedo, así el mapa nunca
// desaparece. Lo que se ve en el mapa es lo mismo que dice el panel: tocar un vehículo en uno o en
// otro abre lo mismo.
//
// Los vehículos y las paradas son botones de verdad y no una capa dibujada: se llega a ellos con el
// teclado y no dependen de que el estilo del mapa traiga un ícono (como ParadasEnMapa).
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import * as maplibregl from 'maplibre-gl';
import { makeStyles } from 'tss-react/mui';
import { Box, ButtonBase, useMediaQuery, useTheme } from '@mui/material';
import MapView, { map } from '../map/core/MapView';
import { toMapCoordinates } from '../map/core/mapUtil';
import {
  dibujo3d,
  ESCALAS_3D,
  esColor3d,
  gira3d,
  svg3d,
  svg3dColor,
  TAMANO_3D,
  TAMANO_3D_COLOR,
} from '../map/core/vehiculos3d';
import { useAttributePreference } from '../common/util/preferences';
import { agrupar, NIVEL_SUELTOS } from './agrupar';
import { AMARILLO, AZUL_CAMINO, OSCURO } from './colores';

const AL_LADO = '(min-width: 700px), (orientation: landscape) and (max-height: 500px)';

const useStyles = makeStyles()((theme) => ({
  vehiculo: {
    zIndex: 3,
    padding: 0,
    border: 0,
    background: 'none',
    cursor: 'pointer',
    font: 'inherit',
    '& img': {
      display: 'block',
      width: 'calc(var(--lado) * var(--escala, .6))',
      height: 'calc(var(--lado) * var(--escala, .6))',
      filter: 'drop-shadow(0 2px 2px rgba(0, 0, 0, .4))',
    },
    // Lo que se toca es más grande que lo que se ve.
    '&::after': { content: '""', position: 'absolute', inset: -8 },
    '&:focus-visible': { outline: `3px solid ${OSCURO}`, borderRadius: 8 },
  },
  nombre: {
    position: 'absolute',
    top: '100%',
    left: '50%',
    transform: 'translate(-50%, 1px)',
    padding: '2px 8px',
    borderRadius: 6,
    backgroundColor: OSCURO,
    color: '#fff',
    fontFamily: theme.typography.fontFamily,
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  // Por encima de los demás: es a quien hay que ver primero.
  pideAyuda: { zIndex: 4, '& span': { backgroundColor: '#b34700' } },
  elegido: {
    zIndex: 4,
    '& span': { backgroundColor: AMARILLO, color: OSCURO, fontWeight: 700 },
  },
  // El mismo círculo blanco con la cantidad que usa el mapa principal.
  grupo: {
    zIndex: 3,
    width: 'calc(38px * var(--icono, 1))',
    height: 'calc(38px * var(--icono, 1))',
    padding: 0,
    border: 0,
    borderRadius: '50%',
    backgroundColor: '#fff',
    color: OSCURO,
    boxShadow: '0 1px 4px rgba(0, 0, 0, .5)',
    cursor: 'pointer',
    fontFamily: theme.typography.fontFamily,
    fontSize: 14,
    fontWeight: 700,
    '&::after': { content: '""', position: 'absolute', inset: -8, borderRadius: '50%' },
    '&:focus-visible': { outline: `3px solid ${OSCURO}` },
  },
  grupoPideAyuda: {
    zIndex: 4,
    backgroundColor: '#b34700',
    color: '#fff',
    '& span': { backgroundColor: '#b34700' },
  },
  parada: {
    zIndex: 1,
    width: 18,
    height: 18,
    padding: 0,
    borderRadius: '50%',
    boxSizing: 'border-box',
    border: `4px solid ${OSCURO}`,
    backgroundColor: '#fff',
    cursor: 'pointer',
    '&::after': { content: '""', position: 'absolute', inset: -13 },
    '&:focus-visible': { outline: `3px solid ${AMARILLO}`, outlineOffset: 2 },
  },
  paradaHecha: { backgroundColor: AZUL_CAMINO, borderColor: '#fff' },
  paradaFallo: { backgroundColor: '#b34700', borderColor: '#fff' },
  paradaSiguiente: { backgroundColor: AMARILLO },
  paradaElegida: {
    zIndex: 5,
    width: 26,
    height: 26,
    backgroundColor: AMARILLO,
    borderColor: OSCURO,
    '& span': {
      position: 'absolute',
      bottom: '100%',
      left: '50%',
      transform: 'translate(-50%, -8px)',
      padding: '4px 10px',
      borderRadius: 8,
      backgroundColor: OSCURO,
      color: '#fff',
      fontFamily: theme.typography.fontFamily,
      fontSize: 14,
      fontWeight: 700,
      whiteSpace: 'nowrap',
    },
  },
}));

/// El dibujo del mapa para un vehículo: el mismo de Traccar, con el color que le puso el panel.
export const imagenDe = (device, categoria) => {
  const dibujo = dibujo3d(device?.category ?? categoria);
  const color = device?.attributes?.icono3dColor;
  const svg = esColor3d(color) ? svg3dColor(dibujo, color) : svg3d(dibujo, AMARILLO);
  return {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    gira: gira3d(dibujo),
    lado: esColor3d(color) ? TAMANO_3D_COLOR : TAMANO_3D,
  };
};

const escalaEn = (zoom) => {
  const i = ESCALAS_3D.findIndex(([z]) => z >= zoom);
  if (i === 0) return ESCALAS_3D[0][1];
  if (i < 0) return ESCALAS_3D.at(-1)[1];
  const [[z0, e0], [z1, e1]] = [ESCALAS_3D[i - 1], ESCALAS_3D[i]];
  return e0 + ((e1 - e0) * (zoom - z0)) / (z1 - z0);
};

/// Los vehículos miden lo mismo que en el mapa principal (MapMarkers): se achican al alejar.
const Escala = () => {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const iconScale = useAttributePreference('iconScale', desktop ? 0.75 : 1);
  useEffect(() => {
    const { style } = map.getContainer();
    const medir = () => style.setProperty('--escala', escalaEn(map.getZoom()) * iconScale);
    medir();
    style.setProperty('--icono', iconScale);
    map.on('zoom', medir);
    return () => {
      map.off('zoom', medir);
      style.removeProperty('--escala');
      style.removeProperty('--icono');
    };
  }, [iconScale]);
  return null;
};

/// Dónde está cada vehículo ahora. La posición llega sola por el mismo canal que mueve el mapa
/// principal; lo del servidor queda de respaldo para quien no recibe ese vehículo.
export const usePosiciones = () => {
  const posiciones = useSelector((state) => state.session.positions);
  const devices = useSelector((state) => state.devices.items);
  return { posiciones, devices };
};

const Lineas = ({ lineas }) => {
  const id = useId();
  useEffect(() => {
    map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const capa = (nombre, color, ancho) =>
      map.addLayer({
        id: `${id}-${nombre}`,
        source: id,
        type: 'line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': color, 'line-width': ancho },
      });
    capa('borde', '#fff', 10);
    capa('linea', AZUL_CAMINO, 5);
    return () => {
      ['linea', 'borde'].forEach((c) => {
        if (map.getLayer(`${id}-${c}`)) map.removeLayer(`${id}-${c}`);
      });
      if (map.getSource(id)) map.removeSource(id);
    };
  }, [id]);
  useEffect(() => {
    map.getSource(id)?.setData({
      type: 'FeatureCollection',
      features: lineas.map((l) => ({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: l.puntos.map(([x, y]) => toMapCoordinates(x, y)),
        },
      })),
    });
  }, [id, lineas]);
  return null;
};

/// Desde qué acercamiento se distinguen las paradas cuando son muchas (`paradasDeCerca`).
const MUCHAS_PARADAS = 60;
const ZOOM_PARADAS = 14;

const useDeCerca = () => {
  const [cerca, setCerca] = useState(() => map.getZoom() >= ZOOM_PARADAS);
  useEffect(() => {
    const mirar = () => setCerca(map.getZoom() >= ZOOM_PARADAS);
    mirar();
    map.on('zoomend', mirar);
    return () => map.off('zoomend', mirar);
  }, []);
  return cerca;
};

const Paradas = ({ paradas: todas, elegida, onElegir, deCerca }) => {
  const cerca = useDeCerca();
  const paradas = deCerca && !cerca && todas.length > MUCHAS_PARADAS ? [] : todas;
  const { classes, cx } = useStyles();
  const onElegirRef = useRef(onElegir);
  useEffect(() => {
    onElegirRef.current = onElegir;
  }, [onElegir]);
  // La lista se arma de nuevo en cada dibujo; los marcadores solo si cambió algo que se ve.
  const dibujo = JSON.stringify(
    paradas.map((p) => [p.clave, p.nombre, p.estado, p.lon, p.lat, p.clave === elegida]),
  );
  useEffect(() => {
    const marcadores = JSON.parse(dibujo).map(([clave, nombre, estado, lon, lat, abierta]) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = cx(
        classes.parada,
        estado === 'hecha' && classes.paradaHecha,
        estado === 'fallo' && classes.paradaFallo,
        estado === 'siguiente' && classes.paradaSiguiente,
        abierta && classes.paradaElegida,
      );
      boton.setAttribute('aria-label', `Parada ${nombre}`);
      if (abierta) {
        const etiqueta = document.createElement('span');
        etiqueta.textContent = nombre;
        boton.appendChild(etiqueta);
      }
      boton.onclick = (e) => {
        e.stopPropagation();
        onElegirRef.current(abierta ? null : clave);
      };
      return new maplibregl.Marker({ element: boton })
        .setLngLat(toMapCoordinates(lon, lat))
        .addTo(map);
    });
    return () => marcadores.forEach((m) => m.remove());
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [dibujo, classes.parada]);
  return null;
};

const DURACION = 1200;

/// Un vehículo en el mapa. El marcador se crea una vez y se mueve: entre una posición y la otra
/// camina, en vez de saltar.
const Marcador = ({ vehiculo: v, elegido, onElegir }) => {
  const { classes, cx } = useStyles();
  const marcadorRef = useRef(null);
  const onElegirRef = useRef(onElegir);
  useEffect(() => {
    onElegirRef.current = onElegir;
  }, [onElegir]);
  const { clave, nombre, src, lado, gira, rumbo, lon, lat, pideAyuda } = v;

  useEffect(() => {
    const boton = document.createElement('button');
    boton.type = 'button';
    const img = document.createElement('img');
    img.alt = '';
    const etiqueta = document.createElement('span');
    etiqueta.className = classes.nombre;
    boton.append(img, etiqueta);
    boton.onclick = (e) => {
      e.stopPropagation();
      onElegirRef.current(clave);
    };
    const marcador = new maplibregl.Marker({ element: boton })
      .setLngLat(toMapCoordinates(lon, lat))
      .addTo(map);
    marcadorRef.current = { marcador, boton, img, etiqueta };
    return () => {
      marcadorRef.current = null;
      marcador.remove();
    };
    // Nace donde está el vehículo; después lo mueve el efecto de abajo.
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [clave, classes.nombre]);

  useEffect(() => {
    const { boton, img, etiqueta } = marcadorRef.current;
    // Sin pisar las clases de maplibre, que son las que lo ubican en el mapa.
    const propias = cx(
      classes.vehiculo,
      pideAyuda && classes.pideAyuda,
      elegido && classes.elegido,
    ).split(' ');
    boton.classList.add(...propias);
    img.src = src;
    boton.style.setProperty('--lado', `${lado}px`);
    etiqueta.textContent = nombre;
    boton.setAttribute('aria-label', `Ver ${nombre}`);
    return () => boton.classList.remove(...propias);
  }, [nombre, src, lado, pideAyuda, elegido, classes, cx]);

  useEffect(() => {
    if (marcadorRef.current) {
      marcadorRef.current.img.style.transform = gira ? `rotate(${rumbo ?? 0}deg)` : '';
    }
  }, [gira, rumbo]);

  useEffect(() => {
    const { marcador } = marcadorRef.current;
    const desde = marcador.getLngLat();
    const [x, y] = toMapCoordinates(lon, lat);
    const lejos = Math.abs(desde.lng - x) + Math.abs(desde.lat - y) > 0.02;
    if (lejos || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      marcador.setLngLat([x, y]);
      return undefined;
    }
    const inicio = performance.now();
    let cuadro;
    const andar = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / DURACION);
      marcador.setLngLat([desde.lng + (x - desde.lng) * t, desde.lat + (y - desde.lat) * t]);
      if (t < 1) cuadro = requestAnimationFrame(andar);
    };
    cuadro = requestAnimationFrame(andar);
    return () => cancelAnimationFrame(cuadro);
  }, [lon, lat]);

  return null;
};

const useNivel = () => {
  const [nivel, setNivel] = useState(() => Math.floor(map.getZoom()));
  useEffect(() => {
    const mirar = () => setNivel(Math.min(NIVEL_SUELTOS, Math.floor(map.getZoom())));
    mirar();
    map.on('zoom', mirar);
    return () => map.off('zoom', mirar);
  }, []);
  return nivel;
};

/// Varios vehículos juntos: la cantidad, y al tocarlo el mapa se acerca hasta donde se separan. Si
/// alguno pide ayuda el círculo va naranja y dice quién es.
const Grupo = ({ x, y, vehiculos, separa, hojaRef }) => {
  const { classes, cx } = useStyles();
  const marcadorRef = useRef(null);
  const cantidad = vehiculos.length;
  const nombres = (varios) => varios.map((v) => v.nombre).join(', ');
  const lista = nombres(vehiculos);
  const conProblema = vehiculos.filter((v) => v.pideAyuda);
  const quienes = nombres(conProblema);
  let aviso = '';
  if (conProblema.length === 1) aviso = conProblema[0].nombre;
  else if (conProblema.length) aviso = `${conProblema.length} necesitan ayuda`;
  useEffect(() => {
    const boton = document.createElement('button');
    boton.type = 'button';
    const marcador = new maplibregl.Marker({ element: boton }).setLngLat([0, 0]).addTo(map);
    marcadorRef.current = marcador;
    return () => {
      marcadorRef.current = null;
      marcador.remove();
    };
  }, []);
  useEffect(() => {
    // Sin pisar las clases de maplibre, que son las que lo ubican en el mapa.
    const boton = marcadorRef.current.getElement();
    const propias = cx(classes.grupo, aviso && classes.grupoPideAyuda).split(' ');
    boton.classList.add(...propias);
    boton.textContent = cantidad;
    if (aviso) {
      const etiqueta = document.createElement('span');
      etiqueta.className = classes.nombre;
      etiqueta.textContent = aviso;
      boton.append(etiqueta);
    }
    boton.title = lista;
    boton.setAttribute(
      'aria-label',
      `Acercar a ${cantidad} vehículos juntos: ${lista}${quienes && `. Necesita ayuda: ${quienes}`}`,
    );
    return () => boton.classList.remove(...propias);
  }, [cantidad, lista, aviso, quienes, classes, cx]);
  useEffect(() => {
    const marcador = marcadorRef.current;
    const centro = new maplibregl.MercatorCoordinate(x, y).toLngLat();
    marcador.setLngLat(centro);
    marcador.getElement().onclick = (e) => {
      e.stopPropagation();
      // Al centro de lo que se ve del mapa, no debajo de la hoja del teléfono.
      const hoja = hojaRef.current?.offsetHeight ?? 0;
      map.easeTo({ center: centro, zoom: separa, offset: [0, -hoja / 2] });
    };
  }, [x, y, separa, hojaRef]);
  return null;
};

/// Los vehículos, juntando los que se enciman como en el mapa principal y con su misma preferencia
/// («Agrupar marcadores»). El elegido va siempre suelto.
const Vehiculos = ({ vehiculos, elegido, onElegir, hojaRef }) => {
  const juntar = useAttributePreference('mapCluster', true);
  const nivel = useNivel();
  const suelto = (v) => !juntar || v.clave === elegido;
  const grupos = agrupar(
    vehiculos.filter((v) => !suelto(v)),
    nivel,
  );
  const juntos = grupos.filter((g) => g.vehiculos.length > 1);
  const enGrupo = new Set(juntos.flatMap((g) => g.vehiculos));
  return (
    <>
      {vehiculos
        .filter((v) => !enGrupo.has(v))
        .map((v) => (
          <Marcador key={v.clave} vehiculo={v} elegido={v.clave === elegido} onElegir={onElegir} />
        ))}
      {juntos.map((g) => (
        <Grupo
          key={g.vehiculos.map((v) => v.clave).join()}
          x={g.x}
          y={g.y}
          vehiculos={g.vehiculos}
          separa={g.separa}
          hojaRef={hojaRef}
        />
      ))}
    </>
  );
};

/// Encuadra lo que importa sin que nada quede debajo de la hoja ni de los botones del mapa. Solo
/// cuando cambia lo que se mira: si la persona movió el mapa, no se le quita de la mano.
const Camara = ({ puntos, clave, hojaRef }) => {
  const puntosRef = useRef(puntos);
  useEffect(() => {
    puntosRef.current = puntos;
  }, [puntos]);
  const hay = puntos.length > 0;
  useEffect(() => {
    const lista = puntosRef.current.map(([x, y]) => toMapCoordinates(x, y));
    if (!lista.length) return;
    const caja = lista.reduce(
      (c, p) => c.extend(p),
      new maplibregl.LngLatBounds(lista[0], lista[0]),
    );
    const { clientWidth: ancho, clientHeight: alto } = map.getContainer();
    const hoja = hojaRef.current?.offsetHeight ?? 0;
    const libre = Math.max(80, alto - hoja);
    // Debajo del vehículo va su nombre: ese lugar se deja siempre abajo.
    const arriba = Math.min(48, libre * 0.2);
    map.fitBounds(caja, {
      padding: {
        top: arriba,
        bottom: Math.min(alto - 60, hoja + 56),
        left: Math.min(40, ancho * 0.1),
        right: Math.min(76, ancho * 0.2),
      },
      maxZoom: 15.5,
      duration: 600,
    });
  }, [clave, hay, hojaRef]);
  return null;
};

/// La hoja del teléfono: `media` deja ver el mapa, `alta` es para leer, `baja` es para mirar el mapa.
const Hoja = ({ hojaRef, children, vuelve }) => {
  const [altura, setAltura] = useState('media');
  const toqueRef = useRef(null);
  const cuerpoRef = useRef(null);
  // Al abrir otra cosa se empieza a leer desde arriba, y con la hoja a la vista.
  useEffect(() => {
    if (cuerpoRef.current) cuerpoRef.current.scrollTop = 0;
    setAltura((a) => (a === 'baja' ? 'media' : a));
  }, [vuelve]);
  // El crédito del mapa va justo encima de la hoja, no debajo.
  useLayoutEffect(() => {
    const hoja = hojaRef.current;
    const medir = new ResizeObserver(() =>
      hoja.parentElement.style.setProperty('--hoja', `${hoja.offsetHeight}px`),
    );
    medir.observe(hoja);
    return () => medir.disconnect();
  }, [hojaRef]);

  const mover = (dy) => {
    if (dy < -24) setAltura((a) => (a === 'baja' ? 'media' : 'alta'));
    else if (dy > 24) setAltura((a) => (a === 'alta' ? 'media' : 'baja'));
  };
  const limite = { baja: 116, media: '58%', alta: 'calc(100% - 12px)' }[altura];
  return (
    <Box
      component="section"
      aria-label="Qué está pasando"
      ref={hojaRef}
      sx={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 5,
        display: 'flex',
        flexDirection: 'column',
        maxHeight: limite,
        bgcolor: 'background.default',
        borderRadius: '20px 20px 0 0',
        boxShadow: 8,
        transition: 'max-height .25s ease',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <ButtonBase
        aria-label={altura === 'alta' ? 'Bajar el panel' : 'Subir el panel'}
        onClick={() => setAltura((a) => ({ baja: 'media', media: 'alta', alta: 'media' })[a])}
        onTouchStart={(e) => {
          toqueRef.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          const dy = e.changedTouches[0].clientY - (toqueRef.current ?? 0);
          if (Math.abs(dy) > 24) {
            // Deslizar ya movió la hoja: que el toque no la mueva otra vez.
            e.preventDefault();
            mover(dy);
          }
        }}
        sx={{
          height: 28,
          flexShrink: 0,
          borderRadius: '20px 20px 0 0',
          touchAction: 'none',
          // Lo que se toca es más alto que lo que se ve.
          '&::after': { content: '""', position: 'absolute', inset: '-10px 0 -6px' },
        }}
      >
        <Box sx={{ width: 44, height: 5, borderRadius: 3, bgcolor: 'text.disabled' }} />
      </ButtonBase>
      <Box ref={cuerpoRef} sx={{ overflowY: 'auto', px: 2, pb: 2 }}>
        {children}
      </Box>
    </Box>
  );
};

///   vehiculos: [{ clave, nombre, lat, lon, rumbo, src, lado, gira, pideAyuda }]
///   lineas: [{ clave, puntos: [[lon, lat]] }] · paradas: [{ clave, nombre, estado, lat, lon }]
///   paradasDeCerca: con muchas paradas, se dibujan al acercar el mapa; de lejos solo lo tapan.
///   encuadre: { clave, puntos } — qué tiene que verse; se reencuadra cuando cambia la clave.
///   vista: qué está abierto en el panel (para volver arriba al cambiar).
const Tablero = ({
  vehiculos,
  elegido,
  onElegir,
  lineas,
  paradas,
  paradaElegida,
  onElegirParada,
  paradasDeCerca,
  encuadre,
  vista,
  children,
}) => {
  const alLado = useMediaQuery(AL_LADO);
  const hojaRef = useRef(null);
  const panelRef = useRef(null);
  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [vista]);
  const capas = useMemo(() => lineas.filter((l) => l.puntos.length > 1), [lineas]);
  return (
    <Box
      sx={{
        position: 'relative',
        flexGrow: 1,
        minHeight: 440,
        '@media (orientation: landscape) and (max-height: 500px)': { minHeight: 260 },
      }}
    >
      {/* Suelto de lo que mide el panel: una lista larga baja adentro, no estira el mapa. */}
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex' }}>
        {alLado && (
          <Box
            component="section"
            aria-label="Qué está pasando"
            ref={panelRef}
            sx={{
              width: 'min(412px, 50%)',
              flexShrink: 0,
              overflowY: 'auto',
              px: 2,
              py: 2,
              borderRight: 1,
              borderColor: 'divider',
            }}
          >
            {children}
          </Box>
        )}
        <Box
          sx={{
            position: 'relative',
            flexGrow: 1,
            minWidth: 0,
            '& .maplibregl-ctrl-bottom-right, & .maplibregl-ctrl-bottom-left': alLado
              ? {}
              : { bottom: 'var(--hoja, 0px)' },
          }}
        >
          <Box sx={{ position: 'absolute', inset: 0 }}>
            <MapView>
              <Escala />
              <Lineas lineas={capas} />
              <Paradas
                paradas={paradas}
                elegida={paradaElegida}
                onElegir={onElegirParada}
                deCerca={paradasDeCerca}
              />
              <Vehiculos
                vehiculos={vehiculos}
                elegido={elegido}
                onElegir={onElegir}
                hojaRef={hojaRef}
              />
              <Camara
                puntos={encuadre.puntos}
                clave={`${encuadre.clave}-${alLado}`}
                hojaRef={hojaRef}
              />
            </MapView>
          </Box>
          {!alLado && (
            <Hoja hojaRef={hojaRef} vuelve={vista}>
              {children}
            </Hoja>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default Tablero;
