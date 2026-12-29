// «Avisarme en este teléfono», en el enlace de una familia: le llega «el bus está a 10 min» aunque no
// tenga la página abierta. Sin app ni cuenta; usa los avisos del propio navegador.
//
// Donde no se puede (iPhone sin agregar al inicio, navegador viejo, servidor sin claves) no se muestra
// nada: un botón que después falla es peor que no tenerlo.
import { useEffect, useState } from 'react';
import { Alert, Button, Typography } from '@mui/material';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import { avisosPublico } from './api';

const sePuede = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const aBytes = (clave) => {
  const base = clave.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base + '='.repeat((4 - (base.length % 4)) % 4)), (c) =>
    c.charCodeAt(0),
  );
};

const AvisosTelefono = ({ codigo, clave }) => {
  const [estado, setEstado] = useState('mirando');
  const [error, setError] = useState('');

  const activar = async () => {
    const registro = await navigator.serviceWorker.register('/seguir-sw.js', { scope: '/seguir/' });
    // `ready` espera al que controla ESTA página, que puede ser el de la app: se espera al nuestro.
    const propio = registro.installing ?? registro.waiting;
    if (!registro.active && propio) {
      await new Promise((listo) => {
        propio.addEventListener('statechange', () => propio.state === 'activated' && listo());
      });
    }
    let suscripcion = await registro.pushManager.getSubscription();
    // Con otra clave del servidor, la suscripción vieja ya no sirve.
    const actual = suscripcion?.options?.applicationServerKey;
    if (actual && String(new Uint8Array(actual)) !== String(aBytes(clave))) {
      await suscripcion.unsubscribe();
      suscripcion = null;
    }
    suscripcion ??= await registro.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: aBytes(clave),
    });
    const { endpoint, keys } = suscripcion.toJSON();
    await avisosPublico(codigo, { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
    // Para que tocar el aviso abra este mismo enlace. Queda solo en este teléfono.
    const cache = await caches.open('seguir-avisos');
    await cache.put('/seguir/enlace', new Response(window.location.href));
  };

  // Quien ya dio permiso y lo pidió antes: se renueva solo, por si el enlace o la dirección cambiaron.
  useEffect(() => {
    if (!sePuede()) {
      setEstado('no');
      return;
    }
    if (Notification.permission === 'denied') {
      setEstado('negado');
      return;
    }
    (async () => {
      const registro = await navigator.serviceWorker.getRegistration('/seguir/');
      const mio = registro?.active?.scriptURL.endsWith('/seguir-sw.js');
      const ya = mio && (await registro.pushManager.getSubscription());
      if (!ya || Notification.permission !== 'granted') {
        setEstado('ofrecer');
        return;
      }
      await activar();
      setEstado('activo');
    })().catch(() => setEstado('ofrecer'));
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [codigo, clave]);

  const pedir = async () => {
    setError('');
    setEstado('guardando');
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setEstado(Notification.permission === 'denied' ? 'negado' : 'ofrecer');
        return;
      }
      await activar();
      setEstado('activo');
    } catch (e) {
      setError(e.deLaApp ? e.message : 'No se pudo activar en este navegador. Probá con Chrome.');
      setEstado('ofrecer');
    }
  };

  if (estado === 'no' || estado === 'mirando') return null;
  if (estado === 'activo') {
    return (
      <Typography variant="body2" sx={{ mb: 1.5, color: 'text.secondary' }}>
        Te avisamos en este teléfono cuando el bus esté cerca.
      </Typography>
    );
  }
  if (estado === 'negado') {
    return (
      <Alert severity="info" sx={{ mb: 1.5 }}>
        Los avisos están bloqueados para esta página. Se activan en los permisos del navegador.
      </Alert>
    );
  }
  return (
    <>
      <Button
        fullWidth
        variant="outlined"
        startIcon={<NotificationsActiveIcon />}
        disabled={estado === 'guardando'}
        onClick={pedir}
        sx={{ mb: 1.5, minHeight: 48 }}
      >
        Avisarme en este teléfono
      </Button>
      {error && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}
    </>
  );
};

export default AvisosTelefono;
