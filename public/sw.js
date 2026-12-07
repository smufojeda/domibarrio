self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => self.clients.claim());
self.addEventListener('fetch', () => {});

// Mostrar notificación nativa cuando llegue un evento push
self.addEventListener('push', (event) => {
  let data = {
    titulo: 'DomiBarrio',
    cuerpo: 'Tienes una nueva actualización en tu barrio.'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data.titulo = parsed.titulo || parsed.title || data.titulo;
      data.cuerpo = parsed.cuerpo || parsed.body || parsed.mensaje || data.cuerpo;
    } catch (e) {
      data.cuerpo = event.data.text() || data.cuerpo;
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.titulo, {
      body: data.cuerpo,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      tag: 'domibarrio-notificacion',
      renotify: true
    })
  );
});

// Enfocar o abrir DomiBarrio al tocar la notificación en la barra del celular
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});