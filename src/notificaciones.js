export async function pedirPermisoNotificaciones() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const permiso = await Notification.requestPermission();
    return permiso === 'granted';
  }
  return false;
}

export async function lanzarNotificacionNativa(titulo, cuerpo, tagPersonalizado = null) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const tagUnico = tagPersonalizado || `domibarrio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(titulo, {
          body: cuerpo,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          vibrate: [200, 100, 200],
          tag: tagUnico,
          renotify: true
        });

        // Actualizar también el badge en notificaciones locales
        if ('setAppBadge' in navigator) {
          const activas = await reg.getNotifications();
          await navigator.setAppBadge(activas.length > 0 ? activas.length : 1).catch(() => {});
        }
        return;
      }
    }
  } catch (e) {
    // Si falla el SW, cae al fallback
  }

  new Notification(titulo, {
    body: cuerpo,
    icon: '/icon-192.png',
    tag: tagUnico
  });
}