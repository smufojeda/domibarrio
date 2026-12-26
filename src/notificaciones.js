// src/notificaciones.js
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

export async function pedirPermisoNotificaciones() {
  // Si estamos en la app nativa de Android (Capacitor)
  if (Capacitor.isNativePlatform()) {
    try {
      let estado = await PushNotifications.checkPermissions();
      if (estado.receive === 'prompt') {
        estado = await PushNotifications.requestPermissions();
      }

      if (estado.receive === 'granted') {
        await PushNotifications.createChannel({
          id: 'domibarrio_bipbip_v1',
          name: 'Pedidos DomiBarrio',
          description: 'Alertas de pedidos con sonido correcaminos bipbip',
          sound: 'correcaminos_bipbip', // SIN la extensión .mp3
          importance: 5, // Máxima prioridad (heads-up + sonido)
          visibility: 1, // Visible en pantalla bloqueada
          vibration: true,
        });
      }

      return estado.receive === 'granted';
    } catch (err) {
      console.warn('Error pidiendo permiso nativo:', err);
      return false;
    }
  }

  // Si estamos en la versión Web / PWA
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  const permiso = await Notification.requestPermission();
  return permiso === 'granted';
}

export async function lanzarNotificacionNativa(titulo, cuerpo, tagPersonalizado = null) {
  // En la app nativa Android las notificaciones reales llegan vía FCM (Firebase).
  // Solo usamos Service Worker cuando estamos en el navegador web.
  if (Capacitor.isNativePlatform()) {
    return false;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const tagUnico =
    tagPersonalizado || `domibarrio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(null), 2500))
        ]));

      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(titulo, {
          body: cuerpo,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          vibrate: [200, 100, 200],
          tag: tagUnico,
          renotify: true,
          data: { url: '/' }
        });

        if ('setAppBadge' in navigator) {
          const activas = await reg.getNotifications();
          await navigator.setAppBadge(activas.length > 0 ? activas.length : 1).catch(() => {});
        }
        return true;
      }
    }
  } catch (err) {
    console.warn('No se pudo mostrar notificación vía Service Worker:', err);
  }

  return false;
}