import { useCallback, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { map } from './core/MapView';
import MapMarkers from './MapMarkers';
import { formatTime, getStatusColor } from '../common/util/formatter';
import { mapIconKey } from './core/preloadImages';
import { dibujo3d, gira3d } from './core/vehiculos3d';
import { useAttributePreference } from '../common/util/preferences';
import { fromMapCoordinates } from './core/mapUtil';

const MapPositionMarkers = ({
  positions,
  onMapClick,
  onMarkerClick,
  showStatus,
  selectedPosition,
  titleField,
  disabled,
  extraDevices,
}) => {
  const storeDevices = useSelector((state) => state.devices.items);
  // Un vehículo que no está en la lista de la cuenta (p. ej. el de un cliente abierto desde Auditoría)
  // llega aparte; sin esto su marcador no se dibujaba.
  const devices = useMemo(
    () => (extraDevices ? { ...extraDevices, ...storeDevices } : storeDevices),
    [storeDevices, extraDevices],
  );
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const mapCluster = useAttributePreference('mapCluster', true);
  const directionType = useAttributePreference('mapDirection', 'selected');

  const onMapClickCallback = useCallback(
    (event) => {
      if (!event.defaultPrevented && onMapClick) {
        const [longitude, latitude] = fromMapCoordinates(event.lngLat.lng, event.lngLat.lat);
        onMapClick(latitude, longitude);
      }
    },
    [onMapClick],
  );

  useEffect(() => {
    map.on('click', onMapClickCallback);
    return () => map.off('click', onMapClickCallback);
  }, [onMapClickCallback]);

  const buildMarker = (position) => {
    const device = devices[position.deviceId];
    let showDirection;
    switch (directionType) {
      case 'none':
        showDirection = false;
        break;
      case 'all':
        showDirection = position.course > 0;
        break;
      default:
        showDirection = selectedPosition?.id === position.id && position.course > 0;
        break;
    }
    const color = showStatus
      ? position.attributes.color || getStatusColor(device.status)
      : 'neutral';
    const titles = { name: device.name, fixTime: formatTime(position.fixTime, 'seconds') };
    // Ícono 3D (lo activa el admin con el atributo icono3d): el vehículo apunta hacia donde va, con
    // el mismo rumbo de la flecha del clásico, así que no lleva flecha. Sin tipo, el genérico 3D.
    const dibujo = device.attributes?.icono3d === true ? dibujo3d(device.category) : null;
    return {
      id: position.id,
      deviceId: position.deviceId,
      latitude: position.latitude,
      longitude: position.longitude,
      image: dibujo ? `${dibujo}-3d-${color}` : `${mapIconKey(device.category)}-${color}`,
      title: titles[titleField || 'name'],
      rotation: position.course,
      direction: dibujo ? false : showDirection,
      tresD: Boolean(dibujo),
      giro: dibujo && gira3d(dibujo) ? position.course || 0 : 0,
    };
  };

  const markers = positions.filter((it) => devices.hasOwnProperty(it.deviceId)).map(buildMarker);

  const onClick = useCallback(
    (properties) => onMarkerClick?.(properties.id, properties.deviceId),
    [onMarkerClick],
  );

  return (
    <>
      <MapMarkers
        markers={markers.filter((it) => it.deviceId !== selectedDeviceId)}
        showTitles
        direction
        cluster={mapCluster}
        onClick={onClick}
        disabled={disabled}
      />
      <MapMarkers
        markers={markers.filter((it) => it.deviceId === selectedDeviceId)}
        showTitles
        direction
        onClick={onClick}
        disabled={disabled}
      />
    </>
  );
};

export default MapPositionMarkers;
