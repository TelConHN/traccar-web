import { useState } from 'react';
import { Alert, Button, Typography } from '@mui/material';
import { useCatch, useEffectAsync } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';

const TYPES = [
  { type: 'geofenceEnter', label: 'entrada' },
  { type: 'geofenceExit', label: 'salida' },
];

// Campana de la plataforma y app del teléfono; el correo se agrega en Notificaciones si lo piden.
const CHANNELS = ['web', 'firebase'];

const jsonRequest = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const covers = (notification, geofenceId) => {
  const geofenceIds = notification.attributes?.geofenceIds;
  return (
    notification.always && (!geofenceIds || geofenceIds.split(',').map(Number).includes(geofenceId))
  );
};

// Tener la geocerca no basta: el cliente recibe el aviso solo si en su cuenta existe la notificación
// de entrada o de salida, y Traccar no la crea sola. Aquí se ve si le falta y se crea.
const GeofenceClientAlerts = ({ geofenceId, client, currentUserId }) => {
  const [notifications, setNotifications] = useState();
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const response = await fetchOrThrow(`/api/notifications?userId=${client.id}`);
    setNotifications(await response.json());
  };

  useEffectAsync(load, [client.id]);

  const create = useCatch(async (types) => {
    setBusy(true);
    try {
      const response = await fetchOrThrow('/api/notifications/notificators');
      const available = (await response.json()).map((it) => it.type);
      const channels = CHANNELS.filter((it) => available.includes(it));
      for (const { type } of types) {
        const created = await fetchOrThrow(
          '/api/notifications',
          jsonRequest('POST', {
            type,
            always: true,
            notificators: (channels.length ? channels : ['web']).join(','),
            attributes: {},
          }),
        );
        const { id: notificationId } = await created.json();
        await fetchOrThrow(
          '/api/permissions',
          jsonRequest('POST', { userId: client.id, notificationId }),
        );
        // Quien la crea queda vinculado solo; el aviso es del cliente, no de administración.
        await fetchOrThrow(
          '/api/permissions',
          jsonRequest('DELETE', { userId: currentUserId, notificationId }),
        );
      }
    } finally {
      await load();
      setBusy(false);
    }
  });

  if (!notifications) {
    return null;
  }

  const ofType = (type) => notifications.filter((it) => it.type === type);
  const missing = TYPES.filter(({ type }) => !ofType(type).length);
  const limited = TYPES.filter(
    ({ type }) => ofType(type).length && !ofType(type).some((it) => covers(it, geofenceId)),
  );
  const names = (types) => types.map((it) => it.label).join(' ni de ');

  return (
    <>
      {client.disabled && (
        <Alert severity="warning">
          La cuenta de {client.name} está suspendida: no recibe ningún aviso.
        </Alert>
      )}
      {!missing.length && !limited.length && (
        <Typography variant="body2">
          {client.name} tiene los avisos de entrada y de salida en su cuenta.
        </Typography>
      )}
      {missing.length > 0 && (
        <Alert severity="warning">
          <Typography variant="body2" gutterBottom>
            {client.name} no tiene en su cuenta la notificación de {names(missing)}: no le llegará
            ese aviso. Al crearla sirve para todas sus geocercas y todos sus carros, por la
            plataforma y la app.
          </Typography>
          <Button size="small" variant="contained" disabled={busy} onClick={() => create(missing)}>
            {missing.length > 1 ? 'Crear los dos avisos' : 'Crear el aviso'}
          </Button>
        </Alert>
      )}
      {limited.map(({ type, label }) => (
        <Alert key={type} severity="info">
          {client.name} tiene la notificación de {label}, pero limitada a otras geocercas o solo a
          los carros donde está asignada. Revísala en Configuración → Notificaciones.
        </Alert>
      ))}
    </>
  );
};

export default GeofenceClientAlerts;
