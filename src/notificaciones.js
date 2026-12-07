export async function pedirPermisoNotificaciones() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const permiso = await Notification.requestPermission();
    return permiso === 'granted';
  }
  return false;
}

export async function lanzarNotificacionNativa(titulo, cuerpo) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && reg.showNotification) {
      await reg.showNotification(titulo, {
        body: cuerpo,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        vibrate: [200, 100, 200],
        tag: 'domibarrio-alerta',
        renotify: true
      });
      return;
    }
  } catch (e) {}

  new Notification(titulo, { body: cuerpo, icon: '/icon-192.png' });
}