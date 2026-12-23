self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => self.clients.claim());
self.addEventListener('fetch', () => {});

// Mostrar notificación nativa cuando llegue un evento push
self.addEventListener('push', (event) => {
  let data = {
    titulo: 'DomiBarrio',
    cuerpo: 'Tienes una nueva actualización en tu barrio.',
    count: null, // Opcional: si tu backend envía el número exacto de no leídos
    tag: null
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data.titulo = parsed.titulo || parsed.title || data.titulo;
      data.cuerpo = parsed.cuerpo || parsed.body || parsed.mensaje || data.cuerpo;
      data.count = parsed.count ?? parsed.unreadCount ?? null;
      data.tag = parsed.tag || null;
    } catch (e) {
      data.cuerpo = event.data.text() || data.cuerpo;
    }
  }

  event.waitUntil(
    (async () => {
      // 1. Mostramos la notificación en la barra de estado
      // Si no viene un tag específico, usamos la hora actual para que no se sobrescriban entre sí
      await self.registration.showNotification(data.titulo, {
        body: data.cuerpo,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        vibrate: [200, 100, 200],
       tag: data.tag || `domibarrio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        renotify: true
      });

      // 2. Calculamos y ponemos el número en el ícono de la app (App Badge)
      if (self.navigator && 'setAppBadge' in self.navigator) {
        let total = data.count;
        if (total === null) {
          // Si el push no trae contador, contamos cuántas notificaciones activas tiene DomiBarrio
          const activas = await self.registration.getNotifications();
          total = activas.length;
        }
        await self.navigator.setAppBadge(total > 0 ? total : 1);
      }
    })()
  );
});

// Enfocar o abrir DomiBarrio al tocar la notificación en la barra del celular
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      // Actualizar el contador si aún quedan otras notificaciones sin tocar
      if (self.navigator && 'setAppBadge' in self.navigator) {
        const restantes = await self.registration.getNotifications();
        if (restantes.length > 0) {
          await self.navigator.setAppBadge(restantes.length);
        } else if ('clearAppBadge' in self.navigator) {
          await self.navigator.clearAppBadge();
        }
      }

      const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })()
  );
});