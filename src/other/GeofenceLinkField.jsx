import { useState } from 'react';
import LinkField from '../common/components/LinkField';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAdministrator } from '../common/util/permissions';
import { useEffectAsync } from '../reactHelper';
import { fetchAssignments, geofenceClients } from './geofenceAssignments';

// Geocercas de un vehículo o de un grupo. Con all=true el administrador ve también las de los
// clientes; sin eso parecía que el vehículo no las tenía. A las demás cuentas el servidor les
// sigue dando solo las suyas. Junto al nombre va el cliente, porque hay muchas que se llaman igual.
const GeofenceLinkField = ({ baseId, keyBase }) => {
  const t = useTranslation();
  const admin = useAdministrator();
  const [data, setData] = useState();

  useEffectAsync(async () => {
    if (admin) {
      setData(await fetchAssignments());
    }
  }, [admin]);

  const title = (item) => {
    const clients = data ? geofenceClients(data, item.id) : [];
    return clients.length
      ? `${item.name} — ${clients.map((user) => user.name).join(', ')}`
      : item.name;
  };

  return (
    <LinkField
      endpointAll="api/geofences?all=true"
      endpointLinked={`api/geofences?all=true&${keyBase}=${baseId}`}
      baseId={baseId}
      keyBase={keyBase}
      keyLink="geofenceId"
      titleGetter={title}
      label={t('sharedGeofences')}
    />
  );
};

export default GeofenceLinkField;
