import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import {
  Store, Bike, ShoppingBag, MapPin, Camera, Image as ImageIcon, LogIn, UserPlus,
  CheckCircle, Sparkles, Home, X, Save, Package, KeyRound, Mail,
  ArrowLeft, ArrowRight, Volume2, VolumeX, RefreshCw, ShieldCheck, Navigation, ChevronRight,
  Menu, Lock, Eye, EyeOff, Zap, Clock, Star, Flame, Banknote, Smartphone, Trophy, Crown
} from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'
import SimuladorPruebas from './Simuladorpruebas'
import PanelFundador, { BotonCentroFundador } from './components/PanelFundador'
import ModalPlanes from './components/ModalPlanes'
import {
  PAISES_LATAM,
  obtenerConfigMoneda,
  formatearMoneda,
  detectarPaisPorDispositivo,
  detectarPaisPorGps
} from './utils/monedasLatam'

// ============================================================================
// INTERRUPTOR MAESTRO DEL MINIJUEGO (SOLO TÚ LO CAMBIAS EN EL CÓDIGO)
// true  = ON (todos ven el juego)
// false = OFF (nadie ve el juego)
// ============================================================================
const JUEGO_CAPI_ACTIVO = true

const STORAGE_VISTA_KEY = 'domibarrio_vista_activa'
const STORAGE_SONIDO_KEY = 'domibarrio_sonido_activo'
const STORAGE_ULTIMO_CORREO_KEY = 'domibarrio_ultimo_correo'
const STORAGE_RANKING_LOCAL_KEY = 'domibarrio_capi_ranking_local_v1'
const STORAGE_NOMBRE_JUGADOR_KEY = 'domibarrio_capi_nombre_jugador_v1'
const STORAGE_MEJOR_PERSONAL_KEY = 'domibarrio_capi_mejor_personal_v1'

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
// MOTOR DE EFECTOS DE SONIDO SINTETIZADOS PROFESIONAL (Web Audio API)
// ============================================================================
let sharedAudioCtx = null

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

export function reproducirEfectoUI(tipo = 'tap', silenciado = false, combo = 1) {
  if (silenciado) return
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const ahora = ctx.currentTime

    if (tipo === 'tap') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(640, ahora)
      osc.frequency.exponentialRampToValueAtTime(420, ahora + 0.035)
      gain.gain.setValueAtTime(0.065, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.04)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.04)
    } else if (tipo === 'salto_runner') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(360, ahora)
      osc.frequency.exponentialRampToValueAtTime(820, ahora + 0.11)
      gain.gain.setValueAtTime(0.12, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.12)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.12)
    } else if (tipo === 'punto_runner') {
      [784, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.06
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.09, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.14)
      })
    } else if (tipo === 'capi_juego') {
      const escala = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]
      const baseFreq = escala[(Math.max(1, combo) - 1) % escala.length]
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(baseFreq, ahora)
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, ahora + 0.13)
      gain.gain.setValueAtTime(0.14, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.15)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.15)
    } else if (tipo === 'capi_salto_gigante') {
      const notas = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.07
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.16, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.29)
      })
    } else if (tipo === 'pop') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, ahora)
      osc.frequency.exponentialRampToValueAtTime(840, ahora + 0.085)
      gain.gain.setValueAtTime(0.11, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.095)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.095)
    } else if (tipo === 'avanzar') {
      [440, 660].forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + i * 0.055
        osc.frequency.setValueAtTime(freq, t)
        osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.11)
        gain.gain.setValueAtTime(0.12, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.13)
      })
    } else if (tipo === 'gps') {
      [740, 1110].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        const t = ahora + idx * 0.08
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.12, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.16)
      })
    } else if (tipo === 'camara') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(950, ahora)
      osc.frequency.exponentialRampToValueAtTime(300, ahora + 0.05)
      gain.gain.setValueAtTime(0.07, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.055)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.055)
    } else if (tipo === 'exito') {
      [587.33, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = ahora + idx * 0.09
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.13, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.22)
      })
    } else if (tipo === 'error') {
      [320, 240].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sawtooth'
        const t = ahora + idx * 0.09
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.06, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.16)
      })
    } else if (tipo === 'cinematica') {
      const notas = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const inicio = ahora + idx * 0.09
        osc.frequency.setValueAtTime(freq, inicio)
        gain.gain.setValueAtTime(0.16, inicio)
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.38)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(inicio)
        osc.stop(inicio + 0.39)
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

// ============================================================================
// OVERLAY GIGANTE CUANDO CAPIBARRIO SALTA FUERA DE SU RECUADRO A TODA PANTALLA
// ============================================================================
function CapiSaltoPantallaCompleta({ evento, onCerrar }) {
  if (!evento) return null

  return (
    <div onClick={onCerrar} style={stCapiGigante.overlay}>
      <div style={stCapiGigante.rayosFondo} />

      <div style={stCapiGigante.contenido}>
        <div style={stCapiGigante.badgeTop}>
          <Sparkles size={15} color="#ff441f" />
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
    backdropFilter: 'blur(6px)',
    animation: 'fadeOverlayRapido 0.25s ease forwards'
  },
  rayosFondo: {
    position: 'absolute',
    width: '340px',
    height: '340px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(254, 240, 138, 0.42) 0%, transparent 70%)',
    animation: 'pulsarRadar 1.2s ease-in-out infinite',
    pointerEvents: 'none'
  },
  contenido: {
    position: 'relative',
    zIndex: 2,
    textAlign: 'center',
    maxWidth: '380px',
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
    fontSize: '12px',
    fontWeight: '900',
    padding: '6px 14px',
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
    fontSize: '28px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '-0.6px',
    textShadow: '0 4px 16px rgba(0,0,0,0.35)'
  },
  subtitulo: {
    margin: 0,
    fontSize: '15px',
    fontWeight: '700',
    color: '#fef08a'
  }
}

// ============================================================================
// [INICIO BLOQUE PLAYSTORE TESTER - BORRAR AL TERMINAR PRUEBAS DE 14 DÍAS]
// Minijuego CapiRunner Táctil Instantáneo + Ranking Top 7 + Ver más
// ============================================================================
const RANKING_BASE = [
  { id: 'base1', nombre: 'CapiVeloz 🦫', puntaje: 180 },
  { id: 'base2', nombre: 'VecinoPro 🛵', puntaje: 120 },
  { id: 'base3', nombre: 'DonTendero 🏪', puntaje: 75 }
]

function leerRankingLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_RANKING_LOCAL_KEY)
    if (!raw) return RANKING_BASE
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) return parsed
  } catch {}
  return RANKING_BASE
}

function guardarRankingLocal(lista) {
  try {
    localStorage.setItem(STORAGE_RANKING_LOCAL_KEY, JSON.stringify(lista.slice(0, 30)))
  } catch {}
}

function leerNombreGuardado() {
  try {
    return localStorage.getItem(STORAGE_NOMBRE_JUGADOR_KEY) || ''
  } catch {
    return ''
  }
}

function guardarNombreEnDispositivo(nombre) {
  try {
    if (nombre) localStorage.setItem(STORAGE_NOMBRE_JUGADOR_KEY, nombre)
  } catch {}
}

function leerMejorPersonal() {
  try {
    return Number(localStorage.getItem(STORAGE_MEJOR_PERSONAL_KEY)) || 0
  } catch {
    return 0
  }
}

function guardarMejorPersonal(pts) {
  try {
    localStorage.setItem(STORAGE_MEJOR_PERSONAL_KEY, String(pts))
  } catch {}
}

function MiniJuegoCapiRunner({ sonidoActivo = true, onIrARegistro }) {
  const canvasRef = useRef(null)
  const [segundosRestantes, setSegundosRestantes] = useState(60)
  const [puntaje, setPuntaje] = useState(0)
  const [estadoJuego, setEstadoJuego] = useState('listo') // 'listo' | 'jugando' | 'gameover'

  // Ranking Top 7 + Ver más (Supabase + respaldo local)
  const [ranking, setRanking] = useState(() => leerRankingLocal())
  const [mostrarTodoRanking, setMostrarTodoRanking] = useState(false)
  const [nombreGuardado, setNombreGuardado] = useState(() => leerNombreGuardado())
  const [mejorPersonal, setMejorPersonal] = useState(() => leerMejorPersonal())
  const [pedirNombrePendiente, setPedirNombrePendiente] = useState(null) // { puntaje, esTop1 }
  const [nombreJugador, setNombreJugador] = useState('')
  const [guardandoRecord, setGuardandoRecord] = useState(false)

  const top1Puntaje = ranking.length > 0 ? ranking[0].puntaje : 0

  const cargarRanking = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('ranking_capi_runner')
        .select('id, nombre, puntaje')
        .order('puntaje', { ascending: false })
        .limit(30)

      if (!error && Array.isArray(data) && data.length > 0) {
        setRanking(data)
        guardarRankingLocal(data)
      }
    } catch {
      // Usa el ranking local si la tabla aún no existe
    }
  }, [])

  useEffect(() => {
    cargarRanking()
  }, [cargarRanking])

  const registrarPuntajeEnRanking = useCallback(async (nombreFinal, puntajeNuevo) => {
    const nombreLimpio = (nombreFinal.trim() || 'Tester Anónimo').slice(0, 22)
    setGuardandoRecord(true)

    setRanking((prev) => {
      const filtrados = prev.filter(
        (item) => item.nombre.toLowerCase() !== nombreLimpio.toLowerCase() || item.puntaje > puntajeNuevo
      )
      const yaTieneMayor = prev.some(
        (item) => item.nombre.toLowerCase() === nombreLimpio.toLowerCase() && item.puntaje >= puntajeNuevo
      )
      const nuevaLista = (
        yaTieneMayor
          ? prev
          : [...filtrados, { id: `local_${Date.now()}`, nombre: nombreLimpio, puntaje: puntajeNuevo }]
      )
        .sort((a, b) => b.puntaje - a.puntaje)
        .slice(0, 30)

      guardarRankingLocal(nuevaLista)
      return nuevaLista
    })

    try {
      await supabase.from('ranking_capi_runner').insert([
        { nombre: nombreLimpio, puntaje: puntajeNuevo }
      ])
      await cargarRanking()
    } catch {
      // Mantiene guardado local si la tabla aún no fue creada
    } finally {
      setGuardandoRecord(false)
    }
  }, [cargarRanking])

  const gameRef = useRef({
    capiY: 0,
    velY: 0,
    enSuelo: true,
    bufferSalto: 0,
    manteniendoToque: false,
    tiendaX: 8,
    obstaculos: [],
    nubes: [
      { x: 70, y: 26, w: 40 },
      { x: 220, y: 18, w: 48 },
      { x: 360, y: 30, w: 36 }
    ],
    velocidad: 4.6,
    frames: 0,
    score: 0,
    activo: false,
    ultimoGameOverTs: 0
  })

  // Cronómetro de 60 segundos para el tester de Google Play
  useEffect(() => {
    const intervalo = setInterval(() => {
      setSegundosRestantes((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(intervalo)
  }, [])

  const iniciarSaltoTactil = useCallback((e) => {
    if (e?.cancelable) e.preventDefault()
    const g = gameRef.current
    g.manteniendoToque = true

    if (!g.activo) {
      if (Date.now() - g.ultimoGameOverTs < 350) return
      g.capiY = 0
      g.velY = 0
      g.enSuelo = true
      g.bufferSalto = 0
      g.tiendaX = 8
      g.obstaculos = []
      g.velocidad = 4.6
      g.frames = 0
      g.score = 0
      g.activo = true
      setPuntaje(0)
      setPedirNombrePendiente(null)
      setEstadoJuego('jugando')
      reproducirEfectoUI('salto_runner', !sonidoActivo)
      return
    }

    if (g.enSuelo) {
      g.velY = 12.2
      g.enSuelo = false
      g.bufferSalto = 0
      reproducirEfectoUI('salto_runner', !sonidoActivo)
    } else {
      g.bufferSalto = 10
    }
  }, [sonidoActivo])

  const soltarToque = useCallback(() => {
    const g = gameRef.current
    g.manteniendoToque = false
    if (g.activo && !g.enSuelo && g.velY > 5.5) {
      g.velY = 5.5
    }
  }, [])

  // Soporte teclado (Espacio / Flecha arriba)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault()
        iniciarSaltoTactil()
      }
    }
    const onKeyUp = (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        soltarToque()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [iniciarSaltoTactil, soltarToque])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId

    const ancho = 460
    const alto = 175
    const sueloY = 144

    // TIENDA DE BARRIO DETALLADA Y BONITA
    const dibujarTiendaInicio = (x) => {
      if (x < -120) return
      const tw = 88
      const th = 78
      const ty = sueloY - th

      // Sombra de la tienda en el suelo
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)'
      ctx.beginPath()
      ctx.ellipse(x + tw / 2, sueloY + 2, tw * 0.54, 4, 0, 0, Math.PI * 2)
      ctx.fill()

      // Pared principal crema con bordes redondeados
      ctx.fillStyle = '#fffaf0'
      ctx.beginPath()
      ctx.roundRect(x, ty, tw, th, [6, 6, 0, 0])
      ctx.fill()
      ctx.strokeStyle = '#9a3412'
      ctx.lineWidth = 2
      ctx.stroke()

      // Zócalo inferior de ladrillo terracota
      ctx.fillStyle = '#fdba74'
      ctx.fillRect(x + 1, sueloY - 12, tw - 2, 11)
      ctx.strokeStyle = '#ea580c'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x + 1, sueloY - 12)
      ctx.lineTo(x + tw - 1, sueloY - 12)
      ctx.stroke()

      // Letrero superior oscuro con borde dorado
      ctx.fillStyle = '#1e293b'
      ctx.beginPath()
      ctx.roundRect(x + 6, ty - 28, tw - 12, 18, 4)
      ctx.fill()
      ctx.strokeStyle = '#facc15'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#fde047'
      ctx.font = 'bold 9.5px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('★ TIENDA ★', x + tw / 2, ty - 16)

      // Toldo a rayas con ondas redondeadas
      const franjas = 6
      const fw = (tw + 8) / franjas
      for (let i = 0; i < franjas; i++) {
        const fx = x - 4 + i * fw
        ctx.fillStyle = i % 2 === 0 ? '#ff441f' : '#ffffff'
        ctx.beginPath()
        ctx.moveTo(fx, ty - 9)
        ctx.lineTo(fx + fw, ty - 9)
        ctx.lineTo(fx + fw, ty + 6)
        ctx.arc(fx + fw / 2, ty + 6, fw / 2, 0, Math.PI, false)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = '#b91c1c'
        ctx.lineWidth = 0.8
        ctx.stroke()
      }

      // Ventana izquierda con vitrina y brillo
      ctx.fillStyle = '#bae6fd'
      ctx.beginPath()
      ctx.roundRect(x + 9, ty + 24, 24, 24, 3)
      ctx.fill()
      ctx.strokeStyle = '#7c2d12'
      ctx.lineWidth = 1.6
      ctx.stroke()
      // Reflejo diagonal en el vidrio
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + 13, ty + 42)
      ctx.lineTo(x + 22, ty + 28)
      ctx.stroke()
      // Repisa con frutas/productos
      ctx.fillStyle = '#ea580c'
      ctx.fillRect(x + 12, ty + 41, 6, 6)
      ctx.fillStyle = '#16a34a'
      ctx.fillRect(x + 20, ty + 40, 7, 7)

      // Puerta de madera derecha con vidrio y manija
      ctx.fillStyle = '#9a3412'
      ctx.beginPath()
      ctx.roundRect(x + 48, sueloY - 46, 28, 46, [4, 4, 0, 0])
      ctx.fill()
      ctx.strokeStyle = '#451a03'
      ctx.lineWidth = 1.6
      ctx.stroke()
      // Vidrio de la puerta
      ctx.fillStyle = '#fef08a'
      ctx.beginPath()
      ctx.roundRect(x + 53, sueloY - 40, 18, 16, 2)
      ctx.fill()
      // Manija dorada
      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.arc(x + 71, sueloY - 20, 2.2, 0, Math.PI * 2)
      ctx.fill()

      // Maceta con plantita junto a la puerta
      ctx.fillStyle = '#c2410c'
      ctx.beginPath()
      ctx.moveTo(x + 36, sueloY - 10)
      ctx.lineTo(x + 45, sueloY - 10)
      ctx.lineTo(x + 43, sueloY)
      ctx.lineTo(x + 38, sueloY)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#16a34a'
      ctx.beginPath()
      ctx.arc(x + 40.5, sueloY - 13, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#22c55e'
      ctx.beginPath()
      ctx.arc(x + 38.5, sueloY - 15, 3, 0, Math.PI * 2)
      ctx.fill()
    }

    // CONO DE TRÁFICO CLÁSICO
    const dibujarCono = (obs) => {
      const obsTop = sueloY - obs.h
      // Base oscura
      ctx.fillStyle = '#1e293b'
      ctx.beginPath()
      ctx.roundRect(obs.x - 2, sueloY - 5, obs.w + 4, 5, 2)
      ctx.fill()

      // Cuerpo naranja del cono
      ctx.fillStyle = '#ff5722'
      ctx.beginPath()
      ctx.moveTo(obs.x + 2, sueloY - 5)
      ctx.lineTo(obs.x + obs.w - 2, sueloY - 5)
      ctx.lineTo(obs.x + obs.w / 2 + 4, obsTop)
      ctx.lineTo(obs.x + obs.w / 2 - 4, obsTop)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#c2410c'
      ctx.lineWidth = 1.2
      ctx.stroke()

      // Franjas blancas reflectivas
      ctx.fillStyle = '#ffffff'
      const y1 = obsTop + obs.h * 0.32
      const y2 = obsTop + obs.h * 0.62
      ctx.fillRect(obs.x + obs.w * 0.28, y1, obs.w * 0.44, 4)
      ctx.fillRect(obs.x + obs.w * 0.18, y2, obs.w * 0.64, 4.5)
    }

    // CAJA DE PAQUETERÍA GENÉRICA
    const dibujarCajaPaquete = (obs) => {
      const obsTop = sueloY - obs.h
      ctx.fillStyle = '#d49a6a'
      ctx.beginPath()
      ctx.roundRect(obs.x, obsTop, obs.w, obs.h, 3)
      ctx.fill()
      ctx.strokeStyle = '#8b5a2b'
      ctx.lineWidth = 1.6
      ctx.stroke()

      // Cinta de embalaje oscura
      ctx.fillStyle = '#334155'
      ctx.fillRect(obs.x + obs.w / 2 - 4, obsTop, 8, obs.h * 0.42)

      // Etiqueta de envío blanca
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(obs.x + 3, obsTop + 4, 8, 6)

      // Curva con flechita estilo paquetería (sin marca)
      ctx.strokeStyle = '#111827'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(obs.x + 5, obsTop + obs.h * 0.68)
      ctx.quadraticCurveTo(
        obs.x + obs.w / 2,
        obsTop + obs.h * 0.9,
        obs.x + obs.w - 5,
        obsTop + obs.h * 0.68
      )
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(obs.x + obs.w - 8, obsTop + obs.h * 0.66)
      ctx.lineTo(obs.x + obs.w - 4, obsTop + obs.h * 0.68)
      ctx.lineTo(obs.x + obs.w - 6, obsTop + obs.h * 0.77)
      ctx.stroke()
    }

    const dibujarEscena = () => {
      const g = gameRef.current
      ctx.clearRect(0, 0, ancho, alto)

      // Cielo cálido
      const gradCielo = ctx.createLinearGradient(0, 0, 0, sueloY)
      gradCielo.addColorStop(0, '#fff7ed')
      gradCielo.addColorStop(1, '#ffedd5')
      ctx.fillStyle = gradCielo
      ctx.fillRect(0, 0, ancho, sueloY)

      // Nubes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
      g.nubes.forEach((n) => {
        if (g.activo) {
          n.x -= g.velocidad * 0.25
          if (n.x + n.w < 0) n.x = ancho + 20
        }
        ctx.beginPath()
        ctx.roundRect(n.x, n.y, n.w, 13, 7)
        ctx.fill()
      })

      // Asfalto / Calle del barrio
      ctx.fillStyle = '#334155'
      ctx.fillRect(0, sueloY, ancho, alto - sueloY)
      ctx.fillStyle = '#facc15'
      const offsetLinea = g.activo ? (g.frames * g.velocidad) % 40 : 0
      for (let lx = -offsetLinea; lx < ancho; lx += 40) {
        ctx.fillRect(lx, sueloY + 12, 20, 4)
      }

      if (g.activo) {
        g.frames += 1
        g.tiendaX -= g.velocidad
        g.score += 0.18
        const scoreEntero = Math.floor(g.score)
        setPuntaje((prev) => {
          if (scoreEntero !== prev && scoreEntero > 0 && scoreEntero % 50 === 0) {
            reproducirEfectoUI('punto_runner', !sonidoActivo)
            g.velocidad = Math.min(9.6, g.velocidad + 0.38)
          }
          return scoreEntero
        })

        if (g.bufferSalto > 0) g.bufferSalto -= 1

        if (!g.enSuelo) {
          g.capiY += g.velY
          const gravedad = g.manteniendoToque && g.velY > 0 ? 0.56 : 0.72
          g.velY -= gravedad
          if (g.capiY <= 0) {
            g.capiY = 0
            g.velY = 0
            g.enSuelo = true
            if (g.bufferSalto > 0) {
              g.velY = 12.2
              g.enSuelo = false
              g.bufferSalto = 0
              reproducirEfectoUI('salto_runner', !sonidoActivo)
            }
          }
        }

        if (
          g.obstaculos.length === 0 ||
          g.obstaculos[g.obstaculos.length - 1].x < ancho - (175 + Math.random() * 115)
        ) {
          const esCono = Math.random() < 0.5
          const altura = esCono
            ? 24 + Math.floor(Math.random() * 10)
            : 24 + Math.floor(Math.random() * 12)
          const anchoObs = esCono
            ? 22 + Math.floor(Math.random() * 6)
            : 26 + Math.floor(Math.random() * 10)

          g.obstaculos.push({
            x: ancho + 15,
            w: anchoObs,
            h: altura,
            tipo: esCono ? 'cono' : 'paquete'
          })
        }

        for (let i = g.obstaculos.length - 1; i >= 0; i--) {
          const obs = g.obstaculos[i]
          obs.x -= g.velocidad
          if (obs.x + obs.w < -10) {
            g.obstaculos.splice(i, 1)
            continue
          }

          if (obs.tipo === 'cono') {
            dibujarCono(obs)
          } else {
            dibujarCajaPaquete(obs)
          }

          const obsTop = sueloY - obs.h
          const capiX = 56
          const capiW = 36
          const capiH = 34
          const capiTop = sueloY - capiH - g.capiY

          if (
            capiX + capiW - 7 > obs.x + 4 &&
            capiX + 7 < obs.x + obs.w - 4 &&
            capiTop + capiH - 4 > obsTop + 4
          ) {
            g.activo = false
            g.ultimoGameOverTs = Date.now()
            setEstadoJuego('gameover')
            const finalScore = Math.floor(g.score)
            setPuntaje(finalScore)

            if (finalScore > mejorPersonal) {
              setMejorPersonal(finalScore)
              guardarMejorPersonal(finalScore)
            }

            if (!nombreGuardado) {
              reproducirEfectoUI(finalScore > top1Puntaje ? 'capi_salto_gigante' : 'pop', !sonidoActivo)
              setPedirNombrePendiente({ puntaje: finalScore, esTop1: finalScore > top1Puntaje })
            } else {
              if (finalScore > top1Puntaje) {
                reproducirEfectoUI('capi_salto_gigante', !sonidoActivo)
              } else {
                reproducirEfectoUI('error', !sonidoActivo)
              }
              if (finalScore > 0) {
                registrarPuntajeEnRanking(nombreGuardado, finalScore)
              }
            }
          }
        }
      }

      dibujarTiendaInicio(g.tiendaX)

      // Capibara saliendo con bolsas de mercado
      const cx = 56
      const cy = sueloY - 34 - g.capiY
      const pasoPata = g.activo && g.enSuelo ? Math.sin(g.frames * 0.45) * 3.5 : 0

      // Bolsas de mercado
      ctx.fillStyle = '#16a34a'
      ctx.fillRect(cx + 34, cy + 12, 10, 13)
      ctx.fillStyle = '#ea580c'
      ctx.fillRect(cx + 40, cy + 14, 9, 11)
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(cx + 39, cy + 12, 3, Math.PI, 0)
      ctx.stroke()

      ctx.fillStyle = '#78350f'
      ctx.fillRect(cx + 8, cy + 28 + pasoPata, 6, 6)
      ctx.fillRect(cx + 25, cy + 28 - pasoPata, 6, 6)

      ctx.fillStyle = '#b86827'
      ctx.beginPath()
      ctx.roundRect(cx, cy + 9, 38, 21, 10)
      ctx.fill()
      ctx.fillStyle = '#ff441f'
      ctx.fillRect(cx + 10, cy + 11, 15, 17)

      ctx.fillStyle = '#cf8238'
      ctx.beginPath()
      ctx.roundRect(cx + 19, cy, 24, 19, 9)
      ctx.fill()

      ctx.fillStyle = '#ff441f'
      ctx.beginPath()
      ctx.roundRect(cx + 20, cy - 4, 21, 7, 3.5)
      ctx.fill()
      ctx.fillStyle = '#facc15'
      ctx.fillRect(cx + 32, cy + 1, 13, 3)

      ctx.fillStyle = '#0f172a'
      ctx.beginPath()
      ctx.arc(cx + 35, cy + 7, 2.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + 41, cy + 11, 2, 0, Math.PI * 2)
      ctx.fill()

      animId = requestAnimationFrame(dibujarEscena)
    }

    animId = requestAnimationFrame(dibujarEscena)
    return () => cancelAnimationFrame(animId)
  }, [sonidoActivo, top1Puntaje, mejorPersonal, nombreGuardado, registrarPuntajeEnRanking])

  const guardarNombreEnRanking = async (e) => {
    e.preventDefault()
    if (!pedirNombrePendiente) return
    const nombreLimpio = (nombreJugador.trim() || 'Vecino').slice(0, 22)
    const puntajeNuevo = pedirNombrePendiente.puntaje

    reproducirEfectoUI('exito', !sonidoActivo)
    setNombreGuardado(nombreLimpio)
    guardarNombreEnDispositivo(nombreLimpio)
    setPedirNombrePendiente(null)
    setNombreJugador('')

    await registrarPuntajeEnRanking(nombreLimpio, puntajeNuevo)
  }

  const minStr = String(Math.floor(segundosRestantes / 60)).padStart(2, '0')
  const segStr = String(segundosRestantes % 60).padStart(2, '0')
  const rankingVisible = mostrarTodoRanking ? ranking : ranking.slice(0, 7)

  return (
    <div style={stTesterPlayStore.heroWrapper}>
      <div style={stTesterPlayStore.card}>
        <div style={stTesterPlayStore.topRow}>
          <span style={stTesterPlayStore.badgeTester}>🧪 MODO TESTER PLAY STORE</span>
          <div style={segundosRestantes === 0 ? stTesterPlayStore.timerDone : stTesterPlayStore.timerPill}>
            <Clock size={14} />
            <span>{segundosRestantes === 0 ? '✅ ¡60s listos!' : `${minStr}:${segStr}`}</span>
          </div>
        </div>

        <p style={stTesterPlayStore.mensaje}>
          Sal de la tienda con tus bolsas de mercado y salta los conos y paquetes 😄
        </p>

        <div style={stTesterPlayStore.scoreRow}>
          <span>Puntos: <strong style={{ fontSize: '15px', color: '#ff441f' }}>{puntaje}</strong></span>
          {nombreGuardado && (
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#15803d', backgroundColor: '#dcfce7', padding: '2px 8px', borderRadius: '999px' }}>
              🦫 {nombreGuardado} (Mejor: {mejorPersonal})
            </span>
          )}
          <span>Récord #1: <strong>👑 {top1Puntaje}</strong></span>
        </div>

        <div
          onPointerDown={iniciarSaltoTactil}
          onPointerUp={soltarToque}
          onPointerCancel={soltarToque}
          style={stTesterPlayStore.canvasBox}
        >
          <canvas
            ref={canvasRef}
            width={460}
            height={175}
            style={{
              width: '100%',
              height: '175px',
              display: 'block',
              borderRadius: '14px',
              touchAction: 'manipulation'
            }}
          />

          {estadoJuego !== 'jugando' && (
            <div style={stTesterPlayStore.overlayPlay}>
              <span style={stTesterPlayStore.playBtn}>
                {estadoJuego === 'gameover'
                  ? `💥 ${puntaje} pts • Toca para saltar de nuevo`
                  : '▶️ Toca aquí para salir de la tienda'}
              </span>
            </div>
          )}
        </div>

        {pedirNombrePendiente && (
          <form onSubmit={guardarNombreEnRanking} style={stTesterPlayStore.recordFormGrande}>
            <div style={stTesterPlayStore.recordBadgeGrande}>
              <Crown size={18} color="#fef08a" />
              <span>
                {pedirNombrePendiente.esTop1 ? '¡NUEVO RÉCORD #1!' : '¡GUARDA TU NOMBRE!'}
              </span>
            </div>
            <div style={stTesterPlayStore.recordPuntajeGrande}>
              {pedirNombrePendiente.puntaje} PUNTOS
            </div>
            <p style={stTesterPlayStore.recordSubGrande}>
              Escribe tu nombre para aparecer en el ranking (se guarda solo una vez y no volverá a preguntarte):
            </p>
            <input
              type="text"
              maxLength={22}
              autoFocus
              placeholder="Tu nombre o apodo..."
              value={nombreJugador}
              onChange={(e) => setNombreJugador(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              required
              style={stTesterPlayStore.recordInputGrande}
            />
            <button type="submit" disabled={guardandoRecord} style={stTesterPlayStore.recordSaveBtnGrande}>
              {guardandoRecord ? 'Guardando...' : '🏆 GUARDAR EN EL RANKING'}
            </button>
          </form>
        )}

        <div style={stTesterPlayStore.rankingBox}>
          <div style={stTesterPlayStore.rankingHeader}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Trophy size={13} color="#d97706" /> TOP JUGADORES CAPIBARRIO
            </span>
            <span style={{ fontSize: '10px', color: '#92400e' }}>
              Mostrando {rankingVisible.length} de {ranking.length}
            </span>
          </div>
          <div style={stTesterPlayStore.rankingList}>
            {rankingVisible.map((item, idx) => (
              <div
                key={item.id || idx}
                style={idx === 0 ? stTesterPlayStore.rankingRowTop1 : stTesterPlayStore.rankingRow}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <strong>{idx === 0 ? '👑' : `#${idx + 1}`}</strong>
                  <span>{item.nombre}</span>
                </span>
                <strong>{item.puntaje} pts</strong>
              </div>
            ))}
          </div>

          {ranking.length > 7 && (
            <button
              type="button"
              onClick={() => setMostrarTodoRanking((prev) => !prev)}
              style={{
                marginTop: '6px',
                width: '100%',
                padding: '6px',
                borderRadius: '8px',
                border: '1px dashed #fdba74',
                backgroundColor: '#ffffff',
                color: '#c2410c',
                fontSize: '11.5px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              {mostrarTodoRanking ? 'Ver menos ▲' : `Ver más (${ranking.length - 7}) ▼`}
            </button>
          )}
        </div>

        <button type="button" onClick={onIrARegistro} style={stTesterPlayStore.btnBajarAuth}>
          <span>¿Ya quieres pedir o vender? Ir a Iniciar sesión / Registro</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  )
}

const stTesterPlayStore = {
  heroWrapper: {
    width: '100%',
    maxWidth: '520px',
    padding: '0 14px 28px',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 2
  },
  card: {
    padding: '15px',
    borderRadius: '24px',
    background: 'linear-gradient(180deg, #ffffff 0%, #fffbeb 100%)',
    border: '2px solid #fde68a',
    boxShadow: '0 14px 34px rgba(124, 45, 18, 0.25)'
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '7px'
  },
  badgeTester: {
    fontSize: '10.5px',
    fontWeight: '900',
    color: '#b45309',
    backgroundColor: '#fef3c7',
    padding: '4px 10px',
    borderRadius: '999px',
    border: '1px solid #fde68a'
  },
  timerPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: '#111827',
    color: '#fde047',
    fontSize: '12.5px',
    fontWeight: '900',
    padding: '4px 11px',
    borderRadius: '999px'
  },
  timerDone: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '900',
    padding: '4px 11px',
    borderRadius: '999px'
  },
  mensaje: {
    margin: '0 0 8px',
    fontSize: '12.5px',
    fontWeight: '700',
    color: '#78350f',
    lineHeight: '1.38'
  },
  scoreRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px',
    fontSize: '12.5px',
    color: '#92400e',
    marginBottom: '6px',
    padding: '0 2px'
  },
  canvasBox: {
    position: 'relative',
    cursor: 'pointer',
    borderRadius: '16px',
    overflow: 'hidden',
    border: '2px solid #fdba74',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    touchAction: 'manipulation'
  },
  overlayPlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '10px',
    pointerEvents: 'none'
  },
  playBtn: {
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '900',
    padding: '10px 16px',
    borderRadius: '999px',
    boxShadow: '0 6px 18px rgba(0,0,0,0.32)'
  },
  recordFormGrande: {
    marginTop: '12px',
    padding: '18px 16px',
    borderRadius: '20px',
    background: 'linear-gradient(145deg, #fffbeb 0%, #fef3c7 100%)',
    border: '2.5px solid #f59e0b',
    boxShadow: '0 12px 28px rgba(245, 158, 11, 0.28)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: '10px',
    animation: 'cinematicaPop 0.35s ease forwards'
  },
  recordBadgeGrande: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    backgroundColor: '#b45309',
    color: '#ffffff',
    fontSize: '12.5px',
    fontWeight: '900',
    padding: '6px 14px',
    borderRadius: '999px',
    letterSpacing: '0.4px'
  },
  recordPuntajeGrande: {
    fontSize: '28px',
    fontWeight: '900',
    color: '#ff441f',
    lineHeight: '1.1',
    letterSpacing: '-0.5px'
  },
  recordSubGrande: {
    margin: 0,
    fontSize: '13px',
    fontWeight: '700',
    color: '#78350f',
    lineHeight: '1.4'
  },
  recordInputGrande: {
    width: '100%',
    padding: '14px 16px',
    borderRadius: '14px',
    border: '2px solid #f59e0b',
    fontSize: '16px',
    fontWeight: '800',
    textAlign: 'center',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    boxSizing: 'border-box',
    outline: 'none'
  },
  recordSaveBtnGrande: {
    width: '100%',
    padding: '15px 18px',
    borderRadius: '14px',
    border: 'none',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: '900',
    cursor: 'pointer',
    boxShadow: '0 8px 20px rgba(22, 163, 74, 0.32)'
  },
  rankingBox: {
    marginTop: '10px',
    backgroundColor: '#fff7ed',
    border: '1px solid #fed7aa',
    borderRadius: '14px',
    padding: '9px 10px'
  },
  rankingHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '11px',
    fontWeight: '900',
    color: '#b45309',
    marginBottom: '6px'
  },
  rankingList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  rankingRowTop1: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    border: '1px solid #fde68a',
    color: '#78350f',
    fontSize: '12px',
    padding: '5px 9px',
    borderRadius: '9px'
  },
  rankingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '11.5px',
    padding: '4px 9px',
    borderRadius: '8px'
  },
  btnBajarAuth: {
    marginTop: '10px',
    width: '100%',
    padding: '10px 12px',
    borderRadius: '12px',
    border: '1.5px solid #ffd6cc',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  }
}
// [FIN BLOQUE PLAYSTORE TESTER]
// ============================================================================

// ============================================================================
// SELECTOR DE MÉTODOS DE COBRO DEL REPARTIDOR (MULTIPAÍS LATAM)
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
  sonidoActivo = true
}) {
  const cfgMoneda = obtenerConfigMoneda(paisCodigo)
  const esColombia = cfgMoneda.paisCodigo === 'CO'

  return (
    <div style={styles.cobroDomiBox}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={styles.label}>
          <Banknote size={16} color="#16a34a" /> ¿Cómo te pueden pagar el domicilio?
        </label>
        <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b' }}>
          {cfgMoneda.bandera} {cfgMoneda.moneda}
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          reproducirEfectoUI('pop', !sonidoActivo)
          setAceptaEfectivo((prev) => !prev)
        }}
        style={aceptaEfectivo ? styles.metodoChipActiveGreen : styles.metodoChip}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Banknote size={17} color={aceptaEfectivo ? '#15803d' : '#64748b'} />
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
            <Smartphone size={17} color={usaNequi ? '#7e22ce' : '#64748b'} />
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
                ? 'Número Nequi del repartidor (Ej: 3001234567)'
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
            <Smartphone size={17} color={usaDaviplata ? '#dc2626' : '#64748b'} />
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
                ? 'Número Daviplata del repartidor (Ej: 3101234567)'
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
    </div>
  )
}

// ============================================================================
// SELECTOR DOBLE DE FOTO: CÁMARA INSTANTÁNEA O GALERÍA + VISTA PREVIA
// ============================================================================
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
        <Camera size={16} color="#ff441f" /> {etiqueta}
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

      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={() => inputCamaraRef.current?.click()}
          style={styles.btnFotoCamara}
        >
          <Camera size={16} /> Tomar foto
        </button>
        <button
          type="button"
          onClick={() => inputGaleriaRef.current?.click()}
          style={styles.btnFotoGaleria}
        >
          <ImageIcon size={16} /> Galería
        </button>
      </div>

      {imagenMostrar && (
        <div style={{ position: 'relative', marginTop: '4px' }}>
          <img
            src={imagenMostrar}
            alt="Vista previa fachada"
            style={{
              width: '100%',
              height: '120px',
              objectFit: 'cover',
              borderRadius: '14px',
              border: '1.5px solid #fed7aa',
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
              <X size={13} /> Quitar
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// MASCOTA VIRTUAL INTERACTIVA QUE REACCIONA A CADA CAMPO Y BOTÓN
// ============================================================================
const BANCO_CONSEJOS_AUTH = {
  login: [
    '👋 ¡Hola! Escribe tu correo o clave y mira cómo reacciono en vivo.',
    '⚡ Al iniciar sesión sincronizamos tu GPS en tiempo real sin alterar la dirección de tu casa.',
    '🔄 Dentro de la app puedes alternar arriba entre Pedir, Repartir o manejar tu Tienda.'
  ],
  paso1_cliente: [
    '🛒 Como Vecino exploras tiendas a menos de 2 km, armas tu carrito y recibes en minutos.',
    '💬 Negocia el valor del domicilio directamente con repartidores verificados de tu sector.',
    '⚡ Registro súper rápido: solo tu nombre, correo, clave y dirección.'
  ],
  paso1_repartidor: [
    '🛵 Como Repartidor recibes alertas sonoras en vivo de pedidos listos para recoger cerca de ti.',
    '💳 Configura efectivo o tu billetera digital local para que los vecinos te paguen el domicilio fácil.',
    '📍 Tu GPS en tiempo real te da prioridad en las tiendas más cercanas a tu ubicación.'
  ],
  paso1_tendero: [
    '🏪 Como Tendero tu negocio sale destacado de primero como "Nueva Tienda" por 24 horas.',
    '📦 Publica tu catálogo con fotos y precios en segundos; los vecinos de 2 km te verán al instante.',
    '🤝 Coordina entregas con repartidores aliados de confianza en el chat de cada pedido.'
  ],
  paso2_cliente: [
    '⚡ ¡Ya casi! Completa tus datos y mira cómo reacciono en cada casilla.',
    '📍 Tu GPS exacto detecta tu país, moneda local y fija tu punto de entrega.'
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
        <IlustracionCapiBarrio size={58} gesto={gestoActual} uid="capiMini" />
        <span style={stMascotaAuth.nombreTag}>
          {comboToques > 1 ? `x${comboToques} 🔥` : 'Capi'}
        </span>
      </button>

      {!minimizado ? (
        <div style={stMascotaAuth.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascotaAuth.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: estadoCapi === 'error' ? '#dc2626' : '#ff441f' }}>
                <Sparkles size={11} color={estadoCapi === 'error' ? '#dc2626' : '#ff441f'} /> {tituloDinamico}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={interactuarConCapi}
                  style={stMascotaAuth.nextTipBtn}
                  title="Jugar / Siguiente consejo"
                >
                  {indiceTip + 1}/{listaTips.length} <ChevronRight size={11} />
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
    marginBottom: '16px',
    padding: '10px 12px',
    borderRadius: '20px',
    border: '1.5px solid #ffd6cc',
    transition: 'all 0.2s ease',
    overflow: 'visible'
  },
  avatarBtn: {
    position: 'relative',
    width: '66px',
    height: '66px',
    borderRadius: '20px',
    border: '2.5px solid #ff441f',
    background: 'radial-gradient(circle at 30% 25%, #ffffff 0%, #fed7aa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0,
    boxShadow: '0 8px 18px rgba(255, 68, 31, 0.25)'
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-7px',
    backgroundColor: '#111827',
    color: '#fde047',
    fontSize: '9px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px',
    letterSpacing: '0.3px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: '15px',
    padding: '9px 11px',
    boxShadow: '0 3px 10px rgba(15, 23, 42, 0.05)'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '10.5px',
    fontWeight: '900',
    color: '#ff441f',
    marginBottom: '3px'
  },
  bubbleText: {
    margin: 0,
    fontSize: '12px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.38'
  },
  nextTipBtn: {
    border: 'none',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    borderRadius: '7px',
    padding: '2px 6px',
    fontSize: '10px',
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
    borderRadius: '7px',
    width: '20px',
    height: '20px',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer',
    lineHeight: '1',
    padding: 0
  },
  pillExpand: {
    border: '1.5px dashed #ff8c75',
    backgroundColor: '#ffffff',
    color: '#ff441f',
    borderRadius: '14px',
    padding: '9px 12px',
    fontSize: '12px',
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
}
button, a, [role="button"] {
  transition: transform 0.12s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}
button:active, a:active, [role="button"]:active {
  transform: scale(0.97);
}
input:focus, select:focus {
  border-color: #ff441f !important;
  background-color: #ffffff !important;
  box-shadow: 0 0 0 3.5px rgba(255, 68, 31, 0.14) !important;
}
@keyframes subirBurbuja {
  0% { transform: translateY(110vh) scale(0.75) rotate(0deg); opacity: 0; }
  15% { opacity: 0.45; }
  85% { opacity: 0.35; }
  100% { transform: translateY(-20vh) scale(1.15) rotate(18deg); opacity: 0; }
}
@keyframes flotarCaja {
  0%, 100% { transform: translateY(0px) rotate(-6deg); }
  50% { transform: translateY(-10px) rotate(6deg); }
}
@keyframes flotarEmoji {
  0%, 100% { transform: translateY(0px) scale(1); }
  50% { transform: translateY(-7px) scale(1.05); }
}
@keyframes rodarRepartidor {
  0% { left: 4%; transform: translateY(0px); }
  25% { transform: translateY(-3px); }
  50% { left: 74%; transform: translateY(0px); }
  75% { transform: translateY(-3px); }
  100% { left: 4%; transform: translateY(0px); }
}
@keyframes pulsarRadar {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.65; }
}
@keyframes reboteFlecha {
  0%, 100% { transform: translateX(0px); }
  50% { transform: translateX(5px); }
}
@keyframes entrarPaso {
  0% { opacity: 0; transform: translateY(12px) scale(0.99); }
  100% { opacity: 1; transform: translateY(0px) scale(1); }
}
@keyframes brilloBoton {
  0% { left: -75%; }
  100% { left: 125%; }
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
  50% { transform: translateY(-3px) scale(1.03); }
}
@keyframes capiMiniSalto {
  0% { transform: translateY(0px) scale(1); }
  40% { transform: translateY(-16px) scale(1.16) rotate(-6deg); }
  70% { transform: translateY(2px) scale(0.95) rotate(3deg); }
  100% { transform: translateY(0px) scale(1) rotate(0deg); }
}
@keyframes capiMiniGiro {
  0% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(190deg) scale(1.18); }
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
  100% { opacity: 0; transform: translateY(-36px) scale(1.35); }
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
  100% { opacity: 0; transform: translate(-50%, -50%) translateY(-32px) scale(1.4); }
}
`

function FondoAnimadoBarrio({ intenso = false }) {
  const burbujas = [
    { size: 54, left: '6%', dur: '14s', delay: '0s', bg: 'rgba(255,255,255,0.22)' },
    { size: 32, left: '18%', dur: '11s', delay: '2s', bg: 'rgba(254,240,138,0.24)' },
    { size: 70, left: '34%', dur: '17s', delay: '4s', bg: 'rgba(255,255,255,0.18)' },
    { size: 42, left: '52%', dur: '12s', delay: '1s', bg: 'rgba(255,255,255,0.14)' },
    { size: 64, left: '70%', dur: '16s', delay: '3s', bg: 'rgba(255,255,255,0.2)' },
    { size: 36, left: '86%', dur: '13s', delay: '5s', bg: 'rgba(254,240,138,0.2)' }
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
            border: '1.5px solid rgba(255,255,255,0.35)',
            animation: `subirBurbuja ${b.dur} linear ${b.delay} infinite`
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: '12%', left: '6%', opacity: intenso ? 0.25 : 0.08, animation: 'flotarCaja 4.5s ease-in-out infinite' }}>
        <Package size={42} color={intenso ? '#ffffff' : '#ff441f'} />
      </div>
      <div style={{ position: 'absolute', top: '24%', right: '7%', opacity: intenso ? 0.25 : 0.08, animation: 'flotarCaja 5.2s ease-in-out 1s infinite' }}>
        <ShoppingBag size={38} color={intenso ? '#ffffff' : '#ff6b35'} />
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
          <Sparkles size={14} color="#ff441f" /> {info.esNuevo ? '¡CUENTA CREADA!' : '¡BIENVENIDO DE VUELTA!'}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px', animation: 'capiSaltoGiganteAnim 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' }}>
          <IlustracionCapiBarrio size={118} gesto="fiesta" uid="capiCinematica" />
        </div>

        <h2 style={{ margin: '8px 0 4px', fontSize: '26px', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.5px' }}>
          ¡Hola, <span style={{ color: '#ff441f' }}>{info.nombre || 'Vecino'}</span>!
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: '14px', fontWeight: '700', color: '#64748b' }}>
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
        <span style={{ fontSize: '12px', fontWeight: '700', color: '#9a3412', marginTop: '8px', display: 'block' }}>
          Sincronizando GPS y tiendas a 2 km...
        </span>
      </div>
    </div>
  )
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

  const [modo, setModo] = useState('login')
  const [pasoRegistro, setPasoRegistro] = useState(1)
  const [rolRegistro, setRolRegistro] = useState('cliente')
  const [verClaveLogin, setVerClaveLogin] = useState(false)
  const [verClaveReg, setVerClaveReg] = useState(false)
  const [enfocadoEnClave, setEnfocadoEnClave] = useState(false)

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

  const [aceptaEfectivoDomi, setAceptaEfectivoDomi] = useState(true)
  const [usaNequiDomi, setUsaNequiDomi] = useState(false)
  const [nequiDomiNum, setNequiDomiNum] = useState('')
  const [usaDaviplataDomi, setUsaDaviplataDomi] = useState(false)
  const [daviplataDomiNum, setDaviplataDomiNum] = useState('')

  const [modalCasa, setModalCasa] = useState(false)
  const [menuNavAbierto, setMenuNavAbierto] = useState(false)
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

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Detectando ubicación GPS...' })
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

  useEffect(() => {
    const leerConfigCobro = async () => {
      try {
        const { data } = await supabase
          .from('config_app')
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
        { event: '*', schema: 'public', table: 'config_app' },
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

  const sincronizarGpsAlEntrar = useCallback((userId) => {
    if (!userId || typeof navigator === 'undefined' || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

        const isoPais = await detectarPaisPorGps(lat, lon)
        const cfg = obtenerConfigMoneda(isoPais)
        setPaisDetectado(cfg.paisCodigo)

        setGps((prev) => ({
          ...prev,
          lat,
          lon,
          estado: `${cfg.bandera} ${cfg.pais} (${cfg.moneda}) • (${lat.toFixed(4)}, ${lon.toFixed(4)})`
        }))

        const ahoraIso = new Date().toISOString()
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
      },
      () => {},
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    )
  }, [])

  const capturarGpsRegistroAuto = useCallback((reproducirSonido = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGps({ lat: null, lon: null, estado: 'Tu navegador no soporta GPS.' })
      return
    }
    setGps((prev) => ({ ...prev, estado: 'Capturando tu ubicación GPS y detectando país...' }))
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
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
          estado: `${cfg.bandera} ${cfg.pais} (${cfg.moneda}) • GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`
        })
        activarReaccionCapi(
          'direccion',
          '¡GPS listo!',
          `📍 ¡Ubicado en ${cfg.pais}! Ya veo tus tiendas a 2 km.`,
          'salto',
          null,
          3500
        )
      },
      () => {
        setGps({
          lat: null,
          lon: null,
          estado: 'Permiso pendiente: toca el botón de arriba para activar el GPS'
        })
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    )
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
        sincronizarGpsAlEntrar(session.user.id)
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
        sincronizarGpsAlEntrar(session.user.id)
      } else {
        setPerfil(null)
        setCargandoPerfil(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [sincronizarGpsAlEntrar])

  useEffect(() => {
    if (!session?.user?.id) return
    const canalPerfil = supabase
      .channel(`perfil_realtime_${session.user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${session.user.id}` },
        (payload) => setPerfil(payload.new)
      )
      .subscribe()

    return () => supabase.removeChannel(canalPerfil)
  }, [session?.user?.id])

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
          ultima_actualizacion_dir: ahoraIso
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

  const abrirModalCasa = () => {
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

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude })
        },
        () => {},
        { enableHighAccuracy: true, timeout: 10000 }
      )
    }
  }

  const capturarGpsModalCasa = () => {
    if (!navigator.geolocation) return alert('Tu navegador no soporta GPS')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        reproducirEfectoUI('gps', !sonidoActivo)
        setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      },
      () => {
        reproducirEfectoUI('error', !sonidoActivo)
        alert('Activa el GPS para actualizar ubicación')
      },
      { enableHighAccuracy: true }
    )
  }

  const guardarDatosCasa = async (e) => {
    e.preventDefault()
    if (bloqueoCasa.bloqueado) {
      return alert(`Tu dirección está bloqueada hasta el ${bloqueoCasa.fechaDisponible}.`)
    }
    if (!editGpsCasa.lat || !editGpsCasa.lon) {
      return alert('Primero captura tu GPS actual en la puerta de tu casa.')
    }

    setGuardandoCasa(true)
    try {
      if (navigator.geolocation) {
        const posActual = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
            enableHighAccuracy: true,
            timeout: 7000
          })
        })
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
      }

      let nuevaFotoUrl = perfil.foto_fachada_url || ''
      if (editFotoCasa) {
        nuevaFotoUrl = await subirFachada(perfil.id, editFotoCasa)
      }

      const isoCasa = await detectarPaisPorGps(editGpsCasa.lat, editGpsCasa.lon)
      const cfgCasa = obtenerConfigMoneda(isoCasa)
      const ahoraIso = new Date().toISOString()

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
        const pos = await new Promise((resolve, reject) => {
          if (!navigator.geolocation) return reject(new Error('Sin soporte GPS'))
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 8000
          })
        })
        latFinal = pos.coords.latitude
        lonFinal = pos.coords.longitude
      } catch {
        reproducirEfectoUI('error', !sonidoActivo)
        return setMensaje({ tipo: 'error', texto: 'Activa el GPS de tu dispositivo y toca "Capturar Ubicación GPS" para continuar.' })
      }
    }

    const isoFinal = await detectarPaisPorGps(latFinal, lonFinal)
    const cfgFinal = obtenerConfigMoneda(isoFinal)
    setPaisDetectado(cfgFinal.paisCodigo)
    setGps({
      lat: latFinal,
      lon: lonFinal,
      estado: `${cfgFinal.bandera} ${cfgFinal.pais} (${cfgFinal.moneda}) • GPS (${latFinal.toFixed(4)}, ${lonFinal.toFixed(4)})`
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
        direccion_texto: form.direccionTexto.trim(),
        latitud: latFinal,
        longitud: lonFinal,
        lat_actual: latFinal,
        lng_actual: lonFinal,
        gps_actualizado_en: ahoraIso,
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
          ultima_actualizacion_dir: ahoraIso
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
        sincronizarGpsAlEntrar(data.user.id)
      }
    } catch {
      dispararCinematicaRef.current = null
      reproducirEfectoUI('error', !sonidoActivo)
      setMensaje({ tipo: 'error', texto: 'Correo o clave incorrectos.' })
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
            <div style={styles.heroLogoBadge}><Bike size={20} color="#ff441f" /></div>
            <span style={styles.heroLogoText}>DomiBarrio</span>
          </div>
          <h2 style={styles.heroHeadline}>Recupera tu acceso</h2>
          <p style={styles.heroSubline}>Crea una clave nueva segura en segundos</p>
        </div>

        <div style={styles.sheetCard}>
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
              <KeyRound size={17} color="#94a3b8" style={styles.inputIconLeft} />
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
              <KeyRound size={17} color="#94a3b8" style={styles.inputIconLeft} />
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
        <div style={{ ...styles.sheetCard, margin: 'auto', textAlign: 'center', borderRadius: '30px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', animation: 'capiMiniSalto 0.9s infinite' }}>
            <IlustracionCapiBarrio size={86} gesto="salto" uid="capiCargando" />
          </div>
          <h2 style={{ margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Entrando a DomiBarrio...</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>Preparando tiendas y domicilios a menos de 2 km</p>
        </div>
      </div>
    )
  }

  if (session && perfil) {
    const emailActual = (session?.user?.email || perfil?.correo || '').toLowerCase()
    const cfgPaisActual = obtenerConfigMoneda(paisActivoUsuario)

    return (
      <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', position: 'relative', overflowX: 'hidden', width: '100%' }}>
        <FondoAnimadoBarrio intenso={false} />

        {cinematica && <CinematicaBienvenida info={cinematica} />}

        <div style={styles.navWrapper}>
          <div style={styles.navContainer}>
            <div style={styles.brandMini}>
              <div style={styles.brandLogoBox}>
                <Bike size={18} color="#ffffff" />
              </div>
              <div>
                <div style={{ lineHeight: '1.1', fontSize: '16px', fontWeight: '900', color: '#ffffff' }}>
                  Domi<span style={{ color: '#ff6b35' }}>Barrio</span>
                </div>
                <div style={styles.liveTagRow}>
                  <span style={styles.liveRadarDot} />
                  <span>2 KM • {cfgPaisActual.bandera} {cfgPaisActual.moneda}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative', flex: 1, justifyContent: 'flex-end' }}>
              <div style={styles.switcherPill}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('cliente')
                  }}
                  style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}
                >
                  <ShoppingBag size={14} /> Pedir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('repartidor')
                  }}
                  style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}
                >
                  <Bike size={14} /> Repartir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('tendero')
                  }}
                  style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}
                >
                  <Store size={14} /> Tienda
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
                {menuNavAbierto ? <X size={18} color="#ff6b35" /> : <Menu size={18} color="#ffffff" />}
                {emailActual === 'marlon.ojeda@gmail.com' && pendientesFundador > 0 && !menuNavAbierto && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '9px',
                      fontWeight: '900',
                      minWidth: '16px',
                      height: '16px',
                      borderRadius: '999px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 3px',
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
                          <Lock size={15} color="#9ca3af" />
                          <span style={{ color: '#9ca3af' }}>Mi Casa ({bloqueoCasa.diasRestantes}d)</span>
                        </>
                      ) : (
                        <>
                          <Home size={15} color="#fbbf24" />
                          <span>Mi Casa</span>
                        </>
                      )}
                    </button>

                    <div style={{ height: '1px', backgroundColor: '#374151', margin: '2px 0' }} />

                    <button
                      type="button"
                      onClick={() => {
                        alternarSonidoGlobal()
                        setMenuNavAbierto(false)
                      }}
                      style={styles.dropdownItem}
                    >
                      {sonidoActivo ? <Volume2 size={15} color="#4ade80" /> : <VolumeX size={15} color="#9ca3af" />}
                      <span>{sonidoActivo ? 'Sonido: Activado' : 'Sonido: Silenciado'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {modalCasa && (
          <div style={styles.modalOverlay}>
            <form onSubmit={guardarDatosCasa} className="anim-card" style={styles.modalBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button type="button" onClick={cerrarModalCasaConHistorial} style={styles.btnBackMini}>
                    <ArrowLeft size={14} />
                  </button>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>Dirección y fachada de mi casa</h3>
                </div>
                <button type="button" onClick={cerrarModalCasaConHistorial} style={styles.btnCloseModal}><X size={16} /></button>
              </div>

              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '8px 10px', borderRadius: '10px', fontSize: '11.5px', fontWeight: '700', marginBottom: '10px' }}>
                {bloqueoCasa.enPeriodoGracia
                  ? '⏳ Estás en tu período de gracia de 24h tras el registro. Después de guardar, la dirección quedará fija por 30 días.'
                  : '🔒 Por seguridad, solo puedes cambiar la dirección de tu casa 1 vez cada 30 días y debes estar físicamente en ella.'}
              </div>

              <label style={styles.label}>Dirección de entrega (casa / barrio):</label>
              <input
                type="text"
                value={editDirCasa}
                onChange={(e) => setEditDirCasa(e.target.value)}
                required
                style={{ ...styles.input, marginTop: '4px', marginBottom: '10px' }}
              />

              <button type="button" onClick={capturarGpsModalCasa} style={{ ...styles.btnGpsOk, width: '100%', marginBottom: '10px' }}>
                <Navigation size={15} /> Fijar mi GPS actual ({editGpsCasa.lat?.toFixed(4)}, {editGpsCasa.lon?.toFixed(4)})
              </button>

              <SelectorFotoFachada
                etiqueta="Foto de fachada de tu casa (opcional):"
                archivo={editFotoCasa}
                urlActual={perfil.foto_fachada_url || ''}
                onSeleccionar={setEditFotoCasa}
                sonidoActivo={sonidoActivo}
              />

              <button type="submit" disabled={guardandoCasa} style={{ ...styles.btnRappiPrimary, marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <Save size={16} /> {guardandoCasa ? 'Guardando...' : 'Guardar punto de entrega'}
              </button>
            </form>
          </div>
        )}

        <div key={vistaActiva} className="anim-card" style={{ position: 'relative', zIndex: 1 }}>
          {vistaActiva === 'cliente' && (
            <PanelCliente
              perfil={{ ...perfil, rol: 'cliente' }}
              onAbrirEditarCasa={abrirModalCasa}
              onCerrarSesion={cerrarSesion}
            />
          )}

          {vistaActiva === 'repartidor' && (
            perfil.es_repartidor ? (
              <PanelRepartidor
                perfil={{ ...perfil, rol: 'repartidor' }}
                onActualizarPerfil={() => cargarPerfil(perfil.id, false)}
                onCerrarSesion={cerrarSesion}
                onAbrirPlanes={() =>
                  setModalPlanesConfig({ abierto: true, rol: 'repartidor', esPostulacion: false })
                }
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={14} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Bike size={32} color="#ff441f" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Activar modo Repartidor</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.45', marginBottom: '16px' }}>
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
                onAbrirPlanes={() =>
                  setModalPlanesConfig({ abierto: true, rol: 'tienda', esPostulacion: false })
                }
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={14} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Store size={32} color="#ff441f" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Abrir mi primera Tienda</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Tu tienda aparecerá <strong>de primera</strong> con el sello <Sparkles size={13} color="#ff441f" style={{ display: 'inline' }} /> <strong>Nueva Tienda</strong> por 24 horas en un radio de <strong>2 km</strong>.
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
                    <button
                      type="button"
                      onClick={() => {
                        navigator.geolocation?.getCurrentPosition((pos) => {
                          reproducirEfectoUI('gps', !sonidoActivo)
                          setGpsTienda({ lat: pos.coords.latitude, lon: pos.coords.longitude })
                        })
                      }}
                      style={gpsTienda.lat ? styles.btnGpsOk : styles.btnGps}
                    >
                      <MapPin size={16} /> {gpsTienda.lat ? 'GPS de tienda capturado' : 'Capturar GPS exacto de la tienda (opcional)'}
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

  // ============================================================================
  // PANTALLA DE LOGIN / REGISTRO
  // ============================================================================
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
            fontSize: '20px',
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

      {/* BARRA DE MARCA SUPERIOR */}
      <div style={{ ...styles.heroBanner, paddingBottom: '12px' }}>
        <div style={{ ...styles.heroTopBar, marginBottom: '8px' }}>
          <div style={styles.heroBrandRow}>
            <div style={styles.heroLogoBadge}>
              <Bike size={21} color="#ff441f" strokeWidth={2.6} />
            </div>
            <span style={styles.heroLogoText}>
              Domi<span style={{ color: '#fef08a' }}>Barrio</span>
            </span>
          </div>

          <button
            type="button"
            onClick={alternarSonidoGlobal}
            style={styles.heroSoundBtn}
            title={sonidoActivo ? 'Silenciar efectos' : 'Activar efectos'}
          >
            {sonidoActivo ? <Volume2 size={17} color="#ffffff" /> : <VolumeX size={17} color="rgba(255,255,255,0.7)" />}
          </button>
        </div>
      </div>

      {/* MINIJUEGO CONTROLADO SOLO DESDE CÓDIGO (JUEGO_CAPI_ACTIVO) */}
      {JUEGO_CAPI_ACTIVO && (
        <MiniJuegoCapiRunner
          sonidoActivo={sonidoActivo}
          onIrARegistro={() => {
            reproducirEfectoUI('pop', !sonidoActivo)
            authSheetRef.current?.scrollIntoView({ behavior: 'smooth' })
          }}
        />
      )}

      {/* HERO BANNER DE DOMIBARRIO */}
      <div style={{ ...styles.heroBanner, paddingTop: '4px' }}>
        <div style={styles.heroCenterCopy}>
          <div style={styles.heroExpressPill}>
            <Zap size={12} color="#ff441f" fill="#ff441f" />
            <span>ENTREGAS EN MINUTOS • RADIO 2 KM</span>
          </div>
          <h1 style={styles.heroHeadline}>
            Todo lo de tu barrio,{' '}
            <span style={{ color: '#fef08a' }}>directo a tu puerta</span>
          </h1>
        </div>

        <div style={styles.heroTrack}>
          <div style={styles.heroTrackNode}>
            <Store size={15} color="#ff441f" />
          </div>
          <div style={styles.heroTrackLine}>
            <div style={styles.heroTrackRider}>
              <div style={styles.heroRiderPill}>
                <Bike size={15} color="#ffffff" />
                <Flame size={11} color="#fde047" />
              </div>
            </div>
          </div>
          <div style={{ ...styles.heroTrackNode, backgroundColor: '#dcfce7' }}>
            <Home size={15} color="#16a34a" />
          </div>
        </div>
      </div>

      {/* TARJETA INFERIOR DE LOGIN / REGISTRO */}
      <div ref={authSheetRef} className="anim-card" style={styles.sheetCard}>
        <div style={styles.sheetHandle} />

        <div style={styles.rappiTabGroup}>
          <button
            type="button"
            onClick={() => cambiarModoAuth('login')}
            style={modo === 'login' ? styles.rappiTabActive : styles.rappiTab}
          >
            <LogIn size={16} /> Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => cambiarModoAuth('registro')}
            style={modo === 'registro' ? styles.rappiTabActive : styles.rappiTab}
          >
            <UserPlus size={16} /> Crear cuenta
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
                <Mail size={17} color="#94a3b8" style={styles.inputIconLeft} />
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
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
                <Lock size={17} color="#94a3b8" style={styles.inputIconLeft} />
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
                  style={{ ...styles.inputWithIcon, paddingRight: '42px' }}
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
                  {verClaveLogin ? <EyeOff size={17} color="#64748b" /> : <Eye size={17} color="#64748b" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={cargando} style={styles.btnRappiPrimary}>
              <span style={styles.shimmerOverlay} />
              <span>{cargando ? 'Conectando a tu barrio...' : 'Entrar ahora'}</span>
              <ArrowRight size={18} />
            </button>

            <div style={styles.benefitsStrip}>
              <div style={styles.benefitItem}>
                <Clock size={14} color="#ff441f" />
                <span>15-25 min</span>
              </div>
              <div style={styles.benefitDivider} />
              <div style={styles.benefitItem}>
                <Star size={14} color="#f59e0b" fill="#f59e0b" />
                <span>Tiendas locales</span>
              </div>
              <div style={styles.benefitDivider} />
              <div style={styles.benefitItem}>
                <ShieldCheck size={14} color="#16a34a" />
                <span>Pago directo</span>
              </div>
            </div>

            <div style={styles.liveZoneFooter}>
              <span style={styles.liveZoneDot} />
              <span>Tiendas activas en tu zona • Sin comisiones ocultas</span>
            </div>
          </form>
        ) : pasoRegistro === 1 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '13px', animation: 'entrarPaso 0.28s ease' }}>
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
                  <ShoppingBag size={22} />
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
                  <Bike size={22} />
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
                  <Store size={22} />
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
                <ArrowRight size={17} color="#ff441f" style={{ animation: 'reboteFlecha 1.1s ease-in-out infinite' }} />
              </span>
            </button>

            <div style={styles.trustFooter}>
              <ShieldCheck size={14} color="#16a34a" />
              <span>Puedes activar los otros roles después con esta misma cuenta</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegistro} style={{ ...styles.form, animation: 'entrarPaso 0.28s ease' }}>
            <div style={styles.paso2TopBar}>
              <button type="button" onClick={volverPaso1Registro} style={styles.btnVolverPaso1}>
                <ArrowLeft size={14} /> Cambiar rol
              </button>
              <span style={styles.rolElegidoChip}>
                {rolRegistro === 'tendero' ? <Store size={13} /> : rolRegistro === 'repartidor' ? <Bike size={13} /> : <ShoppingBag size={13} />}
                {etiquetaRol} • Paso 2/2
              </span>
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
                    style={{ ...styles.input, paddingRight: '40px' }}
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
                    {verClaveReg ? <EyeOff size={16} color="#64748b" /> : <Eye size={16} color="#64748b" />}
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
                <div style={{ display: 'flex', gap: '10px' }}>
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
                    style={styles.input}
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
                    style={styles.input}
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

                <div style={{ display: 'flex', gap: '10px', position: 'relative' }}>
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
                    style={styles.input}
                  />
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
                    style={{ ...styles.input, paddingRight: '36px' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setVerClaveReg((v) => !v)
                      reproducirEfectoUI('pop', !sonidoActivo)
                    }}
                    style={{ ...styles.eyeBtn, right: '8px' }}
                    tabIndex={-1}
                  >
                    {verClaveReg ? <EyeOff size={15} color="#64748b" /> : <Eye size={15} color="#64748b" />}
                  </button>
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
              </>
            )}

            <button type="button" onClick={obtenerUbicacionGPS} style={gps.lat ? styles.btnGpsOk : styles.btnGps}>
              {gps.lat ? <CheckCircle size={18} /> : <RefreshCw size={18} />}
              {gps.lat ? 'GPS Capturado con éxito (Actualizar)' : 'Capturar Ubicación GPS'}
            </button>
            <small style={{ color: '#64748b', textAlign: 'center', fontSize: '11.5px' }}>{gps.estado}</small>

            <div style={styles.paisDetectadoBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#166534' }}>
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
              <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#15803d' }}>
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
              <ArrowRight size={18} />
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  authShell: {
    minHeight: '100vh',
    background: 'linear-gradient(160deg, #ff441f 0%, #ff6b35 55%, #f97316 100%)',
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
    padding: '18px 22px 34px',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 1,
    color: '#ffffff'
  },
  heroTopBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '26px'
  },
  heroBrandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  heroLogoBadge: {
    width: '38px',
    height: '38px',
    borderRadius: '13px',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 6px 16px rgba(15, 23, 42, 0.16)'
  },
  heroLogoText: {
    fontSize: '22px',
    fontWeight: '900',
    letterSpacing: '-0.6px',
    color: '#ffffff'
  },
  heroSoundBtn: {
    width: '38px',
    height: '38px',
    borderRadius: '13px',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    border: '1px solid rgba(255, 255, 255, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    backdropFilter: 'blur(6px)'
  },
  heroCenterCopy: {
    textAlign: 'center',
    marginTop: '4px'
  },
  heroExpressPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '4px 12px',
    borderRadius: '999px',
    letterSpacing: '0.3px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
    marginBottom: '10px'
  },
  heroHeadline: {
    margin: '0 auto',
    maxWidth: '330px',
    fontSize: '24px',
    fontWeight: '900',
    lineHeight: '1.15',
    letterSpacing: '-0.6px',
    color: '#ffffff',
    textShadow: '0 2px 10px rgba(154, 52, 18, 0.25)'
  },
  heroSubline: {
    margin: '6px 0 0',
    fontSize: '14px',
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center'
  },
  heroTrack: {
    marginTop: '14px',
    padding: '7px 14px',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    backdropFilter: 'blur(6px)',
    borderRadius: '999px',
    border: '1px solid rgba(255, 255, 255, 0.28)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  heroTrackNode: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
  },
  heroTrackLine: {
    flex: 1,
    height: '22px',
    margin: '0 8px',
    borderBottom: '2px dashed rgba(255, 255, 255, 0.65)',
    position: 'relative'
  },
  heroTrackRider: {
    position: 'absolute',
    bottom: '2px',
    animation: 'rodarRepartidor 4s ease-in-out infinite'
  },
  heroRiderPill: {
    backgroundColor: '#111827',
    padding: '3px 9px',
    borderRadius: '999px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    boxShadow: '0 4px 10px rgba(0,0,0,0.25)'
  },

  sheetCard: {
    width: '100%',
    maxWidth: '520px',
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: '32px',
    borderTopRightRadius: '32px',
    marginTop: '-16px',
    padding: '16px 24px 30px',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 2,
    boxShadow: '0 -12px 40px rgba(15, 23, 42, 0.18)'
  },
  sheetHandle: {
    width: '44px',
    height: '4px',
    borderRadius: '999px',
    backgroundColor: '#e2e8f0',
    margin: '0 auto 14px'
  },
  rappiTabGroup: {
    display: 'flex',
    gap: '6px',
    marginBottom: '14px',
    backgroundColor: '#f1f5f9',
    padding: '4px',
    borderRadius: '16px'
  },
  rappiTab: {
    flex: 1,
    padding: '11px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    color: '#64748b',
    fontWeight: '700',
    fontSize: '14px'
  },
  rappiTabActive: {
    flex: 1,
    padding: '11px',
    border: 'none',
    background: '#ffffff',
    cursor: 'pointer',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    color: '#ff441f',
    fontWeight: '900',
    fontSize: '14px',
    boxShadow: '0 3px 10px rgba(15, 23, 42, 0.08)'
  },

  fieldLabel: {
    display: 'block',
    fontSize: '12.5px',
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
    left: '14px',
    pointerEvents: 'none'
  },
  inputWithIcon: {
    width: '100%',
    padding: '14px 14px 14px 40px',
    borderRadius: '15px',
    border: '1.5px solid #e2e8f0',
    fontSize: '14.5px',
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
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  linkOlvide: {
    background: 'transparent',
    border: 'none',
    color: '#ff441f',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    padding: 0
  },
  btnRappiPrimary: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    padding: '16px 18px',
    background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '16px',
    fontSize: '16px',
    fontWeight: '900',
    cursor: 'pointer',
    marginTop: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 10px 24px rgba(255, 68, 31, 0.34)'
  },
  btnGhostCancel: {
    width: '100%',
    padding: '12px',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    border: 'none',
    borderRadius: '14px',
    fontSize: '13.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  benefitsStrip: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '10px 12px',
    marginTop: '4px'
  },
  benefitItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '12px',
    fontWeight: '800',
    color: '#334155'
  },
  benefitDivider: {
    width: '1px',
    height: '15px',
    backgroundColor: '#cbd5e1'
  },
  liveZoneFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    fontSize: '12px',
    fontWeight: '700',
    color: '#15803d',
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    padding: '8px 12px',
    borderRadius: '999px',
    marginTop: '2px'
  },
  liveZoneDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: '#16a34a',
    animation: 'pulsarRadar 1.6s ease-in-out infinite',
    flexShrink: 0
  },

  paisDetectadoBox: {
    backgroundColor: '#f0fdf4',
    border: '1.5px solid #86efac',
    borderRadius: '14px',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  selectPais: {
    border: '1px solid #86efac',
    borderRadius: '8px',
    padding: '4px 8px',
    fontSize: '12px',
    fontWeight: '800',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    outline: 'none'
  },

  cobroDomiBox: {
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    borderRadius: '16px',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  metodoChip: {
    width: '100%',
    padding: '11px 13px',
    borderRadius: '12px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '13.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  metodoChipActiveGreen: {
    width: '100%',
    padding: '11px 13px',
    borderRadius: '12px',
    border: '1.5px solid #16a34a',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  metodoChipActivePurple: {
    width: '100%',
    padding: '11px 13px',
    borderRadius: '12px',
    border: '1.5px solid #9333ea',
    backgroundColor: '#faf5ff',
    color: '#7e22ce',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  metodoChipActiveRed: {
    width: '100%',
    padding: '11px 13px',
    borderRadius: '12px',
    border: '1.5px solid #dc2626',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  badgeOn: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  badgeOnPurple: {
    backgroundColor: '#9333ea',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  badgeOnRed: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  badgeOff: {
    backgroundColor: '#e2e8f0',
    color: '#64748b',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '2px 8px',
    borderRadius: '999px'
  },

  stepPill: { backgroundColor: '#fff1ee', color: '#ff441f', fontSize: '11px', fontWeight: '900', padding: '3px 10px', borderRadius: '999px' },
  rolGroup: { display: 'flex', gap: '10px', marginBottom: '2px' },
  rolBtn: { flex: 1, padding: '14px 8px', border: '1.5px solid #e2e8f0', borderRadius: '18px', background: '#f8fafc', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '800', color: '#475569', fontSize: '13.5px' },
  rolActive: { flex: 1, padding: '14px 8px', border: '2px solid #ff441f', borderRadius: '18px', background: 'linear-gradient(180deg, #fff5f2 0%, #ffe4de 100%)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '900', color: '#ff441f', fontSize: '13.5px', boxShadow: '0 8px 20px rgba(255, 68, 31, 0.18)', transform: 'translateY(-2px)' },
  rolSubTag: { fontSize: '10.5px', fontWeight: '700', opacity: 0.85 },
  rolIconCircle: { width: '42px', height: '42px', borderRadius: '14px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', boxShadow: '0 2px 6px rgba(0,0,0,0.04)' },
  rolIconCircleActive: { width: '42px', height: '42px', borderRadius: '14px', backgroundColor: '#ff441f', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', boxShadow: '0 4px 12px rgba(255, 68, 31, 0.28)' },
  rolDescBox: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', color: '#334155', padding: '11px 13px', borderRadius: '14px', fontSize: '13px', fontWeight: '600', lineHeight: '1.45', textAlign: 'center' },
  btnContinuarFlecha: { position: 'relative', overflow: 'hidden', width: '100%', padding: '14px 16px', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', color: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '15.5px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 10px 24px rgba(255, 68, 31, 0.34)', marginTop: '2px' },
  flechaCircle: { width: '34px', height: '34px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)' },
  shimmerOverlay: { position: 'absolute', top: 0, width: '40%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)', transform: 'skewX(-20deg)', animation: 'brilloBoton 2.4s infinite' },
  trustFooter: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', fontWeight: '600', color: '#64748b', marginTop: '2px' },
  paso2TopBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff5f2', padding: '8px 11px', borderRadius: '12px', border: '1px solid #ffd6cc' },
  btnVolverPaso1: { background: '#ffffff', color: '#ff441f', border: '1px solid #ffbdad', padding: '5px 10px', borderRadius: '9px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  rolElegidoChip: { fontSize: '12px', fontWeight: '800', color: '#c2410c', display: 'inline-flex', alignItems: 'center', gap: '5px' },

  cinematicaOverlay: { position: 'fixed', inset: 0, zIndex: 2000, background: 'linear-gradient(145deg, #ff441f 0%, #ff6b35 55%, #fbbf24 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' },
  cinematicaCard: { position: 'relative', zIndex: 2, width: '100%', maxWidth: '410px', backgroundColor: '#ffffff', borderRadius: '28px', padding: '24px 22px', textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.3)', border: '2px solid #ffd6cc', animation: 'cinematicaPop 0.45s ease forwards' },
  cinematicaBadge: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#fff1ee', color: '#ff441f', fontSize: '11px', fontWeight: '900', padding: '5px 12px', borderRadius: '999px' },
  cinematicaPista: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff7f5', border: '2px solid #ffd6cc', borderRadius: '18px', padding: '14px 14px', marginBottom: '16px', position: 'relative', overflow: 'hidden' },
  cinematicaNodoIzq: { width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#ffe4de', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaNodoDer: { width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaCalle: { flex: 1, height: '34px', margin: '0 8px', borderBottom: '2.5px dashed #ff441f', position: 'relative' },
  cinematicaCorredor: { position: 'absolute', bottom: '3px', animation: 'cinematicaMoto 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards' },
  cinematicaMotoPill: { background: 'linear-gradient(135deg, #18181b 0%, #ff441f 100%)', padding: '5px 9px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '3px', boxShadow: '0 6px 14px rgba(255,68,31,0.4)' },
  cinematicaBarraFondo: { width: '100%', height: '7px', backgroundColor: '#ffe4de', borderRadius: '999px', overflow: 'hidden' },
  cinematicaBarraRelleno: { height: '100%', background: 'linear-gradient(90deg, #ff441f, #16a34a)', borderRadius: '999px', animation: 'cinematicaProgreso 2.25s linear forwards' },

  navWrapper: { backgroundColor: '#111827', borderBottom: '2.5px solid #ff441f', padding: '11px 14px', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 8px 24px rgba(17,24,39,0.26)', width: '100%', boxSizing: 'border-box' },
  navContainer: { maxWidth: '760px', width: '100%', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', boxSizing: 'border-box' },
  brandMini: { display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 },
  brandLogoBox: { width: '32px', height: '32px', borderRadius: '10px', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px rgba(255,68,31,0.45)', flexShrink: 0 },
  liveTagRow: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9.5px', fontWeight: '900', color: '#4ade80', letterSpacing: '0.3px', marginTop: '1px' },
  liveRadarDot: { width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#22c55e', animation: 'pulsarRadar 1.6s ease-in-out infinite' },
  switcherPill: { display: 'flex', backgroundColor: '#1f2937', padding: '4px', borderRadius: '13px', gap: '4px', border: '1px solid #374151', maxWidth: '420px', flex: '0 1 auto' },
  swBtn: { padding: '8px 12px', border: 'none', background: 'transparent', color: '#cbd5e1', borderRadius: '9px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', whiteSpace: 'nowrap' },
  swBtnActive: { padding: '8px 13px', border: 'none', background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)', color: '#ffffff', borderRadius: '9px', fontSize: '12.5px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', boxShadow: '0 4px 12px rgba(255,68,31,0.45)', whiteSpace: 'nowrap' },
  btnMenuNav: { position: 'relative', backgroundColor: '#1f2937', border: '1px solid #374151', width: '38px', height: '38px', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  btnMenuNavActive: { position: 'relative', backgroundColor: '#27272a', border: '1.5px solid #ff441f', width: '38px', height: '38px', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  dropdownNav: { position: 'absolute', top: '46px', right: 0, backgroundColor: '#1f2937', border: '1.5px solid #374151', borderRadius: '15px', padding: '7px', minWidth: '210px', boxShadow: '0 14px 32px rgba(0,0,0,0.45)', zIndex: 100, display: 'flex', flexDirection: 'column', gap: '4px' },
  dropdownItem: { width: '100%', background: 'transparent', border: 'none', color: '#f8fafc', padding: '10px 11px', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left' },

  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(4px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', padding: '22px', borderRadius: '24px', border: '1.5px solid #ffd6cc', boxShadow: '0 24px 50px rgba(0,0,0,0.28)' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '30px', height: '30px', borderRadius: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackMini: { background: '#fff5f2', color: '#ff441f', border: '1px solid #ffd6cc', width: '30px', height: '30px', borderRadius: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackPill: { background: '#fff5f2', color: '#ff441f', border: '1.5px solid #ffbdad', padding: '7px 13px', borderRadius: '11px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '12px' },
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '540px', padding: '26px', borderRadius: '26px', boxShadow: '0 20px 50px rgba(15,23,42,0.16)', border: '1.5px solid #ffd6cc' },
  iconCircle: { width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fff1ee', border: '2px solid #ffd6cc', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { width: '100%', padding: '13px 14px', borderRadius: '14px', border: '1.5px solid #e2e8f0', fontSize: '14.5px', fontWeight: '600', backgroundColor: '#f8fafc', color: '#0f172a', boxSizing: 'border-box', outline: 'none' },
  label: { fontSize: '13.5px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnGps: { padding: '13px', backgroundColor: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#b45309', fontSize: '14px' },
  btnGpsOk: { padding: '13px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '14px' },
  fileBox: { border: '1.5px solid #ffd6cc', padding: '12px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#fff7f5' },
  btnFotoCamara: { flex: 1, padding: '11px 12px', backgroundColor: '#ff441f', color: '#ffffff', border: 'none', borderRadius: '11px', fontSize: '13.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 3px 10px rgba(255,68,31,0.22)' },
  btnFotoGaleria: { flex: 1, padding: '11px 12px', backgroundColor: '#ffffff', color: '#ff441f', border: '1.5px solid #ffbdad', borderRadius: '11px', fontSize: '13.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  btnQuitarFoto: { position: 'absolute', top: '6px', right: '6px', backgroundColor: 'rgba(15,23,42,0.78)', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '4px 8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  alertError: { padding: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '13px', fontSize: '13.5px', fontWeight: '700', marginBottom: '12px' },
  alertExito: { padding: '12px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '13px', fontSize: '13.5px', fontWeight: '700', marginBottom: '12px' }
}