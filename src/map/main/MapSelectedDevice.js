import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import useFeatures from '../../common/util/useFeatures';
import dimensions from '../../common/theme/dimensions';
import { map } from '../core/MapView';
import { usePrevious } from '../../reactHelper';
import usePersistedState from '../../common/util/usePersistedState';
import { useAttributePreference } from '../../common/util/preferences';
import { toMapCoordinates } from '../core/mapUtil';

const MapSelectedDevice = () => {
  const features = useFeatures();
  const currentTime = useSelector((state) => state.devices.selectTime);
  const currentId = useSelector((state) => state.devices.selectedId);
  const previousTime = usePrevious(currentTime);
  const previousId = usePrevious(currentId);

  const selectZoom = useAttributePreference('web.selectZoom', 10);
  const mapFollow = useAttributePreference('mapFollow', false);

  const position = useSelector((state) => state.session.positions[currentId]);

  const previousPosition = usePrevious(position);

  const [cardExpanded] = usePersistedState('statusCardExpanded', false);
  const previousCardExpanded = usePrevious(cardExpanded);

  useEffect(() => {
    const positionChanged =
      position &&
      (!previousPosition ||
        position.latitude !== previousPosition.latitude ||
        position.longitude !== previousPosition.longitude);

    if (
      (currentId !== previousId ||
        currentTime !== previousTime ||
        (cardExpanded && previousCardExpanded === false) ||
        (mapFollow && positionChanged)) &&
      position
    ) {
      // El vehículo queda en el centro del mapa que deja libre la tarjeta, sin salirse por arriba.
      const card = cardExpanded ? dimensions.popupMapOffsetExpanded : dimensions.popupMapOffset;
      const offset = Math.min(card / 2, map.getContainer().clientHeight / 2 - 50);
      map.easeTo({
        center: toMapCoordinates(position.longitude, position.latitude),
        zoom: Math.max(map.getZoom(), selectZoom),
        offset: [0, features.disableStatusCard ? 0 : -offset],
      });
    }
  }, [
    currentId,
    previousId,
    currentTime,
    previousTime,
    mapFollow,
    position,
    previousPosition,
    selectZoom,
    cardExpanded,
    previousCardExpanded,
    features.disableStatusCard,
  ]);

  return null;
};

export default MapSelectedDevice;
