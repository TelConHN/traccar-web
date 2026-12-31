import { useSelector } from 'react-redux';

// Una geocerca de Telcon que vigila todos los carros no está en la lista del cliente: sin nombre, no se muestra.
export const geofenceNames = (geofences, geofenceIds) =>
  geofenceIds
    .map((id) => geofences[id]?.name)
    .filter(Boolean)
    .join(', ');

const GeofencesValue = ({ geofenceIds }) => {
  const geofences = useSelector((state) => state.geofences.items);
  return geofenceNames(geofences, geofenceIds);
};

export default GeofencesValue;
