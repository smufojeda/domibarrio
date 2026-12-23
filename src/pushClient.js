// src/pushClient.js
import { supabase } from './supabaseClient'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)))
}

export async function suscribirWebPush(perfil, rolActual = null) {
  if (!perfil?.id) return null
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!vapidPublicKey) {
    console.warn('Falta VITE_VAPID_PUBLIC_KEY')
    return null
  }

  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
    })
  }

  const subJson = sub.toJSON()
  const payload = {
    perfil_id: perfil.id,
    rol: rolActual || perfil.rol || null,
    endpoint: sub.endpoint,
    subscription: subJson,
    user_agent: navigator.userAgent,
    actualizado_en: new Date().toISOString()
  }

  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(payload, { onConflict: 'endpoint' })

  if (error) {
    console.warn('No se pudo guardar push_subscription:', error.message)
    return null
  }

  return subJson
}