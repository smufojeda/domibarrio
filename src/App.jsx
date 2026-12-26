import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import {
  Store, Bike, ShoppingBag, MapPin, Camera, Image as ImageIcon, LogIn, UserPlus,
  CheckCircle, Sparkles, Home, X, Save, Package, KeyRound, Mail,
  ArrowLeft, ArrowRight, Volume2, VolumeX, RefreshCw, ShieldCheck, Navigation, ChevronRight,
  Menu, Lock, Eye, EyeOff, Zap, Clock, Star, Flame, Banknote, Smartphone, HelpCircle, Bell
} from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'
import SimuladorPruebas from './Simuladorpruebas'
import PanelFundador, { BotonCentroFundador } from './components/PanelFundador'
import { pedirPermisoNotificaciones, lanzarNotificacionNativa } from './notificaciones'
import { suscribirWebPush } from './pushClient'
import ModalPlanes from './components/ModalPlanes'
import TutorialPrimeraVez from './components/TutorialPrimeraVez'
import {
  PAISES_LATAM,
  obtenerConfigMoneda,
  formatearMoneda,
  detectarPaisPorDispositivo,
  detectarPaisPorGps
} from './utils/monedasLatam'

const STORAGE_VISTA_KEY = 'domibarrio_vista_activa'
const STORAGE_SONIDO_KEY = 'domibarrio_sonido_activo'
const STORAGE_VOLUMEN_KEY = 'domibarrio_volumen_ui'
const STORAGE_ULTIMO_CORREO_KEY = 'domibarrio_ultimo_correo'

// ============================================================================
// CUENTA DEMO / PRUEBA COMPARTIDA (AISLADA EN GPS Y MONEDA)
// ============================================================================
const DEMO_EMAIL = 'pruebas@gmail.com'
const DEMO_PASS = 'pruebas123'

function esCuentaDemo(email) {
  return String(email || '').trim().toLowerCase() === DEMO_EMAIL
}

// ============================================================================
// OBTENER GPS CON DOBLE INTENTO (ALTA PRECISIÓN -> FALLBACK RED/INTERIORES)
// ============================================================================
function obtenerPosicionConFallback() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return reject(new Error('Tu navegador no soporta GPS.'))
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      (err) => {
        // Si el usuario denegó el permiso (código 1), no insistir en el segundo intento
        if (err && err.code === 1) {
          return reject(err)
        }
        // Reintento automático con precisión de red/Wi-Fi (ideal dentro de casas)
        navigator.geolocation.getCurrentPosition(
          (pos2) => resolve(pos2),
          (err2) => reject(err2),
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
    )
  })
}

function calcularDistanciaMetros(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return null
  }
  const R = 6371000
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function verificarBloqueoDireccionApp(fechaUltimoCambio, fechaCreacionCuenta) {
  if (!fechaUltimoCambio) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: false }
  }

  const ahora = Date.now()
  if (fechaCreacionCuenta) {
    const horasDesdeRegistro = (ahora - new Date(fechaCreacionCuenta).getTime()) / (1000 * 60 * 60)
    if (horasDesdeRegistro >= 0 && horasDesdeRegistro <= 24) {
      return { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: true }
    }
  }

  const ultimo = new Date(fechaUltimoCambio).getTime()
  const ms30Dias = 30 * 24 * 60 * 60 * 1000
  const diferencia = ahora - ultimo

  if (diferencia >= ms30Dias) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: false }
  }

  const diasRestantes = Math.ceil((ms30Dias - diferencia) / (24 * 60 * 60 * 1000))
  const fechaDisponible = new Date(ultimo + ms30Dias).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })

  return { bloqueado: true, diasRestantes, fechaDisponible, enPeriodoGracia: false }
}

// ============================================================================
// MOTOR DE EFECTOS DE SONIDO SINTETIZADOS POTENCIADO (Web Audio API)
// ============================================================================
let sharedAudioCtx = null
let volumenGlobalUI = 0.9

if (typeof window !== 'undefined') {
  try {
    const volGuardado = parseFloat(localStorage.getItem(STORAGE_VOLUMEN_KEY))
    if (Number.isFinite(volGuardado) && volGuardado >= 0 && volGuardado <= 1) {
      volumenGlobalUI = volGuardado
    }
  } catch (e) {}
}

export function setVolumenGlobalUI(valor) {
  const v = Math.max(0, Math.min(1, Number(valor) || 0))
  volumenGlobalUI = v
  try {
    localStorage.setItem(STORAGE_VOLUMEN_KEY, String(v))
  } catch (e) {}
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

export function reproducirEfectoUI(tipo = 'tap', silenciado = false, combo = 1, volumenOverride = null) {
  if (silenciado) return
  const vol = volumenOverride !== null ? volumenOverride : volumenGlobalUI
  if (vol <= 0.01) return

  const boost = Math.max(0.05, Math.min(1.6, vol * 1.45))

  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const ahora = ctx.currentTime

    if (tipo === 'tap') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(680, ahora)
      osc.frequency.exponentialRampToValueAtTime(420, ahora + 0.04)
      gain.gain.setValueAtTime(0.14 * boost, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.045)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.05)
    } else if (tipo === 'alerta_negociacion') {
      const notas = [783.99, 987.77, 1174.66]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.075
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.28 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.24)
      })
    } else if (tipo === 'capi_juego') {
      const escala = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]
      const baseFreq = escala[(Math.max(1, combo) - 1) % escala.length]
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(baseFreq, ahora)
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, ahora + 0.14)
      gain.gain.setValueAtTime(0.28 * boost, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.16)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.17)
    } else if (tipo === 'capi_salto_gigante') {
      const notas = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.065
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.32 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.31)
      })
    } else if (tipo === 'demo_wow') {
      const notas = [587.33, 783.99, 987.77, 1174.66]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.055
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.3 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.26)
      })
    } else if (tipo === 'pop') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, ahora)
      osc.frequency.exponentialRampToValueAtTime(920, ahora + 0.085)
      gain.gain.setValueAtTime(0.22 * boost, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.1)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.105)
    } else if (tipo === 'avanzar') {
      [440, 660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + i * 0.05
        osc.frequency.setValueAtTime(freq, t)
        osc.frequency.exponentialRampToValueAtTime(freq * 1.2, t + 0.11)
        gain.gain.setValueAtTime(0.24 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.14)
      })
    } else if (tipo === 'gps') {
      [740, 1110].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        const t = ahora + idx * 0.08
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.24 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.19)
      })
    } else if (tipo === 'camara') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(980, ahora)
      osc.frequency.exponentialRampToValueAtTime(300, ahora + 0.055)
      gain.gain.setValueAtTime(0.14 * boost, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.06)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.065)
    } else if (tipo === 'exito') {
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.085
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.26 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.25)
      })
    } else if (tipo === 'error') {
      [320, 220].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sawtooth'
        const t = ahora + idx * 0.09
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.13 * boost, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.19)
      })
    } else if (tipo === 'cinematica') {
      const notas = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const inicio = ahora + idx * 0.085
        osc.frequency.setValueAtTime(freq, inicio)
        gain.gain.setValueAtTime(0.32 * boost, inicio)
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.42)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(inicio)
        osc.stop(inicio + 0.43)
      })
    }
  } catch (e) {}
}

// ============================================================================
// ILUSTRACIÓN SVG DE ALTA CALIDAD DE CAPIBARRIO (CON REACCIONES EN VIVO)
// ============================================================================
function IlustracionCapiBarrio({
  size = 64,
  gesto = 'normal',
  uid = 'capi'
}) {
  const ojosCerrados = gesto === 'salto' || gesto === 'fiesta'
  const guinando = gesto === 'guino' || gesto === 'usuario'
  const ojosEstrella = gesto === 'giro' || gesto === 'tienda' || gesto === 'turbo'
  const ojosGrandesSorpresa = gesto === 'clave_visible' || gesto === 'correo'
  const preocupado = gesto === 'error'
  const tapandoOjos = gesto === 'clave_oculta'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`${uid}_pelaje`} cx="40%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#e89c48" />
          <stop offset="55%" stopColor="#b86827" />
          <stop offset="100%" stopColor="#7a3e11" />
        </radialGradient>
        <radialGradient id={`${uid}_hocico`} cx="45%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#f6c47e" />
          <stop offset="70%" stopColor="#cf8238" />
          <stop offset="100%" stopColor="#99531b" />
        </radialGradient>
        <linearGradient id={`${uid}_gorra`} x1="18" y1="10" x2="82" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff7847" />
          <stop offset="50%" stopColor="#ff441f" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
        <linearGradient id={`${uid}_visera`} x1="16" y1="29" x2="84" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id={`${uid}_chaleco`} x1="25" y1="68" x2="75" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff5722" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>

      <ellipse cx="50" cy="92" rx="28" ry="5.5" fill="rgba(124, 45, 18, 0.24)" />

      {(gesto === 'fiesta' || gesto === 'salto' || gesto === 'giro' || gesto === 'turbo' || gesto === 'tienda') && (
        <g>
          <path d="M10 18L12 12L14 18L20 20L14 22L12 28L10 22L4 20Z" fill="#facc15" />
          <path d="M86 14L87.5 9L89 14L94 15.5L89 17L87.5 22L86 17L81 15.5Z" fill="#ff441f" />
          <circle cx="14" cy="64" r="3" fill="#4ade80" />
          <circle cx="88" cy="62" r="3.2" fill="#38bdf8" />
        </g>
      )}

      <path
        d="M26 75C26 67 36 64 50 64C64 64 74 67 74 75L78 88H22L26 75Z"
        fill={`url(#${uid}_chaleco)`}
        stroke="#451a03"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M35 67V87M65 67V87" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M41 72L50 81L59 72" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      <g style={{ transformOrigin: '24px 34px', animation: 'capiOrejaIzq 3.2s ease-in-out infinite' }}>
        <ellipse cx="23" cy="34" rx="7.5" ry="10" transform="rotate(-24 23 34)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.5" />
        <ellipse cx="23.8" cy="34.5" rx="3.8" ry="5.5" transform="rotate(-24 23.8 34.5)" fill="#592b0c" />
      </g>
      <g style={{ transformOrigin: '76px 34px', animation: 'capiOrejaDer 3.2s ease-in-out infinite' }}>
        <ellipse cx="77" cy="34" rx="7.5" ry="10" transform="rotate(24 77 34)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.5" />
        <ellipse cx="76.2" cy="34.5" rx="3.8" ry="5.5" transform="rotate(24 76.2 34.5)" fill="#592b0c" />
      </g>

      <rect x="18" y="25" width="64" height="52" rx="26" fill={`url(#${uid}_pelaje)`} stroke="#451a03" strokeWidth="2.8" />

      <path d="M21 47L16.5 49.5L21.5 52.5L17 55.5L22.5 57.5" stroke="#5c2c0c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M79 47L83.5 49.5L78.5 52.5L83 55.5L77.5 57.5" stroke="#5c2c0c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

      <path
        d={preocupado ? 'M32 39C34 36.5 37 36 39 37.5' : ojosGrandesSorpresa ? 'M32 35C35 33 38 33 40 35' : 'M33 37C35 35.2 38 35.2 40 37'}
        stroke="#451a03"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d={preocupado ? 'M68 39C66 36.5 63 36 61 37.5' : ojosGrandesSorpresa ? 'M68 35C65 33 62 33 60 35' : 'M67 37C65 35.2 62 35.2 60 37'}
        stroke="#451a03"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      <path d="M22 30C22 16.5 34 11 50 11C66 11 78 16.5 78 30H22Z" fill={`url(#${uid}_gorra)`} stroke="#451a03" strokeWidth="2.6" />
      <path d="M38 13C36.8 18.5 36.2 24 36.2 30M62 13C63.2 18.5 63.8 24 63.8 30" stroke="#9a3412" strokeWidth="1.6" />
      <circle cx="50" cy="20.5" r="5.6" fill="#ffffff" stroke="#7c2d12" strokeWidth="1.6" />
      <path d="M50.8 16.8L47.8 20.8H50.3L49.2 24.2L52.4 20.1H49.9L50.8 16.8Z" fill="#ff441f" />
      <path d="M18 29.5H82L76.5 35.2H23.5L18 29.5Z" fill={`url(#${uid}_visera)`} stroke="#451a03" strokeWidth="2.2" strokeLinejoin="round" />

      {ojosCerrados ? (
        <g>
          <path d="M31 46.5C33.5 43 38.5 43 41 46.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M59 46.5C61.5 43 66.5 43 69 46.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      ) : ojosEstrella ? (
        <g>
          <path d="M36 41L37.4 44.2L41 44.6L38.2 47L39 50.5L36 48.6L33 50.5L33.8 47L31 44.6L34.6 44.2Z" fill="#facc15" stroke="#451a03" strokeWidth="1.3" />
          <path d="M64 41L65.4 44.2L69 44.6L66.2 47L67 50.5L64 48.6L61 50.5L61.8 47L59 44.6L62.6 44.2Z" fill="#facc15" stroke="#451a03" strokeWidth="1.3" />
        </g>
      ) : (
        <g>
          <ellipse cx="36" cy="46" rx={ojosGrandesSorpresa ? '5.1' : '4.2'} ry={ojosGrandesSorpresa ? '5.5' : '4.7'} fill="#0f172a" />
          <circle cx="37.4" cy="44.3" r="1.7" fill="#ffffff" />
          <circle cx="34.9" cy="47.3" r="0.8" fill="#ffffff" opacity="0.85" />

          {guinando ? (
            <path d="M59 46.2C61.5 43.2 66.5 43.2 69 46.2" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          ) : (
            <>
              <ellipse cx="64" cy="46" rx={ojosGrandesSorpresa ? '5.1' : '4.2'} ry={ojosGrandesSorpresa ? '5.5' : '4.7'} fill="#0f172a" />
              <circle cx="65.4" cy="44.3" r="1.7" fill="#ffffff" />
              <circle cx="62.9" cy="47.3" r="0.8" fill="#ffffff" opacity="0.85" />
            </>
          )}
        </g>
      )}

      <ellipse cx="27.5" cy="53" rx="4.5" ry="2.4" fill="#fb7185" opacity="0.65" />
      <ellipse cx="72.5" cy="53" rx="4.5" ry="2.4" fill="#fb7185" opacity="0.65" />

      <ellipse cx="50" cy="59.5" rx="16" ry="11.2" fill={`url(#${uid}_hocico)`} stroke="#451a03" strokeWidth="2.3" />
      <ellipse cx="44" cy="55.3" rx="2.3" ry="1.6" transform="rotate(-15 44 55.3)" fill="#3b1604" />
      <ellipse cx="56" cy="55.3" rx="2.3" ry="1.6" transform="rotate(15 56 55.3)" fill="#3b1604" />
      <path d="M50 58.8V63.2" stroke="#451a03" strokeWidth="2.1" strokeLinecap="round" />

      {gesto === 'fiesta' || gesto === 'salto' || gesto === 'turbo' ? (
        <path d="M42.5 63.2C44.5 68.5 55.5 68.5 57.5 63.2Z" fill="#e11d48" stroke="#451a03" strokeWidth="1.9" strokeLinejoin="round" />
      ) : ojosGrandesSorpresa ? (
        <ellipse cx="50" cy="65.2" rx="3.4" ry="3.8" fill="#e11d48" stroke="#451a03" strokeWidth="1.8" />
      ) : preocupado ? (
        <path d="M43.5 66C46 63.3 54 63.3 56.5 66" stroke="#451a03" strokeWidth="2.3" strokeLinecap="round" />
      ) : (
        <path d="M43 63.5C45.8 66.8 54.2 66.8 57 63.5" stroke="#451a03" strokeWidth="2.3" strokeLinecap="round" />
      )}

      {(gesto === 'salto' || gesto === 'fiesta' || gesto === 'usuario' || gesto === 'turbo') && (
        <g>
          <ellipse cx="16" cy="68" rx="6.5" ry="8" transform="rotate(-28 16 68)" fill="#b86827" stroke="#451a03" strokeWidth="2.3" />
          <ellipse cx="84" cy="68" rx="6.5" ry="8" transform="rotate(28 84 68)" fill="#b86827" stroke="#451a03" strokeWidth="2.3" />
        </g>
      )}

      {gesto === 'correo' && (
        <g transform="translate(66, 62)">
          <rect x="0" y="0" width="24" height="17" rx="4" fill="#ffffff" stroke="#ff441f" strokeWidth="2.2" />
          <path d="M2 2L12 10L22 2" stroke="#ff441f" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {gesto === 'direccion' && (
        <g transform="translate(68, 56)">
          <path d="M11 0C5.5 0 1 4.5 1 10C1 17.5 11 26 11 26C11 26 21 17.5 21 10C21 4.5 16.5 0 11 0Z" fill="#16a34a" stroke="#ffffff" strokeWidth="2" />
          <circle cx="11" cy="10" r="3.5" fill="#ffffff" />
        </g>
      )}

      {tapandoOjos && (
        <g>
          <rect x="25" y="38" width="20" height="15" rx="7.5" fill="#b86827" stroke="#451a03" strokeWidth="2.4" />
          <path d="M31 38V43M38 38V43" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="55" y="38" width="20" height="15" rx="7.5" fill="#b86827" stroke="#451a03" strokeWidth="2.4" />
          <path d="M62 38V43M69 38V43" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

function CapiSaltoPantallaCompleta({ evento, onCerrar }) {
  if (!evento) return null

  return (
    <div onClick={onCerrar} style={stCapiGigante.overlay}>
      <div style={stCapiGigante.rayosFondo} />
      <div style={stCapiGigante.contenido}>
        <div style={stCapiGigante.badgeTop}>
          <Sparkles size={16} color="#ff441f" />
          <span>{evento.etiqueta || '¡CAPIBARRIO AL RESCATE!'}</span>
        </div>
        <div style={stCapiGigante.capiHeroWrapper}>
          <IlustracionCapiBarrio size={196} gesto="fiesta" uid="capiGigante" />
        </div>
        <h2 style={stCapiGigante.titulo}>{evento.titulo}</h2>
        <p style={stCapiGigante.subtitulo}>{evento.subtitulo}</p>
      </div>
    </div>
  )
}

const stCapiGigante = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 2500,
    background: 'radial-gradient(circle at center, rgba(255, 107, 53, 0.96) 0%, rgba(220, 38, 38, 0.97) 55%, rgba(15, 23, 42, 0.98) 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    cursor: 'pointer',
    backdropFilter: 'blur(8px)',
    animation: 'fadeOverlayRapido 0.25s ease forwards'
  },
  rayosFondo: {
    position: 'absolute',
    width: '360px',
    height: '360px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(254, 240, 138, 0.48) 0%, transparent 70%)',
    animation: 'pulsarRadar 1.1s ease-in-out infinite',
    pointerEvents: 'none'
  },
  contenido: {
    position: 'relative',
    zIndex: 2,
    textAlign: 'center',
    maxWidth: '390px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center'
  },
  badgeTop: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#ffffff',
    color: '#ff441f',
    fontSize: '13px',
    fontWeight: '900',
    padding: '8px 16px',
    borderRadius: '999px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
    marginBottom: '14px'
  },
  capiHeroWrapper: {
    animation: 'capiSaltoGiganteAnim 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
    filter: 'drop-shadow(0 20px 30px rgba(0, 0, 0, 0.38))'
  },
  titulo: {
    margin: '14px 0 6px',
    fontSize: '30px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '-0.6px',
    textShadow: '0 4px 16px rgba(0,0,0,0.35)'
  },
  subtitulo: {
    margin: 0,
    fontSize: '16px',
    fontWeight: '700',
    color: '#fef08a'
  }
}

// ============================================================================
// SELECTOR DE MÉTODOS DE COBRO (REPARTIDOR Y TIENDA, MULTIPAÍS LATAM)
// ============================================================================
function SelectorMetodosCobroDomi({
  paisCodigo = 'CO',
  aceptaEfectivo,
  setAceptaEfectivo,
  usaNequi,
  setUsaNequi,
  nequiNumero,
  setNequiNumero,
  usaDaviplata,
  setUsaDaviplata,
  daviplataNumero,
  setDaviplataNumero,
  sonidoActivo = true,
  esTienda = false,
  recibeDomiEnCuenta = false,
  setRecibeDomiEnCuenta = null
}) {
  const cfgMoneda = obtenerConfigMoneda(paisCodigo)
  const esColombia = cfgMoneda.paisCodigo === 'CO'

  return (
    <div style={styles.cobroDomiBox}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <label style={styles.label}>
          <Banknote size={17} color="#16a34a" /> {esTienda ? '¿Cómo te pueden pagar en tu tienda?' : '¿Cómo te pueden pagar el domicilio?'}
        </label>
        <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748b' }}>
          {cfgMoneda.bandera} {cfgMoneda.moneda}
        </span>
      </div>

      {!esTienda && (
        <div style={{
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#1e40af',
          padding: '9px 11px',
          borderRadius: '12px',
          fontSize: '12px',
          fontWeight: '700',
          lineHeight: '1.35'
        }}>
          💡 Agregar tus métodos digitales (<strong>{cfgMoneda.billetera1.label.replace(/^[^\w]+/, '')}</strong> / <strong>{cfgMoneda.billetera2.label.replace(/^[^\w]+/, '')}</strong>) te ayudará a que las tiendas te escojan más rápido.
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          reproducirEfectoUI('pop', !sonidoActivo)
          setAceptaEfectivo((prev) => !prev)
        }}
        style={aceptaEfectivo ? styles.metodoChipActiveGreen : styles.metodoChip}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Banknote size={18} color={aceptaEfectivo ? '#15803d' : '#64748b'} />
          <span>Efectivo contra entrega ({cfgMoneda.moneda})</span>
        </div>
        <span style={aceptaEfectivo ? styles.badgeOn : styles.badgeOff}>
          {aceptaEfectivo ? 'Activo' : 'Activar'}
        </span>
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <button
          type="button"
          onClick={() => {
            reproducirEfectoUI('pop', !sonidoActivo)
            setUsaNequi((prev) => !prev)
          }}
          style={usaNequi ? styles.metodoChipActivePurple : styles.metodoChip}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Smartphone size={18} color={usaNequi ? '#7e22ce' : '#64748b'} />
            <span>{cfgMoneda.billetera1.label}</span>
          </div>
          <span style={usaNequi ? styles.badgeOnPurple : styles.badgeOff}>
            {usaNequi ? 'Activo' : 'Activar'}
          </span>
        </button>

        {usaNequi && (
          <input
            type={esColombia ? 'tel' : 'text'}
            inputMode={esColombia ? 'numeric' : 'text'}
            maxLength={esColombia ? 10 : 40}
            placeholder={
              esColombia
                ? `Número Nequi ${esTienda ? 'de tu tienda' : 'del repartidor'} (Ej: 3001234567)`
                : `Tu cuenta / teléfono / alias para ${cfgMoneda.billetera1.label.replace(/^[^\w]+/, '')}`
            }
            value={nequiNumero}
            onChange={(e) =>
              setNequiNumero(
                esColombia
                  ? e.target.value.replace(/\D/g, '').slice(0, 10)
                  : e.target.value.slice(0, 40)
              )
            }
            style={{ ...styles.input, borderColor: '#d8b4fe', backgroundColor: '#faf5ff' }}
          />
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <button
          type="button"
          onClick={() => {
            reproducirEfectoUI('pop', !sonidoActivo)
            setUsaDaviplata((prev) => !prev)
          }}
          style={usaDaviplata ? styles.metodoChipActiveRed : styles.metodoChip}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Smartphone size={18} color={usaDaviplata ? '#dc2626' : '#64748b'} />
            <span>{cfgMoneda.billetera2.label}</span>
          </div>
          <span style={usaDaviplata ? styles.badgeOnRed : styles.badgeOff}>
            {usaDaviplata ? 'Activo' : 'Activar'}
          </span>
        </button>

        {usaDaviplata && (
          <input
            type={esColombia ? 'tel' : 'text'}
            inputMode={esColombia ? 'numeric' : 'text'}
            maxLength={esColombia ? 10 : 40}
            placeholder={
              esColombia
                ? `Número Daviplata ${esTienda ? 'de tu tienda' : 'del repartidor'} (Ej: 3101234567)`
                : `Tu cuenta / alias para ${cfgMoneda.billetera2.label.replace(/^[^\w]+/, '')}`
            }
            value={daviplataNumero}
            onChange={(e) =>
              setDaviplataNumero(
                esColombia
                  ? e.target.value.replace(/\D/g, '').slice(0, 10)
                  : e.target.value.slice(0, 40)
              )
            }
            style={{ ...styles.input, borderColor: '#fecaca', backgroundColor: '#fef2f2' }}
          />
        )}
      </div>

      {esTienda && (usaNequi || usaDaviplata) && setRecibeDomiEnCuenta && (
        <button
          type="button"
          onClick={() => {
            reproducirEfectoUI('pop', !sonidoActivo)
            setRecibeDomiEnCuenta((prev) => !prev)
          }}
          style={recibeDomiEnCuenta ? styles.metodoChipActiveGreen : styles.metodoChip}
        >
          <div style={{ textAlign: 'left', fontSize: '12.5px', lineHeight: '1.3' }}>
            <strong>Recibir también el dinero del domicilio en mi cuenta</strong>
            <div style={{ fontWeight: '600', opacity: 0.85 }}>
              El cliente te transfiere Productos + Domicilio y luego tú le pagas el envío al repartidor.
            </div>
          </div>
          <span style={recibeDomiEnCuenta ? styles.badgeOn : styles.badgeOff}>
            {recibeDomiEnCuenta ? 'Sí' : 'No'}
          </span>
        </button>
      )}
    </div>
  )
}

function SelectorFotoFachada({ etiqueta, archivo, urlActual = '', onSeleccionar, sonidoActivo = true }) {
  const inputCamaraRef = useRef(null)
  const inputGaleriaRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (!archivo) {
      setPreviewUrl('')
      return
    }
    const objUrl = URL.createObjectURL(archivo)
    setPreviewUrl(objUrl)
    return () => URL.revokeObjectURL(objUrl)
  }, [archivo])

  const imagenMostrar = previewUrl || urlActual

  const manejarArchivo = (e) => {
    const file = e.target.files?.[0] || null
    if (file) {
      reproducirEfectoUI('camara', !sonidoActivo)
      onSeleccionar(file)
    }
    e.target.value = ''
  }

  return (
    <div style={styles.fileBox}>
      <label style={styles.label}>
        <Camera size={17} color="#ff441f" /> {etiqueta}
      </label>

      <input
        ref={inputCamaraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={manejarArchivo}
        style={{ display: 'none' }}
      />
      <input
        ref={inputGaleriaRef}
        type="file"
        accept="image/*"
        onChange={manejarArchivo}
        style={{ display: 'none' }}
      />

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => inputCamaraRef.current?.click()}
          style={styles.btnFotoCamara}
        >
          <Camera size={17} /> Tomar foto
        </button>
        <button
          type="button"
          onClick={() => inputGaleriaRef.current?.click()}
          style={styles.btnFotoGaleria}
        >
          <ImageIcon size={17} /> Galería
        </button>
      </div>

      {imagenMostrar && (
        <div style={{ position: 'relative', marginTop: '4px' }}>
          <img
            src={imagenMostrar}
            alt="Vista previa fachada"
            style={{
              width: '100%',
              height: '130px',
              objectFit: 'cover',
              borderRadius: '18px',
              border: '2px solid #fed7aa',
              display: 'block'
            }}
          />
          {archivo && (
            <button
              type="button"
              onClick={() => {
                reproducirEfectoUI('pop', !sonidoActivo)
                onSeleccionar(null)
              }}
              title="Quitar foto seleccionada"
              style={styles.btnQuitarFoto}
            >
              <X size={14} /> Quitar
            </button>
          )}
        </div>
      )}
    </div>
  )
}

const BANCO_CONSEJOS_AUTH = {
  login: [
    '👋 ¡Hola! Escribe tu correo o clave y mira cómo reacciono en vivo.',
    '⚡ Al iniciar sesión sincronizamos tu GPS en tiempo real sin alterar la dirección de tu casa.',
    '🔄 Dentro de la app puedes alternar arriba entre Pedir, Repartir o manejar tu Tienda.'
  ],
  paso1_cliente: [
    '🛒 Como Vecino exploras tiendas a menos de 2 km, armas tu carrito y recibes en minutos.',
    '🏠 Crea tu perfil estando en tu casa para que tu dirección y GPS queden exactos.',
    '⚡ Registro súper rápido: solo tu nombre, correo, clave y dirección.'
  ],
  paso1_repartidor: [
    '🛵 Como Repartidor recibes alertas sonoras en vivo de pedidos listos para recoger cerca de ti.',
    '🏠 Crea tu perfil estando en tu casa para ubicarte en tu sector.',
    '📍 Tu GPS en tiempo real te da prioridad en las tiendas más cercanas a tu ubicación.'
  ],
  paso1_tendero: [
    '🏪 Crea el perfil estando en tu tienda para que tus vecinos encuentren tu local en el mapa.',
    '📦 Publica tu catálogo con fotos y precios en segundos; los vecinos de 2 km te verán al instante.',
    '🤝 Coordina entregas con repartidores aliados de confianza en el chat de cada pedido.'
  ],
  paso2_cliente: [
    '🏠 Recuerda crear tu perfil estando en tu casa para que el GPS marque tu puerta exacta.',
    '📍 Tu GPS detecta tu país, moneda local y fija tu punto de entrega.'
  ],
  paso2: [
    '📍 Capturamos tu ubicación GPS exacta para detectar tu país, moneda local y fijar tu punto en el mapa.',
    '📷 Puedes tomar una foto instantánea de tu fachada o elegir una de tu galería.',
    '🛡️ Una sola cuenta te da acceso a los 3 modos de DomiBarrio.'
  ],
  recuperacion: [
    '🔐 Crea una clave nueva de al menos 6 caracteres combinando letras y números.',
    '✅ Apenas la guardes quedarás conectado automáticamente a tu panel de DomiBarrio.'
  ]
}

const FRASES_JUEGO_CAPI = [
  '🎉 ¡Wiii! ¡Listo para rodar por todo el barrio!',
  '🥖 ¡Mmm, huele a pan recién horneado a 2 cuadras!',
  '🛵 ¡Brum, brum! ¡Domicilio express en camino!',
  '⭐ ¡Combo barrio! Tócame 5 veces para mi súper salto.'
]

function MascotaAuth({ contexto, sonidoActivo, estadoCapi = 'normal', reaccionCampo = null, onSuperSaltoCapi }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [gestoJuego, setGestoJuego] = useState(null)
  const [comboToques, setComboToques] = useState(0)
  const [fraseTemporal, setFraseTemporal] = useState('')
  const [particulasCapi, setParticulasCapi] = useState([])
  const timerResetComboRef = useRef(null)

  const listaTips = BANCO_CONSEJOS_AUTH[contexto] || BANCO_CONSEJOS_AUTH.login

  useEffect(() => {
    setIndiceTip(0)
  }, [contexto])

  useEffect(() => {
    if (estadoCapi === 'clave_oculta' || estadoCapi === 'error' || reaccionCampo) {
      setMinimizado(false)
    }
  }, [estadoCapi, reaccionCampo])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % listaTips.length)
    }, 11000)
    return () => clearInterval(timer)
  }, [listaTips.length])

  const interactuarConCapi = () => {
    const nuevoCombo = comboToques + 1
    setComboToques(nuevoCombo)
    setMinimizado(false)

    clearTimeout(timerResetComboRef.current)
    timerResetComboRef.current = setTimeout(() => {
      setComboToques(0)
      setFraseTemporal('')
      setGestoJuego(null)
    }, 3200)

    const gestosCiclo = ['salto', 'guino', 'giro', 'fiesta']
    const gestoElegido = gestosCiclo[(nuevoCombo - 1) % gestosCiclo.length]
    setGestoJuego(gestoElegido)
    setFraseTemporal(FRASES_JUEGO_CAPI[(nuevoCombo - 1) % FRASES_JUEGO_CAPI.length])
    setIndiceTip((prev) => (prev + 1) % listaTips.length)

    const emojis = ['✨', '🛵', '🥖', '⭐', '🧡', '🛒']
    const nuevasParticulas = Array.from({ length: 4 }).map((_, i) => ({
      id: `${Date.now()}_${i}`,
      emoji: emojis[(nuevoCombo + i) % emojis.length],
      left: `${12 + i * 20}%`,
      delay: `${i * 0.05}s`
    }))
    setParticulasCapi(nuevasParticulas)
    setTimeout(() => setParticulasCapi([]), 850)

    if (nuevoCombo % 5 === 0) {
      reproducirEfectoUI('capi_salto_gigante', !sonidoActivo)
      onSuperSaltoCapi?.()
    } else {
      reproducirEfectoUI('capi_juego', !sonidoActivo, nuevoCombo)
    }
  }

  const gestoActual =
    estadoCapi === 'clave_oculta'
      ? 'clave_oculta'
      : estadoCapi === 'clave_visible'
        ? 'clave_visible'
        : estadoCapi === 'error'
          ? 'error'
          : reaccionCampo?.gesto || gestoJuego || 'normal'

  const textoDinamico =
    estadoCapi === 'clave_oculta'
      ? '🙈 ¡Tranquilo, me tapo los ojos para no ver tu contraseña!'
      : estadoCapi === 'clave_visible'
        ? '👀 Clave visible: revisa que no haya nadie mirando tu pantalla.'
        : estadoCapi === 'error'
          ? '🔑 Revisa tus datos o toca "¿Olvidaste tu clave?" para recuperar tu acceso.'
          : reaccionCampo?.texto || fraseTemporal || listaTips[indiceTip]

  const tituloDinamico =
    estadoCapi === 'clave_oculta'
      ? 'Modo privacidad'
      : estadoCapi === 'error'
        ? 'Ayuda rápida'
        : reaccionCampo?.titulo
          ? reaccionCampo.titulo
          : comboToques > 1
            ? `¡Combo Capi x${comboToques}!`
            : 'Toca a CapiBarrio'

  const animacionAvatar =
    gestoActual === 'salto' || reaccionCampo?.anim === 'salto'
      ? 'capiMiniSalto 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)'
      : gestoActual === 'giro' || reaccionCampo?.anim === 'giro'
        ? 'capiMiniGiro 0.6s ease'
        : gestoActual === 'fiesta' || reaccionCampo?.anim === 'baile'
          ? 'capiMiniBaile 0.55s ease'
          : 'capiRespirar 3s ease-in-out infinite'

  return (
    <div style={{
      ...stMascotaAuth.wrap,
      borderColor: estadoCapi === 'error' ? '#fecaca' : comboToques > 0 || reaccionCampo ? '#ff6b35' : '#ffd6cc',
      background: estadoCapi === 'error'
        ? '#fef2f2'
        : 'linear-gradient(135deg, #fff7f5 0%, #ffedd5 100%)'
    }}>
      {particulasCapi.map((p) => (
        <span
          key={p.id}
          style={{
            position: 'absolute',
            left: p.left,
            top: '8px',
            fontSize: '15px',
            pointerEvents: 'none',
            zIndex: 10,
            animation: `particulaFlotar 0.8s ease-out ${p.delay} forwards`
          }}
        >
          {p.emoji}
        </span>
      ))}

      <button
        type="button"
        onClick={interactuarConCapi}
        title="¡Tócame para hacer trucos y saltar!"
        style={{
          ...stMascotaAuth.avatarBtn,
          animation: animacionAvatar
        }}
      >
        <IlustracionCapiBarrio size={56} gesto={gestoActual} uid="capiMini" />
        <span style={stMascotaAuth.nombreTag}>
          {comboToques > 1 ? `x${comboToques} 🔥` : 'Capi'}
        </span>
      </button>

      {!minimizado ? (
        <div style={stMascotaAuth.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascotaAuth.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: estadoCapi === 'error' ? '#dc2626' : '#ff441f' }}>
                <Sparkles size={12} color={estadoCapi === 'error' ? '#dc2626' : '#ff441f'} /> {tituloDinamico}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <button
                  type="button"
                  onClick={interactuarConCapi}
                  style={stMascotaAuth.nextTipBtn}
                  title="Jugar / Siguiente consejo"
                >
                  {indiceTip + 1}/{listaTips.length} <ChevronRight size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reproducirEfectoUI('tap', !sonidoActivo)
                    setMinimizado(true)
                  }}
                  style={stMascotaAuth.minBtn}
                  title="Minimizar guía"
                >
                  —
                </button>
              </div>
            </div>
            <p style={stMascotaAuth.bubbleText}>{textoDinamico}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={interactuarConCapi} style={stMascotaAuth.pillExpand}>
          💬 Toca para despertar a CapiBarrio ({indiceTip + 1}/{listaTips.length})
        </button>
      )}
    </div>
  )
}

const stMascotaAuth = {
  wrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '12px',
    padding: '10px 12px',
    borderRadius: '24px',
    border: '2px solid #ffd6cc',
    boxShadow: '0 6px 18px rgba(255, 68, 31, 0.1)',
    transition: 'all 0.2s ease',
    overflow: 'visible'
  },
  avatarBtn: {
    position: 'relative',
    width: '62px',
    height: '62px',
    borderRadius: '22px',
    border: '2.5px solid #ff441f',
    background: 'radial-gradient(circle at 30% 25%, #ffffff 0%, #fed7aa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0,
    boxShadow: '0 8px 18px rgba(255, 68, 31, 0.28)'
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-7px',
    backgroundColor: '#111827',
    color: '#fde047',
    fontSize: '10px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px',
    letterSpacing: '0.3px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    padding: '9px 12px',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '11.5px',
    fontWeight: '900',
    color: '#ff441f',
    marginBottom: '3px',
    gap: '6px'
  },
  bubbleText: {
    margin: 0,
    fontSize: '12.5px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.38'
  },
  nextTipBtn: {
    border: 'none',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    borderRadius: '999px',
    padding: '3px 8px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1px'
  },
  minBtn: {
    border: 'none',
    backgroundColor: '#f1f5f9',
    color: '#64748b',
    borderRadius: '999px',
    width: '22px',
    height: '22px',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    lineHeight: '1',
    padding: 0
  },
  pillExpand: {
    border: '2px dashed #ff8c75',
    backgroundColor: '#ffffff',
    color: '#ff441f',
    borderRadius: '18px',
    padding: '10px 14px',
    fontSize: '13px',
    fontWeight: '800',
    cursor: 'pointer',
    flex: 1,
    textAlign: 'left'
  }
}

const ESTILOS_ANIMACION_BARRIO = `
html, body {
  overflow-x: hidden;
  max-width: 100%;
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif;
  -webkit-text-size-adjust: 100%;
}
button, a, [role="button"] {
  transition: transform 0.14s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease, background-color 0.18s ease;
  touch-action: manipulation;
}
button:hover:not(:disabled) {
  transform: translateY(-1px);
}
button:active:not(:disabled), a:active, [role="button"]:active {
  transform: scale(0.95) translateY(1px);
}
input:focus, select:focus {
  border-color: #ff441f !important;
  background-color: #ffffff !important;
  box-shadow: 0 0 0 4px rgba(255, 68, 31, 0.16) !important;
}

.db-volume-slider {
  -webkit-appearance: none;
  appearance: none;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.32);
  outline: none;
  cursor: pointer;
}
.db-volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fef08a;
  border: 2px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
  cursor: pointer;
}
.db-volume-slider::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fef08a;
  border: 2px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
  cursor: pointer;
}

@media (max-width: 520px) {
  .db-nav-container {
    flex-wrap: wrap;
    row-gap: 8px;
  }
  .db-nav-actions {
    width: 100%;
    justify-content: space-between !important;
  }
  .db-switcher-pill {
    flex: 1 !important;
    max-width: 100% !important;
  }
  .db-switcher-pill button {
    flex: 1;
    padding: 9px 8px !important;
    font-size: 13px !important;
  }
  .db-sheet-card {
    padding: 16px 16px 28px !important;
  }
  .db-main-content {
    padding-top: 112px !important;
  }
}

@keyframes subirBurbuja {
  0% { transform: translateY(110vh) scale(0.75) rotate(0deg); opacity: 0; }
  15% { opacity: 0.48; }
  85% { opacity: 0.38; }
  100% { transform: translateY(-20vh) scale(1.2) rotate(22deg); opacity: 0; }
}
@keyframes flotarCaja {
  0%, 100% { transform: translateY(0px) rotate(-6deg); }
  50% { transform: translateY(-12px) rotate(6deg); }
}
@keyframes rodarRepartidor {
  0% { left: 2%; transform: translateY(0px); }
  25% { transform: translateY(-4px) rotate(-3deg); }
  50% { left: 74%; transform: translateY(0px) rotate(2deg); }
  75% { transform: translateY(-4px) rotate(-2deg); }
  100% { left: 2%; transform: translateY(0px); }
}
@keyframes pulsarRadar {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.4); opacity: 0.6; }
}
@keyframes reboteFlecha {
  0%, 100% { transform: translateX(0px); }
  50% { transform: translateX(6px); }
}
@keyframes reboteFlechaIzq {
  0%, 100% { transform: translateX(0px) scale(1); }
  50% { transform: translateX(7px) scale(1.12); }
}
@keyframes reboteFlechaDer {
  0%, 100% { transform: translateX(0px) scale(1); }
  50% { transform: translateX(-7px) scale(1.12); }
}
@keyframes pulsoEtiquetaDemo {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}
@keyframes entrarPaso {
  0% { opacity: 0; transform: translateY(14px) scale(0.98); }
  100% { opacity: 1; transform: translateY(0px) scale(1); }
}
@keyframes brilloBoton {
  0% { left: -80%; }
  100% { left: 135%; }
}
@keyframes rainbowBotonDemo {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}
@keyframes rainbowGlowDemo {
  0%, 100% { box-shadow: 0 8px 26px rgba(255, 0, 128, 0.55), 0 0 18px rgba(255, 196, 0, 0.45); transform: scale(1); }
  50% { box-shadow: 0 10px 30px rgba(0, 212, 255, 0.58), 0 0 20px rgba(123, 44, 255, 0.45); transform: scale(1.018); }
}
@keyframes cinematicaMoto {
  0% { left: -12%; transform: scale(0.9) rotate(-3deg); }
  65% { left: 74%; transform: scale(1.06) rotate(2deg); }
  82% { left: 71%; transform: scale(1) rotate(0deg); }
  100% { left: 73%; transform: scale(1) rotate(0deg); }
}
@keyframes cinematicaProgreso {
  0% { width: 0%; }
  100% { width: 100%; }
}
@keyframes cinematicaPop {
  0% { opacity: 0; transform: scale(0.78) translateY(14px); }
  70% { opacity: 1; transform: scale(1.03) translateY(-2px); }
  100% { opacity: 1; transform: scale(1) translateY(0px); }
}
@keyframes capiRespirar {
  0%, 100% { transform: translateY(0px) scale(1); }
  50% { transform: translateY(-4px) scale(1.04); }
}
@keyframes capiMiniSalto {
  0% { transform: translateY(0px) scale(1); }
  40% { transform: translateY(-18px) scale(1.18) rotate(-6deg); }
  70% { transform: translateY(2px) scale(0.95) rotate(3deg); }
  100% { transform: translateY(0px) scale(1) rotate(0deg); }
}
@keyframes capiMiniGiro {
  0% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(190deg) scale(1.2); }
  100% { transform: rotate(360deg) scale(1); }
}
@keyframes capiMiniBaile {
  0%, 100% { transform: rotate(0deg) scale(1); }
  25% { transform: rotate(-12deg) scale(1.12); }
  50% { transform: rotate(12deg) scale(1.12); }
  75% { transform: rotate(-8deg) scale(1.06); }
}
@keyframes capiOrejaIzq {
  0%, 88%, 100% { transform: rotate(0deg); }
  92% { transform: rotate(-14deg); }
  96% { transform: rotate(6deg); }
}
@keyframes capiOrejaDer {
  0%, 88%, 100% { transform: rotate(0deg); }
  92% { transform: rotate(14deg); }
  96% { transform: rotate(-6deg); }
}
@keyframes particulaFlotar {
  0% { opacity: 1; transform: translateY(0px) scale(0.7); }
  100% { opacity: 0; transform: translateY(-38px) scale(1.4); }
}
@keyframes capiSaltoGiganteAnim {
  0% { opacity: 0; transform: translateY(140px) scale(0.35) rotate(-14deg); }
  45% { opacity: 1; transform: translateY(-28px) scale(1.15) rotate(6deg); }
  70% { transform: translateY(8px) scale(0.96) rotate(-3deg); }
  100% { opacity: 1; transform: translateY(0px) scale(1) rotate(0deg); }
}
@keyframes fadeOverlayRapido {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes ondaToquePantalla {
  0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-50%, -50%) translateY(-36px) scale(1.5); }
}

@keyframes nasaRadarSweep {
  0% { left: -35%; }
  100% { left: 105%; }
}
@keyframes nasaProgressLoop {
  0% { width: 0%; }
  100% { width: 100%; }
}
@keyframes nasaArcoDatos {
  0%, 4% { stroke-dasharray: 0 320; opacity: 0.2; }
  22% { stroke-dasharray: 320 320; opacity: 1; }
  45% { stroke-dasharray: 320 320; opacity: 0.35; }
  100% { stroke-dasharray: 0 320; opacity: 0; }
}
@keyframes nasaEscena1 {
  0%, 2% { opacity: 0; transform: translateY(6px); }
  5%, 22% { opacity: 1; transform: translateY(0); }
  25%, 100% { opacity: 0; transform: translateY(-6px); }
}
@keyframes nasaEscena2 {
  0%, 24% { opacity: 0; transform: translateY(6px); }
  27%, 46% { opacity: 1; transform: translateY(0); }
  49%, 100% { opacity: 0; transform: translateY(-6px); }
}
@keyframes nasaEscena3 {
  0%, 48% { opacity: 0; transform: translateY(6px); }
  51%, 64% { opacity: 1; transform: translateY(0); }
  67%, 100% { opacity: 0; transform: translateY(-6px); }
}
@keyframes nasaEscena4 {
  0%, 66% { opacity: 0; transform: translateY(6px); }
  69%, 96% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-6px); }
}
@keyframes nasaPulsoCasa {
  0%, 20% { transform: scale(1); }
  8%, 14% { transform: scale(1.16); }
  88%, 95% { transform: scale(1.18); }
  100% { transform: scale(1); }
}
@keyframes nasaSonarCasa {
  0%, 3% { transform: scale(0.8); opacity: 0; }
  6% { opacity: 0.9; }
  18% { transform: scale(1.65); opacity: 0; }
  100% { opacity: 0; }
}
@keyframes nasaBadgeCasaPide {
  0%, 2% { opacity: 0; transform: scale(0.5); }
  6%, 20% { opacity: 1; transform: scale(1.1); }
  24%, 100% { opacity: 0; transform: scale(0.5); }
}
@keyframes nasaPaqueteVuela {
  0%, 6% { opacity: 0; left: 80%; bottom: 20px; transform: scale(0.6); }
  10% { opacity: 1; bottom: 38px; transform: scale(1.08); }
  18% { opacity: 1; left: 46%; bottom: 44px; transform: scale(1.12); }
  26% { opacity: 1; left: 13%; bottom: 22px; transform: scale(0.95); }
  29%, 100% { opacity: 0; left: 11%; bottom: 20px; transform: scale(0.4); }
}
@keyframes nasaPulsoTienda {
  0%, 26% { transform: scale(1); }
  30%, 44% { transform: scale(1.16); }
  48%, 100% { transform: scale(1); }
}
@keyframes nasaSonarTienda {
  0%, 26% { transform: scale(0.8); opacity: 0; }
  30% { opacity: 0.95; }
  44% { transform: scale(1.7); opacity: 0; }
  100% { opacity: 0; }
}
@keyframes nasaBadgeTienda {
  0%, 27% { opacity: 0; transform: scale(0.4); }
  31%, 48% { opacity: 1; transform: scale(1.08); }
  52%, 100% { opacity: 0; transform: scale(0.5); }
}
@keyframes nasaAnilloElegido {
  0%, 48% { transform: translate(-50%, -50%) scale(0.75); opacity: 0; }
  52% { opacity: 0.95; }
  64% { transform: translate(-50%, -50%) scale(1.55); opacity: 0; }
  100% { opacity: 0; }
}
@keyframes nasaBadgeElegido {
  0%, 48% { opacity: 0; transform: translateX(-50%) scale(0.4); }
  52%, 65% { opacity: 1; transform: translateX(-50%) scale(1.12); }
  70%, 100% { opacity: 0; transform: translateX(-50%) scale(0.5); }
}
@keyframes nasaRepartidorPath {
  0%, 49% { left: 13%; transform: translateY(0) scale(0.95); opacity: 0.92; }
  54%, 63% { left: 13%; transform: translateY(-5px) scale(1.08); opacity: 1; }
  66% { left: 13%; transform: translateY(0) scale(1); opacity: 1; }
  88% { left: 74%; transform: translateY(0) scale(1); opacity: 1; }
  94% { left: 74%; transform: translateY(-4px) scale(1.04); opacity: 1; }
  100% { left: 13%; transform: translateY(0) scale(0.95); opacity: 0.92; }
}
@keyframes nasaBadgeEntregado {
  0%, 87% { opacity: 0; transform: scale(0.4); }
  90%, 98% { opacity: 1; transform: scale(1.18); }
  100% { opacity: 0; transform: scale(0.5); }
}
@keyframes nasaPiernaA {
  0% { transform: rotate(-25deg); }
  100% { transform: rotate(25deg); }
}
@keyframes nasaPiernaB {
  0% { transform: rotate(25deg); }
  100% { transform: rotate(-25deg); }
}
@keyframes nasaBrazoCel {
  0% { transform: rotate(-7deg); }
  100% { transform: rotate(7deg); }
}
`

function FondoAnimadoBarrio({ intenso = false }) {
  const burbujas = [
    { size: 58, left: '6%', dur: '13s', delay: '0s', bg: 'rgba(255,255,255,0.24)' },
    { size: 36, left: '18%', dur: '10s', delay: '1.5s', bg: 'rgba(254,240,138,0.28)' },
    { size: 74, left: '34%', dur: '16s', delay: '3.5s', bg: 'rgba(255,255,255,0.2)' },
    { size: 46, left: '52%', dur: '11s', delay: '0.8s', bg: 'rgba(255,255,255,0.16)' },
    { size: 68, left: '70%', dur: '15s', delay: '2.6s', bg: 'rgba(255,255,255,0.22)' },
    { size: 40, left: '86%', dur: '12s', delay: '4.2s', bg: 'rgba(254,240,138,0.24)' }
  ]

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      <style>{ESTILOS_ANIMACION_BARRIO}</style>

      {burbujas.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            bottom: '-80px',
            left: b.left,
            width: `${b.size}px`,
            height: `${b.size}px`,
            borderRadius: '50%',
            background: b.bg,
            border: '1.5px solid rgba(255,255,255,0.38)',
            animation: `subirBurbuja ${b.dur} linear ${b.delay} infinite`
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: '12%', left: '6%', opacity: intenso ? 0.28 : 0.08, animation: 'flotarCaja 4.2s ease-in-out infinite' }}>
        <Package size={44} color={intenso ? '#ffffff' : '#ff441f'} />
      </div>
      <div style={{ position: 'absolute', top: '24%', right: '7%', opacity: intenso ? 0.28 : 0.08, animation: 'flotarCaja 4.8s ease-in-out 1s infinite' }}>
        <ShoppingBag size={40} color={intenso ? '#ffffff' : '#ff6b35'} />
      </div>
    </div>
  )
}

function CinematicaBienvenida({ info }) {
  const rolTexto =
    info.rol === 'tendero' ? 'Tu Tienda Lista en el Barrio' :
    info.rol === 'repartidor' ? 'Modo Repartidor Conectado' :
    'Listo para pedir en tu barrio'

  return (
    <div style={styles.cinematicaOverlay}>
      <FondoAnimadoBarrio intenso={true} />

      <div style={styles.cinematicaCard}>
        <div style={styles.cinematicaBadge}>
          <Sparkles size={15} color="#ff441f" /> {info.esNuevo ? '¡CUENTA CREADA!' : '¡BIENVENIDO DE VUELTA!'}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px', animation: 'capiSaltoGiganteAnim 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' }}>
          <IlustracionCapiBarrio size={118} gesto="fiesta" uid="capiCinematica" />
        </div>

        <h2 style={{ margin: '8px 0 4px', fontSize: '28px', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.5px' }}>
          ¡Hola, <span style={{ color: '#ff441f' }}>{info.nombre || 'Vecino'}</span>!
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: '15px', fontWeight: '700', color: '#64748b' }}>
          {rolTexto}
        </p>

        <div style={styles.cinematicaPista}>
          <div style={styles.cinematicaNodoIzq}>
            <Store size={20} color="#ff441f" />
          </div>

          <div style={styles.cinematicaCalle}>
            <div style={styles.cinematicaCorredor}>
              <div style={styles.cinematicaMotoPill}>
                <Bike size={22} color="#ffffff" />
                <Package size={14} color="#fde047" />
              </div>
            </div>
          </div>

          <div style={styles.cinematicaNodoDer}>
            {info.rol === 'tendero' ? <Store size={20} color="#16a34a" /> : <Home size={20} color="#16a34a" />}
          </div>
        </div>

        <div style={styles.cinematicaBarraFondo}>
          <div style={styles.cinematicaBarraRelleno} />
        </div>
        <span style={{ fontSize: '13px', fontWeight: '700', color: '#9a3412', marginTop: '8px', display: 'block' }}>
          Sincronizando GPS y tiendas a 2 km...
        </span>
      </div>
    </div>
  )
}

function HistoriaBarrioAnimada() {
  return (
    <div style={stHistoriaNasa.wrapper}>
      <div style={stHistoriaNasa.hudBar}>
        <div style={stHistoriaNasa.hudDotWrap}>
          <span style={stHistoriaNasa.hudDot} />
          <span style={stHistoriaNasa.hudTag}>EN VIVO</span>
        </div>

        <div style={stHistoriaNasa.escenaViewport}>
          <span style={{ ...stHistoriaNasa.escenaLabel, animation: 'nasaEscena1 8s ease-in-out infinite' }}>
            📱 Vecino envía pedido
          </span>
          <span style={{ ...stHistoriaNasa.escenaLabel, animation: 'nasaEscena2 8s ease-in-out infinite' }}>
            🏪 Tienda recibe y prepara
          </span>
          <span style={{ ...stHistoriaNasa.escenaLabel, animation: 'nasaEscena3 8s ease-in-out infinite' }}>
            ✅ Tienda elige repartidor
          </span>
          <span style={{ ...stHistoriaNasa.escenaLabel, animation: 'nasaEscena4 8s ease-in-out infinite' }}>
            🚶‍♂️ Repartidor en camino • 2 km
          </span>
        </div>

        <span style={stHistoriaNasa.hudStep}>2 KM</span>
      </div>

      <div style={stHistoriaNasa.stage}>
        <div style={stHistoriaNasa.gridOverlay} />
        <div style={stHistoriaNasa.radarSweep} />
        <div style={stHistoriaNasa.progressTrack}>
          <div style={stHistoriaNasa.progressFill} />
        </div>

        <svg
          viewBox="0 0 320 62"
          preserveAspectRatio="none"
          style={stHistoriaNasa.routeSvg}
        >
          <defs>
            <linearGradient id="nasaRouteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="1" />
              <stop offset="100%" stopColor="#4ade80" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <path
            d="M 40 42 Q 160 12 280 42"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
          <path
            d="M 280 42 Q 160 12 40 42"
            fill="none"
            stroke="url(#nasaRouteGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            style={{ animation: 'nasaArcoDatos 8s ease-in-out infinite' }}
          />
          <line
            x1="40"
            y1="48"
            x2="280"
            y2="48"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.8"
            strokeDasharray="6 4"
          />
        </svg>

        <div style={stHistoriaNasa.paqueteVuelo}>
          <div style={stHistoriaNasa.paqueteCore}>
            <ShoppingBag size={11} color="#0f172a" strokeWidth={2.5} />
          </div>
        </div>

        <div style={stHistoriaNasa.nodoTienda}>
          <div style={stHistoriaNasa.sonarTienda} />
          <div style={stHistoriaNasa.badgeTienda}>OK</div>
          <Store size={17} color="#ff441f" strokeWidth={2.4} />
        </div>

        <div style={stHistoriaNasa.repartidorWrap}>
          <div style={stHistoriaNasa.anilloElegido} />
          <div style={stHistoriaNasa.badgeElegido}>✓</div>

          <svg
            width="38"
            height="40"
            viewBox="0 0 40 42"
            fill="none"
            style={{ overflow: 'visible', display: 'block' }}
          >
            <ellipse cx="20" cy="39" rx="10" ry="2.2" fill="rgba(0,0,0,0.38)" />
            <line
              x1="18" y1="26" x2="13" y2="37"
              stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round"
              style={{ transformOrigin: '18px 26px', animation: 'nasaPiernaA 0.38s ease-in-out infinite alternate' }}
            />
            <line
              x1="21" y1="26" x2="26" y2="37"
              stroke="#f8fafc" strokeWidth="3.2" strokeLinecap="round"
              style={{ transformOrigin: '21px 26px', animation: 'nasaPiernaB 0.38s ease-in-out infinite alternate' }}
            />
            <rect
              x="7" y="13.5" width="9" height="11" rx="2.5"
              fill="#facc15" stroke="#0f172a" strokeWidth="1.5"
            />
            <line x1="9" y1="18" x2="14" y2="18" stroke="#ff441f" strokeWidth="1.5" strokeLinecap="round" />
            <rect
              x="14.5" y="13" width="10.5" height="13.5" rx="4"
              fill="#0f172a" stroke="#fef08a" strokeWidth="1.2"
            />
            <circle cx="20" cy="8" r="5" fill="#fde68a" stroke="#0f172a" strokeWidth="1.3" />
            <path d="M14.8 7C14.8 3.5 17.5 2 20.5 2C23.5 2 25 3.8 25 7H14.8Z" fill="#ff441f" />
            <rect x="20" y="5.8" width="7.2" height="2" rx="1" fill="#facc15" />
            <g style={{ transformOrigin: '22px 16px', animation: 'nasaBrazoCel 0.38s ease-in-out infinite alternate' }}>
              <line x1="22" y1="16" x2="28" y2="19" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />
              <rect
                x="27.2" y="14" width="5.5" height="8.5" rx="1.4"
                fill="#38bdf8" stroke="#0f172a" strokeWidth="1.1"
              />
              <line x1="28.6" y1="16.8" x2="31.3" y2="16.8" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" />
              <line x1="28.6" y1="19" x2="30.6" y2="19" stroke="#e0f2fe" strokeWidth="0.9" strokeLinecap="round" />
            </g>
          </svg>
        </div>

        <div style={stHistoriaNasa.nodoCasa}>
          <div style={stHistoriaNasa.sonarCasa} />
          <div style={stHistoriaNasa.badgeCasaPide}>
            <Smartphone size={9} color="#ffffff" />
          </div>
          <div style={stHistoriaNasa.badgeEntregado}>✓</div>
          <Home size={17} color="#16a34a" strokeWidth={2.4} />
        </div>
      </div>
    </div>
  )
}

const stHistoriaNasa = {
  wrapper: {
    marginTop: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  hudBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '0 4px'
  },
  hudDotWrap: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    border: '1px solid rgba(255,255,255,0.28)',
    borderRadius: '999px',
    padding: '2px 8px',
    flexShrink: 0
  },
  hudDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: '#4ade80',
    boxShadow: '0 0 8px #4ade80',
    animation: 'pulsarRadar 1.2s ease-in-out infinite'
  },
  hudTag: {
    fontSize: '9.5px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '0.4px'
  },
  hudStep: {
    fontSize: '9.5px',
    fontWeight: '900',
    color: '#fef08a',
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    border: '1px solid rgba(254, 240, 138, 0.4)',
    borderRadius: '999px',
    padding: '2px 8px',
    flexShrink: 0
  },
  escenaViewport: {
    position: 'relative',
    flex: 1,
    height: '18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  escenaLabel: {
    position: 'absolute',
    fontSize: '11.5px',
    fontWeight: '900',
    color: '#ffffff',
    textShadow: '0 1px 8px rgba(15,23,42,0.55)',
    whiteSpace: 'nowrap',
    opacity: 0
  },
  stage: {
    position: 'relative',
    height: '62px',
    padding: '0 14px',
    borderRadius: '20px',
    background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.42) 0%, rgba(15, 23, 42, 0.24) 100%)',
    border: '1.5px solid rgba(255, 255, 255, 0.36)',
    backdropFilter: 'blur(10px)',
    boxShadow: '0 10px 26px rgba(15, 23, 42, 0.24), inset 0 1px 0 rgba(255,255,255,0.22)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden'
  },
  gridOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
    backgroundSize: '18px 18px',
    pointerEvents: 'none'
  },
  radarSweep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '32%',
    background: 'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.2) 50%, transparent 100%)',
    animation: 'nasaRadarSweep 3.4s linear infinite',
    pointerEvents: 'none'
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '3px',
    backgroundColor: 'rgba(255,255,255,0.16)'
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #fef08a 0%, #38bdf8 50%, #4ade80 100%)',
    animation: 'nasaProgressLoop 8s linear infinite'
  },
  routeSvg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none'
  },
  paqueteVuelo: {
    position: 'absolute',
    bottom: '22px',
    left: '80%',
    zIndex: 4,
    opacity: 0,
    animation: 'nasaPaqueteVuela 8s ease-in-out infinite',
    pointerEvents: 'none'
  },
  paqueteCore: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    backgroundColor: '#fef08a',
    border: '2px solid #ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 14px rgba(254, 240, 138, 0.95)'
  },
  nodoTienda: {
    position: 'relative',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
    animation: 'nasaPulsoTienda 8s ease-in-out infinite'
  },
  sonarTienda: {
    position: 'absolute',
    inset: '-6px',
    borderRadius: '50%',
    border: '2px solid #fef08a',
    opacity: 0,
    animation: 'nasaSonarTienda 8s ease-out infinite',
    pointerEvents: 'none'
  },
  badgeTienda: {
    position: 'absolute',
    top: '-7px',
    right: '-5px',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '8.5px',
    fontWeight: '900',
    padding: '1px 5px',
    borderRadius: '999px',
    border: '1.5px solid #ffffff',
    opacity: 0,
    animation: 'nasaBadgeTienda 8s ease-in-out infinite'
  },
  nodoCasa: {
    position: 'relative',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    backgroundColor: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
    animation: 'nasaPulsoCasa 8s ease-in-out infinite'
  },
  sonarCasa: {
    position: 'absolute',
    inset: '-6px',
    borderRadius: '50%',
    border: '2px solid #38bdf8',
    opacity: 0,
    animation: 'nasaSonarCasa 8s ease-out infinite',
    pointerEvents: 'none'
  },
  badgeCasaPide: {
    position: 'absolute',
    top: '-6px',
    left: '-4px',
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    backgroundColor: '#ff441f',
    border: '1.5px solid #ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0,
    animation: 'nasaBadgeCasaPide 8s ease-in-out infinite'
  },
  badgeEntregado: {
    position: 'absolute',
    top: '-7px',
    right: '-5px',
    width: '17px',
    height: '17px',
    borderRadius: '50%',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    border: '1.5px solid #ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0,
    animation: 'nasaBadgeEntregado 8s ease-in-out infinite'
  },
  repartidorWrap: {
    position: 'absolute',
    bottom: '8px',
    left: '14%',
    zIndex: 6,
    animation: 'nasaRepartidorPath 8s ease-in-out infinite'
  },
  anilloElegido: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '40px',
    height: '40px',
    transform: 'translate(-50%, -50%)',
    borderRadius: '50%',
    border: '2px solid #4ade80',
    opacity: 0,
    animation: 'nasaAnilloElegido 8s ease-out infinite',
    pointerEvents: 'none'
  },
  badgeElegido: {
    position: 'absolute',
    top: '-8px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    border: '1.5px solid #ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 10px rgba(34, 197, 94, 0.9)',
    opacity: 0,
    animation: 'nasaBadgeElegido 8s ease-in-out infinite'
  }
}

export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargandoPerfil, setCargandoPerfil] = useState(false)
  const [vistaActiva, setVistaActiva] = useState(() => {
    try {
      const guardada = localStorage.getItem(STORAGE_VISTA_KEY)
      if (guardada === 'cliente' || guardada === 'repartidor' || guardada === 'tendero') {
        return guardada
      }
    } catch (e) {}
    return 'cliente'
  })

  const [sonidoActivo, setSonidoActivo] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_SONIDO_KEY)
      return guardado === null ? true : guardado === 'true'
    } catch (e) {
      return true
    }
  })

  const [volumenUI, setVolumenUI] = useState(() => {
    try {
      const v = parseFloat(localStorage.getItem(STORAGE_VOLUMEN_KEY))
      if (Number.isFinite(v) && v >= 0 && v <= 1) return v
    } catch (e) {}
    return 0.9
  })

  const cambiarVolumen = (nuevoVol) => {
    const v = Math.max(0, Math.min(1, parseFloat(nuevoVol) || 0))
    setVolumenUI(v)
    setVolumenGlobalUI(v)
    if (v > 0 && !sonidoActivo) {
      setSonidoActivo(true)
      try {
        localStorage.setItem(STORAGE_SONIDO_KEY, 'true')
      } catch (e) {}
    }
    if (v === 0 && sonidoActivo) {
      setSonidoActivo(false)
      try {
        localStorage.setItem(STORAGE_SONIDO_KEY, 'false')
      } catch (e) {}
    }
  }

  // Toast global para notificaciones en tiempo real (negociación, capturas, liquidación)
  const [toastGlobal, setToastGlobal] = useState(null)
  const timerToastRef = useRef(null)

  // Contador de notificaciones no leídas para el globito rojo (App Badge)
  const contadorNotificacionesRef = useRef(0)

  const limpiarGlobitoNotificaciones = useCallback(() => {
    contadorNotificacionesRef.current = 0
    if (typeof navigator !== 'undefined' && 'clearAppBadge' in navigator) {
      navigator.clearAppBadge().catch(() => {})
    }
  }, [])

  // Registrar sw.js y limpiar globito al abrir o volver a la app
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }

    limpiarGlobitoNotificaciones()

    const alVolverVisible = () => {
      if (document.visibilityState === 'visible') {
        limpiarGlobitoNotificaciones()
      }
    }
    document.addEventListener('visibilitychange', alVolverVisible)
    return () => document.removeEventListener('visibilitychange', alVolverVisible)
  }, [limpiarGlobitoNotificaciones])

 const mostrarNotificacionGlobal = useCallback((tituloOObj, texto, tipo = 'alerta_negociacion') => {
    // Soporta tanto (titulo, texto, tipo) como ({ titulo, cuerpo, tipo, tag })
    let tituloFinal = 'DomiBarrio'
    let textoFinal = ''
    let tipoFinal = tipo

    if (tituloOObj && typeof tituloOObj === 'object') {
      tituloFinal = tituloOObj.titulo || 'DomiBarrio'
      textoFinal = tituloOObj.cuerpo || tituloOObj.texto || ''
      tipoFinal = tituloOObj.tipo || 'alerta_negociacion'
    } else {
      tituloFinal = tituloOObj || 'DomiBarrio'
      textoFinal = texto || ''
    }

    // 1. Reproducir sonido en la app
    reproducirEfectoUI(tipoFinal, !sonidoActivo)

    // 2. Mostrar toast visual dentro de la app
    clearTimeout(timerToastRef.current)
    setToastGlobal({ titulo: tituloFinal, texto: textoFinal })
    timerToastRef.current = setTimeout(() => setToastGlobal(null), 5000)

    // 3. Si la app está en segundo plano: subir globito rojo y lanzar notificación nativa
    if (document.visibilityState !== 'visible') {
      contadorNotificacionesRef.current += 1
      if (typeof navigator !== 'undefined' && 'setAppBadge' in navigator) {
        navigator.setAppBadge(contadorNotificacionesRef.current).catch(() => {})
      }
      lanzarNotificacionNativa(tituloFinal, textoFinal || 'Tienes una nueva actualización.')
    }
  }, [sonidoActivo])

  // Alerta 10 minutos antes de cerrar tienda
  const [alertaCierreTienda, setAlertaCierreTienda] = useState(null)
  const cierreAvisadoRef = useRef('')

  const [modo, setModo] = useState('login')
  const [pasoRegistro, setPasoRegistro] = useState(1)
  const [rolRegistro, setRolRegistro] = useState('cliente')
  const [verClaveLogin, setVerClaveLogin] = useState(false)
  const [verClaveReg, setVerClaveReg] = useState(false)
  const [enfocadoEnClave, setEnfocadoEnClave] = useState(false)

  // NUEVO: Separación de dirección de casa y tienda al registrarse como Tendero
  const [mismaDireccionCasa, setMismaDireccionCasa] = useState(true)
  const [direccionCasaTexto, setDireccionCasaTexto] = useState('')

  const [reaccionCapi, setReaccionCapi] = useState(null)
  const timerReaccionCapiRef = useRef(null)
  const authSheetRef = useRef(null)

  const activarReaccionCapi = useCallback((gesto, titulo, texto, anim = 'salto', sonido = 'tap', duracionMs = 3600) => {
    clearTimeout(timerReaccionCapiRef.current)
    setReaccionCapi({ gesto, titulo, texto, anim, ts: Date.now() })
    if (sonido) {
      reproducirEfectoUI(sonido, !sonidoActivo)
    }
    if (duracionMs > 0) {
      timerReaccionCapiRef.current = setTimeout(() => {
        setReaccionCapi(null)
      }, duracionMs)
    }
  }, [sonidoActivo])

  const [capiGiganteEvento, setCapiGiganteEvento] = useState(null)
  const [destellosToque, setDestellosToque] = useState([])

  const [cinematica, setCinematica] = useState(null)
  const dispararCinematicaRef = useRef(null)

  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

  const [modoRecuperacion, setModoRecuperacion] = useState(false)
  const [nuevaClaveRecup, setNuevaClaveRecup] = useState('')
  const [confirmarClaveRecup, setConfirmarClaveRecup] = useState('')
  const [enviandoCorreoRecup, setEnviandoCorreoRecup] = useState(false)

  const [nuevoNombreTienda, setNuevoNombreTienda] = useState('')
  const [nuevaDirTienda, setNuevaDirTienda] = useState('')
  const [gpsTienda, setGpsTienda] = useState({ lat: null, lon: null })
  const [fotoTiendaFile, setFotoTiendaFile] = useState(null)

  // Métodos de cobro para Repartidor
  const [aceptaEfectivoDomi, setAceptaEfectivoDomi] = useState(true)
  const [usaNequiDomi, setUsaNequiDomi] = useState(false)
  const [nequiDomiNum, setNequiDomiNum] = useState('')
  const [usaDaviplataDomi, setUsaDaviplataDomi] = useState(false)
  const [daviplataDomiNum, setDaviplataDomiNum] = useState('')

  // Métodos de cobro para Tienda
  const [aceptaEfectivoTienda, setAceptaEfectivoTienda] = useState(true)
  const [usaNequiTienda, setUsaNequiTienda] = useState(false)
  const [nequiTiendaNum, setNequiTiendaNum] = useState('')
  const [usaDaviplataTienda, setUsaDaviplataTienda] = useState(false)
  const [daviplataTiendaNum, setDaviplataTiendaNum] = useState('')
  const [recibeDomiEnCuentaTienda, setRecibeDomiEnCuentaTienda] = useState(false)

  const [modalCasa, setModalCasa] = useState(false)
  const [menuNavAbierto, setMenuNavAbierto] = useState(false)
  const [forzarTutorial, setForzarTutorial] = useState(false)
  const [editDirCasa, setEditDirCasa] = useState('')
  const [editGpsCasa, setEditGpsCasa] = useState({ lat: null, lon: null })
  const [editFotoCasa, setEditFotoCasa] = useState(null)
  const [guardandoCasa, setGuardandoCasa] = useState(false)

  const [modalFundadorAbierto, setModalFundadorAbierto] = useState(false)
  const [pendientesFundador, setPendientesFundador] = useState(0)
  const [sistemaCobroActivo, setSistemaCobroActivo] = useState(false)
  const [modalPlanesConfig, setModalPlanesConfig] = useState({
    abierto: false,
    rol: 'tienda',
    esPostulacion: false,
  })

  const [form, setForm] = useState(() => {
    let correoGuardado = ''
    try {
      correoGuardado = localStorage.getItem(STORAGE_ULTIMO_CORREO_KEY) || ''
    } catch (e) {}
    return {
      cedula: '',
      nombres: '',
      apellidos: '',
      nombreCompletoVecino: '',
      usuario: '',
      correo: correoGuardado,
      clave: '',
      confirmarClave: '',
      nombreTienda: '',
      direccionTexto: ''
    }
  })

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Detectando ubicación GPS...', errorPermiso: false })
  const [paisDetectado, setPaisDetectado] = useState(() => detectarPaisPorDispositivo())
  const [fotoArchivo, setFotoArchivo] = useState(null)

  const cfgMonedaRegistro = obtenerConfigMoneda(paisDetectado)
  const paisActivoUsuario = perfil?.pais_codigo || paisDetectado

  const modalCasaRef = useRef(false)
  const vistaActivaRef = useRef(vistaActiva)
  const modoRef = useRef('login')
  const pasoRegistroRef = useRef(1)
  modalCasaRef.current = modalCasa
  vistaActivaRef.current = vistaActiva
  modoRef.current = modo
  pasoRegistroRef.current = pasoRegistro

  const guardarUltimoCorreo = (email) => {
    try {
      if (email) {
        localStorage.setItem(STORAGE_ULTIMO_CORREO_KEY, email.trim().toLowerCase())
      }
    } catch (e) {}
  }

  const lanzarCapiGigante = useCallback((titulo, subtitulo, etiqueta = '¡CAPIBARRIO EN ACCIÓN!') => {
    setCapiGiganteEvento({ titulo, subtitulo, etiqueta })
    setTimeout(() => {
      setCapiGiganteEvento(null)
    }, 1700)
  }, [])

  const validarMetodosCobroDomi = (paisEval = paisDetectado) => {
    const esCol = String(paisEval || 'CO').toUpperCase() === 'CO'
    const b1Limpio = esCol ? nequiDomiNum.replace(/\D/g, '') : nequiDomiNum.trim()
    const b2Limpio = esCol ? daviplataDomiNum.replace(/\D/g, '') : daviplataDomiNum.trim()

    if (!aceptaEfectivoDomi && !usaNequiDomi && !usaDaviplataDomi) {
      return { ok: false, error: 'Activa al menos 1 método de pago para recibir domicilios.' }
    }
    if (usaNequiDomi && b1Limpio.length < (esCol ? 10 : 5)) {
      return {
        ok: false,
        error: esCol
          ? 'Ingresa un número Nequi válido de 10 dígitos.'
          : 'Ingresa un número, teléfono o alias válido para tu billetera digital.'
      }
    }
    if (usaDaviplataDomi && b2Limpio.length < (esCol ? 10 : 5)) {
      return {
        ok: false,
        error: esCol
          ? 'Ingresa un número Daviplata válido de 10 dígitos.'
          : 'Ingresa un número o alias válido para tu segunda billetera digital.'
      }
    }
    return {
      ok: true,
      payload: {
        acepta_efectivo_domi: Boolean(aceptaEfectivoDomi),
        nequi_domi: usaNequiDomi ? b1Limpio : null,
        daviplata_domi: usaDaviplataDomi ? b2Limpio : null
      }
    }
  }

  const validarMetodosCobroTienda = (paisEval = paisDetectado) => {
    const esCol = String(paisEval || 'CO').toUpperCase() === 'CO'
    const b1Limpio = esCol ? nequiTiendaNum.replace(/\D/g, '') : nequiTiendaNum.trim()
    const b2Limpio = esCol ? daviplataTiendaNum.replace(/\D/g, '') : daviplataTiendaNum.trim()

    if (!aceptaEfectivoTienda && !usaNequiTienda && !usaDaviplataTienda) {
      return { ok: false, error: 'Activa al menos 1 método de pago para tu tienda.' }
    }
    if (usaNequiTienda && b1Limpio.length < (esCol ? 10 : 5)) {
      return {
        ok: false,
        error: esCol
          ? 'Ingresa un número Nequi válido de 10 dígitos para tu tienda.'
          : 'Ingresa un número, teléfono o alias válido para tu billetera digital.'
      }
    }
    if (usaDaviplataTienda && b2Limpio.length < (esCol ? 10 : 5)) {
      return {
        ok: false,
        error: esCol
          ? 'Ingresa un número Daviplata válido de 10 dígitos para tu tienda.'
          : 'Ingresa un número o alias válido para tu segunda billetera digital.'
      }
    }
    return {
      ok: true,
      payload: {
        acepta_efectivo: Boolean(aceptaEfectivoTienda),
        nequi_tienda: usaNequiTienda ? b1Limpio : null,
        daviplata_tienda: usaDaviplataTienda ? b2Limpio : null,
        recibe_domi_en_cuenta: Boolean(recibeDomiEnCuentaTienda && (usaNequiTienda || usaDaviplataTienda))
      }
    }
  }

  useEffect(() => {
    const leerConfigCobro = async () => {
      try {
        const { data } = await supabase
          .from('configuracion_app')
          .select('*')
          .limit(1)
          .maybeSingle()

        if (data) {
          setSistemaCobroActivo(Boolean(data.sistema_cobro_activo ?? data.cobro_activo ?? false))
        }
      } catch (e) {}
    }

    leerConfigCobro()

    const canalConfig = supabase
      .channel('config_app_cobro_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'configuracion_app' },
        (payload) => {
          const nuevo = payload?.new
          if (nuevo) {
            setSistemaCobroActivo(Boolean(nuevo.sistema_cobro_activo ?? nuevo.cobro_activo ?? false))
          }
        }
      )
      .subscribe()

    return () => supabase.removeChannel(canalConfig)
  }, [])

  // HEARTBEAT DE ACTIVIDAD (control real Online/Offline de repartidores)
  useEffect(() => {
    if (!session?.user?.id) return
    if (esCuentaDemo(session?.user?.email)) return

    let ultimoPing = 0
    const registrarActividad = async (forzar = false) => {
      const ahora = Date.now()
      if (!forzar && ahora - ultimoPing < 60000) return
      ultimoPing = ahora
      try {
        await supabase
          .from('perfiles')
          .update({ ultima_actividad: new Date().toISOString() })
          .eq('id', session.user.id)
      } catch (e) {}
    }

    registrarActividad(true)

    const alInteractuar = () => registrarActividad(false)
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') registrarActividad(true)
    }

    window.addEventListener('pointerdown', alInteractuar, { passive: true })
    document.addEventListener('visibilitychange', alCambiarVisibilidad)

    return () => {
      window.removeEventListener('pointerdown', alInteractuar)
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
    }
  }, [session?.user?.id, session?.user?.email])

  // MONITOREO DE HORARIO DE CIERRE DE TIENDAS (ALERTA 10 MIN ANTES)
  useEffect(() => {
    if (!perfil?.id || !perfil?.es_tendero || esCuentaDemo(perfil?.correo)) return

    const revisarCierre = async () => {
      try {
        const { data: tiendas } = await supabase
          .from('tiendas')
          .select('id, nombre_tienda, tienda_abierta, hora_cierre')
          .eq('propietario_id', perfil.id)
          .eq('tienda_abierta', true)

        if (!tiendas || tiendas.length === 0) return

        const ahora = new Date()
        const minsAhora = ahora.getHours() * 60 + ahora.getMinutes()
        const fechaHoy = ahora.toISOString().slice(0, 10)

        for (const t of tiendas) {
          if (!t.hora_cierre) continue
          const [h, m] = String(t.hora_cierre).split(':').map(Number)
          if (!Number.isFinite(h) || !Number.isFinite(m)) continue
          const minsCierre = h * 60 + m
          const diff = minsCierre - minsAhora

          // Alerta 10 minutos antes de la hora de cierre
          const claveAviso = `${t.id}_${fechaHoy}_${t.hora_cierre}`
          if (diff > 0 && diff <= 10 && cierreAvisadoRef.current !== claveAviso) {
            cierreAvisadoRef.current = claveAviso
            reproducirEfectoUI('alerta_negociacion', !sonidoActivo)
            setAlertaCierreTienda({
              tiendaId: t.id,
              nombreTienda: t.nombre_tienda,
              horaCierre: t.hora_cierre,
              minutosRestantes: diff
            })
          }

          // Cierre automático si pasaron 15 minutos después de la hora de cierre sin respuesta
          if (diff <= -15) {
            await supabase
              .from('tiendas')
              .update({ tienda_abierta: false })
              .eq('id', t.id)
            setAlertaCierreTienda(null)
            mostrarNotificacionGlobal(
              'Tienda cerrada automáticamente',
              `${t.nombre_tienda} se cerró según tu horario configurado (${t.hora_cierre}).`,
              'pop'
            )
          }
        }
      } catch (e) {}
    }

    revisarCierre()
    const intervalo = setInterval(revisarCierre, 60000)
    return () => clearInterval(intervalo)
  }, [perfil?.id, perfil?.es_tendero, perfil?.correo, sonidoActivo, mostrarNotificacionGlobal])

  const extenderHorarioTienda1Hora = async () => {
    if (!alertaCierreTienda) return
    const [h, m] = String(alertaCierreTienda.horaCierre).split(':').map(Number)
    const nuevaHora = `${String((h + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`
    try {
      await supabase
        .from('tiendas')
        .update({ hora_cierre: nuevaHora, tienda_abierta: true })
        .eq('id', alertaCierreTienda.tiendaId)
      reproducirEfectoUI('exito', !sonidoActivo)
      setAlertaCierreTienda(null)
      mostrarNotificacionGlobal('Horario extendido', `Tu tienda seguirá abierta hasta las ${nuevaHora}.`, 'exito')
    } catch (e) {}
  }

  const cerrarTiendaDesdeAlerta = async () => {
    if (!alertaCierreTienda) return
    try {
      await supabase
        .from('tiendas')
        .update({ tienda_abierta: false })
        .eq('id', alertaCierreTienda.tiendaId)
      reproducirEfectoUI('pop', !sonidoActivo)
      setAlertaCierreTienda(null)
      mostrarNotificacionGlobal('Tienda cerrada', `${alertaCierreTienda.nombreTienda} ahora está cerrada.`, 'pop')
    } catch (e) {}
  }

  useEffect(() => {
    const manejarClickGlobal = (e) => {
      const target = e.target?.closest?.('button, [role="button"], select')
      if (sonidoActivo && target && !target.disabled) {
        reproducirEfectoUI('tap', false)
      }

      if (!session && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        const iconos = ['✨', '🛵', '🥖', '🧡', '⭐']
        const nuevo = {
          id: `${Date.now()}_${Math.random()}`,
          x: e.clientX,
          y: e.clientY,
          emoji: iconos[Math.floor(Math.random() * iconos.length)]
        }
        setDestellosToque((prev) => [...prev.slice(-6), nuevo])
        setTimeout(() => {
          setDestellosToque((prev) => prev.filter((item) => item.id !== nuevo.id))
        }, 650)
      }
    }
    document.addEventListener('pointerdown', manejarClickGlobal, { passive: true })
    return () => document.removeEventListener('pointerdown', manejarClickGlobal)
  }, [sonidoActivo, session])

  const alternarSonidoGlobal = () => {
    setSonidoActivo((prev) => {
      const nuevo = !prev
      try {
        localStorage.setItem(STORAGE_SONIDO_KEY, String(nuevo))
      } catch (e) {}
      if (nuevo) {
        if (volumenUI < 0.1) cambiarVolumen(0.9)
        reproducirEfectoUI('pop', false)
      }
      return nuevo
    })
  }

  const guardarVistaPersistente = (vista) => {
    try {
      localStorage.setItem(STORAGE_VISTA_KEY, vista)
    } catch (e) {}
  }

  const sincronizarGpsAlEntrar = useCallback(async (userId, userEmail = '') => {
    if (!userId) return
    try {
      const pos = await obtenerPosicionConFallback()
      const lat = pos.coords.latitude
      const lon = pos.coords.longitude
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

      const isoPais = await detectarPaisPorGps(lat, lon)
      const cfg = obtenerConfigMoneda(isoPais)
      setPaisDetectado(cfg.paisCodigo)

      setGps({
        lat,
        lon,
        estado: `${cfg.bandera} ${cfg.pais} (${cfg.moneda}) • (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
        errorPermiso: false
      })

      const ahoraIso = new Date().toISOString()

      if (esCuentaDemo(userEmail)) {
        setPerfil((prev) =>
          prev
            ? {
                ...prev,
                lat_actual: lat,
                lng_actual: lon,
                gps_actualizado_en: ahoraIso,
                pais_codigo: cfg.paisCodigo,
                moneda_codigo: cfg.moneda
              }
            : prev
        )
        return
      }

      const { error } = await supabase
        .from('perfiles')
        .update({
          lat_actual: lat,
          lng_actual: lon,
          gps_actualizado_en: ahoraIso,
          pais_codigo: cfg.paisCodigo,
          moneda_codigo: cfg.moneda
        })
        .eq('id', userId)

      if (!error) {
        setPerfil((prev) =>
          prev
            ? {
                ...prev,
                lat_actual: lat,
                lng_actual: lon,
                gps_actualizado_en: ahoraIso,
                pais_codigo: cfg.paisCodigo,
                moneda_codigo: cfg.moneda
              }
            : prev
        )
      }
    } catch (e) {}
  }, [])

  const capturarGpsRegistroAuto = useCallback(async (reproducirSonido = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGps({ lat: null, lon: null, estado: 'Tu navegador no soporta GPS.', errorPermiso: true })
      return
    }
    setGps((prev) => ({ ...prev, estado: 'Capturando tu ubicación GPS y detectando país...', errorPermiso: false }))
    try {
      const pos = await obtenerPosicionConFallback()
      const lat = pos.coords.latitude
      const lon = pos.coords.longitude
      if (reproducirSonido) {
        reproducirEfectoUI('gps', !sonidoActivo)
      }
      const isoPais = await detectarPaisPorGps(lat, lon)
      const cfg = obtenerConfigMoneda(isoPais)
      setPaisDetectado(cfg.paisCodigo)
      setGps({
        lat,
        lon,
        estado: `${cfg.bandera} ${cfg.pais} (${cfg.moneda}) • GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
        errorPermiso: false
      })
      activarReaccionCapi(
        'direccion',
        '¡GPS listo!',
        `📍 ¡Ubicado en ${cfg.pais}! Ya veo tus tiendas a 2 km.`,
        'salto',
        null,
        3500
      )
    } catch (err) {
      const denegado = err && err.code === 1
      setGps({
        lat: null,
        lon: null,
        estado: denegado
          ? 'Permiso bloqueado: sigue los pasos abajo y toca Permitir / Reintentar GPS'
          : 'No pudimos detectar tu GPS. Activa la ubicación del celular y reintenta.',
        errorPermiso: true
      })
    }
  }, [sonidoActivo, activarReaccionCapi])

  useEffect(() => {
    if (modo === 'registro' && pasoRegistro === 2 && (!gps.lat || !gps.lon)) {
      capturarGpsRegistroAuto(false)
    }
  }, [modo, pasoRegistro, gps.lat, gps.lon, capturarGpsRegistroAuto])

  useEffect(() => {
    const manejarAtrasGlobal = (e) => {
      if (modalCasaRef.current) {
        setModalCasa(false)
        return
      }
      if (modoRef.current === 'registro' && pasoRegistroRef.current === 2) {
        setPasoRegistro(1)
        setMensaje({ tipo: '', texto: '' })
        return
      }
      if (e.state?.vistaApp && e.state.vistaApp !== vistaActivaRef.current) {
        guardarVistaPersistente(e.state.vistaApp)
        setVistaActiva(e.state.vistaApp)
        return
      }
      if (e.state?.modoAuth && e.state.modoAuth !== modoRef.current) {
        setModo(e.state.modoAuth)
        setPasoRegistro(1)
        return
      }
    }

    window.addEventListener('popstate', manejarAtrasGlobal)
    return () => window.removeEventListener('popstate', manejarAtrasGlobal)
  }, [])

  const cambiarVistaRol = (nuevaVista) => {
    if (nuevaVista === vistaActiva) return
    reproducirEfectoUI('pop', !sonidoActivo)
    guardarVistaPersistente(nuevaVista)
    try {
      window.history.pushState({ vistaApp: nuevaVista }, '')
    } catch (e) {}
    setVistaActiva(nuevaVista)
  }

  const cambiarModoAuth = (nuevoModo) => {
    if (nuevoModo === modo) return
    try {
      window.history.pushState({ modoAuth: nuevoModo }, '')
    } catch (e) {}
    setModo(nuevoModo)
    setPasoRegistro(1)
    setMensaje({ tipo: '', texto: '' })
    setEnfocadoEnClave(false)

    if (nuevoModo === 'registro') {
      activarReaccionCapi(
        'fiesta',
        '¡Nuevo vecino!',
        '🎉 ¡Súper! Elige si quieres pedir, repartir o abrir tu tienda.',
        'salto',
        'avanzar',
        4000
      )
    } else {
      activarReaccionCapi(
        'usuario',
        '¡Qué bueno verte!',
        '👋 Escribe tu correo y clave para volver a entrar a tu barrio.',
        'baile',
        'pop',
        3500
      )
    }
  }

  const seleccionarRolPaso1 = (rol) => {
    setRolRegistro(rol)
    if (rol === 'cliente') {
      activarReaccionCapi('salto', 'Modo Vecino', '🛒 ¡Genial! Pide pan, mercado y todo lo de tu cuadra.', 'salto', 'pop', 3500)
    } else if (rol === 'repartidor') {
      activarReaccionCapi('turbo', 'Modo Repartidor', '🛵 ¡Brum brum! Gana dinero entregando pedidos cerca.', 'giro', 'pop', 3500)
    } else {
      activarReaccionCapi('tienda', 'Modo Tendero', '🏪 ¡Excelente! Tu tienda saldrá de primera por 24 horas.', 'baile', 'pop', 3500)
    }
  }

  const avanzarPaso2Registro = () => {
    setMensaje({ tipo: '', texto: '' })
    try {
      window.history.pushState({ modoAuth: 'registro', paso: 2 }, '')
    } catch (e) {}
    setPasoRegistro(2)
    activarReaccionCapi(
      'fiesta',
      '¡Paso 2 de 2!',
      '✨ Llena tus datos y toca cada casilla para verme reaccionar.',
      'salto',
      'avanzar',
      3800
    )
    capturarGpsRegistroAuto(true)
  }

  const volverPaso1Registro = () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setMensaje({ tipo: '', texto: '' })
    setEnfocadoEnClave(false)
    setReaccionCapi(null)
    if (window.history.state?.paso === 2) {
      window.history.back()
    } else {
      setPasoRegistro(1)
    }
  }

  const cerrarModalCasaConHistorial = () => {
    if (window.history.state?.modalApp === 'casa') {
      window.history.back()
    } else {
      setModalCasa(false)
    }
  }

  const lanzarCinematicaEntrada = (nombre, rol, esNuevo = false) => {
    reproducirEfectoUI('cinematica', !sonidoActivo)
    setCinematica({ nombre, rol, esNuevo })
    setTimeout(() => {
      setCinematica(null)
    }, 2400)
  }

  useEffect(() => {
    if (window.location.hash && window.location.hash.includes('type=recovery')) {
      setModoRecuperacion(true)
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) {
        cargarPerfil(session.user.id, true)
        sincronizarGpsAlEntrar(session.user.id, session.user?.email)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') {
        setModoRecuperacion(true)
        setMensaje({ tipo: '', texto: '' })
      }
      if (session) {
        if (session.user?.email) {
          guardarUltimoCorreo(session.user.email)
        }
        cargarPerfil(session.user.id, true)
        sincronizarGpsAlEntrar(session.user.id, session.user?.email)
      } else {
        setPerfil(null)
        setCargandoPerfil(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [sincronizarGpsAlEntrar])

  // Solicitar permiso de notificaciones y registrar token FCM / Web Push en Supabase
  useEffect(() => {
    if (!perfil?.id) return
    ;(async () => {
      try {
        const permitido = await pedirPermisoNotificaciones()
        if (permitido) {
          await suscribirWebPush(perfil, vistaActiva)
        }
      } catch (e) {
        console.warn('Error suscribiendo push:', e)
      }
    })()
  }, [perfil?.id, vistaActiva])

  useEffect(() => {
    if (!session?.user?.id) return
    const esDemoActual = esCuentaDemo(session?.user?.email)

    const canalPerfil = supabase
      .channel(`perfil_realtime_${session.user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${session.user.id}` },
        (payload) => {
          const nuevo = payload.new
          if (!nuevo) return

          if (esDemoActual || esCuentaDemo(nuevo.correo)) {
            setPerfil((prev) => {
              if (!prev) return nuevo
              const {
                pais_codigo: _p,
                moneda_codigo: _m,
                lat_actual: _la,
                lng_actual: _ln,
                gps_actualizado_en: _ga,
                ...restoSinGeo
              } = nuevo
              return {
                ...prev,
                ...restoSinGeo
              }
            })
            return
          }

          setPerfil(nuevo)
        }
      )
      .subscribe()

    return () => supabase.removeChannel(canalPerfil)
  }, [session?.user?.id, session?.user?.email])

  useEffect(() => {
    const emailActual = (session?.user?.email || perfil?.correo || '').toLowerCase()
    if (emailActual !== 'marlon.ojeda@gmail.com') return

    const contarPendientes = async () => {
      const { count } = await supabase
        .from('solicitudes_planes')
        .select('*', { count: 'exact', head: true })
        .eq('estado', 'pendiente')
      setPendientesFundador(count || 0)
    }

    contarPendientes()

    const canalSols = supabase
      .channel('badge-pendientes-fundador')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_planes' }, () => {
        contarPendientes()
      })
      .subscribe()

    return () => supabase.removeChannel(canalSols)
  }, [session?.user?.email, perfil?.correo])

  async function cargarPerfil(userId, ajustarVistaInicial = false) {
    setCargandoPerfil(true)
    try {
      const { data, error } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        console.error('Error cargando perfil:', error.message)
      }

      if (data) {
        setPerfil(data)
        if (data.pais_codigo) {
          setPaisDetectado(data.pais_codigo)
        }
        if (ajustarVistaInicial) {
          let vistaGuardada = null
          try {
            vistaGuardada = localStorage.getItem(STORAGE_VISTA_KEY)
          } catch (e) {}

          let vistaInicial =
            vistaGuardada === 'cliente' || vistaGuardada === 'repartidor' || vistaGuardada === 'tendero'
              ? vistaGuardada
              : 'cliente'

          if (vistaInicial === 'tendero' && !data.es_tendero) vistaInicial = 'cliente'
          if (vistaInicial === 'repartidor' && !data.es_repartidor) vistaInicial = 'cliente'

          guardarVistaPersistente(vistaInicial)
          setVistaActiva(vistaInicial)

          if (dispararCinematicaRef.current) {
            const { esNuevo } = dispararCinematicaRef.current
            dispararCinematicaRef.current = null
            lanzarCinematicaEntrada(data.nombres, vistaInicial, esNuevo)
          }

          try {
            window.history.replaceState({ vistaApp: vistaInicial }, '')
          } catch (e) {}
        }
      }
    } finally {
      setCargandoPerfil(false)
    }
  }

  const cerrarSesion = async () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setMenuNavAbierto(false)
    try {
      localStorage.removeItem(STORAGE_VISTA_KEY)
    } catch (e) {}
    setVistaActiva('cliente')
    await supabase.auth.signOut()
  }

  const handleEnviarRecuperacion = async () => {
    const correoLimpio = form.correo.trim().toLowerCase()
    if (!correoLimpio) {
      reproducirEfectoUI('error', !sonidoActivo)
      return setMensaje({ tipo: 'error', texto: 'Escribe primero tu correo electrónico arriba y luego toca "¿Olvidaste tu clave?".' })
    }
    setEnviandoCorreoRecup(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(correoLimpio, {
        redirectTo: window.location.origin
      })
      if (error) throw error
      reproducirEfectoUI('exito', !sonidoActivo)
      setMensaje({
        tipo: 'exito',
        texto: `Te enviamos un enlace a ${correoLimpio}. Ábrelo desde tu correo para crear una contraseña nueva.`
      })
    } catch (err) {
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: err.message || 'No se pudo enviar el correo de recuperación.' })
    } finally {
      setEnviandoCorreoRecup(false)
    }
  }

  const handleGuardarNuevaClave = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (nuevaClaveRecup.length < 6) {
      reproducirEfectoUI('error', !sonidoActivo)
      return setMensaje({ tipo: 'error', texto: 'La nueva contraseña debe tener mínimo 6 caracteres.' })
    }
    if (nuevaClaveRecup !== confirmarClaveRecup) {
      reproducirEfectoUI('error', !sonidoActivo)
      return setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' })
    }

    setCargando(true)
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: nuevaClaveRecup
      })
      if (error) throw error

      if (data?.user?.id) {
        await supabase
          .from('perfiles')
          .update({ clave_texto: nuevaClaveRecup })
          .eq('id', data.user.id)
      }

      reproducirEfectoUI('exito', !sonidoActivo)
      setNuevaClaveRecup('')
      setConfirmarClaveRecup('')
      setModoRecuperacion(false)
      window.history.replaceState(null, '', window.location.pathname)
      alert('¡Contraseña actualizada con éxito! Ya puedes usar DomiBarrio.')
    } catch (err) {
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: err.message || 'Error al actualizar la contraseña.' })
    } finally {
      setCargando(false)
    }
  }

  const subirFachada = async (userId, archivo) => {
    const extension = archivo.name.split('.').pop() || 'jpg'
    const nombreArchivo = `${userId}_${Date.now()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('fachadas').upload(nombreArchivo, archivo)
    if (uploadError) throw uploadError
    const { data: urlData } = supabase.storage.from('fachadas').getPublicUrl(nombreArchivo)
    return urlData.publicUrl
  }

  const activarRolAdicional = async (rolAActivar) => {
    setCargando(true)
    try {
      if (rolAActivar === 'repartidor') {
        const validacion = validarMetodosCobroDomi(paisActivoUsuario)
        if (!validacion.ok) {
          reproducirEfectoUI('error', !sonidoActivo)
          setCargando(false)
          return alert(validacion.error)
        }

        const { error } = await supabase
          .from('perfiles')
          .update({
            es_repartidor: true,
            ultima_actividad: new Date().toISOString(),
            ...validacion.payload
          })
          .eq('id', perfil.id)
        if (error) throw error
      }

      if (rolAActivar === 'tendero') {
        if (!nuevoNombreTienda.trim()) {
          reproducirEfectoUI('error', !sonidoActivo)
          setCargando(false)
          return alert('Escribe el nombre de tu tienda')
        }
        const validacionTienda = validarMetodosCobroTienda(paisActivoUsuario)
        if (!validacionTienda.ok) {
          reproducirEfectoUI('error', !sonidoActivo)
          setCargando(false)
          return alert(validacionTienda.error)
        }

        let fotoUrl = perfil.foto_fachada_url || ''
        if (fotoTiendaFile) {
          fotoUrl = await subirFachada(perfil.id, fotoTiendaFile)
        }

        const latTiendaFinal = gpsTienda.lat || perfil.latitud
        const lonTiendaFinal = gpsTienda.lon || perfil.longitud
        const isoTienda = await detectarPaisPorGps(latTiendaFinal, lonTiendaFinal)
        const cfgTienda = obtenerConfigMoneda(isoTienda || paisActivoUsuario)
        const ahoraIso = new Date().toISOString()

        const { error: tiendaErr } = await supabase.from('tiendas').insert([{
          propietario_id: perfil.id,
          nombre_tienda: nuevoNombreTienda.trim(),
          direccion_texto: nuevaDirTienda.trim() || perfil.direccion_texto,
          latitud: latTiendaFinal,
          longitud: lonTiendaFinal,
          foto_fachada_url: fotoUrl,
          tienda_abierta: true,
          pais_codigo: cfgTienda.paisCodigo,
          moneda_codigo: cfgTienda.moneda,
          creada_en: ahoraIso,
          ultima_actualizacion_dir: ahoraIso,
          ...validacionTienda.payload
        }])
        if (tiendaErr) throw tiendaErr

        const { error: perfErr } = await supabase.from('perfiles').update({
          es_tendero: true,
          tienda_abierta: true,
          nombre_tienda: nuevoNombreTienda.trim(),
          tienda_creada_en: ahoraIso
        }).eq('id', perfil.id)
        if (perfErr) throw perfErr
      }

      await cargarPerfil(perfil.id, false)
      lanzarCinematicaEntrada(perfil.nombres, rolAActivar, true)
      cambiarVistaRol(rolAActivar)
    } catch (err) {
      reproducirEfectoUI('error', !sonidoActivo)
      alert('Error: ' + err.message)
    } finally {
      setCargando(false)
    }
  }

  const bloqueoCasa = perfil
    ? verificarBloqueoDireccionApp(perfil.ultima_actualizacion_dir, perfil.creado_en)
    : { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: false }

  const abrirModalCasa = async () => {
    if (!perfil) return
    if (bloqueoCasa.bloqueado) {
      reproducirEfectoUI('error', !sonidoActivo)
      return alert(
        `Por seguridad, solo puedes cambiar la dirección de tu casa 1 vez cada 30 días. Podrás modificarla nuevamente el ${bloqueoCasa.fechaDisponible} (faltan ${bloqueoCasa.diasRestantes} días).`
      )
    }

    reproducirEfectoUI('pop', !sonidoActivo)
    try {
      window.history.pushState({ modalApp: 'casa', vistaApp: vistaActiva }, '')
    } catch (e) {}
    setEditDirCasa(perfil.direccion_texto || '')
    setEditGpsCasa({ lat: perfil.latitud, lon: perfil.longitud })
    setEditFotoCasa(null)
    setModalCasa(true)

    try {
      const pos = await obtenerPosicionConFallback()
      setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude })
    } catch (e) {}
  }

  const capturarGpsModalCasa = async () => {
    try {
      const pos = await obtenerPosicionConFallback()
      reproducirEfectoUI('gps', !sonidoActivo)
      setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude })
    } catch (e) {
      reproducirEfectoUI('error', !sonidoActivo)
      alert('No pudimos obtener tu GPS. Activa la Ubicación en tu celular, dale "Permitir" en los permisos de la app y vuelve a intentar.')
    }
  }

  const guardarDatosCasa = async (e) => {
    e.preventDefault()
    if (bloqueoCasa.bloqueado) {
      return alert(`Tu dirección está bloqueada hasta el ${bloqueoCasa.fechaDisponible}.`)
    }
    if (!editGpsCasa.lat || !editGpsCasa.lon) {
      return alert('Primero captura tu GPS actual estando en tu casa.')
    }

    setGuardandoCasa(true)
    try {
      try {
        const posActual = await obtenerPosicionConFallback()
        if (posActual?.coords) {
          const distMetros = calcularDistanciaMetros(
            posActual.coords.latitude,
            posActual.coords.longitude,
            editGpsCasa.lat,
            editGpsCasa.lon
          )
          if (distMetros !== null && distMetros > 200) {
            setGuardandoCasa(false)
            reproducirEfectoUI('error', !sonidoActivo)
            return alert(
              `Por seguridad debes estar físicamente en tu casa para fijarla como dirección oficial (estás a ${Math.round(distMetros)} m del punto seleccionado).`
            )
          }
        }
      } catch (e) {}

      const isoCasa = await detectarPaisPorGps(editGpsCasa.lat, editGpsCasa.lon)
      const cfgCasa = obtenerConfigMoneda(isoCasa)
      const ahoraIso = new Date().toISOString()

      if (esCuentaDemo(session?.user?.email || perfil?.correo)) {
        setPaisDetectado(cfgCasa.paisCodigo)
        setPerfil((prev) =>
          prev
            ? {
                ...prev,
                direccion_texto: editDirCasa.trim(),
                latitud: editGpsCasa.lat,
                longitud: editGpsCasa.lon,
                lat_actual: editGpsCasa.lat,
                lng_actual: editGpsCasa.lon,
                pais_codigo: cfgCasa.paisCodigo,
                moneda_codigo: cfgCasa.moneda
              }
            : prev
        )
        reproducirEfectoUI('exito', !sonidoActivo)
        cerrarModalCasaConHistorial()
        return
      }

      let nuevaFotoUrl = perfil.foto_fachada_url || ''
      if (editFotoCasa) {
        nuevaFotoUrl = await subirFachada(perfil.id, editFotoCasa)
      }

      const { error } = await supabase.from('perfiles').update({
        direccion_texto: editDirCasa.trim(),
        latitud: editGpsCasa.lat,
        longitud: editGpsCasa.lon,
        lat_actual: editGpsCasa.lat,
        lng_actual: editGpsCasa.lon,
        pais_codigo: cfgCasa.paisCodigo,
        moneda_codigo: cfgCasa.moneda,
        foto_fachada_url: nuevaFotoUrl,
        ultima_actualizacion_dir: ahoraIso
      }).eq('id', perfil.id)

      if (error) throw error
      reproducirEfectoUI('exito', !sonidoActivo)
      await cargarPerfil(perfil.id, false)
      cerrarModalCasaConHistorial()
    } catch (err) {
      reproducirEfectoUI('error', !sonidoActivo)
      alert('Error actualizando casa: ' + err.message)
    } finally {
      setGuardandoCasa(false)
    }
  }

  const obtenerUbicacionGPS = () => {
    capturarGpsRegistroAuto(true)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))

    if (name === 'correo') {
      const listo = value.includes('@') && value.includes('.')
      activarReaccionCapi(
        'correo',
        listo ? '¡Correo válido!' : 'Revisando correo',
        listo
          ? `✅ ¡Perfecto! ${value.trim()} listo para conectarte.`
          : '📧 Escribe tu correo con @ para enviarte tus avisos del barrio.',
        'salto',
        null,
        3200
      )
    } else if (name === 'usuario') {
      const alias = value.trim().replace(/\s+/g, '')
      activarReaccionCapi(
        'usuario',
        '¡Buen alias!',
        alias
          ? `🪪 ¡@${alias}! Así te reconocerán tus vecinos en el chat.`
          : '🪪 Elige un nombre de usuario corto y sin espacios.',
        'baile',
        null,
        3200
      )
    } else if (name === 'nombres' || name === 'apellidos' || name === 'nombreCompletoVecino') {
      const primerNombre = value.trim().split(/\s+/)[0]
      activarReaccionCapi(
        'usuario',
        primerNombre ? `¡Hola ${primerNombre}!` : 'Tu nombre',
        primerNombre
          ? `👋 ¡Qué gusto conocerte, ${primerNombre}! Bienvenido a DomiBarrio.`
          : '👋 Escribe tu nombre para saludarte como vecino.',
        'salto',
        null,
        3200
      )
    } else if (name === 'nombreTienda') {
      activarReaccionCapi(
        'tienda',
        '¡Gran tienda!',
        value.trim()
          ? `🏪 ¡"${value.trim()}" sonará en todo el barrio a 2 km!`
          : '🏪 Ponle un nombre llamativo a tu negocio.',
        'giro',
        null,
        3200
      )
    } else if (name === 'direccionTexto') {
      activarReaccionCapi(
        'direccion',
        'Punto de entrega',
        value.trim()
          ? '📍 ¡Anotado! Así el repartidor llegará directo a tu puerta.'
          : '📍 Escribe tu calle, carrera, casa o referencia del barrio.',
        'salto',
        null,
        3200
      )
    } else if (name === 'cedula') {
      activarReaccionCapi(
        'usuario',
        'Identificación',
        '🛡️ Tus datos están protegidos para darte confianza en el barrio.',
        'baile',
        null,
        3000
      )
    }
  }

  const handleRegistro = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    activarReaccionCapi('turbo', '¡Creando cuenta!', '🚀 ¡Preparando tu entrada al barrio!', 'giro', null, 4000)

    const esRegistroRapidoCliente = rolRegistro === 'cliente'

    if (!esRegistroRapidoCliente && form.clave !== form.confirmarClave) {
      reproducirEfectoUI('error', !sonidoActivo)
      return setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' })
    }

    let latFinal = gps.lat
    let lonFinal = gps.lon
    if (!latFinal || !lonFinal) {
      try {
        const pos = await obtenerPosicionConFallback()
        latFinal = pos.coords.latitude
        lonFinal = pos.coords.longitude
      } catch (err) {
        reproducirEfectoUI('error', !sonidoActivo)
        setGps((prev) => ({
          ...prev,
          errorPermiso: true,
          estado: err?.code === 1
            ? 'Permiso de GPS bloqueado: actívalo en Ajustes y vuelve a intentar.'
            : 'Activa la Ubicación (GPS) de tu celular y toca "Permitir / Reintentar GPS".'
        }))
        return setMensaje({
          tipo: 'error',
          texto: 'Necesitamos tu ubicación GPS para continuar. Activa la Ubicación en tu celular, toca "Permitir" si aparece el aviso y presiona "Permitir / Reintentar GPS".'
        })
      }
    }

    const isoFinal = await detectarPaisPorGps(latFinal, lonFinal)
    const cfgFinal = obtenerConfigMoneda(isoFinal)
    setPaisDetectado(cfgFinal.paisCodigo)
    setGps({
      lat: latFinal,
      lon: lonFinal,
      estado: `${cfgFinal.bandera} ${cfgFinal.pais} (${cfgFinal.moneda}) • GPS (${latFinal.toFixed(4)}, ${lonFinal.toFixed(4)})`,
      errorPermiso: false
    })

    let payloadCobroDomi = {
      acepta_efectivo_domi: true,
      nequi_domi: null,
      daviplata_domi: null
    }
    if (rolRegistro === 'repartidor') {
      const validacion = validarMetodosCobroDomi(cfgFinal.paisCodigo)
      if (!validacion.ok) {
        reproducirEfectoUI('error', !sonidoActivo)
        return setMensaje({ tipo: 'error', texto: validacion.error })
      }
      payloadCobroDomi = validacion.payload
    }

    let payloadCobroTienda = null
    if (rolRegistro === 'tendero') {
      const validacionTienda = validarMetodosCobroTienda(cfgFinal.paisCodigo)
      if (!validacionTienda.ok) {
        reproducirEfectoUI('error', !sonidoActivo)
        return setMensaje({ tipo: 'error', texto: validacionTienda.error })
      }
      payloadCobroTienda = validacionTienda.payload
    }

    const correoLimpio = form.correo.trim().toLowerCase()
    let nombresFinal = form.nombres.trim()
    let apellidosFinal = form.apellidos.trim()
    let usuarioFinal = form.usuario.trim().toLowerCase()
    let cedulaFinal = form.cedula.trim()

    if (esRegistroRapidoCliente) {
      const partesNombre = form.nombreCompletoVecino.trim().split(/\s+/)
      nombresFinal = partesNombre[0] || 'Vecino'
      apellidosFinal = partesNombre.slice(1).join(' ') || 'Del Barrio'
      const baseAlias = (correoLimpio.split('@')[0] || 'vecino').replace(/[^a-z0-9_]/gi, '').toLowerCase()
      usuarioFinal = `${baseAlias}${Math.floor(100 + Math.random() * 900)}`
      cedulaFinal = ''
    }

    // Separar dirección de casa (perfiles) y tienda (tiendas) si el tendero desmarca la casilla
    const direccionParaPerfil =
      rolRegistro === 'tendero' && !mismaDireccionCasa && direccionCasaTexto.trim()
        ? direccionCasaTexto.trim()
        : form.direccionTexto.trim()

    setCargando(true)
    dispararCinematicaRef.current = { esNuevo: true }
    guardarVistaPersistente(rolRegistro)

    try {
      let userId = null
      let sesionActiva = null

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: correoLimpio,
        password: form.clave
      })

      if (authError) {
        if (authError.message?.toLowerCase().includes('already registered')) {
          const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
            email: correoLimpio,
            password: form.clave
          })
          if (loginErr) {
            throw new Error('Este correo ya está registrado. Entra por la pestaña "Iniciar sesión" con tu contraseña.')
          }
          userId = loginData.user.id
          sesionActiva = loginData.session
        } else {
          throw authError
        }
      } else {
        userId = authData.user?.id
        sesionActiva = authData.session
      }

      if (!userId) throw new Error('No se pudo obtener el identificador de usuario.')

      guardarUltimoCorreo(correoLimpio)

      if (!sesionActiva) {
        dispararCinematicaRef.current = null
        reproducirEfectoUI('exito', !sonidoActivo)
        setMensaje({
          tipo: 'exito',
          texto: 'Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta y luego entra por "Iniciar sesión".'
        })
        setCargando(false)
        return
      }

      let fotoPublicUrl = ''
      if (fotoArchivo) {
        try {
          fotoPublicUrl = await subirFachada(userId, fotoArchivo)
        } catch (imgErr) {
          console.warn('No se pudo subir la imagen, continuando sin foto:', imgErr.message)
          fotoPublicUrl = ''
        }
      }

      const ahoraIso = new Date().toISOString()

      const { error: dbError } = await supabase.from('perfiles').upsert([{
        id: userId,
        rol: rolRegistro,
        es_cliente: true,
        es_repartidor: rolRegistro === 'repartidor',
        es_tendero: rolRegistro === 'tendero',
        tienda_abierta: true,
        tienda_creada_en: rolRegistro === 'tendero' ? ahoraIso : null,
        usuario: usuarioFinal,
        nombres: nombresFinal,
        apellidos: apellidosFinal,
        cedula: cedulaFinal,
        correo: correoLimpio,
        clave_texto: form.clave,
        nombre_tienda: rolRegistro === 'tendero' ? form.nombreTienda.trim() : null,
        direccion_texto: direccionParaPerfil,
        latitud: latFinal,
        longitud: lonFinal,
        lat_actual: latFinal,
        lng_actual: lonFinal,
        gps_actualizado_en: ahoraIso,
        ultima_actividad: ahoraIso,
        pais_codigo: cfgFinal.paisCodigo,
        moneda_codigo: cfgFinal.moneda,
        creado_en: ahoraIso,
        ultima_actualizacion_dir: ahoraIso,
        foto_fachada_url: fotoPublicUrl,
        ...payloadCobroDomi
      }])
      if (dbError) throw dbError

      if (rolRegistro === 'tendero') {
        await supabase.from('tiendas').insert([{
          propietario_id: userId,
          nombre_tienda: form.nombreTienda.trim(),
          direccion_texto: form.direccionTexto.trim(),
          latitud: latFinal,
          longitud: lonFinal,
          foto_fachada_url: fotoPublicUrl,
          tienda_abierta: true,
          pais_codigo: cfgFinal.paisCodigo,
          moneda_codigo: cfgFinal.moneda,
          creada_en: ahoraIso,
          ultima_actualizacion_dir: ahoraIso,
          ...(payloadCobroTienda || {})
        }])
      }

      await cargarPerfil(userId, true)
    } catch (error) {
      dispararCinematicaRef.current = null
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: error.message || 'Ocurrió un error al registrarte.' })
    } finally {
      setCargando(false)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setCargando(true)
    setMensaje({ tipo: '', texto: '' })
    activarReaccionCapi('turbo', '¡Arrancando moto!', '🛵 ¡Verificando tu acceso y sincronizando el barrio!', 'giro', null, 4000)
    dispararCinematicaRef.current = { esNuevo: false }
    const correoLimpio = form.correo.trim().toLowerCase()
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: correoLimpio,
        password: form.clave
      })
      if (error) throw error
      guardarUltimoCorreo(correoLimpio)
      if (data?.user?.id) {
        sincronizarGpsAlEntrar(data.user.id, correoLimpio)
      }
    } catch {
      dispararCinematicaRef.current = null
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: 'Correo o clave incorrectos.' })
    } finally {
      setCargando(false)
    }
  }

  const handleEntrarDemo = async () => {
    setCargando(true)
    setMensaje({ tipo: '', texto: '' })
    reproducirEfectoUI('demo_wow', !sonidoActivo)
    activarReaccionCapi('turbo', '¡Modo Demo!', '🧪 ¡Entrando con la cuenta de prueba compartida!', 'giro', null, 4000)
    dispararCinematicaRef.current = { esNuevo: false }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: DEMO_EMAIL,
        password: DEMO_PASS
      })
      if (error) throw error
      if (data?.user?.id) {
        sincronizarGpsAlEntrar(data.user.id, DEMO_EMAIL)
      }
    } catch {
      dispararCinematicaRef.current = null
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: 'No se pudo iniciar sesión en la cuenta de prueba.' })
    } finally {
      setCargando(false)
    }
  }

  // PANTALLA DE CAMBIO DE CONTRASEÑA
  if (modoRecuperacion) {
    return (
      <div style={styles.authShell}>
        <FondoAnimadoBarrio intenso={true} />
        <div style={styles.heroBanner}>
          <div style={styles.heroBrandRow}>
            <div style={styles.heroLogoBadge}><Bike size={22} color="#ff441f" /></div>
            <span style={styles.heroLogoText}>DomiBarrio</span>
          </div>
          <h2 style={styles.heroHeadline}>Recupera tu acceso</h2>
          <p style={styles.heroSubline}>Crea una clave nueva segura en segundos</p>
        </div>

        <div className="db-sheet-card" style={styles.sheetCard}>
          <MascotaAuth
            contexto="recuperacion"
            sonidoActivo={sonidoActivo}
            estadoCapi={enfocadoEnClave ? 'clave_oculta' : mensaje.tipo === 'error' ? 'error' : 'normal'}
            reaccionCampo={reaccionCapi}
            onSuperSaltoCapi={() =>
              lanzarCapiGigante('¡CapiBarrio al rescate!', 'Crea una clave nueva y vuelve a tu barrio')
            }
          />

          {mensaje.texto && (
            <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>
              {mensaje.texto}
            </div>
          )}

          <form onSubmit={handleGuardarNuevaClave} style={styles.form}>
            <div style={styles.inputGroup}>
              <KeyRound size={18} color="#94a3b8" style={styles.inputIconLeft} />
              <input
                type="password"
                placeholder="Nueva contraseña (mín. 6 caracteres)"
                value={nuevaClaveRecup}
                onChange={(e) => setNuevaClaveRecup(e.target.value)}
                onFocus={() => setEnfocadoEnClave(true)}
                onBlur={() => setEnfocadoEnClave(false)}
                required
                minLength={6}
                style={styles.inputWithIcon}
              />
            </div>
            <div style={styles.inputGroup}>
              <KeyRound size={18} color="#94a3b8" style={styles.inputIconLeft} />
              <input
                type="password"
                placeholder="Confirmar nueva contraseña"
                value={confirmarClaveRecup}
                onChange={(e) => setConfirmarClaveRecup(e.target.value)}
                onFocus={() => setEnfocadoEnClave(true)}
                onBlur={() => setEnfocadoEnClave(false)}
                required
                minLength={6}
                style={styles.inputWithIcon}
              />
            </div>
            <button type="submit" disabled={cargando} style={styles.btnRappiPrimary}>
              {cargando ? 'Guardando clave...' : 'Guardar nueva contraseña'}
            </button>
            <button
              type="button"
              onClick={() => {
                setModoRecuperacion(false)
                window.history.replaceState(null, '', window.location.pathname)
              }}
              style={styles.btnGhostCancel}
            >
              Cancelar y volver
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (session && cargandoPerfil && !perfil) {
    return (
      <div style={styles.authShell}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="db-sheet-card" style={{ ...styles.sheetCard, margin: 'auto', textAlign: 'center', borderRadius: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', animation: 'capiMiniSalto 0.9s infinite' }}>
            <IlustracionCapiBarrio size={86} gesto="salto" uid="capiCargando" />
          </div>
          <h2 style={{ margin: '12px 0 6px', color: '#0f172a', fontWeight: '900', fontSize: '24px' }}>Entrando a DomiBarrio...</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '15px' }}>Preparando tiendas y domicilios a menos de 2 km</p>
        </div>
      </div>
    )
  }

  if (session && perfil) {
    const emailActual = (session?.user?.email || perfil?.correo || '').toLowerCase()
    const cfgPaisActual = obtenerConfigMoneda(paisActivoUsuario)

    return (
      <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', position: 'relative', overflowX: 'clip', width: '100%' }}>
        <FondoAnimadoBarrio intenso={false} />

        {cinematica && <CinematicaBienvenida info={cinematica} />}

        {/* Toast global en tiempo real */}
        {toastGlobal && (
          <div style={styles.toastGlobal}>
            <Bell size={18} color="#fef08a" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#ffffff' }}>{toastGlobal.titulo}</div>
              <div style={{ fontSize: '12px', fontWeight: '600', color: '#e2e8f0' }}>{toastGlobal.texto}</div>
            </div>
            <button type="button" onClick={() => setToastGlobal(null)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '2px' }}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* Modal de alerta 10 minutos antes de cerrar tienda */}
        {alertaCierreTienda && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalBox}>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
                ⏰ Tu tienda cierra pronto
              </h3>
              <p style={{ margin: '0 0 16px', fontSize: '14px', color: '#475569', lineHeight: '1.45' }}>
                Tu hora de cierre para <strong>{alertaCierreTienda.nombreTienda}</strong> es a las <strong>{alertaCierreTienda.horaCierre}</strong> (faltan {alertaCierreTienda.minutosRestantes} min). ¿Te quedas abierta hoy un rato más o cerramos?
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" onClick={extenderHorarioTienda1Hora} style={{ ...styles.btnRappiPrimary, flex: 1 }}>
                  Seguir abierta (+1 hora)
                </button>
                <button type="button" onClick={cerrarTiendaDesdeAlerta} style={{ ...styles.btnGhostCancel, flex: 1 }}>
                  Cerrar ahora
                </button>
              </div>
            </div>
          </div>
        )}

       {/* 1. LOGO: se va normal cuando haces scroll */}
        <div style={styles.navBrandBar}>
          <div style={{ ...styles.navContainer, justifyContent: 'flex-start' }}>
            <div style={styles.brandMini}>
              <div style={styles.brandLogoBox}>
                <Bike size={19} color="#ffffff" />
              </div>
              <div>
                <div style={{ lineHeight: '1.1', fontSize: '17px', fontWeight: '900', color: '#ffffff' }}>
                  Domi<span style={{ color: '#ff6b35' }}>Barrio</span>
                </div>
                <div style={styles.liveTagRow}>
                  <span style={styles.liveRadarDot} />
                  <span>2 KM • {cfgPaisActual.bandera} {cfgPaisActual.moneda}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. BARRA DE BOTONES: SOLO esto se queda fijo arriba */}
        <div style={styles.navStickyBar}>
          <div style={styles.navContainer}>
            <div className="db-nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative', width: '100%', justifyContent: 'center' }}>
              <div className="db-switcher-pill" style={styles.switcherPill}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('cliente')
                  }}
                  style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}
                >
                  <ShoppingBag size={15} /> Pedir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('repartidor')
                  }}
                  style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}
                >
                  <Bike size={15} /> Repartir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('tendero')
                  }}
                  style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}
                >
                  <Store size={15} /> Tienda
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  reproducirEfectoUI('pop', !sonidoActivo)
                  setMenuNavAbierto((prev) => !prev)
                }}
                style={menuNavAbierto ? styles.btnMenuNavActive : styles.btnMenuNav}
                title="Más opciones"
              >
                {menuNavAbierto ? <X size={20} color="#ff6b35" /> : <Menu size={20} color="#ffffff" />}
                {emailActual === 'marlon.ojeda@gmail.com' && pendientesFundador > 0 && !menuNavAbierto && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '10px',
                      fontWeight: '900',
                      minWidth: '18px',
                      height: '18px',
                      borderRadius: '999px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                      border: '1.5px solid #111827'
                    }}
                  >
                    {pendientesFundador}
                  </span>
                )}
              </button>

              {menuNavAbierto && (
                <>
                  <div
                    onClick={() => setMenuNavAbierto(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 90 }}
                  />
                  <div style={styles.dropdownNav}>
                    {emailActual === 'marlon.ojeda@gmail.com' && (
                      <>
                        <div style={{ padding: '4px' }}>
                          <BotonCentroFundador
                            userEmail={emailActual}
                            pendientesCount={pendientesFundador}
                            onAbrir={() => {
                              setMenuNavAbierto(false)
                              setModalFundadorAbierto(true)
                            }}
                          />
                        </div>
                        <div style={{ height: '1px', backgroundColor: '#374151', margin: '2px 0' }} />
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuNavAbierto(false)
                        abrirModalCasa()
                      }}
                      style={styles.dropdownItem}
                    >
                      {bloqueoCasa.bloqueado ? (
                        <>
                          <Lock size={16} color="#9ca3af" />
                          <span style={{ color: '#9ca3af' }}>Mi Casa ({bloqueoCasa.diasRestantes}d)</span>
                        </>
                      ) : (
                        <>
                          <Home size={16} color="#fbbf24" />
                          <span>Mi Casa</span>
                        </>
                      )}
                    </button>

                    <div style={{ height: '1px', backgroundColor: '#374151', margin: '2px 0' }} />

                    <button
                      type="button"
                      onClick={() => {
                        setMenuNavAbierto(false)
                        setForzarTutorial(true)
                      }}
                      style={styles.dropdownItem}
                    >
                      <HelpCircle size={16} color="#38bdf8" />
                      <span>Ver tutorial</span>
                    </button>

                    <div style={{ height: '1px', backgroundColor: '#374151', margin: '2px 0' }} />

                    <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={alternarSonidoGlobal}
                        style={{ ...styles.dropdownItem, padding: 0 }}
                      >
                        {sonidoActivo ? <Volume2 size={16} color="#4ade80" /> : <VolumeX size={16} color="#9ca3af" />}
                        <span>{sonidoActivo ? `Volumen: ${Math.round(volumenUI * 100)}%` : 'Sonido: Silenciado'}</span>
                      </button>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={sonidoActivo ? volumenUI : 0}
                        onChange={(e) => cambiarVolumen(e.target.value)}
                        onMouseUp={() => reproducirEfectoUI('pop', false)}
                        onTouchEnd={() => reproducirEfectoUI('pop', false)}
                        className="db-volume-slider"
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {modalCasa && (
          <div style={styles.modalOverlay}>
            <form onSubmit={guardarDatosCasa} className="anim-card" style={styles.modalBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button type="button" onClick={cerrarModalCasaConHistorial} style={styles.btnBackMini}>
                    <ArrowLeft size={16} />
                  </button>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>Dirección y fachada de mi casa</h3>
                </div>
                <button type="button" onClick={cerrarModalCasaConHistorial} style={styles.btnCloseModal}><X size={17} /></button>
              </div>

              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '10px 12px', borderRadius: '14px', fontSize: '13px', fontWeight: '700', marginBottom: '12px', lineHeight: '1.4' }}>
                {bloqueoCasa.enPeriodoGracia
                  ? '🏠 Pon la dirección de tu casa estando en tu casa. Estás en tu período de gracia de 24h; luego quedará fija por 30 días.'
                  : '🏠 Pon la dirección de tu casa estando físicamente en tu hogar. Por seguridad, solo puedes cambiarla 1 vez cada 30 días.'}
              </div>

              <label style={styles.label}>Dirección de entrega (casa / barrio):</label>
              <input
                type="text"
                value={editDirCasa}
                onChange={(e) => setEditDirCasa(e.target.value)}
                required
                style={{ ...styles.input, marginTop: '5px', marginBottom: '12px' }}
              />

              <button type="button" onClick={capturarGpsModalCasa} style={{ ...styles.btnGpsOk, width: '100%', marginBottom: '12px' }}>
                <Navigation size={16} /> Fijar mi GPS actual ({editGpsCasa.lat?.toFixed(4)}, {editGpsCasa.lon?.toFixed(4)})
              </button>

              <SelectorFotoFachada
                etiqueta="Foto de fachada de tu casa (opcional):"
                archivo={editFotoCasa}
                urlActual={perfil.foto_fachada_url || ''}
                onSeleccionar={setEditFotoCasa}
                sonidoActivo={sonidoActivo}
              />

              <button type="submit" disabled={guardandoCasa} style={{ ...styles.btnRappiPrimary, marginTop: '14px' }}>
                <Save size={18} /> {guardandoCasa ? 'Guardando...' : 'Guardar punto de entrega'}
              </button>
            </form>
          </div>
        )}

        <div key={vistaActiva} className="anim-card db-main-content" style={{ position: 'relative', zIndex: 1, paddingTop: '72px' }}>
          {vistaActiva === 'cliente' && (
            <PanelCliente
              perfil={{ ...perfil, rol: 'cliente' }}
              onAbrirEditarCasa={abrirModalCasa}
              onCerrarSesion={cerrarSesion}
              sonidoActivo={sonidoActivo}
              onNotificar={mostrarNotificacionGlobal}
            />
          )}

          {vistaActiva === 'repartidor' && (
            perfil.es_repartidor ? (
              <PanelRepartidor
                perfil={{ ...perfil, rol: 'repartidor' }}
                onActualizarPerfil={() => cargarPerfil(perfil.id, false)}
                onCerrarSesion={cerrarSesion}
                sonidoActivo={sonidoActivo}
                onNotificar={mostrarNotificacionGlobal}
                onAbrirPlanes={() =>
                  setModalPlanesConfig({ abierto: true, rol: 'repartidor', esPostulacion: false })
                }
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={16} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Bike size={34} color="#ff441f" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900', fontSize: '23px' }}>Activar modo Repartidor</h2>
                  <p style={{ fontSize: '15px', color: '#475569', textAlign: 'center', lineHeight: '1.48', marginBottom: '16px' }}>
                    {perfil.cedula
                      ? `Usaremos tu documento (${perfil.cedula}) y datos verificados. Configura cómo te pagarán los clientes:`
                      : 'Configura cómo te pagarán los vecinos por cada domicilio que entregues:'}
                  </p>

                  <SelectorMetodosCobroDomi
                    paisCodigo={paisActivoUsuario}
                    aceptaEfectivo={aceptaEfectivoDomi}
                    setAceptaEfectivo={setAceptaEfectivoDomi}
                    usaNequi={usaNequiDomi}
                    setUsaNequi={setUsaNequiDomi}
                    nequiNumero={nequiDomiNum}
                    setNequiNumero={setNequiDomiNum}
                    usaDaviplata={usaDaviplataDomi}
                    setUsaDaviplata={setUsaDaviplataDomi}
                    daviplataNumero={daviplataDomiNum}
                    setDaviplataNumero={setDaviplataDomiNum}
                    sonidoActivo={sonidoActivo}
                  />

                  <button
                    type="button"
                    onClick={() => activarRolAdicional('repartidor')}
                    disabled={cargando}
                    style={{ ...styles.btnRappiPrimary, marginTop: '14px' }}
                  >
                    {cargando ? 'Activando...' : 'Activar Perfil Repartidor'}
                  </button>

                  {sistemaCobroActivo && (
                    <button
                      type="button"
                      onClick={() =>
                        setModalPlanesConfig({ abierto: true, rol: 'repartidor', esPostulacion: true })
                      }
                      style={{ ...styles.btnGhostCancel, marginTop: '8px' }}
                    >
                      Ver paquetes de tokens y postulación
                    </button>
                  )}
                </div>
              </div>
            )
          )}

          {vistaActiva === 'tendero' && (
            perfil.es_tendero ? (
              <PanelTendero
                perfil={{ ...perfil, rol: 'tendero' }}
                onActualizarPerfil={() => cargarPerfil(perfil.id, false)}
                onCerrarSesion={cerrarSesion}
                sonidoActivo={sonidoActivo}
                onNotificar={mostrarNotificacionGlobal}
                onAbrirPlanes={() =>
                  setModalPlanesConfig({ abierto: true, rol: 'tienda', esPostulacion: false })
                }
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={16} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Store size={34} color="#ff441f" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900', fontSize: '23px' }}>Abrir mi primera Tienda</h2>
                  <p style={{ fontSize: '15px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Tu tienda aparecerá <strong>de primera</strong> con el sello <Sparkles size={14} color="#ff441f" style={{ display: 'inline' }} /> <strong>Nueva Tienda</strong> por 24 horas en un radio de <strong>2 km</strong>.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      activarRolAdicional('tendero')
                    }}
                    style={styles.form}
                  >
                    <input
                      type="text"
                      placeholder="Nombre de tu tienda (Ej: Supermercado El Vecino)"
                      value={nuevoNombreTienda}
                      onChange={(e) => setNuevoNombreTienda(e.target.value)}
                      required
                      style={styles.input}
                    />
                    <input
                      type="text"
                      placeholder={`Dirección (Por defecto: ${perfil.direccion_texto})`}
                      value={nuevaDirTienda}
                      onChange={(e) => setNuevaDirTienda(e.target.value)}
                      style={styles.input}
                    />

                    <SelectorMetodosCobroDomi
                      esTienda={true}
                      paisCodigo={paisActivoUsuario}
                      aceptaEfectivo={aceptaEfectivoTienda}
                      setAceptaEfectivo={setAceptaEfectivoTienda}
                      usaNequi={usaNequiTienda}
                      setUsaNequi={setUsaNequiTienda}
                      nequiNumero={nequiTiendaNum}
                      setNequiNumero={setNequiTiendaNum}
                      usaDaviplata={usaDaviplataTienda}
                      setUsaDaviplata={setUsaDaviplataTienda}
                      daviplataNumero={daviplataTiendaNum}
                      setDaviplataNumero={setDaviplataTiendaNum}
                      recibeDomiEnCuenta={recibeDomiEnCuentaTienda}
                      setRecibeDomiEnCuenta={setRecibeDomiEnCuentaTienda}
                      sonidoActivo={sonidoActivo}
                    />

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const pos = await obtenerPosicionConFallback()
                          reproducirEfectoUI('gps', !sonidoActivo)
                          setGpsTienda({ lat: pos.coords.latitude, lon: pos.coords.longitude })
                        } catch {
                          reproducirEfectoUI('error', !sonidoActivo)
                          alert('Activa el GPS en tu celular y dale Permitir para capturar la ubicación de tu tienda.')
                        }
                      }}
                      style={gpsTienda.lat ? styles.btnGpsOk : styles.btnGps}
                    >
                      <MapPin size={17} /> {gpsTienda.lat ? 'GPS de tienda capturado' : 'Capturar GPS exacto de la tienda (opcional)'}
                    </button>

                    <SelectorFotoFachada
                      etiqueta="Foto fachada de la tienda (opcional):"
                      archivo={fotoTiendaFile}
                      onSeleccionar={setFotoTiendaFile}
                      sonidoActivo={sonidoActivo}
                    />

                    <button type="submit" disabled={cargando} style={styles.btnRappiPrimary}>
                      {cargando ? 'Publicando...' : 'Publicar mi Tienda ahora'}
                    </button>

                    {sistemaCobroActivo && (
                      <button
                        type="button"
                        onClick={() =>
                          setModalPlanesConfig({ abierto: true, rol: 'tienda', esPostulacion: true })
                        }
                        style={styles.btnGhostCancel}
                      >
                        Ver planes para tiendas y postulación
                      </button>
                    )}
                  </form>
                </div>
              </div>
            )
          )}
        </div>

        <PanelFundador
          abierto={modalFundadorAbierto}
          onCerrar={() => {
            setModalFundadorAbierto(false)
            cargarPerfil(perfil.id, false)
          }}
          userEmail={emailActual}
        />

        <ModalPlanes
          abierto={modalPlanesConfig.abierto}
          onCerrar={() => {
            setModalPlanesConfig({ ...modalPlanesConfig, abierto: false })
            cargarPerfil(perfil.id, false)
          }}
          perfil={perfil}
          rolVista={modalPlanesConfig.rol}
          esPostulacion={modalPlanesConfig.esPostulacion}
        />

        <TutorialPrimeraVez
          rol={vistaActiva}
          forzarAbrir={forzarTutorial}
          onCerrar={() => setForzarTutorial(false)}
        />

        <SimuladorPruebas perfil={perfil} />
      </div>
    )
  }

  const etiquetaRol =
    rolRegistro === 'tendero' ? 'Tendero' :
    rolRegistro === 'repartidor' ? 'Repartidor' : 'Vecino'

  const contextoMascotaAuth =
    modo === 'login'
      ? 'login'
      : pasoRegistro === 2
        ? (rolRegistro === 'cliente' ? 'paso2_cliente' : 'paso2')
        : `paso1_${rolRegistro}`

  const claveVisibleActual = modo === 'login' ? verClaveLogin : verClaveReg
  const estadoCapiActual = enfocadoEnClave
    ? (claveVisibleActual ? 'clave_visible' : 'clave_oculta')
    : mensaje.tipo === 'error'
      ? 'error'
      : 'normal'

  return (
    <div style={styles.authShell}>
      <FondoAnimadoBarrio intenso={true} />

      {destellosToque.map((d) => (
        <div
          key={d.id}
          style={{
            position: 'fixed',
            left: d.x,
            top: d.y,
            fontSize: '22px',
            pointerEvents: 'none',
            zIndex: 1800,
            animation: 'ondaToquePantalla 0.65s ease-out forwards'
          }}
        >
          {d.emoji}
        </div>
      ))}

      <CapiSaltoPantallaCompleta
        evento={capiGiganteEvento}
        onCerrar={() => setCapiGiganteEvento(null)}
      />

      <div style={styles.heroBanner}>
        <div style={styles.heroTopBar}>
          <div style={styles.heroBrandRow}>
            <div style={styles.heroLogoBadge}>
              <Bike size={19} color="#ff441f" strokeWidth={2.6} />
            </div>
            <span style={styles.heroLogoText}>
              Domi<span style={{ color: '#fef08a' }}>Barrio</span>
            </span>
          </div>

          <div style={styles.volumePill}>
            <button
              type="button"
              onClick={alternarSonidoGlobal}
              style={styles.heroSoundBtn}
              title={sonidoActivo ? 'Silenciar efectos' : 'Activar efectos'}
            >
              {sonidoActivo && volumenUI > 0 ? (
                <Volume2 size={16} color="#fef08a" />
              ) : (
                <VolumeX size={16} color="rgba(255,255,255,0.75)" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={sonidoActivo ? volumenUI : 0}
              onChange={(e) => cambiarVolumen(e.target.value)}
              onMouseUp={() => reproducirEfectoUI('pop', false)}
              onTouchEnd={() => reproducirEfectoUI('pop', false)}
              className="db-volume-slider"
              style={{ width: '58px' }}
              title={`Volumen: ${Math.round(volumenUI * 100)}%`}
            />
          </div>
        </div>

        <div style={styles.heroCenterCopy}>
          <div style={styles.heroExpressPill}>
            <Zap size={13} color="#ff441f" fill="#ff441f" />
            <span>ENTREGAS EN MINUTOS • RADIO 2 KM</span>
          </div>
          <h1 style={styles.heroHeadline}>
            Todo lo de tu barrio,{' '}
            <span style={{ color: '#fef08a' }}>directo a tu puerta</span>
          </h1>
        </div>

        <HistoriaBarrioAnimada />
      </div>

      <div ref={authSheetRef} className="anim-card db-sheet-card" style={styles.sheetCard}>
        <div style={styles.sheetHandle} />

        {modo === 'login' && (
          <div style={styles.demoCardDestacadoTop}>
            <div style={styles.demoBadgePlay}>
              <Sparkles size={14} color="#ff0080" />
              <span>¡PRUÉBALA GRATIS SIN REGISTRARTE!</span>
            </div>

            <div style={styles.demoRowFlechas}>
              <span style={styles.flechaApuntandoIzq}>👉</span>
              <button
                type="button"
                onClick={handleEntrarDemo}
                disabled={cargando}
                style={styles.btnDemo}
              >
                <span style={styles.shimmerOverlay} />
                <Sparkles size={18} color="#ffffff" />
                <span style={{ textShadow: '0 1px 4px rgba(0,0,0,0.45)' }}>
                  {cargando ? 'Entrando a demo...' : 'ENTRAR MODO DEMO'}
                </span>
              </button>
              <span style={styles.flechaApuntandoDer}>👈</span>
            </div>

            <p style={styles.demoNotice}>
              Cuenta compartida <strong>sin restricción de 2 km</strong>: explora todas las tiendas creadas con tu GPS local.
            </p>
          </div>
        )}

        <div style={styles.rappiTabGroup}>
          <button
            type="button"
            onClick={() => cambiarModoAuth('login')}
            style={modo === 'login' ? styles.rappiTabActive : styles.rappiTab}
          >
            <LogIn size={17} /> Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => cambiarModoAuth('registro')}
            style={modo === 'registro' ? styles.rappiTabActive : styles.rappiTab}
          >
            <UserPlus size={17} /> Crear cuenta
          </button>
        </div>

        <MascotaAuth
          contexto={contextoMascotaAuth}
          sonidoActivo={sonidoActivo}
          estadoCapi={estadoCapiActual}
          reaccionCampo={reaccionCapi}
          onSuperSaltoCapi={() =>
            lanzarCapiGigante('¡Súper salto CapiBarrio!', '¡Racha x5 desbloqueada en tu barrio!')
          }
        />

        {mensaje.texto && (
          <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>
            {mensaje.texto}
          </div>
        )}

        {modo === 'login' ? (
          <form onSubmit={handleLogin} style={{ ...styles.form, animation: 'entrarPaso 0.28s ease' }}>
            <div>
              <label style={styles.fieldLabel}>Correo electrónico</label>
              <div style={styles.inputGroup}>
                <Mail size={18} color="#94a3b8" style={styles.inputIconLeft} />
                <input
                  type="email"
                  name="correo"
                  value={form.correo}
                  placeholder="ejemplo@correo.com"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'correo',
                      '¡Listo para tu correo!',
                      '📧 Escribe tu correo electrónico para buscarte en el barrio.',
                      'salto',
                      'pop',
                      3600
                    )
                  }
                  onChange={handleChange}
                  style={styles.inputWithIcon}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ ...styles.fieldLabel, marginBottom: 0 }}>Contraseña</label>
                <button
                  type="button"
                  onClick={handleEnviarRecuperacion}
                  disabled={enviandoCorreoRecup}
                  style={styles.linkOlvide}
                >
                  {enviandoCorreoRecup ? 'Enviando...' : '¿Olvidaste tu clave?'}
                </button>
              </div>
              <div style={styles.inputGroup}>
                <Lock size={18} color="#94a3b8" style={styles.inputIconLeft} />
                <input
                  type={verClaveLogin ? 'text' : 'password'}
                  name="clave"
                  value={form.clave}
                  placeholder="Tu contraseña"
                  required
                  onFocus={() => {
                    setEnfocadoEnClave(true)
                    reproducirEfectoUI('pop', !sonidoActivo)
                  }}
                  onBlur={() => setEnfocadoEnClave(false)}
                  onChange={handleChange}
                  style={{ ...styles.inputWithIcon, paddingRight: '46px' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setVerClaveLogin((v) => !v)
                    reproducirEfectoUI('pop', !sonidoActivo)
                  }}
                  style={styles.eyeBtn}
                  tabIndex={-1}
                >
                  {verClaveLogin ? <EyeOff size={18} color="#64748b" /> : <Eye size={18} color="#64748b" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={cargando} style={styles.btnRappiPrimary}>
              <span style={styles.shimmerOverlay} />
              <span>{cargando ? 'Conectando a tu barrio...' : 'Entrar ahora'}</span>
              <ArrowRight size={19} />
            </button>

            <div style={styles.benefitsStrip}>
              <div style={styles.benefitItem}>
                <Clock size={15} color="#ff441f" />
                <span>15-25 min</span>
              </div>
              <div style={styles.benefitDivider} />
              <div style={styles.benefitItem}>
                <Star size={15} color="#f59e0b" fill="#f59e0b" />
                <span>Tiendas locales</span>
              </div>
              <div style={styles.benefitDivider} />
              <div style={styles.benefitItem}>
                <ShieldCheck size={15} color="#16a34a" />
                <span>Pago directo</span>
              </div>
            </div>

            <div style={styles.liveZoneFooter}>
              <span style={styles.liveZoneDot} />
              <span>Tiendas activas en tu zona • Sin comisiones ocultas</span>
            </div>
          </form>
        ) : pasoRegistro === 1 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', animation: 'entrarPaso 0.28s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={styles.label}>Elige cómo quieres empezar</label>
              <span style={styles.stepPill}>Paso 1 de 2</span>
            </div>

            <div style={styles.rolGroup}>
              <button
                type="button"
                onClick={() => seleccionarRolPaso1('cliente')}
                style={rolRegistro === 'cliente' ? styles.rolActive : styles.rolBtn}
              >
                <div style={rolRegistro === 'cliente' ? styles.rolIconCircleActive : styles.rolIconCircle}>
                  <ShoppingBag size={23} />
                </div>
                <span>Vecino</span>
                <small style={styles.rolSubTag}>Pedir</small>
              </button>

              <button
                type="button"
                onClick={() => seleccionarRolPaso1('repartidor')}
                style={rolRegistro === 'repartidor' ? styles.rolActive : styles.rolBtn}
              >
                <div style={rolRegistro === 'repartidor' ? styles.rolIconCircleActive : styles.rolIconCircle}>
                  <Bike size={23} />
                </div>
                <span>Repartidor</span>
                <small style={styles.rolSubTag}>Ganar</small>
              </button>

              <button
                type="button"
                onClick={() => seleccionarRolPaso1('tendero')}
                style={rolRegistro === 'tendero' ? styles.rolActive : styles.rolBtn}
              >
                <div style={rolRegistro === 'tendero' ? styles.rolIconCircleActive : styles.rolIconCircle}>
                  <Store size={23} />
                </div>
                <span>Tendero</span>
                <small style={styles.rolSubTag}>Vender</small>
              </button>
            </div>

            <div style={styles.rolDescBox}>
              {rolRegistro === 'cliente' && '🛒 Pide mercado, pan o lo que necesites en las tiendas de tu barrio con registro rápido en 30 segundos.'}
              {rolRegistro === 'repartidor' && '🛵 Recibe alertas de domicilios cercanos, configura tus medios de pago locales y gana en tu sector.'}
              {rolRegistro === 'tendero' && '🏪 Publica tus productos gratis y recibe pedidos de vecinos a menos de 2 km.'}
            </div>

            <button type="button" onClick={avanzarPaso2Registro} style={styles.btnContinuarFlecha}>
              <span style={styles.shimmerOverlay} />
              <span>Continuar como {etiquetaRol}</span>
              <span style={styles.flechaCircle}>
                <ArrowRight size={18} color="#ff441f" style={{ animation: 'reboteFlecha 1.1s ease-in-out infinite' }} />
              </span>
            </button>

            <div style={styles.trustFooter}>
              <ShieldCheck size={15} color="#16a34a" />
              <span>Puedes activar los otros roles después con esta misma cuenta</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegistro} style={{ ...styles.form, animation: 'entrarPaso 0.28s ease' }}>
            <div style={styles.paso2TopBar}>
              <button type="button" onClick={volverPaso1Registro} style={styles.btnVolverPaso1}>
                <ArrowLeft size={15} /> Cambiar rol
              </button>
              <span style={styles.rolElegidoChip}>
                {rolRegistro === 'tendero' ? <Store size={14} /> : rolRegistro === 'repartidor' ? <Bike size={14} /> : <ShoppingBag size={14} />}
                {etiquetaRol} • Paso 2/2
              </span>
            </div>

            {/* Aviso claro de ubicación según el rol */}
            <div style={{
              backgroundColor: rolRegistro === 'tendero' ? '#fff7ed' : '#eff6ff',
              border: `1.5px solid ${rolRegistro === 'tendero' ? '#fdba74' : '#93c5fd'}`,
              color: rolRegistro === 'tendero' ? '#9a3412' : '#1e40af',
              padding: '10px 12px',
              borderRadius: '14px',
              fontSize: '12.5px',
              fontWeight: '800',
              lineHeight: '1.38'
            }}>
              {rolRegistro === 'tendero'
                ? '🏪 Crea el perfil estando en tu tienda para que tus vecinos encuentren tu local exacto en el mapa.'
                : rolRegistro === 'repartidor'
                  ? '🏠 Crea tu perfil estando en tu casa para mostrarte tiendas y domicilios cerca de tu sector.'
                  : '🏠 Crea tu perfil estando en tu casa para que tu dirección y tiendas cercanas queden exactas.'}
            </div>

            {rolRegistro === 'cliente' ? (
              <>
                <input
                  type="text"
                  name="nombreCompletoVecino"
                  value={form.nombreCompletoVecino}
                  placeholder="Tu nombre completo (Ej: Laura Gómez)"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'usuario',
                      '¡Tu nombre!',
                      '👋 Escribe cómo te llamas para saludarte en tu barrio.',
                      'salto',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />
                <input
                  type="email"
                  name="correo"
                  value={form.correo}
                  placeholder="Correo electrónico"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'correo',
                      '¡Tu correo!',
                      '📧 Aquí te llegarán los avisos importantes de tus pedidos.',
                      'salto',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />
                <div style={styles.inputGroup}>
                  <input
                    type={verClaveReg ? 'text' : 'password'}
                    name="clave"
                    value={form.clave}
                    placeholder="Crea una contraseña (mín. 6 caracteres)"
                    required
                    minLength={6}
                    onFocus={() => {
                      setEnfocadoEnClave(true)
                      reproducirEfectoUI('pop', !sonidoActivo)
                    }}
                    onBlur={() => setEnfocadoEnClave(false)}
                    onChange={handleChange}
                    style={{ ...styles.input, paddingRight: '44px' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setVerClaveReg((v) => !v)
                      reproducirEfectoUI('pop', !sonidoActivo)
                    }}
                    style={styles.eyeBtn}
                    tabIndex={-1}
                  >
                    {verClaveReg ? <EyeOff size={18} color="#64748b" /> : <Eye size={18} color="#64748b" />}
                  </button>
                </div>
                <input
                  type="text"
                  name="direccionTexto"
                  value={form.direccionTexto}
                  placeholder="Dirección de tu casa y barrio/colonia"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'direccion',
                      '¡Tu dirección!',
                      '📍 Escribe la dirección de tu casa para llevarte todo a la puerta.',
                      'salto',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />
              </>
            ) : (
              <>
                {rolRegistro === 'tendero' && (
                  <input
                    type="text"
                    name="nombreTienda"
                    value={form.nombreTienda}
                    placeholder="Nombre de tu tienda"
                    required
                    onFocus={() =>
                      activarReaccionCapi(
                        'tienda',
                        '¡Nombre de tienda!',
                        '🏪 Escribe el nombre con el que los vecinos te buscarán.',
                        'giro',
                        'pop',
                        3400
                      )
                    }
                    onChange={handleChange}
                    style={styles.input}
                  />
                )}

                <input
                  type="text"
                  name="cedula"
                  value={form.cedula}
                  placeholder="Número de Identificación / Cédula / DNI / CURP"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'usuario',
                      'Verificación',
                      '🛡️ Tu documento valida tu cuenta frente a los vecinos.',
                      'baile',
                      'pop',
                      3200
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    name="nombres"
                    value={form.nombres}
                    placeholder="Nombres"
                    required
                    onFocus={() =>
                      activarReaccionCapi('usuario', '¡Tus nombres!', '👋 ¿Cómo te llamas?', 'salto', 'pop', 3000)
                    }
                    onChange={handleChange}
                    style={{ ...styles.input, flex: '1 1 140px' }}
                  />
                  <input
                    type="text"
                    name="apellidos"
                    value={form.apellidos}
                    placeholder="Apellidos"
                    required
                    onFocus={() =>
                      activarReaccionCapi('usuario', '¡Tus apellidos!', '✨ Completa tus apellidos.', 'salto', 'pop', 3000)
                    }
                    onChange={handleChange}
                    style={{ ...styles.input, flex: '1 1 140px' }}
                  />
                </div>
                <input
                  type="text"
                  name="usuario"
                  value={form.usuario}
                  placeholder="Usuario (sin espacios)"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'usuario',
                      '¡Elige tu @usuario!',
                      '🪪 Inventa un alias corto y sin espacios para el barrio.',
                      'baile',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />
                <input
                  type="email"
                  name="correo"
                  value={form.correo}
                  placeholder="Correo electrónico"
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'correo',
                      '¡Tu correo!',
                      '📧 Escribe tu correo electrónico activo.',
                      'salto',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />

                <div style={{ display: 'flex', gap: '10px', position: 'relative', flexWrap: 'wrap' }}>
                  <input
                    type={verClaveReg ? 'text' : 'password'}
                    name="clave"
                    value={form.clave}
                    placeholder="Clave (mín. 6)"
                    required
                    minLength={6}
                    onFocus={() => {
                      setEnfocadoEnClave(true)
                      reproducirEfectoUI('pop', !sonidoActivo)
                    }}
                    onBlur={() => setEnfocadoEnClave(false)}
                    onChange={handleChange}
                    style={{ ...styles.input, flex: '1 1 140px' }}
                  />
                  <div style={{ position: 'relative', flex: '1 1 140px' }}>
                    <input
                      type={verClaveReg ? 'text' : 'password'}
                      name="confirmarClave"
                      value={form.confirmarClave}
                      placeholder="Confirmar"
                      required
                      minLength={6}
                      onFocus={() => {
                        setEnfocadoEnClave(true)
                        reproducirEfectoUI('pop', !sonidoActivo)
                      }}
                      onBlur={() => setEnfocadoEnClave(false)}
                      onChange={handleChange}
                      style={{ ...styles.input, paddingRight: '42px' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setVerClaveReg((v) => !v)
                        reproducirEfectoUI('pop', !sonidoActivo)
                      }}
                      style={{ ...styles.eyeBtn, right: '8px', top: '50%', transform: 'translateY(-50%)' }}
                      tabIndex={-1}
                    >
                      {verClaveReg ? <EyeOff size={17} color="#64748b" /> : <Eye size={17} color="#64748b" />}
                    </button>
                  </div>
                </div>

                {rolRegistro === 'repartidor' && (
                  <SelectorMetodosCobroDomi
                    paisCodigo={paisDetectado}
                    aceptaEfectivo={aceptaEfectivoDomi}
                    setAceptaEfectivo={setAceptaEfectivoDomi}
                    usaNequi={usaNequiDomi}
                    setUsaNequi={setUsaNequiDomi}
                    nequiNumero={nequiDomiNum}
                    setNequiNumero={setNequiDomiNum}
                    usaDaviplata={usaDaviplataDomi}
                    setUsaDaviplata={setUsaDaviplataDomi}
                    daviplataNumero={daviplataDomiNum}
                    setDaviplataNumero={setDaviplataDomiNum}
                    sonidoActivo={sonidoActivo}
                  />
                )}

                {rolRegistro === 'tendero' && (
                  <SelectorMetodosCobroDomi
                    esTienda={true}
                    paisCodigo={paisDetectado}
                    aceptaEfectivo={aceptaEfectivoTienda}
                    setAceptaEfectivo={setAceptaEfectivoTienda}
                    usaNequi={usaNequiTienda}
                    setUsaNequi={setUsaNequiTienda}
                    nequiNumero={nequiTiendaNum}
                    setNequiNumero={setNequiTiendaNum}
                    usaDaviplata={usaDaviplataTienda}
                    setUsaDaviplata={setUsaDaviplataTienda}
                    daviplataNumero={daviplataTiendaNum}
                    setDaviplataNumero={setDaviplataTiendaNum}
                    recibeDomiEnCuenta={recibeDomiEnCuentaTienda}
                    setRecibeDomiEnCuenta={setRecibeDomiEnCuentaTienda}
                    sonidoActivo={sonidoActivo}
                  />
                )}

                <input
                  type="text"
                  name="direccionTexto"
                  value={form.direccionTexto}
                  placeholder={rolRegistro === 'tendero' ? 'Dirección de la tienda y barrio/colonia' : 'Dirección de tu casa y barrio/colonia'}
                  required
                  onFocus={() =>
                    activarReaccionCapi(
                      'direccion',
                      '¡Dirección exacta!',
                      '📍 Pon tu dirección y barrio para ubicarte en el mapa.',
                      'salto',
                      'pop',
                      3400
                    )
                  }
                  onChange={handleChange}
                  style={styles.input}
                />

                {rolRegistro === 'tendero' && (
                  <div style={{
                    padding: '11px 12px',
                    borderRadius: '16px',
                    backgroundColor: '#f8fafc',
                    border: '1.5px solid #e2e8f0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '9px', cursor: 'pointer', fontSize: '13px', color: '#1e293b', lineHeight: '1.35' }}>
                      <input
                        type="checkbox"
                        checked={mismaDireccionCasa}
                        onChange={(e) => setMismaDireccionCasa(e.target.checked)}
                        style={{ marginTop: '3px', width: '16px', height: '16px', accentColor: '#ff441f', flexShrink: 0 }}
                      />
                      <span>
                        <strong>¿Tu tienda queda en la misma dirección de tu casa?</strong>
                        <span style={{ display: 'block', fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                          Si la desmarcas, podrás poner la dirección de tu hogar aparte. (Después podrás ajustarla con GPS en <strong>Mi Casa</strong> estando en tu hogar).
                        </span>
                      </span>
                    </label>

                    {!mismaDireccionCasa && (
                      <input
                        type="text"
                        placeholder="Dirección de tu casa y barrio/colonia"
                        value={direccionCasaTexto}
                        onChange={(e) => setDireccionCasaTexto(e.target.value)}
                        style={styles.input}
                      />
                    )}
                  </div>
                )}
              </>
            )}

            <button type="button" onClick={obtenerUbicacionGPS} style={gps.lat ? styles.btnGpsOk : styles.btnGps}>
              {gps.lat ? <CheckCircle size={19} /> : <RefreshCw size={19} />}
              {gps.lat ? 'GPS Capturado con éxito (Actualizar)' : 'Permitir / Reintentar GPS'}
            </button>
            <small style={{ color: gps.errorPermiso ? '#b91c1c' : '#64748b', textAlign: 'center', fontSize: '12.5px', fontWeight: gps.errorPermiso ? '700' : '500' }}>
              {gps.estado}
            </small>

            {gps.errorPermiso && !gps.lat && (
              <div style={{
                backgroundColor: '#fef2f2',
                border: '1.5px solid #fecaca',
                color: '#991b1b',
                padding: '10px 12px',
                borderRadius: '14px',
                fontSize: '12px',
                lineHeight: '1.42'
              }}>
                <strong>¿No te deja activar el GPS?</strong>
                <div style={{ marginTop: '4px' }}>
1. Enciende la <strong>Ubicación</strong> en tu celular.<br />
2. Si te sale el aviso, toca <strong>Permitir</strong>.<br />
3. Si antes lo negaste: <strong>Ajustes → Apps → DomiBarrio → Permisos → Ubicación → Permitir</strong>.
                </div>
              </div>
            )}

            <div style={styles.paisDetectadoBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: '800', color: '#166534' }}>
                  {cfgMonedaRegistro.bandera} País y moneda detectados:
                </span>
                <select
                  value={paisDetectado}
                  onChange={(e) => setPaisDetectado(e.target.value)}
                  style={styles.selectPais}
                >
                  {Object.entries(PAISES_LATAM).map(([code, info]) => (
                    <option key={code} value={code}>
                      {info.bandera} {info.pais} ({info.moneda})
                    </option>
                  ))}
                </select>
              </div>
              <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#15803d' }}>
                🛵 Domicilio inicial en tu zona: <strong>{formatearMoneda(cfgMonedaRegistro.domiBase, paisDetectado)}</strong>
              </span>
            </div>

            {rolRegistro !== 'cliente' && (
              <SelectorFotoFachada
                etiqueta={rolRegistro === 'tendero' ? 'Foto fachada tienda (opcional):' : 'Foto fachada de tu casa (opcional):'}
                archivo={fotoArchivo}
                onSeleccionar={setFotoArchivo}
                sonidoActivo={sonidoActivo}
              />
            )}

            <button type="submit" disabled={cargando} style={styles.btnRappiPrimary}>
              <span style={styles.shimmerOverlay} />
              <span>{cargando ? 'Creando cuenta...' : 'Registrarme y entrar'}</span>
              <ArrowRight size={19} />
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  toastGlobal: {
    position: 'fixed',
    top: '76px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 28px)',
    maxWidth: '460px',
    backgroundColor: '#0f172a',
    border: '2px solid #ff441f',
    borderRadius: '18px',
    padding: '12px 14px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    zIndex: 1500,
    boxShadow: '0 14px 36px rgba(15, 23, 42, 0.4)'
  },
  authShell: {
    minHeight: '100vh',
    background: 'linear-gradient(155deg, #ff3b14 0%, #ff6b2b 52%, #f97316 100%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
    overflowX: 'hidden',
    isolation: 'isolate'
  },
  heroBanner: {
    width: '100%',
    maxWidth: '520px',
    padding: '10px 18px 24px',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 1,
    color: '#ffffff'
  },
  heroTopBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px'
  },
  heroBrandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  heroLogoBadge: {
    width: '34px',
    height: '34px',
    borderRadius: '13px',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 6px 16px rgba(15, 23, 42, 0.2)'
  },
  heroLogoText: {
    fontSize: '20px',
    fontWeight: '900',
    letterSpacing: '-0.5px',
    color: '#ffffff',
    textShadow: '0 2px 6px rgba(154, 52, 18, 0.25)'
  },
  volumePill: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'rgba(15, 23, 42, 0.26)',
    border: '1.5px solid rgba(255, 255, 255, 0.34)',
    borderRadius: '999px',
    padding: '4px 10px 4px 4px',
    backdropFilter: 'blur(8px)'
  },
  heroSoundBtn: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0
  },
  heroCenterCopy: {
    textAlign: 'center',
    marginTop: '2px'
  },
  heroExpressPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '11px',
    fontWeight: '900',
    padding: '4px 12px',
    borderRadius: '999px',
    letterSpacing: '0.3px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
    marginBottom: '6px'
  },
  heroHeadline: {
    margin: '0 auto',
    maxWidth: '350px',
    fontSize: '20px',
    fontWeight: '900',
    lineHeight: '1.14',
    letterSpacing: '-0.4px',
    color: '#ffffff',
    textAlign: 'center',
    textShadow: '0 2px 10px rgba(154, 52, 18, 0.28)'
  },
  heroSubline: {
    margin: '4px 0 0',
    fontSize: '14px',
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'center'
  },
  sheetCard: {
    width: '100%',
    maxWidth: '520px',
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: '34px',
    borderTopRightRadius: '34px',
    marginTop: '-16px',
    padding: '14px 20px 32px',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 2,
    boxShadow: '0 -14px 44px rgba(15, 23, 42, 0.22)'
  },
  sheetHandle: {
    width: '48px',
    height: '5px',
    borderRadius: '999px',
    backgroundColor: '#e2e8f0',
    margin: '0 auto 12px'
  },
  demoCardDestacadoTop: {
    marginBottom: '12px',
    padding: '11px 12px',
    borderRadius: '24px',
    background: 'linear-gradient(135deg, #fff1f2 0%, #fef3c7 50%, #e0f2fe 100%)',
    border: '2.5px dashed #ff0080',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '7px',
    boxShadow: '0 10px 26px rgba(255, 0, 128, 0.16)'
  },
  demoBadgePlay: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '4px 12px',
    borderRadius: '999px',
    boxShadow: '0 3px 10px rgba(0,0,0,0.1)',
    animation: 'pulsoEtiquetaDemo 1.7s ease-in-out infinite',
    textAlign: 'center'
  },
  demoRowFlechas: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  flechaApuntandoIzq: {
    fontSize: '21px',
    lineHeight: 1,
    animation: 'reboteFlechaIzq 0.85s ease-in-out infinite',
    userSelect: 'none'
  },
  flechaApuntandoDer: {
    fontSize: '21px',
    lineHeight: 1,
    animation: 'reboteFlechaDer 0.85s ease-in-out infinite',
    userSelect: 'none'
  },
  btnDemo: {
    position: 'relative',
    overflow: 'hidden',
    flex: 1,
    minHeight: '48px',
    padding: '12px 14px',
    background: 'linear-gradient(90deg, #ff0080, #ff6b00, #ffd400, #00d26a, #00c2ff, #7b2cff, #ff0080)',
    backgroundSize: '300% 300%',
    color: '#ffffff',
    border: '2.5px solid #ffffff',
    borderRadius: '999px',
    fontSize: '15px',
    fontWeight: '900',
    letterSpacing: '0.4px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    animation: 'rainbowBotonDemo 3s ease infinite, rainbowGlowDemo 2.8s ease-in-out infinite'
  },
  demoNotice: {
    margin: 0,
    fontSize: '11.5px',
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
    lineHeight: '1.35'
  },
  rappiTabGroup: {
    display: 'flex',
    gap: '6px',
    marginBottom: '12px',
    backgroundColor: '#f1f5f9',
    padding: '5px',
    borderRadius: '999px'
  },
  rappiTab: {
    flex: 1,
    padding: '10px 10px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    color: '#64748b',
    fontWeight: '800',
    fontSize: '14.5px'
  },
  rappiTabActive: {
    flex: 1,
    padding: '10px 10px',
    border: 'none',
    background: '#ffffff',
    cursor: 'pointer',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    color: '#ff441f',
    fontWeight: '900',
    fontSize: '14.5px',
    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.1)'
  },
  fieldLabel: {
    display: 'block',
    fontSize: '13.5px',
    fontWeight: '800',
    color: '#334155',
    marginBottom: '5px'
  },
  inputGroup: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  inputIconLeft: {
    position: 'absolute',
    left: '15px',
    pointerEvents: 'none'
  },
  inputWithIcon: {
    width: '100%',
    padding: '13px 14px 13px 42px',
    borderRadius: '18px',
    border: '2px solid #e2e8f0',
    fontSize: '15.5px',
    fontWeight: '600',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    boxSizing: 'border-box',
    outline: 'none'
  },
  eyeBtn: {
    position: 'absolute',
    right: '12px',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  linkOlvide: {
    background: 'transparent',
    border: 'none',
    color: '#ff441f',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer',
    padding: 0
  },
  btnRappiPrimary: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    minHeight: '52px',
    padding: '14px 18px',
    background: 'linear-gradient(135deg, #ff3b14 0%, #ff6b2b 100%)',
    color: '#ffffff',
    border: '2px solid rgba(255, 255, 255, 0.35)',
    borderRadius: '999px',
    fontSize: '16.5px',
    fontWeight: '900',
    cursor: 'pointer',
    marginTop: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 10px 26px rgba(255, 68, 31, 0.42), inset 0 2px 0 rgba(255,255,255,0.28)'
  },
  btnGhostCancel: {
    width: '100%',
    minHeight: '46px',
    padding: '12px',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    border: 'none',
    borderRadius: '999px',
    fontSize: '14.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  benefitsStrip: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0',
    borderRadius: '18px',
    padding: '10px 12px',
    marginTop: '2px',
    flexWrap: 'wrap',
    gap: '6px'
  },
  benefitItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '12.5px',
    fontWeight: '800',
    color: '#334155'
  },
  benefitDivider: {
    width: '1px',
    height: '14px',
    backgroundColor: '#cbd5e1'
  },
  liveZoneFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    fontSize: '12.5px',
    fontWeight: '700',
    color: '#15803d',
    backgroundColor: '#f0fdf4',
    border: '1.5px solid #bbf7d0',
    padding: '8px 12px',
    borderRadius: '999px',
    marginTop: '2px',
    textAlign: 'center'
  },
  liveZoneDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#16a34a',
    animation: 'pulsarRadar 1.6s ease-in-out infinite',
    flexShrink: 0
  },
  paisDetectadoBox: {
    backgroundColor: '#f0fdf4',
    border: '1.5px solid #86efac',
    borderRadius: '18px',
    padding: '11px 13px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  selectPais: {
    border: '1.5px solid #86efac',
    borderRadius: '999px',
    padding: '6px 12px',
    fontSize: '13px',
    fontWeight: '800',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    outline: 'none'
  },
  cobroDomiBox: {
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    borderRadius: '20px',
    padding: '13px',
    display: 'flex',
    flexDirection: 'column',
    gap: '9px'
  },
  metodoChip: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '14.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  metodoChipActiveGreen: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '2px solid #16a34a',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '14.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  metodoChipActivePurple: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '2px solid #9333ea',
    backgroundColor: '#faf5ff',
    color: '#7e22ce',
    fontSize: '14.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  metodoChipActiveRed: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '2px solid #dc2626',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    fontSize: '14.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  badgeOn: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 10px',
    borderRadius: '999px',
    whiteSpace: 'nowrap'
  },
  badgeOnPurple: {
    backgroundColor: '#9333ea',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 10px',
    borderRadius: '999px',
    whiteSpace: 'nowrap'
  },
  badgeOnRed: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 10px',
    borderRadius: '999px',
    whiteSpace: 'nowrap'
  },
  badgeOff: {
    backgroundColor: '#e2e8f0',
    color: '#64748b',
    fontSize: '11.5px',
    fontWeight: '800',
    padding: '3px 10px',
    borderRadius: '999px',
    whiteSpace: 'nowrap'
  },
  stepPill: { backgroundColor: '#fff1ee', color: '#ff441f', fontSize: '12px', fontWeight: '900', padding: '4px 12px', borderRadius: '999px' },
  rolGroup: { display: 'flex', gap: '10px', marginBottom: '2px' },
  rolBtn: { flex: 1, padding: '15px 8px', border: '2px solid #e2e8f0', borderRadius: '22px', background: '#f8fafc', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '800', color: '#475569', fontSize: '14.5px' },
  rolActive: { flex: 1, padding: '15px 8px', border: '2.5px solid #ff441f', borderRadius: '22px', background: 'linear-gradient(180deg, #fff5f2 0%, #ffe4de 100%)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '900', color: '#ff441f', fontSize: '14.5px', boxShadow: '0 10px 24px rgba(255, 68, 31, 0.22)', transform: 'translateY(-3px)' },
  rolSubTag: { fontSize: '11.5px', fontWeight: '700', opacity: 0.88 },
  rolIconCircle: { width: '46px', height: '46px', borderRadius: '16px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' },
  rolIconCircleActive: { width: '46px', height: '46px', borderRadius: '16px', backgroundColor: '#ff441f', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', boxShadow: '0 5px 14px rgba(255, 68, 31, 0.34)' },
  rolDescBox: { backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', color: '#334155', padding: '12px 14px', borderRadius: '18px', fontSize: '14px', fontWeight: '600', lineHeight: '1.46', textAlign: 'center' },
  btnContinuarFlecha: { position: 'relative', overflow: 'hidden', width: '100%', minHeight: '54px', padding: '14px 18px', background: 'linear-gradient(135deg, #ff3b14 0%, #ff6b2b 100%)', color: '#ffffff', border: '2px solid rgba(255,255,255,0.35)', borderRadius: '999px', fontSize: '16.5px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 12px 28px rgba(255, 68, 31, 0.42)', marginTop: '2px' },
  flechaCircle: { width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.18)' },
  shimmerOverlay: { position: 'absolute', top: 0, width: '40%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.38), transparent)', transform: 'skewX(-20deg)', animation: 'brilloBoton 2.2s infinite' },
  trustFooter: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px', fontWeight: '600', color: '#64748b', marginTop: '2px', textAlign: 'center' },
  paso2TopBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff5f2', padding: '9px 12px', borderRadius: '16px', border: '1.5px solid #ffd6cc', gap: '8px', flexWrap: 'wrap' },
  btnVolverPaso1: { background: '#ffffff', color: '#ff441f', border: '1.5px solid #ffbdad', padding: '6px 12px', borderRadius: '999px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  rolElegidoChip: { fontSize: '13px', fontWeight: '800', color: '#c2410c', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  cinematicaOverlay: { position: 'fixed', inset: 0, zIndex: 2000, background: 'linear-gradient(145deg, #ff441f 0%, #ff6b35 55%, #fbbf24 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' },
  cinematicaCard: { position: 'relative', zIndex: 2, width: '100%', maxWidth: '410px', backgroundColor: '#ffffff', borderRadius: '32px', padding: '24px 22px', textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.3)', border: '2px solid #ffd6cc', animation: 'cinematicaPop 0.45s ease forwards' },
  cinematicaBadge: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#fff1ee', color: '#ff441f', fontSize: '12px', fontWeight: '900', padding: '5px 12px', borderRadius: '999px' },
  cinematicaPista: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff7f5', border: '2px solid #ffd6cc', borderRadius: '20px', padding: '14px 14px', marginBottom: '16px', position: 'relative', overflow: 'hidden' },
  cinematicaNodoIzq: { width: '38px', height: '38px', borderRadius: '14px', backgroundColor: '#ffe4de', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaNodoDer: { width: '38px', height: '38px', borderRadius: '14px', backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaCalle: { flex: 1, height: '34px', margin: '0 8px', borderBottom: '2.5px dashed #ff441f', position: 'relative' },
  cinematicaCorredor: { position: 'absolute', bottom: '3px', animation: 'cinematicaMoto 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards' },
  cinematicaMotoPill: { background: 'linear-gradient(135deg, #18181b 0%, #ff441f 100%)', padding: '5px 9px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '3px', boxShadow: '0 6px 14px rgba(255,68,31,0.4)' },
  cinematicaBarraFondo: { width: '100%', height: '8px', backgroundColor: '#ffe4de', borderRadius: '999px', overflow: 'hidden' },
  cinematicaBarraRelleno: { height: '100%', background: 'linear-gradient(90deg, #ff441f, #16a34a)', borderRadius: '999px', animation: 'cinematicaProgreso 2.25s linear forwards' },
  navBrandBar: { backgroundColor: '#111827', padding: '10px 14px 4px', width: '100%', boxSizing: 'border-box' },
  navStickyBar: { backgroundColor: '#111827', borderBottom: '3px solid #ff441f', padding: '8px 14px', position: 'sticky', top: 0, zIndex: 80, boxShadow: '0 8px 24px rgba(17,24,39,0.28)', width: '100%', boxSizing: 'border-box' },
  navContainer: { maxWidth: '760px', width: '100%', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', boxSizing: 'border-box' },
  brandMini: { display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 },
  brandLogoBox: { width: '34px', height: '34px', borderRadius: '12px', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px rgba(255,68,31,0.45)', flexShrink: 0 },
  liveTagRow: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontWeight: '900', color: '#4ade80', letterSpacing: '0.3px', marginTop: '1px' },
  liveRadarDot: { width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#22c55e', animation: 'pulsarRadar 1.6s ease-in-out infinite' },
  switcherPill: { display: 'flex', backgroundColor: '#1f2937', padding: '4px', borderRadius: '999px', gap: '4px', border: '1px solid #374151', maxWidth: '420px', flex: '0 1 auto' },
  swBtn: { padding: '9px 13px', border: 'none', background: 'transparent', color: '#cbd5e1', borderRadius: '999px', fontSize: '13.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', whiteSpace: 'nowrap' },
  swBtnActive: { padding: '9px 14px', border: 'none', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', color: '#ffffff', borderRadius: '999px', fontSize: '13.5px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', boxShadow: '0 4px 12px rgba(255,68,31,0.45)', whiteSpace: 'nowrap' },
  btnMenuNav: { position: 'relative', backgroundColor: '#1f2937', border: '1px solid #374151', width: '40px', height: '40px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  btnMenuNavActive: { position: 'relative', backgroundColor: '#27272a', border: '1.5px solid #ff441f', width: '40px', height: '40px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  dropdownNav: { position: 'absolute', top: '48px', right: 0, backgroundColor: '#1f2937', border: '1.5px solid #374151', borderRadius: '20px', padding: '8px', minWidth: '225px', boxShadow: '0 14px 32px rgba(0,0,0,0.45)', zIndex: 100, display: 'flex', flexDirection: 'column', gap: '4px' },
  dropdownItem: { width: '100%', background: 'transparent', border: 'none', color: '#f8fafc', padding: '11px 12px', borderRadius: '12px', fontSize: '14px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '9px', textAlign: 'left' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(6px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', padding: '22px', borderRadius: '28px', border: '2px solid #ffd6cc', boxShadow: '0 24px 50px rgba(0,0,0,0.28)' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '34px', height: '34px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  btnBackMini: { background: '#fff5f2', color: '#ff441f', border: '1px solid #ffd6cc', width: '34px', height: '34px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  btnBackPill: { background: '#fff5f2', color: '#ff441f', border: '1.5px solid #ffbdad', padding: '8px 14px', borderRadius: '999px', fontSize: '13.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '12px' },
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '540px', padding: '26px', borderRadius: '30px', boxShadow: '0 20px 50px rgba(15,23,42,0.16)', border: '2px solid #ffd6cc' },
  iconCircle: { width: '68px', height: '68px', borderRadius: '50%', backgroundColor: '#fff1ee', border: '2px solid #ffd6cc', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { width: '100%', padding: '13px 15px', borderRadius: '18px', border: '2px solid #e2e8f0', fontSize: '15.5px', fontWeight: '600', backgroundColor: '#f8fafc', color: '#0f172a', boxSizing: 'border-box', outline: 'none' },
  label: { fontSize: '14.5px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnGps: { minHeight: '48px', padding: '13px', backgroundColor: '#fffbeb', border: '2px dashed #f59e0b', borderRadius: '18px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#b45309', fontSize: '15px' },
  btnGpsOk: { minHeight: '48px', padding: '13px', backgroundColor: '#dcfce7', border: '2px solid #16a34a', borderRadius: '18px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '15px' },
  fileBox: { border: '2px solid #ffd6cc', padding: '13px', borderRadius: '20px', backgroundColor: '#fff7f5', display: 'flex', flexDirection: 'column', gap: '10px' },
  btnFotoCamara: { flex: '1 1 130px', minHeight: '46px', padding: '11px', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', color: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '14.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px' },
  btnFotoGaleria: { flex: '1 1 130px', minHeight: '46px', padding: '11px', backgroundColor: '#ffffff', color: '#1e293b', border: '2px solid #e2e8f0', borderRadius: '16px', fontSize: '14.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px' },
  btnQuitarFoto: { position: 'absolute', top: '8px', right: '8px', backgroundColor: 'rgba(15,23,42,0.78)', color: '#ffffff', border: 'none', borderRadius: '999px', padding: '5px 11px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  alertError: { backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', color: '#b91c1c', padding: '12px 14px', borderRadius: '16px', marginBottom: '12px', fontSize: '14px', fontWeight: '700' },
  alertExito: { backgroundColor: '#f0fdf4', border: '1.5px solid #bbf7d0', color: '#15803d', padding: '12px 14px', borderRadius: '16px', marginBottom: '12px', fontSize: '14px', fontWeight: '700' }
}