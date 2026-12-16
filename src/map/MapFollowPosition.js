import { useEffect, useRef } from 'react';
import { map } from './core/MapView';
import { toMapCoordinates } from './core/mapUtil';

const ZOOM_MINIMO = 16;

// Lleva la cámara al vehículo y la mantiene sobre él mientras cambia de posición (reproducción de
// ruta). Al montarse acerca el mapa si estaba lejos; después respeta el zoom que la persona ponga.
// Mover el mapa con el dedo o el ratón avisa con onRelease, para soltarlo.
const MapFollowPosition = ({ latitude, longitude, offsetY = 0, onRelease }) => {
  const cercaRef = useRef(false);

  useEffect(() => {
    map.on('dragstart', onRelease);
    return () => map.off('dragstart', onRelease);
  }, [onRelease]);

  useEffect(() => {
    // Hasta llegar al zoom mínimo se sigue pidiendo: avanzar rápido corta la animación a medias.
    if (map.getZoom() >= ZOOM_MINIMO) cercaRef.current = true;
    map.easeTo({
      center: toMapCoordinates(longitude, latitude),
      offset: [0, offsetY],
      duration: 400,
      ...(cercaRef.current ? {} : { zoom: ZOOM_MINIMO }),
    });
  }, [latitude, longitude, offsetY]);

  return null;
};

export default MapFollowPosition;
