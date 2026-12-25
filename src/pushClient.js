// src/pushClient.js
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { supabase } from './supabaseClient';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

let listenersNativosRegistrados = false;

export async function suscribirWebPush(perfil, rolActual = null) {
  if (!perfil?.id) return null;

  // --- MODO NATIVO ANDROID (CAPACITOR + FIREBASE FCM) ---
  if (Capacitor.isNativePlatform()) {
    try {
      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive === 'prompt') {
        permStatus = await PushNotifications.requestPermissions();
      }
      if (permStatus.receive !== 'granted') {
        console.warn('Permiso de notificaciones denegado en Android');
        return null;
      }

      if (!listenersNativosRegistrados) {
        listenersNativosRegistrados = true;

        // Cuando Firebase nos entrega el token FCM real del celular
        await PushNotifications.addListener('registration', async (token) => {
          console.log('✅ Token FCM recibido:', token.value);

          const payload = {
            perfil_id: perfil.id,
            rol: rolActual || perfil.rol || null,
            endpoint: `fcm:${token.value}`,
            subscription: { tipo: 'fcm', token: token.value },
            user_agent: navigator.userAgent,
            actualizado_en: new Date().toISOString()
          };

          const { error } = await supabase
            .from('push_subscriptions')
            .upsert(payload, { onConflict: 'endpoint' });

          if (error) {
            console.warn('No se pudo guardar token FCM en Supabase:', error.message);
          } else {
            console.log('✅ Token FCM guardado en Supabase');
          }
        });

        await PushNotifications.addListener('registrationError', (err) => {
          console.error('Error registrando push en Firebase:', err);
        });

        await PushNotifications.addListener('pushNotificationReceived', (notificacion) => {
          console.log('📩 Notificación recibida en primer plano:', notificacion);
        });

        await PushNotifications.addListener('pushNotificationActionPerformed', (accion) => {
          console.log('👆 Usuario tocó la notificación:', accion);
        });
      }

      await PushNotifications.register();
      return { tipo: 'fcm' };
    } catch (err) {
      console.warn('Error inicializando Push Nativo:', err);
      return null;
    }
  }

  // --- MODO WEB / PWA (Tu código original intacto) ---
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    console.warn('Falta VITE_VAPID_PUBLIC_KEY');
    return null;
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
    });
  }

  const subJson = sub.toJSON();
  const payload = {
    perfil_id: perfil.id,
    rol: rolActual || perfil.rol || null,
    endpoint: sub.endpoint,
    subscription: subJson,
    user_agent: navigator.userAgent,
    actualizado_en: new Date().toISOString()
  };

  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(payload, { onConflict: 'endpoint' });

  if (error) {
    console.warn('No se pudo guardar push_subscription:', error.message);
    return null;
  }

  return subJson;
}