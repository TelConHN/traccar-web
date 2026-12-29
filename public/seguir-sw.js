// El aviso en el teléfono de quien sigue el bus (transporte/AvisosTelefono.jsx). Es aparte del service
// worker de la app y solo alcanza a /seguir/: no guarda nada de Traccar ni toca sus actualizaciones.
const GUARDADO = 'seguir-avisos';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let aviso = {};
  try {
    aviso = e.data.json();
  } catch {
    // Sin contenido legible igual hay que mostrar algo: el navegador retira el permiso si no.
  }
  e.waitUntil(
    self.registration.showNotification(aviso.titulo || 'Tu bus', {
      body: aviso.texto || 'Hay novedades de tu bus.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const abiertas = await self.clients.matchAll({ type: 'window' });
      if (abiertas.length) return abiertas[0].focus();
      const guardada = await (await caches.open(GUARDADO)).match('/seguir/enlace');
      return guardada ? self.clients.openWindow(await guardada.text()) : undefined;
    })(),
  );
});
