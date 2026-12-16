import { useCallback, useRef } from 'react';
import { useTheme } from '@mui/material/styles';
import { useMediaQuery } from '@mui/material';
import { map } from './core/MapView';
import useMapLayer from './core/useMapLayer';
import { useAttributePreference } from '../common/util/preferences';
import { useCatchCallback } from '../reactHelper';
import { findFonts, toMapCoordinates } from './core/mapUtil';
import { ESCALAS_3D, TAMANO_3D } from './core/vehiculos3d';
import { SPEED_IMAGE, SPEED_OVER_IMAGE } from './core/speedImage';

// La etiqueta de velocidad sale de este zoom (barrio) en adelante: más lejos, con muchas unidades,
// sería ruido.
const SPEED_MIN_ZOOM = 13;
const CLASSIC_SIZE = 48;

const onMouseEnter = () => (map.getCanvas().style.cursor = 'pointer');
const onMouseLeave = () => (map.getCanvas().style.cursor = '');

const MapMarkers = ({ markers, showTitles, cluster, direction, onClick, disabled }) => {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const iconScale = useAttributePreference('iconScale', desktop ? 0.75 : 1);

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const onMarkerClick = useCallback(
    (event) => {
      if (disabledRef.current) return;
      event.preventDefault();
      onClick?.(event.features[0].properties);
    },
    [onClick],
  );

  const onClusterClick = useCatchCallback(async (event) => {
    if (disabledRef.current) return;
    event.preventDefault();
    const feature = event.features[0];
    const zoom = await map
      .getSource(feature.source)
      .getClusterExpansionZoom(feature.properties.cluster_id);
    map.easeTo({ center: feature.geometry.coordinates, zoom });
  }, []);

  // Tamaño del 3D según el zoom (ESCALAS_3D) y su etiqueta justo encima: media altura del ícono, en em
  // de un texto de 12 px.
  const porZoom = (valor) => [
    'interpolate',
    ['linear'],
    ['zoom'],
    ...ESCALAS_3D.flatMap(([zoom, escala]) => [zoom, valor(escala * iconScale)]),
  ];
  const tamano3d = porZoom((escala) => escala);
  const etiqueta3d = porZoom((escala) => ['literal', [0, -(TAMANO_3D * escala) / 24]]);

  // Una capa para los íconos clásicos y otra para los 3D (vehiculos3d.js): los 3D giran con el
  // rumbo alineados al mapa, así siguen apuntando bien aunque se gire el mapa; los clásicos no giran.
  const capaMarcadores = (tresD) => ({
    ...(tresD ? { key: 'tres-d' } : {}),
    type: 'symbol',
    filter: [
      'all',
      ['!', ['has', 'point_count']],
      tresD ? ['==', ['get', 'tresD'], true] : ['!=', ['get', 'tresD'], true],
    ],
    layout: {
      'icon-image': '{image}',
      'icon-size': tresD ? tamano3d : iconScale,
      'icon-allow-overlap': true,
      'symbol-sort-key': ['get', 'id'],
      ...(tresD ? { 'icon-rotate': ['get', 'giro'], 'icon-rotation-alignment': 'map' } : {}),
      ...(showTitles
        ? {
            'text-field': '{title}',
            'text-allow-overlap': true,
            'text-anchor': 'bottom',
            'text-offset': tresD ? etiqueta3d : [0, -2 * iconScale],
            'text-font': findFonts(map),
            'text-size': 12,
          }
        : {}),
    },
    ...(showTitles ? { paint: { 'text-halo-color': 'white', 'text-halo-width': 1 } } : {}),
    ...(onClick
      ? { on: { mouseenter: onMouseEnter, mouseleave: onMouseLeave, click: onMarkerClick } }
      : {}),
  });

  // Velocidad debajo del vehículo, solo en los que van en movimiento (MapPositionMarkers manda
  // `speed`). Distancia en em de un texto de 12 px: media altura del ícono más el borde.
  const speedLayer = (tresD) => ({
    key: tresD ? 'speed-3d' : 'speed',
    type: 'symbol',
    minzoom: SPEED_MIN_ZOOM,
    filter: [
      'all',
      ['!', ['has', 'point_count']],
      ['has', 'speed'],
      tresD ? ['==', ['get', 'tresD'], true] : ['!=', ['get', 'tresD'], true],
    ],
    layout: {
      'icon-image': ['case', ['==', ['get', 'over'], true], SPEED_OVER_IMAGE, SPEED_IMAGE],
      'icon-text-fit': 'width',
      'icon-allow-overlap': true,
      'text-field': ['get', 'speed'],
      'text-allow-overlap': true,
      'text-anchor': 'top',
      'text-offset': tresD
        ? porZoom((escala) => ['literal', [0, ((TAMANO_3D / 2) * escala + 5) / 12]])
        : [0, ((CLASSIC_SIZE / 2) * iconScale + 5) / 12],
      'text-font': findFonts(map),
      'text-size': 12,
    },
    paint: { 'text-color': '#ffffff' },
    ...(onClick
      ? { on: { mouseenter: onMouseEnter, mouseleave: onMouseLeave, click: onMarkerClick } }
      : {}),
  });

  const layers = [speedLayer(false), speedLayer(true), capaMarcadores(false), capaMarcadores(true)];

  if (direction) {
    layers.push({
      key: 'direction',
      type: 'symbol',
      filter: ['all', ['!has', 'point_count'], ['==', 'direction', true]],
      layout: {
        'icon-image': 'direction',
        'icon-size': iconScale,
        'icon-allow-overlap': true,
        'icon-rotate': ['get', 'rotation'],
        'icon-rotation-alignment': 'map',
      },
    });
  }

  if (cluster) {
    layers.push({
      key: 'clusters',
      type: 'symbol',
      filter: ['has', 'point_count'],
      layout: {
        'icon-image': 'background',
        'icon-size': iconScale,
        'icon-allow-overlap': true,
        'text-field': '{point_count_abbreviated}',
        'text-font': findFonts(map),
        'text-size': 14,
        'text-allow-overlap': true,
      },
      on: { mouseenter: onMouseEnter, mouseleave: onMouseLeave, click: onClusterClick },
    });
  }

  useMapLayer({
    source: cluster ? { cluster: true, clusterMaxZoom: 14, clusterRadius: 50 } : undefined,
    layers,
    layersDeps: [showTitles, cluster, direction, iconScale, onMarkerClick, onClusterClick],
    data: {
      type: 'FeatureCollection',
      features: markers.map(
        ({
          latitude,
          longitude,
          image,
          title,
          rotation,
          direction: showDirection,
          tresD,
          giro,
          ...rest
        }) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: toMapCoordinates(longitude, latitude),
          },
          properties: {
            ...rest,
            image: image || 'default-neutral',
            title: title || '',
            rotation: rotation || 0,
            direction: showDirection || false,
            tresD: tresD || false,
            giro: giro || 0,
          },
        }),
      ),
    },
    dataDeps: [markers, showTitles],
  });

  return null;
};

export default MapMarkers;
