import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from './supabaseClient'
import {
  ShoppingBag, ShoppingCart, Plus, Minus, CheckCircle, Clock, Sparkles, Star,
  ChevronRight, ShieldCheck, Search, LayoutGrid, List,
  Package, MessageSquareText, X, XCircle, Zap, DollarSign, Heart, Lock, ArrowLeft, History, Camera, MapPin,
  MessageCircle, Send, Bike, Store, Volume2, VolumeX, Upload
} from 'lucide-react'
import ChatPedido, { registrarEventoChat } from './ChatPedido'
import MapaPedido from './MapaPedido'
import { sonarPedidoEntregado, sonarAlertaNueva } from './sonidos'
import { lanzarNotificacionNativa } from './notificaciones'
import { useGpsObligatorio, AvisoGpsObligatorio } from './useGpsObligatorio'
import TarjetaImpulsoBarrio from './components/TarjetaImpulsoBarrio'
import MapaFlotante from './components/MapaFlotante'
import * as MonedasLatam from './utils/monedasLatam'

const MOTIVOS_CANCELACION_CLIENTE = [
  'Me arrepentí / ya no lo necesito',
  'Se demoró mucho en conseguir repartidor',
  'Me equivoqué en los productos o dirección',
  'No pudimos acordar el valor del domicilio'
]

const CONSEJOS_MASCOTA_GENERALES = [
  'Recuerda ser amable con tus vecinos y repartidores 💛',
  'Un "buenos días" y un "gracias" alegran el turno de tu domiciliario 🐾',
  'Apoyar las tiendas de tu barrio hace crecer a toda la comunidad 🏪',
  'Ten tu celular a la mano para responder rápido en el chat del pedido 📱',
  '¡Miau! Tócame si quieres otro consejo de buen vecino 🐱'
]

/* ============================================================================
   ADAPTADOR DE MONEDA LATAM (CONECTADO A src/utils/monedasLatam.js)
============================================================================ */
const MAPA_MONEDA_A_PAIS = {
  COP: 'CO', MXN: 'MX', ARS: 'AR', VES: 'VE', PEN: 'PE', CLP: 'CL',
  BRL: 'BR', DOP: 'DO', CRC: 'CR', GTQ: 'GT', BOB: 'BO', PYG: 'PY', UYU: 'UY'
}

function normalizarCodigoPais(codigoRaw, fallbackPais = 'CO') {
  const clean = String(codigoRaw || '').trim().toUpperCase()
  if (!clean) return fallbackPais
  if (MonedasLatam.PAISES_LATAM?.[clean]) return clean
  if (MAPA_MONEDA_A_PAIS[clean]) return MAPA_MONEDA_A_PAIS[clean]
  return fallbackPais
}

function obtenerInfoMoneda(perfil, monedaOPaisOverride = null) {
  const paisPerfil = normalizarCodigoPais(
    perfil?.pais_codigo || perfil?.moneda_codigo,
    MonedasLatam.detectarPaisPorDispositivo?.() || 'CO'
  )
  const codigoPais = normalizarCodigoPais(monedaOPaisOverride, paisPerfil)

  const cfg =
    (typeof MonedasLatam.obtenerConfigMoneda === 'function' && MonedasLatam.obtenerConfigMoneda(codigoPais)) ||
    MonedasLatam.PAISES_LATAM?.[codigoPais] ||
    {}

  const codigoMoneda = cfg.moneda || 'COP'
  const esColombia = codigoPais === 'CO'

  const domiBase = Number(cfg.domiBase ?? cfg.base ?? (esColombia ? 1000 : 1))
  const domiMax = Number(cfg.domiMax ?? cfg.max ?? domiBase * 15)
  const step = Number(cfg.step ?? cfg.paso ?? (domiBase >= 100 ? 100 : domiBase >= 10 ? 5 : 0.5))
  const decimales = Number(cfg.decimales ?? (domiBase < 1 || step < 1 ? 2 : 0))
  const simbolo = cfg.simbolo || '$'
  const locale = cfg.locale || (esColombia ? 'es-CO' : 'es-419')

  const rawB1 = typeof cfg.billetera1 === 'object' ? cfg.billetera1?.label : cfg.billetera1
  const rawB2 = typeof cfg.billetera2 === 'object' ? cfg.billetera2?.label : cfg.billetera2

  const billetera1 = rawB1 || (esColombia ? '📱 Nequi' : '💳 Billetera Digital')
  const billetera2 = rawB2 || (esColombia ? '🔴 Daviplata' : '🏦 Transferencia')
  const billetera1Nombre = billetera1.replace(/^[^\p{L}\p{N}]+/u, '').trim() || billetera1
  const billetera2Nombre = billetera2.replace(/^[^\p{L}\p{N}]+/u, '').trim() || billetera2

  const billetes =
    Array.isArray(cfg.billetes) && cfg.billetes.length > 0
      ? cfg.billetes
      : domiBase >= 1000
        ? [10000, 20000, 50000, 100000]
        : domiBase >= 200
          ? [2000, 5000, 10000, 20000]
          : domiBase >= 10
            ? [100, 200, 500, 1000]
            : domiBase >= 1
              ? [10, 20, 50, 100]
              : [5, 10, 20, 50]

  const redondear = (n) => {
    const factor = decimales > 0 ? 100 : 1
    return Math.round(n * factor) / factor
  }

  const ofertasRapidas =
    typeof MonedasLatam.generarOpcionesOfertaDomi === 'function'
      ? MonedasLatam.generarOpcionesOfertaDomi(codigoPais)
      : Array.from(
          new Set([
            redondear(domiBase),
            redondear(domiBase * 1.5),
            redondear(domiBase * 2),
            redondear(domiBase * 2.5),
            redondear(domiBase * 3)
          ])
        )

  const fmt = (valor) => {
    const num = Number(valor || 0)
    if (typeof MonedasLatam.formatearMoneda === 'function') {
      return MonedasLatam.formatearMoneda(num, codigoPais)
    }
    if (typeof MonedasLatam.formatearDinero === 'function') {
      return MonedasLatam.formatearDinero(num, codigoMoneda)
    }
    return `${simbolo}${num.toLocaleString(locale, {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales
    })}`
  }

  return {
    codigoMoneda, codigoPais, esColombia, domiBase, domiMax, step, decimales,
    simbolo, billetera1, billetera2, billetera1Nombre, billetera2Nombre,
    billetes, ofertasRapidas, fmt
  }
}

function tiendaTieneTokensDisponibles(duenoPerfil, configApp) {
  const controlActivo =
    configApp?.modo_sistema === 'cobro_oficial' || Boolean(duenoPerfil?.modo_prueba_activo)
  if (!controlActivo) return true
  const rawTokens =
    duenoPerfil?.tokens_tienda ?? duenoPerfil?.tokens ?? duenoPerfil?.saldo_tokens ?? null
  if (rawTokens === null || rawTokens === undefined) return false
  return Number(rawTokens) > 0
}

/* ============================================================================
   HELPER: MÉTODOS REALES QUE TIENE ACTIVA LA TIENDA
============================================================================ */
function obtenerMetodosTienda(tienda) {
  const tieneB1 = Boolean(String(tienda?.nequi || '').trim())
  const tieneB2 = Boolean(String(tienda?.daviplata || '').trim())
  const aceptaTodoJunto = Boolean(
    tienda?.recibe_domi_en_cuenta ??
    tienda?.acepta_domicilio_en_cuenta ??
    tienda?.acepta_todo_en_una_transferencia ??
    false
  ) && (tieneB1 || tieneB2)

  return { tieneB1, tieneB2, aceptaTodoJunto }
}

/* ============================================================================
   MOTOR DE SONIDOS UI (WEB AUDIO API SINGLETON)
============================================================================ */
let sharedAudioCtx = null

function reproducirEfectoUI(tipo = 'tap', silenciado = false) {
  if (silenciado || typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx()
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {})

    const ctx = sharedAudioCtx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    const now = ctx.currentTime
    if (tipo === 'add') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, now)
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
      osc.start(now); osc.stop(now + 0.11)
    } else if (tipo === 'remove') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(440, now)
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.09)
      gain.gain.setValueAtTime(0.06, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.start(now); osc.stop(now + 0.1)
    } else if (tipo === 'fav') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(660, now)
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.06)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
      osc.start(now); osc.stop(now + 0.16)
    } else if (tipo === 'miau') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(580, now)
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.12)
      osc.frequency.exponentialRampToValueAtTime(490, now + 0.28)
      gain.gain.setValueAtTime(0.07, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.start(now); osc.stop(now + 0.3)
    } else {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(600, now)
      gain.gain.setValueAtTime(0.04, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
      osc.start(now); osc.stop(now + 0.05)
    }
  } catch (e) {}
}

const ESTILOS_DINAMICOS_CLIENTE = `
@keyframes michiFloat {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-3px) rotate(1.2deg); }
}
@keyframes michiEarLeft {
  0%, 88%, 100% { transform: rotate(0deg); }
  92% { transform: rotate(-11deg); }
  96% { transform: rotate(3deg); }
}
@keyframes michiEarRight {
  0%, 84%, 100% { transform: rotate(0deg); }
  89% { transform: rotate(11deg); }
  94% { transform: rotate(-3deg); }
}
@keyframes michiJump {
  0% { transform: scale(1) translateY(0) rotate(0deg); }
  30% { transform: scale(1.16, 0.88) translateY(3px) rotate(-4deg); }
  65% { transform: scale(0.94, 1.12) translateY(-7px) rotate(5deg); }
  100% { transform: scale(1) translateY(0) rotate(0deg); }
}
@keyframes pulseRing {
  0% { box-shadow: 0 0 0 0 rgba(249, 115, 22, 0.45); }
  70% { box-shadow: 0 0 0 10px rgba(249, 115, 22, 0); }
  100% { box-shadow: 0 0 0 0 rgba(249, 115, 22, 0); }
}
@keyframes slideUpFade {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
.domi-card-anim { animation: slideUpFade 0.28s cubic-bezier(0.16, 1, 0.3, 1); }
.domi-store-card { transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, border-color 0.2s ease; }
.domi-store-card:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(234, 88, 12, 0.13); border-color: #fb923c !important; }
.domi-store-card:active { transform: scale(0.985); }
.domi-btn-press { transition: transform 0.14s ease, filter 0.14s ease, box-shadow 0.14s ease; }
.domi-btn-press:hover { filter: brightness(1.04); }
.domi-btn-press:active { transform: scale(0.95); }
.michi-idle { animation: michiFloat 3.2s ease-in-out infinite; }
.michi-jump { animation: michiJump 0.48s cubic-bezier(0.34, 1.56, 0.64, 1); }
.michi-ear-l { transform-origin: 24px 28px; animation: michiEarLeft 4.5s ease-in-out infinite; }
.michi-ear-r { transform-origin: 56px 28px; animation: michiEarRight 5.2s ease-in-out infinite; }
.domi-pulse-cta { animation: pulseRing 2.2s infinite; }
@media (max-width: 440px) {
  .domi-cli-hero-row { flex-wrap: wrap; row-gap: 8px; }
  .domi-cli-pay-row { flex-wrap: wrap; }
}
`

async function comprimirImagen(archivo, maxAncho = 800, calidad = 0.8) {
  if (!archivo || !archivo.type?.startsWith('image/')) return archivo
  return new Promise((resolve) => {
    const img = new Image()
    const urlTemp = URL.createObjectURL(archivo)
    img.onload = () => {
      URL.revokeObjectURL(urlTemp)
      let width = img.width
      let height = img.height
      if (width > maxAncho) {
        height = Math.round((height * maxAncho) / width)
        width = maxAncho
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) { resolve(archivo); return }
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(archivo); return }
          const nombreBase = (archivo.name || 'imagen').replace(/\.[^/.]+$/, '')
          resolve(new File([blob], `${nombreBase}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }))
        },
        'image/jpeg',
        calidad
      )
    }
    img.onerror = () => { URL.revokeObjectURL(urlTemp); resolve(archivo) }
    img.src = urlTemp
  })
}

/* ============================================================================
   MASCOTA INTERACTIVA MICHI
============================================================================ */
function MascotaVecina({ estadoContexto, nombreUsuario, silenciado }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [saltando, setSaltando] = useState(false)
  const [parpadeando, setParpadeando] = useState(false)
  const [burbujaMiau, setBurbujaMiau] = useState(false)

  const mensajesContextuales = {
    explorando: `¡Hola ${nombreUsuario || 'vecino'}! 🐾 Pide en tiendas de tu barrio a menos de 2 km.`,
    visitando_barrio: '📍 Estás en otro barrio: solo vista (pide desde tu casa registrada).',
    catalogo: '🛒 Elige tus productos. El envío se negocia con tu repartidor vecino.',
    negociando: '🛵 Acuerda el valor del envío para desbloquear los datos de pago.',
    en_camino: '🚀 ¡Trato cerrado! Revisa tus capturas y estate atento en casa.',
    calificando: '⭐ ¡Gracias! Tu calificación ayuda a mejorar todo el barrio.'
  }

  const totalTips = CONSEJOS_MASCOTA_GENERALES.length + 1

  useEffect(() => { setIndiceTip(0) }, [estadoContexto])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % totalTips)
    }, 12000)
    return () => clearInterval(timer)
  }, [totalTips])

  useEffect(() => {
    let timeoutParpadeo
    const programarParpadeo = () => {
      const espera = 2600 + Math.random() * 3400
      timeoutParpadeo = setTimeout(() => {
        setParpadeando(true)
        setTimeout(() => setParpadeando(false), 160)
        programarParpadeo()
      }, espera)
    }
    programarParpadeo()
    return () => clearTimeout(timeoutParpadeo)
  }, [])

  const tocarMascota = () => {
    setSaltando(true)
    setBurbujaMiau(true)
    reproducirEfectoUI('miau', silenciado)
    setIndiceTip((prev) => (prev + 1) % totalTips)
    setTimeout(() => setSaltando(false), 500)
    setTimeout(() => setBurbujaMiau(false), 950)
  }

  const mensajeMostrar =
    indiceTip === 0 && mensajesContextuales[estadoContexto]
      ? mensajesContextuales[estadoContexto]
      : CONSEJOS_MASCOTA_GENERALES[(indiceTip - 1 + CONSEJOS_MASCOTA_GENERALES.length) % CONSEJOS_MASCOTA_GENERALES.length]

  return (
    <div style={stMascota.wrap} onClick={tocarMascota} title="Toca a Michi para otro consejo">
      <div className={saltando ? 'michi-jump' : 'michi-idle'} style={stMascota.avatarBtn}>
        {burbujaMiau && <span style={stMascota.miauBadge}>¡Miau! 🧡</span>}
        <svg width="44" height="44" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="michiPelajeGrad" cx="42%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </radialGradient>
            <radialGradient id="michiHocicoGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#ffedd5" />
            </radialGradient>
            <linearGradient id="michiOrejaInt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#fed7aa" />
            </linearGradient>
          </defs>
          <path d="M22 61L40 71L58 61L51 55H29L22 61Z" fill="#0f172a" stroke="#f97316" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="40" cy="63.5" r="2.8" fill="#fbbf24" />
          <g className="michi-ear-l">
            <path d="M18 33L12 10L33 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M20 29L16 14.5L29 22Z" fill="url(#michiOrejaInt)" />
          </g>
          <g className="michi-ear-r">
            <path d="M62 33L68 10L47 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M60 29L64 14.5L51 22Z" fill="url(#michiOrejaInt)" />
          </g>
          <ellipse cx="40" cy="43" rx="26" ry="22" fill="url(#michiPelajeGrad)" stroke="#7c2d12" strokeWidth="2.5" />
          <path d="M40 22V29M34 23.5L35.5 29M46 23.5L44.5 29" stroke="#7c2d12" strokeWidth="2.3" strokeLinecap="round" />
          {saltando ? (
            <>
              <path d="M25.5 40.5C27.2 37.5 31.8 37.5 33.5 40.5" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
              <path d="M46.5 40.5C48.2 37.5 52.8 37.5 54.5 40.5" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : parpadeando ? (
            <>
              <path d="M25.5 40.5H33.5" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
              <path d="M46.5 40.5H54.5" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="29.5" cy="40" rx="4.2" ry="4.6" fill="#0f172a" />
              <ellipse cx="50.5" cy="40" rx="4.2" ry="4.6" fill="#0f172a" />
              <circle cx="31" cy="38.2" r="1.6" fill="#ffffff" />
              <circle cx="52" cy="38.2" r="1.6" fill="#ffffff" />
            </>
          )}
          <ellipse cx="21.5" cy="46.2" rx="3.8" ry="2.1" fill="#fb7185" opacity="0.8" />
          <ellipse cx="58.5" cy="46.2" rx="3.8" ry="2.1" fill="#fb7185" opacity="0.8" />
          <ellipse cx="40" cy="50.5" rx="11.2" ry="7.6" fill="url(#michiHocicoGrad)" />
          <path d="M37.5 46.5H42.5L40 49.5Z" fill="#e11d48" />
          <path d="M34 51.5C36 54 38.8 54 40 51C41.2 54 44 54 46 51.5" stroke="#7c2d12" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M13 44H22M12 48.5H21.5M58 44H67M58.5 48.5H68" stroke="#7c2d12" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
      <p style={stMascota.bubbleText}>{mensajeMostrar}</p>
    </div>
  )
}

const stMascota = {
  wrap: {
    display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px',
    background: 'linear-gradient(135deg, #fffaf5 0%, #ffedd5 100%)',
    padding: '10px 14px', borderRadius: '20px', border: '1.5px solid #fed7aa',
    cursor: 'pointer', boxShadow: '0 6px 16px rgba(249, 115, 22, 0.08)'
  },
  avatarBtn: {
    position: 'relative', width: '48px', height: '48px', borderRadius: '16px',
    border: '2px solid #fb923c', backgroundColor: '#ffffff',
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    boxShadow: '0 4px 12px rgba(249, 115, 22, 0.18)'
  },
  miauBadge: {
    position: 'absolute', top: '-13px', left: '50%', transform: 'translateX(-50%)',
    backgroundColor: '#ea580c', color: '#ffffff', fontSize: '10px', fontWeight: '900',
    padding: '2px 8px', borderRadius: '999px', whiteSpace: 'nowrap',
    boxShadow: '0 3px 8px rgba(234, 88, 12, 0.35)'
  },
  bubbleText: { margin: 0, fontSize: '13.5px', fontWeight: '700', color: '#7c2d12', lineHeight: '1.4', flex: 1 }
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) return Infinity
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function esTiendaNueva24h(fechaCreacion) {
  if (!fechaCreacion) return false
  const horas = (Date.now() - new Date(fechaCreacion).getTime()) / (1000 * 60 * 60)
  return horas >= 0 && horas <= 24
}

function verificarBloqueoDireccion(fechaUltimoCambio, fechaCreacionCuenta) {
  if (!fechaUltimoCambio) return { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: false }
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
  if (diferencia >= ms30Dias) return { bloqueado: false, diasRestantes: 0, fechaDisponible: null, enPeriodoGracia: false }
  const diasRestantes = Math.ceil((ms30Dias - diferencia) / (24 * 60 * 60 * 1000))
  const fechaDisponible = new Date(ultimo + ms30Dias).toLocaleDateString('es-419', { day: '2-digit', month: 'short', year: 'numeric' })
  return { bloqueado: true, diasRestantes, fechaDisponible, enPeriodoGracia: false }
}

export default function PanelCliente({ perfil, onAbrirEditarCasa, onCerrarSesion, onNotificar = null }) {
  const { estadoGps, coords: coordsGps, precision, errorDetalle, reintentarGps } = useGpsObligatorio({
    perfilId: perfil.id,
    activo: true
  })

  const [silenciado, setSilenciado] = useState(false)
  const esCuentaDemo = String(perfil?.correo || '').trim().toLowerCase() === 'pruebas@gmail.com'
  const silenciadoRef = useRef(silenciado)
  silenciadoRef.current = silenciado

  const onNotificarRef = useRef(onNotificar)
  onNotificarRef.current = onNotificar

  const [tiendaSel, setTiendaSel] = useState(null)
  const [pedidoActivo, setPedidoActivo] = useState(null)

  const moneda = obtenerInfoMoneda(
    perfil,
    pedidoActivo?.tienda?.pais_codigo ||
      pedidoActivo?.moneda_codigo ||
      tiendaSel?.pais_codigo ||
      tiendaSel?.moneda_codigo ||
      null
  )
  const {
    domiBase, domiMax, step, fmt, billetera1, billetera2,
    billetera1Nombre, billetera2Nombre, billetes, ofertasRapidas
  } = moneda

  const METODOS_DOMICILIO = [
    { id: 'efectivo', label: '💵 Efectivo' },
    { id: 'nequi', label: billetera1 },
    { id: 'daviplata', label: billetera2 },
    { id: 'cualquiera', label: '🤝 Cualquiera' }
  ]

  const formatearMetodoDomi = (metodo) => {
    if (metodo === 'nequi') return billetera1
    if (metodo === 'daviplata') return billetera2
    if (metodo === 'cualquiera') return `🤝 Efectivo / ${billetera1Nombre} / ${billetera2Nombre}`
    return '💵 Efectivo'
  }

  const latCasa = Number(perfil.latitud)
  const lngCasa = Number(perfil.longitud)
  const tieneCasaRegistrada = Number.isFinite(latCasa) && Number.isFinite(lngCasa) && (latCasa !== 0 || lngCasa !== 0)

  const latGpsVivo = Number.isFinite(coordsGps?.lat)
    ? coordsGps.lat
    : (perfil.lat_actual != null && Number.isFinite(Number(perfil.lat_actual)) ? Number(perfil.lat_actual) : latCasa)
  const lngGpsVivo = Number.isFinite(coordsGps?.lon)
    ? coordsGps.lon
    : (perfil.lng_actual != null && Number.isFinite(Number(perfil.lng_actual)) ? Number(perfil.lng_actual) : lngCasa)

  const distanciaDeCasaKm = tieneCasaRegistrada ? calcularDistanciaKm(latCasa, lngCasa, latGpsVivo, lngGpsVivo) : 0
  const estaEnOtroBarrio = !esCuentaDemo && tieneCasaRegistrada && distanciaDeCasaKm > 0.35
  const estaFueraDeCasaParaPedir = !esCuentaDemo && tieneCasaRegistrada && distanciaDeCasaKm > 0.12

  const ubicacionExploracionRef = useRef({ lat: latGpsVivo, lng: lngGpsVivo })
  ubicacionExploracionRef.current = { lat: latGpsVivo, lng: lngGpsVivo }
  const ultimaCargaTiendasGpsRef = useRef({ lat: latGpsVivo, lng: lngGpsVivo })

  const [tiendas, setTiendas] = useState([])
  const [ratingsTiendas, setRatingsTiendas] = useState({})
  const [ratingsRepartidores, setRatingsRepartidores] = useState({})
  const [todasResenas, setTodasResenas] = useState([])

  const [tiendasFavIds, setTiendasFavIds] = useState(new Set())
  const [productosFavIds, setProductosFavIds] = useState(new Set())
  const [soloTiendasFav, setSoloTiendasFav] = useState(false)
  const [categoriaTiendaFiltro, setCategoriaTiendaFiltro] = useState('Todas')
  const [soloProductosFav, setSoloProductosFav] = useState(false)

  const [productos, setProductos] = useState([])
  const [carrito, setCarrito] = useState({})

  // Checkout simplificado
  const [metodoPago, setMetodoPago] = useState('efectivo_total')
  const [pagoConEfectivo, setPagoConEfectivo] = useState('')
  const [metodoPagoDomi, setMetodoPagoDomi] = useState('efectivo')
  const [pagarTodoATienda, setPagarTodoATienda] = useState(false)

  // Capturas de comprobantes directo al chat
  const [subiendoCaptura, setSubiendoCaptura] = useState(null) // 'todo' | 'tienda' | 'domicilio' | null
  const [capturaTodoLista, setCapturaTodoLista] = useState(false)
  const [capturaTiendaLista, setCapturaTiendaLista] = useState(false)
  const [capturaDomiLista, setCapturaDomiLista] = useState(false)

  // Chat precompra
  const [modalChatPrecompra, setModalChatPrecompra] = useState(false)
  const [mensajesPrecompra, setMensajesPrecompra] = useState([])
  const [textoPrecompra, setTextoPrecompra] = useState('')
  const [enviandoPrecompra, setEnviandoPrecompra] = useState(false)
  const [subiendoFotoPrecompra, setSubiendoFotoPrecompra] = useState(false)
  const [pagoPropuestaSel, setPagoPropuestaSel] = useState({})
  const [billetePropuestaSel, setBilletePropuestaSel] = useState({})
  const [pagoDomiPropuestaSel, setPagoDomiPropuestaSel] = useState({})
  const [confirmandoPropuestaId, setConfirmandoPropuestaId] = useState(null)
  const finChatPrecompraRef = useRef(null)
  const prevPrecompraLenRef = useRef(null)

  // Negociación
  const [mostrarContraoferta, setMostrarContraoferta] = useState(false)
  const [contraofertaInput, setContraofertaInput] = useState(domiBase)
  const [pedidoPorCalificar, setPedidoPorCalificar] = useState(null)
  const [fotoEvidenciaCalificar, setFotoEvidenciaCalificar] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [respondiendoTarifa, setRespondiendoTarifa] = useState(false)
  const [toastAviso, setToastAviso] = useState(null)

  // Modales
  const [modalHistorial, setModalHistorial] = useState(false)
  const [historialPedidos, setHistorialPedidos] = useState([])
  const [pedidoHistorialSel, setPedidoHistorialSel] = useState(null)
  const [cargandoHistorial, setCargandoHistorial] = useState(false)

  const [modalCancelarPedido, setModalCancelarPedido] = useState(false)
  const [motivoCancelacion, setMotivoCancelacion] = useState(MOTIVOS_CANCELACION_CLIENTE[0])
  const [cancelandoPedido, setCancelandoPedido] = useState(false)
  const [modalResenas, setModalResenas] = useState(null)
  const [modalCarrito, setModalCarrito] = useState(false)

  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas')
  const [busquedaProd, setBusquedaProd] = useState('')
  const [vistaCuadricula, setVistaCuadricula] = useState(true)

  const [pasoCalificacion, setPasoCalificacion] = useState('domicilio')
  const [estrellasRep, setEstrellasRep] = useState(0)
  const [estrellasTienda, setEstrellasTienda] = useState(0)
  const [comentarioResena, setComentarioResena] = useState('')
  const [errorResena, setErrorResena] = useState('')
  const [enviandoResena, setEnviandoResena] = useState(false)

  const prevFirmaPedidoRef = useRef(null)
  const pedidoActivoRef = useRef(null)
  const prevUbicacionPerfilRef = useRef(`${perfil.latitud}_${perfil.longitud}`)
  const tiendaSelRef = useRef(null)
  const modalResenasRef = useRef(null)
  const modalCancelarRef = useRef(false)
  const modalHistorialRef = useRef(false)
  const modalChatPrecompraRef = useRef(false)
  const modalCarritoRef = useRef(false)

  pedidoActivoRef.current = pedidoActivo
  tiendaSelRef.current = tiendaSel
  modalResenasRef.current = modalResenas
  modalCancelarRef.current = modalCancelarPedido
  modalHistorialRef.current = modalHistorial
  modalChatPrecompraRef.current = modalChatPrecompra
  modalCarritoRef.current = modalCarrito

  useEffect(() => {
    setContraofertaInput(domiBase)
  }, [domiBase])

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  useEffect(() => {
    const manejarBotonAtrasCelular = () => {
      if (modalCarritoRef.current) { setModalCarrito(false); return }
      if (modalChatPrecompraRef.current) { setModalChatPrecompra(false); return }
      if (modalCancelarRef.current) { setModalCancelarPedido(false); return }
      if (modalHistorialRef.current) { setModalHistorial(false); setPedidoHistorialSel(null); return }
      if (modalResenasRef.current) { setModalResenas(null); return }
      if (tiendaSelRef.current) { setTiendaSel(null); return }
    }
    window.addEventListener('popstate', manejarBotonAtrasCelular)
    return () => window.removeEventListener('popstate', manejarBotonAtrasCelular)
  }, [])

  const empujarHistorialVista = (vista) => {
    try { window.history.pushState({ panel: 'cliente', vista }, '') } catch (e) {}
  }

  const regresarConFlecha = () => {
    reproducirEfectoUI('tap', silenciado)
    if (window.history.state?.panel === 'cliente') {
      window.history.back()
    } else {
      setModalCarrito(false)
      setModalChatPrecompra(false)
      setModalCancelarPedido(false)
      setModalHistorial(false)
      setPedidoHistorialSel(null)
      setModalResenas(null)
      setTiendaSel(null)
    }
  }

  function mostrarToast(texto) {
    setToastAviso(texto)
    setTimeout(() => setToastAviso(null), 4200)
  }

  function notificar(titulo, cuerpo, tipo = 'alerta_cliente', tag = null) {
    mostrarToast(cuerpo)
    const tagFinal = tag || `domibarrio-cli-${Date.now()}`
    if (typeof onNotificarRef.current === 'function') {
      onNotificarRef.current(titulo, cuerpo, tipo, tagFinal)
    } else {
      if (!silenciadoRef.current) {
        if (tipo === 'pedido_entregado') sonarPedidoEntregado()
        else sonarAlertaNueva()
      }
      lanzarNotificacionNativa(titulo, cuerpo, { tag: tagFinal }).catch(() => {})
    }
  }

  const iniciarCalificacionObligatoria = async (pedidoEntregado) => {
    setPedidoPorCalificar(pedidoEntregado)
    setEstrellasRep(0)
    setEstrellasTienda(0)
    setComentarioResena('')
    setErrorResena('')
    setFotoEvidenciaCalificar(null)
    setPasoCalificacion(pedidoEntregado?.repartidor_id ? 'domicilio' : 'tienda')
    if (pedidoEntregado?.id) {
      const { data: msgsFoto } = await supabase
        .from('mensajes')
        .select('imagen_url')
        .eq('pedido_id', pedidoEntregado.id)
        .not('imagen_url', 'is', null)
        .order('creado_en', { ascending: false })
        .limit(1)
      if (msgsFoto?.[0]?.imagen_url) setFotoEvidenciaCalificar(msgsFoto[0].imagen_url)
    }
  }

  useEffect(() => {
    const nuevaUbicacionPerfil = `${perfil.latitud}_${perfil.longitud}`
    if (prevUbicacionPerfilRef.current !== nuevaUbicacionPerfil) {
      prevUbicacionPerfilRef.current = nuevaUbicacionPerfil
      ultimaCargaTiendasGpsRef.current = { lat: perfil.latitud, lng: perfil.longitud }
      cargarTiendasCercanas(perfil.latitud, perfil.longitud)
    }
  }, [perfil.latitud, perfil.longitud])

  useEffect(() => {
    if (!coordsGps?.lat || !coordsGps?.lon) return
    const distDesplazamiento = calcularDistanciaKm(
      ultimaCargaTiendasGpsRef.current.lat,
      ultimaCargaTiendasGpsRef.current.lng,
      coordsGps.lat,
      coordsGps.lon
    )
    if (distDesplazamiento >= 0.2) {
      ultimaCargaTiendasGpsRef.current = { lat: coordsGps.lat, lng: coordsGps.lon }
      cargarTiendasCercanas(coordsGps.lat, coordsGps.lon)
    }
  }, [coordsGps?.lat, coordsGps?.lon])

  useEffect(() => {
    cargarFavoritos()
    cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
    cargarPedidoActivo()

    const canal = supabase
      .channel(`cliente_realtime_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tiendas' }, () => {
        cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles' }, () => {
        cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_app' }, () => {
        cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => {
        if (tiendaSelRef.current?.id) recargarProductosTienda(tiendaSelRef.current.id)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos', filter: `cliente_id=eq.${perfil.id}` }, (payload) => {
        if (payload.new?.estado === 'entregado' && pedidoActivoRef.current) {
          const pedidoCerrado = pedidoActivoRef.current
          notificar(
            '🎉 ¡Pedido entregado!',
            `Tu pedido en ${pedidoCerrado.tienda?.nombre_tienda || 'la tienda'} ya llegó. ¡Califícalo!`,
            'pedido_entregado',
            `domi-cli-entregado-${pedidoCerrado.id}`
          )
          iniciarCalificacionObligatoria(pedidoCerrado)
          setPedidoActivo(null)
        } else if (payload.new?.estado === 'cancelado' && pedidoActivoRef.current) {
          const pedidoCanceladoId = pedidoActivoRef.current.id
          notificar(
            '❌ Pedido cancelado',
            'El pedido fue cancelado.',
            'pedido_cancelado',
            `domi-cli-cancel-${pedidoCanceladoId}`
          )
          setPedidoActivo(null)
        } else {
          cargarPedidoActivo(true)
        }
      })
      .subscribe()

    const intervalo = setInterval(() => {
      cargarPedidoActivo(true)
      cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
    }, 15000)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(intervalo)
    }
  }, [perfil.id])

  useEffect(() => {
    if (!tiendaSel?.id) {
      setMensajesPrecompra([])
      prevPrecompraLenRef.current = null
      return
    }
    const tId = tiendaSel.id
    cargarMensajesPrecompraTienda(tId)
    const canalPre = supabase
      .channel(`precompra_cli_${tId}_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mensajes_precompra', filter: `tienda_id=eq.${tId}` }, () => cargarMensajesPrecompraTienda(tId))
      .subscribe()
    return () => supabase.removeChannel(canalPre)
  }, [tiendaSel?.id, perfil.id])

  async function cargarMensajesPrecompraTienda(tId) {
    const { data } = await supabase
      .from('mensajes_precompra')
      .select('*')
      .eq('tienda_id', tId)
      .eq('cliente_id', perfil.id)
      .order('creado_en', { ascending: true })
      .limit(120)

    if (data) {
      if (prevPrecompraLenRef.current !== null && data.length > prevPrecompraLenRef.current) {
        const ultimo = data[data.length - 1]
        if (ultimo && ultimo.emisor_rol === 'tendero' && !modalChatPrecompraRef.current) {
          const nombreTienda = tiendaSelRef.current?.nombre_tienda || 'La tienda'
          notificar(
            `💬 ${nombreTienda}`,
            ultimo.texto ? `${nombreTienda}: ${ultimo.texto}` : `${nombreTienda} te respondió`,
            'chat_precompra',
            `domi-cli-pre-${tId}-${ultimo.id || Date.now()}`
          )
        }
      }
      prevPrecompraLenRef.current = data.length
      setMensajesPrecompra(data)
      if (modalChatPrecompraRef.current) {
        setTimeout(() => finChatPrecompraRef.current?.scrollIntoView({ behavior: 'smooth' }), 90)
      }
    }
  }

  useEffect(() => {
    if (!pedidoActivo) {
      prevFirmaPedidoRef.current = null
      return
    }
    const firma = `${pedidoActivo.repartidor_id}_${pedidoActivo.costo_domicilio}_${pedidoActivo.ok_tienda}_${pedidoActivo.ok_repartidor}_${pedidoActivo.ok_cliente}_${pedidoActivo.estado}_${pedidoActivo.pago_confirmado}_${pedidoActivo.domicilio_pagado_a_tienda}`
    if (prevFirmaPedidoRef.current && prevFirmaPedidoRef.current !== firma) {
      const prevRepId = prevFirmaPedidoRef.current.split('_')[0]
      if (pedidoActivo.repartidor_id && prevRepId !== String(pedidoActivo.repartidor_id)) {
        notificar(
          '🛵 Domiciliario asignado',
          '¡La tienda asignó domiciliario! Pronto te propondrá el valor del envío.',
          'repartidor_asignado',
          `domi-cli-rep-${pedidoActivo.id}`
        )
      } else if (pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente) {
        setMostrarContraoferta(false)
        notificar(
          '🛵 Oferta de envío',
          `El domiciliario propone ${fmt(pedidoActivo.costo_domicilio)} por el envío`,
          'oferta_envio',
          `domi-cli-oferta-${pedidoActivo.id}-${pedidoActivo.costo_domicilio}`
        )
      } else if (pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor && pedidoActivo.ok_cliente) {
        notificar(
          '✅ ¡Tarifa acordada!',
          `Acordaron ${fmt(pedidoActivo.costo_domicilio)}. Ya puedes ver los datos de pago.`,
          'tarifa_acordada',
          `domi-cli-acuerdo-${pedidoActivo.id}`
        )
      } else if (pedidoActivo.pago_confirmado) {
        notificar(
          '✅ Pago confirmado',
          'La tienda confirmó tu pago',
          'pago_confirmado',
          `domi-cli-pago-${pedidoActivo.id}`
        )
      }
    }
    prevFirmaPedidoRef.current = firma
  }, [pedidoActivo])

  const abrirHistorialChats = async () => {
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('historial')
    setModalHistorial(true)
    setPedidoHistorialSel(null)
    setCargandoHistorial(true)
    const { data } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(nombre_tienda, pais_codigo), repartidor:repartidor_id(nombres, apellidos)`)
      .eq('cliente_id', perfil.id)
      .in('estado', ['entregado', 'cancelado'])
      .order('creado_en', { ascending: false })
      .limit(20)
    const lista = data || []
    setHistorialPedidos(lista)
    if (lista.length > 0) setPedidoHistorialSel(lista[0])
    setCargandoHistorial(false)
  }

  const bloqueoDir = verificarBloqueoDireccion(perfil.ultima_actualizacion_dir, perfil.creado_en)

  const manejarClickCambiarDireccion = () => {
    reproducirEfectoUI('tap', silenciado)
    if (pedidoActivo) return alert('No puedes cambiar la dirección de tu casa mientras tienes un pedido activo.')
    if (bloqueoDir.bloqueado) {
      return alert(`Por seguridad, solo puedes cambiar la dirección de tu casa 1 vez cada 30 días. Podrás modificarla nuevamente el ${bloqueoDir.fechaDisponible} (faltan ${bloqueoDir.diasRestantes} días).`)
    }
    if (onAbrirEditarCasa) onAbrirEditarCasa()
  }

  async function cargarFavoritos() {
    const [{ data: favTiendas }, { data: favProds }] = await Promise.all([
      supabase.from('tiendas_favoritas').select('tienda_id').eq('usuario_id', perfil.id),
      supabase.from('productos_favoritos').select('producto_id').eq('usuario_id', perfil.id)
    ])
    if (favTiendas) setTiendasFavIds(new Set(favTiendas.map((f) => f.tienda_id)))
    if (favProds) setProductosFavIds(new Set(favProds.map((f) => f.producto_id)))
  }

  const toggleTiendaFavorita = async (e, tiendaId) => {
    if (e) e.stopPropagation()
    const yaEsFav = tiendasFavIds.has(tiendaId)
    reproducirEfectoUI(yaEsFav ? 'remove' : 'fav', silenciado)
    setTiendasFavIds((prev) => {
      const next = new Set(prev)
      if (yaEsFav) next.delete(tiendaId); else next.add(tiendaId)
      return next
    })
    if (yaEsFav) {
      await supabase.from('tiendas_favoritas').delete().eq('usuario_id', perfil.id).eq('tienda_id', tiendaId)
      mostrarToast('💔 Tienda quitada de favoritos')
    } else {
      await supabase.from('tiendas_favoritas').insert([{ usuario_id: perfil.id, tienda_id: tiendaId }])
      mostrarToast('❤️ Tienda agregada a favoritos')
    }
  }

  const toggleProductoFavorito = async (e, prod) => {
    if (e) e.stopPropagation()
    const yaEsFav = productosFavIds.has(prod.id)
    reproducirEfectoUI(yaEsFav ? 'remove' : 'fav', silenciado)
    setProductosFavIds((prev) => {
      const next = new Set(prev)
      if (yaEsFav) next.delete(prod.id); else next.add(prod.id)
      return next
    })
    if (yaEsFav) {
      await supabase.from('productos_favoritos').delete().eq('usuario_id', perfil.id).eq('producto_id', prod.id)
      mostrarToast('💔 Producto quitado de favoritos')
    } else {
      await supabase.from('productos_favoritos').insert([{ usuario_id: perfil.id, producto_id: prod.id, tienda_id: prod.tienda_id || tiendaSel.id }])
      mostrarToast('❤️ Producto guardado en favoritos')
    }
  }

  async function cargarTiendasCercanas(
    latExploracion = ubicacionExploracionRef.current.lat,
    lngExploracion = ubicacionExploracionRef.current.lng
  ) {
    const [{ data: tiendasData }, { data: resenasData }, { data: cfgData }] = await Promise.all([
      supabase.from('tiendas').select('*').eq('tienda_abierta', true),
      supabase
        .from('resenas')
        .select('*, cliente:cliente_id(nombres), tienda:tienda_id(nombre_tienda), repartidor:repartidor_id(nombres, apellidos)')
        .order('creado_en', { ascending: false }),
      supabase.from('configuracion_app').select('modo_sistema').eq('id', 1).maybeSingle()
    ])

    const propietariosIds = [...new Set((tiendasData || []).map((t) => t.propietario_id).filter(Boolean))]
    let mapaPropietarios = {}
    if (propietariosIds.length > 0) {
      const { data: duenos, error: errDuenos } = await supabase.from('perfiles').select('*').in('id', propietariosIds)
      if (!errDuenos && Array.isArray(duenos)) {
        mapaPropietarios = Object.fromEntries(duenos.map((d) => [d.id, d]))
      } else if (errDuenos) {
        const { data: duenosBasicos } = await supabase.from('perfiles').select('id').in('id', propietariosIds)
        if (Array.isArray(duenosBasicos)) mapaPropietarios = Object.fromEntries(duenosBasicos.map((d) => [d.id, { id: d.id }]))
      }
    }

    const mapaTiendas = {}
    const mapaReps = {}
    if (resenasData) {
      setTodasResenas(resenasData)
      resenasData.forEach((r) => {
        if (r.tienda_id && r.estrellas_tienda) {
          if (!mapaTiendas[r.tienda_id]) mapaTiendas[r.tienda_id] = { suma: 0, total: 0 }
          mapaTiendas[r.tienda_id].suma += Number(r.estrellas_tienda)
          mapaTiendas[r.tienda_id].total += 1
        }
        if (r.repartidor_id && r.estrellas_repartidor) {
          if (!mapaReps[r.repartidor_id]) mapaReps[r.repartidor_id] = { suma: 0, total: 0 }
          mapaReps[r.repartidor_id].suma += Number(r.estrellas_repartidor)
          mapaReps[r.repartidor_id].total += 1
        }
      })
    }
    setRatingsTiendas(mapaTiendas)
    setRatingsRepartidores(mapaReps)

    if (tiendasData) {
      const cercanas = tiendasData
        .filter((t) => tiendaTieneTokensDisponibles(mapaPropietarios[t.propietario_id], cfgData))
        .map((t) => {
          const rat = mapaTiendas[t.id]
          const promedioEstrellas = rat && rat.total > 0 ? rat.suma / rat.total : 0
          const distDesdeGps = calcularDistanciaKm(latExploracion, lngExploracion, t.latitud, t.longitud)
          const distDesdeCasa = tieneCasaRegistrada ? calcularDistanciaKm(latCasa, lngCasa, t.latitud, t.longitud) : distDesdeGps
          return {
            ...t,
            esNueva: esTiendaNueva24h(t.creada_en),
            promedioEstrellas,
            totalResenas: rat?.total || 0,
            distancia: distDesdeGps,
            distanciaDesdeCasa: distDesdeCasa,
            habilitadaParaPedir: esCuentaDemo || distDesdeCasa <= 2.0
          }
        })
        .filter((t) => esCuentaDemo || t.distancia <= 2.0)
        .sort((a, b) => {
          if (a.esNueva && !b.esNueva) return -1
          if (!a.esNueva && b.esNueva) return 1
          if (a.distancia !== b.distancia) return a.distancia - b.distancia
          if (b.promedioEstrellas !== a.promedioEstrellas) return b.promedioEstrellas - a.promedioEstrellas
          return b.totalResenas - a.totalResenas
        })

      setTiendas(cercanas)
      if (tiendaSelRef.current && !cercanas.some((item) => item.id === tiendaSelRef.current.id)) {
        setTiendaSel(null)
        setModalChatPrecompra(false)
        setModalCarrito(false)
        mostrarToast('⚠️ Esta tienda no tiene cupos/tokens disponibles en este momento')
      }
    }
  }

  async function cargarPedidoActivo(esPolling = false) {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(id, nombre_tienda, pais_codigo, moneda_codigo, nequi, titular_nequi, daviplata, titular_daviplata, direccion_texto, latitud, longitud), repartidor:repartidor_id(id, nombres, apellidos, foto_fachada_url, nequi_domi, daviplata_domi, acepta_efectivo_domi, nequi, daviplata)`)
      .eq('cliente_id', perfil.id)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!data && pedidoActivoRef.current) {
      const { data: recienCerrado } = await supabase
        .from('pedidos')
        .select('id, estado')
        .eq('id', pedidoActivoRef.current.id)
        .maybeSingle()
      if (recienCerrado?.estado === 'entregado') {
        notificar(
          '🎉 ¡Pedido entregado!',
          `Tu pedido en ${pedidoActivoRef.current.tienda?.nombre_tienda || 'la tienda'} ya llegó. ¡Califícalo!`,
          'pedido_entregado',
          `domi-cli-entregado-${pedidoActivoRef.current.id}`
        )
        iniciarCalificacionObligatoria(pedidoActivoRef.current)
      } else if (recienCerrado?.estado === 'cancelado') {
        notificar(
          '❌ Pedido cancelado',
          'Tu pedido fue cancelado.',
          'pedido_cancelado',
          `domi-cli-cancel-${pedidoActivoRef.current.id}`
        )
      }
    }

    if (data?.id !== pedidoActivoRef.current?.id) {
      setCapturaTodoLista(false)
      setCapturaTiendaLista(false)
      setCapturaDomiLista(false)
      setMostrarContraoferta(false)
    }

    setPedidoActivo(data || null)
    if (data && !esPolling) {
      const infoPed = obtenerInfoMoneda(perfil, data.tienda?.pais_codigo || data.moneda_codigo || null)
      setContraofertaInput(Math.max(infoPed.domiBase, Number(data.costo_domicilio || infoPed.domiBase)))
    }
  }

  async function recargarProductosTienda(tiendaId) {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('tienda_id', tiendaId)
      .eq('disponible', true)
    if (data) setProductos(data)
  }

  const seleccionarTienda = async (tienda) => {
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('catalogo')
    const { tieneB1, tieneB2 } = obtenerMetodosTienda(tienda)
    setTiendaSel(tienda)
    setCarrito({})
    setModalCarrito(false)
    setPagoConEfectivo('')
    setMetodoPago('efectivo_total')
    setPagarTodoATienda(false)
    setMetodoPagoDomi(tieneB1 ? 'cualquiera' : tieneB2 ? 'cualquiera' : 'efectivo')
    setCategoriaFiltro('Todas')
    setBusquedaProd('')
    setSoloProductosFav(false)
    await recargarProductosTienda(tienda.id)
  }

  const abrirResenasTienda = (e, tienda) => {
    if (e) e.stopPropagation()
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.tienda_id === tienda.id && r.estrellas_tienda)
    setModalResenas({ titulo: tienda.nombre_tienda, tipo: 'tienda', lista })
  }

  const abrirResenasRepartidor = (rep) => {
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.repartidor_id === rep.id && r.estrellas_repartidor)
    setModalResenas({ titulo: `${rep.nombres} ${rep.apellidos}`, tipo: 'repartidor', lista })
  }

  const abrirMisResenasCliente = () => {
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.cliente_id === perfil.id && r.estrellas_cliente)
    setModalResenas({ titulo: `${perfil.nombres} ${perfil.apellidos}`, tipo: 'cliente', lista })
  }

  const modificarCantidad = (prod, delta) => {
    reproducirEfectoUI(delta > 0 ? 'add' : 'remove', silenciado)
    setCarrito((prev) => {
      const actual = prev[prod.id]?.cantidad || 0
      const nueva = actual + delta
      if (nueva <= 0) {
        const copia = { ...prev }
        delete copia[prod.id]
        return copia
      }
      return { ...prev, [prod.id]: { ...prod, cantidad: nueva } }
    })
  }

  const itemsCarrito = Object.values(carrito)
  const totalUnidadesCarrito = itemsCarrito.reduce((acc, item) => acc + item.cantidad, 0)
  const totalProductos = itemsCarrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0)
  const totalEstimadoConMinimo = totalProductos + domiBase

  const metodosTiendaSel = obtenerMetodosTienda(tiendaSel)

  const distanciaTiendaDesdeCasa = tiendaSel && tieneCasaRegistrada
    ? calcularDistanciaKm(latCasa, lngCasa, tiendaSel.latitud, tiendaSel.longitud)
    : Infinity
  const tiendaPerteneceAlBarrioDelCliente = esCuentaDemo || distanciaTiendaDesdeCasa <= 2.0
  const motivoBloqueoPedido = esCuentaDemo
    ? null
    : !tieneCasaRegistrada
      ? 'Debes registrar la dirección de tu casa antes de pedir.'
      : !tiendaPerteneceAlBarrioDelCliente
        ? `Esta tienda está a ${distanciaTiendaDesdeCasa.toFixed(1)} km de tu casa registrada. Puedes ver su catálogo por estar en la zona, pero solo puedes pedir en tiendas de tu barrio (≤ 2 km de tu casa).`
        : estaFueraDeCasaParaPedir
          ? `Estás a ${Math.round(distanciaDeCasaKm * 1000)} m de tu casa registrada. Debes estar en tu domicilio para realizar un pedido.`
          : null

  const enviarMensajePrecompra = async (e) => {
    e.preventDefault()
    if (!tiendaSel || !textoPrecompra.trim() || enviandoPrecompra) return
    setEnviandoPrecompra(true)
    try {
      const { error } = await supabase.from('mensajes_precompra').insert([{
        tienda_id: tiendaSel.id,
        cliente_id: perfil.id,
        emisor_id: perfil.id,
        emisor_rol: 'cliente',
        texto: textoPrecompra.trim()
      }])
      if (error) throw error
      reproducirEfectoUI('add', silenciado)
      setTextoPrecompra('')
      await cargarMensajesPrecompraTienda(tiendaSel.id)
    } catch (err) {
      alert('No se pudo enviar el mensaje: ' + err.message)
    } finally {
      setEnviandoPrecompra(false)
    }
  }

  const subirFotoPrecompra = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !tiendaSel) return
    setSubiendoFotoPrecompra(true)
    try {
      const opt = await comprimirImagen(file, 800, 0.8)
      const nombre = `precompra_cli_${perfil.id}_${Date.now()}.jpg`
      const { error: upErr } = await supabase.storage.from('productos').upload(nombre, opt)
      if (upErr) throw upErr
      const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombre)
      await supabase.from('mensajes_precompra').insert([{
        tienda_id: tiendaSel.id,
        cliente_id: perfil.id,
        emisor_id: perfil.id,
        emisor_rol: 'cliente',
        texto: '📸 Imagen enviada por el vecino',
        imagen_url: urlData.publicUrl
      }])
      reproducirEfectoUI('add', silenciado)
      await cargarMensajesPrecompraTienda(tiendaSel.id)
    } catch (err) {
      alert('No se pudo subir la imagen: ' + err.message)
    } finally {
      setSubiendoFotoPrecompra(false)
    }
  }

  /* ============================================================================
     SUBIR CAPTURA DE COMPROBANTE DIRECTO AL CHAT DE 3 PARTES
  ============================================================================ */
  const subirCapturaComprobante = async (e, tipo) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !pedidoActivo) return
    setSubiendoCaptura(tipo)

    try {
      const opt = await comprimirImagen(file, 1000, 0.82)
      const nombre = `comprobante_${tipo}_${pedidoActivo.id}_${Date.now()}.jpg`
      const { error: upErr } = await supabase.storage.from('productos').upload(nombre, opt)
      if (upErr) throw upErr
      const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombre)

      const montoTotal = Number(pedidoActivo.total_productos || 0) + Number(pedidoActivo.costo_domicilio || 0)
      const etiquetaTexto =
        tipo === 'todo'
          ? `🧾 Comprobante de PAGO COMPLETO a la tienda (${fmt(montoTotal)}: productos + domicilio).`
          : tipo === 'tienda'
            ? `🧾 Comprobante de pago a la TIENDA (${fmt(pedidoActivo.total_productos)}).`
            : `🧾 Comprobante de pago al DOMICILIARIO (${fmt(pedidoActivo.costo_domicilio)}).`

      const { error: msgErr } = await supabase.from('mensajes').insert([{
        pedido_id: pedidoActivo.id,
        usuario_id: perfil.id,
        emisor_id: perfil.id,
        texto: etiquetaTexto,
        imagen_url: urlData.publicUrl
      }])

      if (msgErr) {
        await supabase.from('mensajes').insert([{
          pedido_id: pedidoActivo.id,
          emisor_id: perfil.id,
          texto: etiquetaTexto,
          imagen_url: urlData.publicUrl
        }])
      }

      if (tipo === 'todo') setCapturaTodoLista(true)
      if (tipo === 'tienda') setCapturaTiendaLista(true)
      if (tipo === 'domicilio') setCapturaDomiLista(true)

      reproducirEfectoUI('fav', silenciado)
      notificar('🧾 Comprobante enviado', 'Captura enviada al chat de 3 partes', 'comprobante_enviado')
    } catch (err) {
      alert('No se pudo subir la captura: ' + err.message)
    } finally {
      setSubiendoCaptura(null)
    }
  }

  const crearPedidoDirectoATienda = async ({
    itemsLista,
    subTotal,
    metodoProductos,
    billeteEfectivo,
    metodoDomicilio,
    todoATienda = false,
    mensajePropuestaId = null
  }) => {
    if (motivoBloqueoPedido) return alert(motivoBloqueoPedido)

    const [{ data: cfgVivo }, { data: tiendaViva }] = await Promise.all([
      supabase.from('configuracion_app').select('modo_sistema').eq('id', 1).maybeSingle(),
      supabase.from('tiendas').select('id, tienda_abierta, propietario_id').eq('id', tiendaSel.id).maybeSingle()
    ])

    let duenoVivo = null
    if (tiendaViva?.propietario_id) {
      const { data: perfilDueno, error: errPerfilDueno } = await supabase
        .from('perfiles').select('*').eq('id', tiendaViva.propietario_id).maybeSingle()
      if (!errPerfilDueno) duenoVivo = perfilDueno
    }

    if (!tiendaViva?.tienda_abierta || !tiendaTieneTokensDisponibles(duenoVivo, cfgVivo)) {
      await cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
      setTiendaSel(null)
      setModalChatPrecompra(false)
      setModalCarrito(false)
      return alert('Esta tienda no tiene tokens/cupos disponibles en este momento.')
    }

    const totalEst = subTotal + domiBase
    const montoBillete = Number(billeteEfectivo)
    if (!todoATienda && metodoProductos === 'efectivo_total' && billeteEfectivo !== '' && montoBillete > 0 && montoBillete < totalEst) {
      return alert(`El billete con el que vas a pagar (${fmt(montoBillete)}) es menor al total estimado (${fmt(totalEst)}).`)
    }

    const metodoProductosFinal = todoATienda
      ? (metodosTiendaSel.tieneB1 ? 'nequi' : 'daviplata')
      : metodoProductos

    const metodoPagoGuardar =
      metodoProductosFinal === 'efectivo_total'
        ? (billeteEfectivo !== '' && montoBillete > 0 ? `efectivo_total:${montoBillete}` : 'efectivo_total:exacto')
        : metodoProductosFinal

    const esEfectivoProd = metodoProductosFinal === 'efectivo_total'

    setEnviando(true)
    if (mensajePropuestaId) setConfirmandoPropuestaId(mensajePropuestaId)

    try {
      const { data: pedidoCreado, error } = await supabase
        .from('pedidos')
        .insert([{
          cliente_id: perfil.id,
          tienda_id: tiendaSel.id,
          repartidor_id: null,
          estado_repartidor_tienda: 'sin_postular',
          items: itemsLista,
          total_productos: subTotal,
          costo_domicilio: domiBase,
          moneda_codigo: tiendaSel.moneda_codigo || moneda.codigoMoneda,
          metodo_pago: metodoPagoGuardar,
          metodo_pago_domicilio: todoATienda ? 'efectivo' : metodoDomicilio,
          domicilio_pagado_a_tienda: todoATienda,
          pago_confirmado: esEfectivoProd,
          ok_cliente: false,
          ok_repartidor: false,
          ok_tienda: false,
          direccion_entrega: perfil.direccion_texto,
          latitud_entrega: latCasa,
          longitud_entrega: lngCasa,
          estado: 'buscando_repartidor'
        }])
        .select('*')
        .single()

      if (error) throw error

      // Disparar notificación push directamente (sin depender de pg_net)
      if (pedidoCreado?.id) {
        supabase.functions.invoke('enviar-push', {
          body: {
            type: 'INSERT',
            table: 'pedidos',
            record: pedidoCreado
          }
        }).catch((err) => console.warn('Error enviando push:', err))
      }

      if (mensajePropuestaId) {
        await supabase.from('mensajes_precompra').insert([{
          tienda_id: tiendaSel.id,
          cliente_id: perfil.id,
          emisor_id: perfil.id,
          emisor_rol: 'cliente',
          texto: `✅ Orden enviada a la tienda (${todoATienda ? 'Todo en 1 transferencia a la tienda' : `Envío: ${formatearMetodoDomi(metodoDomicilio)}`}).`
        }])
        setModalChatPrecompra(false)
      }

      if (pedidoCreado?.id) {
        const descPago = todoATienda
          ? `Todo en 1 transferencia a la tienda (Productos + Domicilio)`
          : esEfectivoProd
            ? (billeteEfectivo !== '' && montoBillete > 0 ? `Efectivo (paga con ${fmt(montoBillete)})` : 'Efectivo (monto exacto)')
            : (metodoProductosFinal === 'daviplata' ? billetera2Nombre : billetera1Nombre)

        await registrarEventoChat({
          pedidoId: pedidoCreado.id,
          perfil,
          texto: `🛒 Nueva orden en ${tiendaSel.nombre_tienda}. Pago: ${descPago}${todoATienda ? '' : ` • Envío: ${formatearMetodoDomi(metodoDomicilio)}`}. Envío mínimo ${fmt(domiBase)}, negociable con el domiciliario.`
        })
      }

      setTiendaSel(null)
      setCarrito({})
      setModalCarrito(false)
      setPagoConEfectivo('')
      setPagarTodoATienda(false)
      notificar(
        '🛒 Orden enviada',
        'Te avisaremos apenas el domiciliario proponga el valor del envío.',
        'pedido_enviado',
        `domi-cli-orden-${pedidoCreado?.id || Date.now()}`
      )
      await cargarPedidoActivo()
    } catch (err) {
      alert('No se pudo enviar el pedido a la tienda: ' + err.message)
    } finally {
      setEnviando(false)
      setConfirmandoPropuestaId(null)
    }
  }

  const confirmarPedido = async () => {
    if (itemsCarrito.length === 0 || enviando) return
    await crearPedidoDirectoATienda({
      itemsLista: itemsCarrito.map((i) => ({ nombre: i.nombre, precio: i.precio, cantidad: i.cantidad })),
      subTotal: totalProductos,
      metodoProductos: metodoPago,
      billeteEfectivo: pagoConEfectivo,
      metodoDomicilio: metodoPagoDomi,
      todoATienda: pagarTodoATienda
    })
  }

  const confirmarPedidoDesdePropuestaChat = async (mensajePropuesta) => {
    if (!mensajePropuesta?.propuesta_pedido || !tiendaSel || confirmandoPropuestaId) return
    const prop = mensajePropuesta.propuesta_pedido
    const cant = Math.max(1, Number(prop.cantidad || 1))
    const precioUnit = Number(prop.precio || 0)
    const subTotal = precioUnit * cant

    await crearPedidoDirectoATienda({
      itemsLista: [{ nombre: prop.nombre, precio: precioUnit, cantidad: cant }],
      subTotal,
      metodoProductos: pagoPropuestaSel[mensajePropuesta.id] || 'efectivo_total',
      billeteEfectivo: billetePropuestaSel[mensajePropuesta.id] || '',
      metodoDomicilio: pagoDomiPropuestaSel[mensajePropuesta.id] || 'efectivo',
      todoATienda: false,
      mensajePropuestaId: mensajePropuesta.id
    })
  }

  const cancelarPedidoCliente = async (e) => {
    e.preventDefault()
    if (!pedidoActivo || cancelandoPedido) return
    setCancelandoPedido(true)
    try {
      await registrarEventoChat({
        pedidoId: pedidoActivo.id,
        perfil,
        texto: `❌ El cliente canceló el pedido. Motivo: ${motivoCancelacion}`
      })
      const { error } = await supabase.from('pedidos').update({ estado: 'cancelado' }).eq('id', pedidoActivo.id)
      if (error) throw error
      reproducirEfectoUI('remove', silenciado)
      setModalCancelarPedido(false)
      setPedidoActivo(null)
      notificar('❌ Pedido cancelado', 'Cancelaste el pedido.', 'pedido_cancelado')
    } catch (err) {
      alert('Error al cancelar pedido: ' + err.message)
    } finally {
      setCancelandoPedido(false)
    }
  }

  const aceptarPropuestaRepartidor = async () => {
    if (!pedidoActivo || respondiendoTarifa) return
    reproducirEfectoUI('fav', silenciado)
    setRespondiendoTarifa(true)
    const valorAcordado = Number(pedidoActivo.costo_domicilio || domiBase)

    setPedidoActivo((prev) => ({
      ...prev,
      ok_cliente: true,
      ok_tienda: true,
      estado: 'aceptado'
    }))

    await supabase
      .from('pedidos')
      .update({
        ok_cliente: true,
        ok_tienda: true,
        estado: 'aceptado'
      })
      .eq('id', pedidoActivo.id)

    await registrarEventoChat({
      pedidoId: pedidoActivo.id,
      perfil,
      texto: `🤝 ¡Trato cerrado! El vecino ${perfil.nombres} aceptó ${fmt(valorAcordado)} por el domicilio. Datos de pago desbloqueados.`
    })

    notificar(
      '✅ Tarifa aceptada',
      `Aceptaste ${fmt(valorAcordado)}. Ya puedes ver los datos de pago y subir tu captura.`,
      'tarifa_acordada'
    )
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const enviarContraofertaDomi = async (valorPropuesto = null) => {
    if (!pedidoActivo || respondiendoTarifa) return
    reproducirEfectoUI('add', silenciado)
    const nuevoValor = Math.min(domiMax, Math.max(domiBase, Number(valorPropuesto ?? contraofertaInput) || domiBase))
    setRespondiendoTarifa(true)

    setPedidoActivo((prev) => ({
      ...prev,
      costo_domicilio: nuevoValor,
      ok_cliente: true,
      ok_repartidor: false,
      estado: 'negociando_domicilio'
    }))

    await supabase
      .from('pedidos')
      .update({
        costo_domicilio: nuevoValor,
        ok_cliente: true,
        ok_repartidor: false,
        estado: 'negociando_domicilio'
      })
      .eq('id', pedidoActivo.id)

    await registrarEventoChat({
      pedidoId: pedidoActivo.id,
      perfil,
      texto: `💬 El vecino ${perfil.nombres} contraofertó ${fmt(nuevoValor)} por el domicilio.`
    })

    setMostrarContraoferta(false)
    notificar('💸 Contraoferta enviada', `Enviaste una contraoferta de ${fmt(nuevoValor)}`, 'contraoferta')
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const rechazarOfertaRepartidor = async () => {
    if (!pedidoActivo || respondiendoTarifa) return
    if (!window.confirm('¿Rechazar la tarifa de este repartidor para que la tienda asigne otro domiciliario?')) return
    reproducirEfectoUI('remove', silenciado)
    setRespondiendoTarifa(true)
    const idPed = pedidoActivo.id
    const nombreRep = pedidoActivo.repartidor?.nombres || 'el repartidor'

    setPedidoActivo((prev) => ({
      ...prev,
      repartidor_id: null, repartidor: null, costo_domicilio: domiBase,
      ok_repartidor: false, ok_cliente: false,
      estado: 'buscando_repartidor', estado_repartidor_tienda: 'sin_postular'
    }))

    await supabase
      .from('pedidos')
      .update({
        repartidor_id: null, costo_domicilio: domiBase,
        ok_repartidor: false, ok_cliente: false,
        estado: 'buscando_repartidor', estado_repartidor_tienda: 'sin_postular'
      })
      .eq('id', idPed)

    await registrarEventoChat({
      pedidoId: idPed,
      perfil,
      texto: `⚠️ El vecino ${perfil.nombres} no acordó el envío con ${nombreRep}. La tienda buscará otro domiciliario.`
    })

    notificar('🔄 Buscando repartidor', 'Repartidor liberado, la tienda buscará otro disponible...', 'buscando_repartidor')
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const guardarResenaCliente = async (pedidoObj, camposActualizar) => {
    const { data: existente, error: errBusca } = await supabase
      .from('resenas').select('id').eq('pedido_id', pedidoObj.id).maybeSingle()
    if (errBusca) throw errBusca
    if (existente) {
      const { error: errUpd } = await supabase.from('resenas').update(camposActualizar).eq('id', existente.id)
      if (errUpd) throw errUpd
    } else {
      const { error: errIns } = await supabase.from('resenas').insert([{
        pedido_id: pedidoObj.id, cliente_id: perfil.id,
        tienda_id: pedidoObj.tienda_id, repartidor_id: pedidoObj.repartidor_id || null,
        ...camposActualizar
      }])
      if (errIns) {
        if (errIns.code === '23505' || errIns.message?.includes('duplicate') || errIns.status === 409) {
          const { error: errRetry } = await supabase.from('resenas').update(camposActualizar).eq('pedido_id', pedidoObj.id)
          if (errRetry) throw errRetry
        } else throw errIns
      }
    }
  }

  const avanzarCalificacionDomicilio = async (e) => {
    e.preventDefault()
    if (!pedidoPorCalificar || enviandoResena) return
    if (!estrellasRep || estrellasRep < 1) {
      setErrorResena('Debes elegir de 1 a 5 estrellas para el domicilio/repartidor.')
      return
    }
    setErrorResena(''); setEnviandoResena(true)
    try {
      const payloadPaso1 = { estrellas_repartidor: estrellasRep }
      if (comentarioResena.trim()) payloadPaso1.comentario = comentarioResena.trim()
      await guardarResenaCliente(pedidoPorCalificar, payloadPaso1)
      reproducirEfectoUI('fav', silenciado)
      setPasoCalificacion('tienda')
    } catch (err) {
      setErrorResena('Error al guardar calificación del domicilio: ' + (err.message || 'Intenta de nuevo'))
    } finally { setEnviandoResena(false) }
  }

  const finalizarCalificacionTienda = async (e) => {
    e.preventDefault()
    if (!pedidoPorCalificar || enviandoResena) return
    if (!estrellasTienda || estrellasTienda < 1) {
      setErrorResena('Debes elegir de 1 a 5 estrellas para la tienda.')
      return
    }
    setErrorResena(''); setEnviandoResena(true)
    try {
      const payloadPaso2 = { estrellas_tienda: estrellasTienda }
      if (pedidoPorCalificar.repartidor_id && estrellasRep > 0) payloadPaso2.estrellas_repartidor = estrellasRep
      if (comentarioResena.trim()) payloadPaso2.comentario = comentarioResena.trim()
      await guardarResenaCliente(pedidoPorCalificar, payloadPaso2)
      reproducirEfectoUI('fav', silenciado)
      setPedidoPorCalificar(null); setFotoEvidenciaCalificar(null); setComentarioResena('')
      notificar('⭐ ¡Gracias!', 'Calificaste tu domicilio y la tienda', 'resena_guardada')
      cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
    } catch (err) {
      setErrorResena('Error al guardar reseña: ' + (err.message || 'Intenta de nuevo'))
    } finally { setEnviandoResena(false) }
  }

  const misResenasComoCliente = todasResenas.filter((r) => r.cliente_id === perfil.id && r.estrellas_cliente)
  const promedioCliente = misResenasComoCliente.length > 0
    ? (misResenasComoCliente.reduce((acc, r) => acc + Number(r.estrellas_cliente), 0) / misResenasComoCliente.length).toFixed(1)
    : null

  const baseTiendasFav = soloTiendasFav ? tiendas.filter((t) => tiendasFavIds.has(t.id)) : tiendas

  const categoriasTiendasDisponibles = [
  'Todas',
  ...new Set(baseTiendasFav.map((t) => t.categoria_tienda || 'General'))
]

const tiendasVisibles = baseTiendasFav.filter((t) => {
  if (categoriaTiendaFiltro === 'Todas') return true
  return (t.categoria_tienda || 'General') === categoriaTiendaFiltro
})
  const categoriasDisponibles = ['Todas', ...new Set(productos.map((p) => p.categoria || 'General'))]
  const productosFiltrados = productos
    .filter((p) => {
      const catActual = p.categoria || 'General'
      const coincideCat = categoriaFiltro === 'Todas' || catActual === categoriaFiltro
      const coincideTexto = p.nombre.toLowerCase().includes(busquedaProd.toLowerCase().trim())
      const coincideFav = !soloProductosFav || productosFavIds.has(p.id)
      return coincideCat && coincideTexto && coincideFav
    })
    .sort((a, b) => (productosFavIds.has(b.id) ? 1 : 0) - (productosFavIds.has(a.id) ? 1 : 0))

  // REGLA CLAVE: El resumen y los datos de pago se desbloquean RECIÉN al acordar el valor del envío
  const acuerdoListo = Boolean(
    pedidoActivo &&
    pedidoActivo.repartidor_id &&
    pedidoActivo.ok_repartidor &&
    pedidoActivo.ok_cliente
  )

  const esperandoPropuestaRepartidor = Boolean(
    pedidoActivo && pedidoActivo.repartidor_id && !pedidoActivo.ok_repartidor
  )

  const repartidorPropusoTarifa = Boolean(
    pedidoActivo && pedidoActivo.repartidor_id && pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente
  )

  const puedeCancelarCliente = Boolean(
    pedidoActivo && pedidoActivo.estado !== 'en_camino' && pedidoActivo.estado !== 'entregado'
  )

  const esDigitalActivo = Boolean(
    pedidoActivo && (pedidoActivo.metodo_pago === 'nequi' || pedidoActivo.metodo_pago === 'daviplata')
  )
  const esperandoValidacionPagoTienda = Boolean(
    acuerdoListo && esDigitalActivo && !pedidoActivo.pago_confirmado
  )

  const domiEsDigitalActivo = Boolean(
    pedidoActivo &&
    !pedidoActivo.domicilio_pagado_a_tienda &&
    (pedidoActivo.metodo_pago_domicilio === 'nequi' ||
      pedidoActivo.metodo_pago_domicilio === 'daviplata' ||
      pedidoActivo.metodo_pago_domicilio === 'cualquiera')
  )

  const infoEfectivoActivo = pedidoActivo?.metodo_pago?.startsWith('efectivo_total')
    ? pedidoActivo.metodo_pago.split(':')[1]
    : null

  const contextoMascota = pedidoPorCalificar
    ? 'calificando'
    : pedidoActivo
      ? (!acuerdoListo ? 'negociando' : 'en_camino')
      : estaEnOtroBarrio
        ? 'visitando_barrio'
        : tiendaSel
          ? 'catalogo'
          : 'explorando'

  const mostrarAvisoGpsSoloError =
    estadoGps === 'denegado' || estadoGps === 'error' || estadoGps === 'no_soportado'

  const montoTransferirTienda = pedidoActivo
    ? Number(pedidoActivo.total_productos || 0) + (pedidoActivo.domicilio_pagado_a_tienda ? Number(pedidoActivo.costo_domicilio || 0) : 0)
    : 0

  return (
    <div style={st.container}>
      <style>{ESTILOS_DINAMICOS_CLIENTE}</style>

      {toastAviso && (
        <div className="domi-card-anim" style={st.toastFloat}>
          <Zap size={16} color="#fbbf24" /> {toastAviso}
        </div>
      )}

      {/* MODAL BLOQUEANTE OBLIGATORIO AL ENTREGAR PEDIDO */}
      {pedidoPorCalificar && (
        <div style={st.modalOverlay}>
          {pasoCalificacion === 'domicilio' && pedidoPorCalificar.repartidor_id ? (
            <form onSubmit={avanzarCalificacionDomicilio} className="domi-card-anim" style={st.resenaModalBox}>
              <span style={st.obligatorioTag}>⚠️ OBLIGATORIO • PASO 1 DE 2 (DOMICILIO)</span>
              <h3 style={{ margin: '10px 0 4px', fontSize: '18.5px', fontWeight: '900', color: '#0f172a' }}>
                Califica el domicilio ({pedidoPorCalificar.repartidor?.nombres || 'Repartidor'})
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '13.5px', color: '#64748b' }}>
                Elige estrellas obligatorias para continuar (el comentario es opcional).
              </p>
              {fotoEvidenciaCalificar && (
                <div style={{ marginBottom: '12px', backgroundColor: '#ffffff', padding: '8px', borderRadius: '14px', border: '1px solid #fed7aa', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#c2410c', marginBottom: '5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    <Camera size={13} /> Evidencia fotográfica de entrega:
                  </div>
                  <img src={fotoEvidenciaCalificar} alt="Evidencia de entrega" style={{ width: '100%', maxHeight: '140px', objectFit: 'cover', borderRadius: '10px' }} />
                </div>
              )}
              <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button" key={n} className="domi-btn-press"
                    onClick={() => { reproducirEfectoUI('fav', silenciado); setEstrellasRep(n); setErrorResena('') }}
                    style={estrellasRep === n ? st.starBtnSelected : estrellasRep >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>
              <input type="text" placeholder="Comentario opcional del domicilio..." value={comentarioResena} onChange={(e) => setComentarioResena(e.target.value)} style={st.input} />
              {errorResena && <div style={st.errorResenaBox}>{errorResena}</div>}
              <button type="submit" disabled={enviandoResena} className="domi-btn-press" style={{ ...st.btnPedir, width: '100%', marginTop: '14px' }}>
                {enviandoResena ? 'Guardando...' : 'Siguiente: Calificar Tienda →'}
              </button>
            </form>
          ) : (
            <form onSubmit={finalizarCalificacionTienda} className="domi-card-anim" style={st.resenaModalBox}>
              <span style={st.obligatorioTag}>
                {pedidoPorCalificar.repartidor_id ? '⚠️ OBLIGATORIO • PASO 2 DE 2 (TIENDA)' : '⚠️ OBLIGATORIO • CALIFICAR TIENDA'}
              </span>
              <h3 style={{ margin: '10px 0 4px', fontSize: '18.5px', fontWeight: '900', color: '#0f172a' }}>
                Califica a {pedidoPorCalificar.tienda?.nombre_tienda || 'la tienda'}
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '13.5px', color: '#64748b' }}>
                Elige estrellas obligatorias para finalizar (el comentario es opcional).
              </p>
              <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button" key={n} className="domi-btn-press"
                    onClick={() => { reproducirEfectoUI('fav', silenciado); setEstrellasTienda(n); setErrorResena('') }}
                    style={estrellasTienda === n ? st.starBtnSelected : estrellasTienda >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>
              <input type="text" placeholder="Comentario opcional (Ej: Llegó súper rápido y completo)" value={comentarioResena} onChange={(e) => setComentarioResena(e.target.value)} style={st.input} />
              {errorResena && <div style={st.errorResenaBox}>{errorResena}</div>}
              <button type="submit" disabled={enviandoResena} className="domi-btn-press" style={{ ...st.btnPedir, width: '100%', marginTop: '14px' }}>
                {enviandoResena ? 'Guardando...' : 'Completar Calificación'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* MODAL CHAT PRE-COMPRA CON LA TIENDA */}
      {modalChatPrecompra && tiendaSel && (
        <div style={st.modalOverlay}>
          <div className="domi-card-anim" style={{ ...st.modalBox, maxWidth: '460px', padding: '16px', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #fed7aa', paddingBottom: '10px', marginBottom: '10px' }}>
              <div>
                <span style={st.badge}>CONSULTA DIRECTA</span>
                <h3 style={{ margin: '5px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>
                  Chat con {tiendaSel.nombre_tienda}
                </h3>
              </div>
              <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={17} /></button>
            </div>
            <div style={{ fontSize: '12.5px', color: '#7c2d12', backgroundColor: '#fff7ed', padding: '9px 12px', borderRadius: '12px', border: '1px solid #fed7aa', marginBottom: '10px', lineHeight: '1.4' }}>
              💬 Pregunta por productos que no veas en el catálogo. Los datos de pago se desbloquean cuando acuerdes el valor del envío.
            </div>
            <div style={st.precompraList}>
              {mensajesPrecompra.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13.5px', margin: 'auto 0', padding: '24px 10px' }}>
                  Escribe tu consulta abajo (Ej: "¿Tienes cilantro fresco o cable tipo C?")
                </p>
              ) : (
                mensajesPrecompra.map((m) => {
                  const esMio = m.emisor_rol === 'cliente'
                  const prop = m.propuesta_pedido
                  const metodoProp = pagoPropuestaSel[m.id] || 'efectivo_total'
                  const billeteProp = billetePropuestaSel[m.id] || ''
                  const metodoDomiProp = pagoDomiPropuestaSel[m.id] || 'efectivo'
                  const subTotalProp = prop ? Number(prop.precio || 0) * Math.max(1, Number(prop.cantidad || 1)) : 0
                  const totalEstProp = subTotalProp + domiBase

                  return (
                    <div key={m.id} style={esMio ? st.preBubbleMine : st.preBubbleStore}>
                      {m.imagen_url && <img src={m.imagen_url} alt="Adjunto" style={{ width: '100%', maxHeight: '170px', objectFit: 'cover', borderRadius: '10px', marginBottom: '5px' }} />}
                      {m.texto && <div style={{ fontSize: '14px', lineHeight: '1.4' }}>{m.texto}</div>}
                      {prop && (
                        <div style={st.propuestaClienteCard}>
                          <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#ea580c', textTransform: 'uppercase' }}>🛍️ Producto listo para ordenar</div>
                          <div style={{ fontSize: '15px', fontWeight: '900', color: '#0f172a', marginTop: '3px' }}>{prop.cantidad}x {prop.nombre}</div>
                          <div style={{ fontSize: '14px', fontWeight: '800', color: '#ea580c', marginTop: '2px' }}>Productos: {fmt(subTotalProp)}</div>

                          <div style={{ marginTop: '9px' }}>
                            <div style={{ fontSize: '12px', fontWeight: '800', color: '#334155', marginBottom: '5px' }}>Pago de productos:</div>
                            <div className="domi-cli-pay-row" style={{ display: 'flex', gap: '5px' }}>
                              <button type="button" onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'efectivo_total' })} style={metodoProp === 'efectivo_total' ? st.miniPayOn : st.miniPayOff}>💵 Efectivo</button>
                              {metodosTiendaSel.tieneB1 && (
                                <button type="button" onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'nequi' })} style={metodoProp === 'nequi' ? st.miniPayOn : st.miniPayOff}>{billetera1}</button>
                              )}
                              {metodosTiendaSel.tieneB2 && (
                                <button type="button" onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'daviplata' })} style={metodoProp === 'daviplata' ? st.miniPayOn : st.miniPayOff}>{billetera2}</button>
                              )}
                            </div>
                          </div>

                          {metodoProp === 'efectivo_total' && (
                            <div style={{ marginTop: '7px', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                              <button type="button" onClick={() => setBilletePropuestaSel({ ...billetePropuestaSel, [m.id]: '' })} style={billeteProp === '' ? st.domiPillOn : st.domiPillOff}>Exacto</button>
                              {billetes.filter((b) => b >= totalEstProp).map((b) => (
                                <button key={b} type="button" onClick={() => setBilletePropuestaSel({ ...billetePropuestaSel, [m.id]: String(b) })} style={Number(billeteProp) === b ? st.domiPillOn : st.domiPillOff}>{fmt(b)}</button>
                              ))}
                            </div>
                          )}

                          <div style={{ marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #fed7aa' }}>
                            <div style={{ fontSize: '12px', fontWeight: '800', color: '#334155', marginBottom: '5px' }}>¿Cómo prefieres pagar el envío?</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                              {METODOS_DOMICILIO.map((md) => (
                                <button key={md.id} type="button" onClick={() => setPagoDomiPropuestaSel({ ...pagoDomiPropuestaSel, [m.id]: md.id })} style={metodoDomiProp === md.id ? st.miniPayOn : st.miniPayOff}>{md.label}</button>
                              ))}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#7c2d12', marginTop: '6px', fontWeight: '700' }}>
                              🛵 Envío mínimo: {fmt(domiBase)}, negociable con tu repartidor vecino.
                            </div>
                          </div>

                          {motivoBloqueoPedido ? (
                            <div style={{ ...st.btnPedirBloqueado, marginTop: '9px', padding: '10px', fontSize: '12.5px' }}>
                              <Lock size={14} /> Solo disponible en tu barrio / casa
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => confirmarPedidoDesdePropuestaChat(m)}
                              disabled={confirmandoPropuestaId === m.id}
                              style={{ ...st.btnPedir, width: '100%', padding: '12px', fontSize: '14px', marginTop: '9px' }}
                            >
                              <ShoppingBag size={16} />{' '}
                              {confirmandoPropuestaId === m.id ? 'Creando orden...' : `Crear orden (${fmt(subTotalProp)} + envío)`}
                            </button>
                          )}
                        </div>
                      )}
                      <div style={{ fontSize: '10.5px', opacity: 0.78, marginTop: '4px', textAlign: 'right' }}>
                        {new Date(m.creado_en).toLocaleTimeString('es-419', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={finChatPrecompraRef} />
            </div>
            <form onSubmit={enviarMensajePrecompra} style={st.precompraForm}>
              <label style={st.btnPreAttach} title="Enviar foto">
                <Camera size={18} color="#ea580c" />
                <input type="file" accept="image/*" onChange={subirFotoPrecompra} disabled={subiendoFotoPrecompra} style={{ display: 'none' }} />
              </label>
              <input type="text" placeholder="Escribe tu pregunta a la tienda..." value={textoPrecompra} onChange={(e) => setTextoPrecompra(e.target.value)} style={{ ...st.input, marginTop: 0, flex: 1, padding: '11px 14px', borderRadius: '999px' }} />
              <button type="submit" disabled={enviandoPrecompra || !textoPrecompra.trim()} style={st.btnPreSend}><Send size={17} /></button>
            </form>
          </div>
        </div>
      )}

      <div className="domi-card-anim" style={st.card}>
        {/* CABECERA */}
        <div style={st.heroHeader}>
          <div className="domi-cli-hero-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div onClick={onAbrirEditarCasa ? manejarClickCambiarDireccion : undefined} style={{ flex: 1, minWidth: 0, cursor: onAbrirEditarCasa ? 'pointer' : 'default' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={st.heroEyebrow}>Entregar en ({moneda.codigoMoneda})</span>
                {onAbrirEditarCasa && (
                  <span style={bloqueoDir.bloqueado ? st.heroDirLocked : st.heroDirEdit}>
                    {bloqueoDir.bloqueado ? `🔒 ${bloqueoDir.diasRestantes}d` : 'Editar'}
                  </span>
                )}
              </div>
              <div style={st.addressRow}>
                <MapPin size={16} color="#ffffff" style={{ flexShrink: 0 }} />
                <span style={st.addressText}>{perfil.direccion_texto}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
              <button type="button" onClick={abrirMisResenasCliente} className="domi-btn-press" style={st.heroStarBtn} title="Tu reputación como vecino">
                <Star size={12} fill="#fbbf24" color="#fbbf24" /> {promedioCliente || '5.0'}
              </button>
              <button type="button" onClick={() => setSilenciado((s) => !s)} className="domi-btn-press" style={st.heroIconBtn} title={silenciado ? 'Activar sonido' : 'Silenciar'}>
                {silenciado ? <VolumeX size={16} color="#fed7aa" /> : <Volume2 size={16} color="#ffffff" />}
              </button>
              <button type="button" onClick={abrirHistorialChats} className="domi-btn-press" style={st.heroIconBtn} title="Historial de pedidos">
                <History size={16} color="#ffffff" />
              </button>
              <button onClick={onCerrarSesion} className="domi-btn-press" style={st.heroSalirBtn}>Salir</button>
            </div>
          </div>
        </div>

        <div style={{ padding: '16px 18px 22px' }}>
          {mostrarAvisoGpsSoloError && (
            <AvisoGpsObligatorio estadoGps={estadoGps} precision={precision} errorDetalle={errorDetalle} onReintentar={reintentarGps} rolTexto="cliente / vecino" />
          )}

          {!pedidoActivo && estaEnOtroBarrio && (
            <div style={st.bannerOtroBarrio}>
              <MapPin size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Estás explorando otro barrio ({distanciaDeCasaKm.toFixed(1)} km de tu casa).</strong> Puedes ver las tiendas abiertas de esta zona, pero <strong>no puedes realizar pedidos</strong> porque tu casa registrada pertenece a otro sector.
              </div>
            </div>
          )}

          {!tiendaSel && (
  <MascotaVecina estadoContexto={contextoMascota} nombreUsuario={perfil.nombres} silenciado={silenciado} />
)}

          {/* MODAL HISTORIAL */}
          {modalHistorial && (
            <div style={st.modalOverlay}>
              <div className="domi-card-anim" style={{ ...st.modalBox, maxWidth: '460px', maxHeight: '88vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div>
                    <span style={st.badge}>HISTORIAL • CHATS Y FOTOS</span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '18px', fontWeight: '800', color: '#0f172a' }}>Mis pedidos anteriores</h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={17} /></button>
                </div>
                {cargandoHistorial ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', padding: '20px 0' }}>Cargando historial...</p>
                ) : historialPedidos.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', padding: '20px 0' }}>Aún no tienes pedidos finalizados o cancelados.</p>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: '7px', overflowX: 'auto', paddingBottom: '8px' }}>
                      {historialPedidos.map((h) => {
                        const sel = pedidoHistorialSel?.id === h.id
                        return (
                          <button key={h.id} type="button" onClick={() => { reproducirEfectoUI('tap', silenciado); setPedidoHistorialSel(h) }} style={sel ? st.histChipOn : st.histChipOff}>
                            <div style={{ fontWeight: '800', fontSize: '12.5px' }}>{h.tienda?.nombre_tienda || 'Tienda'}</div>
                            <div style={{ fontSize: '11px', opacity: 0.9 }}>
                              {new Date(h.creado_en).toLocaleDateString('es-419', { day: '2-digit', month: 'short' })} • {h.estado === 'entregado' ? '✅' : '❌'}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                    {pedidoHistorialSel && (
                      <div style={{ marginTop: '10px' }}>
                        <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '14px', padding: '12px', fontSize: '13px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', color: '#0f172a' }}>
                            <span>🏪 {pedidoHistorialSel.tienda?.nombre_tienda}</span>
                            <span style={{ color: pedidoHistorialSel.estado === 'entregado' ? '#16a34a' : '#dc2626' }}>{pedidoHistorialSel.estado.toUpperCase()}</span>
                          </div>
                          <div style={{ color: '#475569', marginTop: '4px' }}>
                            🛵 Repartidor: <strong>{pedidoHistorialSel.repartidor ? `${pedidoHistorialSel.repartidor.nombres} ${pedidoHistorialSel.repartidor.apellidos}` : 'Sin asignar'}</strong>
                          </div>
                          <div style={{ color: '#ea580c', fontWeight: '800', marginTop: '4px' }}>
                            Total: {obtenerInfoMoneda(perfil, pedidoHistorialSel.tienda?.pais_codigo || pedidoHistorialSel.moneda_codigo).fmt(Number(pedidoHistorialSel.total_productos || 0) + Number(pedidoHistorialSel.costo_domicilio || 0))}
                          </div>
                        </div>
                        <ChatPedido pedidoId={pedidoHistorialSel.id} perfil={perfil} soloLectura={true} />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* MODAL CANCELAR PEDIDO */}
          {modalCancelarPedido && pedidoActivo && (
            <div style={st.modalOverlay}>
              <form onSubmit={cancelarPedidoCliente} className="domi-card-anim" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={{ ...st.badge, backgroundColor: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}>CANCELAR PEDIDO</span>
                    <h3 style={{ margin: '7px 0 0', fontSize: '17.5px', fontWeight: '800', color: '#0f172a' }}>¿Seguro deseas cancelar el pedido?</h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={17} /></button>
                </div>
                <p style={{ fontSize: '13.5px', color: '#64748b', margin: '0 0 12px' }}>Selecciona el motivo para avisarle a la tienda y al repartidor:</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '14px' }}>
                  {MOTIVOS_CANCELACION_CLIENTE.map((m) => (
                    <button key={m} type="button" onClick={() => setMotivoCancelacion(m)} style={motivoCancelacion === m ? st.motivoBtnOn : st.motivoBtnOff}>
                      {motivoCancelacion === m ? '● ' : '○ '} {m}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={regresarConFlecha} style={st.btnOmitir}>Volver</button>
                  <button type="submit" disabled={cancelandoPedido} style={st.btnConfirmCancel}>
                    <XCircle size={16} /> {cancelandoPedido ? 'Cancelando...' : 'Sí, cancelar pedido'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL RESEÑAS */}
          {modalResenas && (
            <div style={st.modalOverlay}>
              <div className="domi-card-anim" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div>
                    <span style={st.badge}>
                      {modalResenas.tipo === 'tienda' ? 'RESEÑAS DE LA TIENDA' : modalResenas.tipo === 'repartidor' ? 'RESEÑAS DEL REPARTIDOR' : 'TUS RESEÑAS COMO VECINO'}
                    </span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '18.5px', fontWeight: '800', color: '#0f172a' }}>{modalResenas.titulo}</h3>
                  </div>
                  <button onClick={regresarConFlecha} style={st.btnCloseModal}><X size={17} /></button>
                </div>
                <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '9px', marginTop: '10px' }}>
                  {modalResenas.lista.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', padding: '20px 0' }}>Aún no tiene reseñas escritas.</p>
                  ) : (
                    modalResenas.lista.map((r) => {
                      const est = modalResenas.tipo === 'tienda' ? r.estrellas_tienda : modalResenas.tipo === 'repartidor' ? r.estrellas_repartidor : r.estrellas_cliente
                      const textoComentario = modalResenas.tipo === 'cliente'
                        ? r.comentario_cliente
                        : modalResenas.tipo === 'tienda'
                          ? [r.comentario, r.comentario_tienda_rep ? `(Repartidor: ${r.comentario_tienda_rep})` : ''].filter(Boolean).join(' • ')
                          : r.comentario
                      const nombreAutor = modalResenas.tipo === 'cliente'
                        ? `${r.tienda?.nombre_tienda || 'Tienda'}${r.repartidor ? ` / ${r.repartidor.nombres}` : ''}`
                        : r.cliente?.nombres || 'Vecino'
                      return (
                        <div key={r.id} style={st.reviewItem}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '14px', color: '#0f172a' }}>{nombreAutor}</strong>
                            <span style={{ fontSize: '12.5px' }}>{'⭐'.repeat(Number(est || 5))}</span>
                          </div>
                          <small style={{ color: '#94a3b8', fontSize: '12px' }}>
                            {new Date(r.creado_en).toLocaleDateString('es-419', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </small>
                          {textoComentario ? (
                            <p style={{ margin: '5px 0 0', fontSize: '14px', color: '#334155', lineHeight: '1.4' }}>"{textoComentario}"</p>
                          ) : (
                            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8', fontStyle: 'italic' }}>Calificación sin comentario.</p>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              SEGUIMIENTO DE PEDIDO ACTIVO
          ================================================================ */}
          {!pedidoPorCalificar && pedidoActivo ? (
            <div className="domi-card-anim" style={st.pedidoBox}>
              <div style={st.estadoBanner}>
                <div style={st.estadoIconWrap}><Clock size={22} color="#ffffff" /></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#fed7aa' }}>Pedido en {pedidoActivo.tienda?.nombre_tienda}:</div>
                  <strong style={{ fontSize: '15.5px', textTransform: 'uppercase', letterSpacing: '0.3px', color: '#ffffff' }}>
                    {!pedidoActivo.repartidor_id
                      ? 'TIENDA ASIGNANDO DOMICILIARIO'
                      : !acuerdoListo
                        ? 'ACORDANDO VALOR DEL ENVÍO'
                        : esperandoValidacionPagoTienda
                          ? 'SUBE TU CAPTURA DE PAGO'
                          : pedidoActivo.estado.replace('_', ' ')}
                  </strong>
                </div>
              </div>

              {/* TARJETA DE NEGOCIACIÓN INTUITIVA */}
              {repartidorPropusoTarifa && (
                <div className="domi-card-anim" style={st.negociacionHeroCard}>
                  <div style={{ fontSize: '12px', fontWeight: '900', color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    🛵 Oferta del domiciliario
                  </div>
                  <div style={{ fontSize: '16.5px', fontWeight: '900', color: '#0f172a', marginTop: '4px' }}>
                    El domiciliario propone <span style={{ color: '#ea580c' }}>{fmt(pedidoActivo.costo_domicilio)}</span> por el envío
                  </div>

                  {!mostrarContraoferta ? (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                      <button
                        onClick={aceptarPropuestaRepartidor}
                        disabled={respondiendoTarifa}
                        className="domi-btn-press"
                        style={st.btnAceptarBig}
                      >
                        <ShieldCheck size={18} /> Aceptar {fmt(pedidoActivo.costo_domicilio)}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reproducirEfectoUI('tap', silenciado)
                          setContraofertaInput(pedidoActivo.costo_domicilio)
                          setMostrarContraoferta(true)
                        }}
                        className="domi-btn-press"
                        style={st.btnContraofertarBig}
                      >
                        Contraofertar
                      </button>
                    </div>
                  ) : (
                    <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed #fdba74' }}>
                      <div style={{ fontSize: '12px', fontWeight: '800', color: '#475569', marginBottom: '6px' }}>
                        Propón otro valor ({fmt(domiBase)} - {fmt(domiMax)}):
                      </div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '8px' }}>
                        {ofertasRapidas.map((val) => (
                          <button
                            key={val} type="button"
                            onClick={() => { reproducirEfectoUI('tap', silenciado); setContraofertaInput(val) }}
                            style={Number(contraofertaInput) === val ? st.domiPillOn : st.domiPillOff}
                          >
                            {fmt(val)}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#fff7ed', border: '1.5px solid #f97316', borderRadius: '12px', padding: '0 10px', flex: 1 }}>
                          <DollarSign size={15} color="#ea580c" />
                          <input
                            type="number" min={domiBase} max={domiMax} step={step}
                            value={contraofertaInput} onChange={(e) => setContraofertaInput(e.target.value)}
                            style={{ border: 'none', background: 'transparent', width: '100%', padding: '10px 0', fontSize: '15.5px', fontWeight: '800', outline: 'none' }}
                          />
                        </div>
                        <button onClick={() => enviarContraofertaDomi()} disabled={respondiendoTarifa} className="domi-btn-press" style={st.btnContraoferta}>
                          Enviar
                        </button>
                        <button onClick={() => setMostrarContraoferta(false)} className="domi-btn-press" style={st.btnOmitir}>
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={rechazarOfertaRepartidor}
                    disabled={respondiendoTarifa}
                    style={{ marginTop: '9px', background: 'none', border: 'none', color: '#dc2626', fontSize: '12px', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                  >
                    No acordar y pedir otro repartidor
                  </button>
                </div>
              )}

              {esperandoPropuestaRepartidor && (
                <div style={st.acuerdoPendBox}>
                  <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#9a3412' }}>
                    🛵 {pedidoActivo.repartidor?.nombres} ya fue asignado.
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#7c2d12', marginTop: '3px' }}>
                    En segundos te enviará su propuesta de envío. Cuando la acuerden, se desbloquearán los datos de pago.
                  </div>
                </div>
              )}

              {pedidoActivo.repartidor_id && pedidoActivo.ok_cliente && !pedidoActivo.ok_repartidor && (
                <div style={{ ...st.acuerdoPendBox, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', fontWeight: '700' }}>
                    ⏳ Tu contraoferta: <strong>{fmt(pedidoActivo.costo_domicilio)}</strong>. Esperando respuesta...
                  </span>
                  <button type="button" onClick={rechazarOfertaRepartidor} style={st.btnCancelarBusquedaMini}>
                    Pedir otro repartidor
                  </button>
                </div>
              )}

              <MapaFlotante titulo="Ruta HD en Vivo">
                <MapaPedido
                  pedidoId={pedidoActivo.id}
                  usuarioActualId={perfil.id}
                  tienda={pedidoActivo.tienda}
                  cliente={perfil}
                  clienteId={perfil.id}
                  repartidorId={pedidoActivo.repartidor_id}
                  latCliente={pedidoActivo.latitud_entrega ?? latCasa}
                  lngCliente={pedidoActivo.longitud_entrega ?? lngCasa}
                  estadoPedido={pedidoActivo.estado}
                />
              </MapaFlotante>

              {pedidoActivo.repartidor ? (
                <div style={st.repInfo}>
                  <CheckCircle size={20} color="#16a34a" />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                      <strong style={{ fontSize: '14px' }}>Repartidor: {pedidoActivo.repartidor.nombres} {pedidoActivo.repartidor.apellidos}</strong>
                      <button type="button" onClick={() => abrirResenasRepartidor(pedidoActivo.repartidor)} style={st.btnVerResenasMini}>
                        ⭐ {ratingsRepartidores[pedidoActivo.repartidor.id]
                          ? `${(ratingsRepartidores[pedidoActivo.repartidor.id].suma / ratingsRepartidores[pedidoActivo.repartidor.id].total).toFixed(1)} (${ratingsRepartidores[pedidoActivo.repartidor.id].total})`
                          : 'Ver reseñas'}
                      </button>
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#15803d', fontWeight: '600', marginTop: '2px' }}>
                      {!acuerdoListo ? 'Acordando tarifa de envío...' : `✅ Tarifa acordada: ${fmt(pedidoActivo.costo_domicilio)}`}
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '13.5px', color: '#9a3412', backgroundColor: '#ffedd5', border: '1px solid #fdba74', padding: '12px', borderRadius: '14px', margin: 0, fontWeight: '600', lineHeight: '1.45' }}>
                  🏪 Tu orden llegó a <strong>{pedidoActivo.tienda?.nombre_tienda}</strong>. Está asignando un domiciliario vecino compatible con tu pago.
                </p>
              )}

              {/* RESUMEN FINAL ESTILO TICKET + DESBLOQUEO DE PAGOS Y CAPTURAS */}
              <div style={st.ticketCard}>
                <div style={st.ticketHeader}>
                  <span style={st.ticketTitle}>🧾 RESUMEN DEL PEDIDO</span>
                  <span
                    style={
                      pedidoActivo.domicilio_pagado_a_tienda
                        ? st.ticketPayBadgeBlue
                        : esDigitalActivo
                          ? st.ticketPayBadgeOrange
                          : st.ticketPayBadgeGreen
                    }
                  >
                    {pedidoActivo.domicilio_pagado_a_tienda
                      ? '🏪 Todo en 1 transf.'
                      : esDigitalActivo
                        ? (pedidoActivo.metodo_pago === 'daviplata' ? billetera2 : billetera1)
                        : infoEfectivoActivo && infoEfectivoActivo !== 'exacto' && Number(infoEfectivoActivo) > 0
                          ? `💵 Efectivo • Paga ${fmt(infoEfectivoActivo)}`
                          : '💵 Efectivo • Exacto'}
                  </span>
                </div>

                <div style={st.ticketItemsList}>
                  {pedidoActivo.items.map((it, idx) => (
                    <div key={idx} style={st.ticketItemRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
                        <span style={st.ticketQtyBadge}>{it.cantidad}x</span>
                        <span style={st.ticketItemName}>{it.nombre}</span>
                      </div>
                      <span style={st.ticketItemPrice}>{fmt(it.precio * it.cantidad)}</span>
                    </div>
                  ))}
                </div>

                <div style={st.ticketDivider} />

                <div style={st.ticketSubtotalRow}>
                  <span>Subtotal productos</span>
                  <span style={{ fontWeight: '800', color: '#334155' }}>{fmt(pedidoActivo.total_productos)}</span>
                </div>
                <div style={st.ticketSubtotalRow}>
                  <span>Domicilio barrio</span>
                  <span style={{ fontWeight: '700', color: acuerdoListo ? '#15803d' : '#92400e' }}>
                    {acuerdoListo ? fmt(pedidoActivo.costo_domicilio) : `Por acordar (mín. ${fmt(domiBase)})`}
                  </span>
                </div>

                <div style={st.ticketTotalRow}>
                  <span style={st.ticketTotalLabel}>Total a pagar:</span>
                  <span style={st.ticketTotalValue}>
                    {fmt(Number(pedidoActivo.total_productos) + Number(acuerdoListo ? pedidoActivo.costo_domicilio : domiBase))}
                  </span>
                </div>

                {!acuerdoListo ? (
                  <div style={st.ticketLockBox}>
                    <div style={{ fontWeight: '900', color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                      <Lock size={15} color="#d97706" /> Datos de pago bloqueados
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '12.5px', color: '#78350f', lineHeight: '1.4' }}>
                      Apenas tú y el repartidor acuerden el valor del envío, aquí se mostrarán los datos exactos y los botones para subir tu comprobante al chat.
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                      🔓 ¡Acuerdo cerrado! Realiza tu pago y adjunta la captura:
                    </div>

                    {pedidoActivo.domicilio_pagado_a_tienda ? (
                      <div style={{ padding: '12px', backgroundColor: '#f0fdf4', border: '1.5px solid #22c55e', borderRadius: '14px', fontSize: '13px', color: '#14532d', lineHeight: '1.45' }}>
                        <div style={{ fontWeight: '900', marginBottom: '4px' }}>
                          🏪 Pago completo a la tienda (Productos + Domicilio): {fmt(montoTransferirTienda)}
                        </div>
                        {pedidoActivo.tienda?.nequi && (
                          <div>{billetera1}: <strong>{pedidoActivo.tienda.nequi}</strong> {pedidoActivo.tienda.titular_nequi ? `(${pedidoActivo.tienda.titular_nequi})` : ''}</div>
                        )}
                        {pedidoActivo.tienda?.daviplata && (
                          <div>{billetera2}: <strong>{pedidoActivo.tienda.daviplata}</strong> {pedidoActivo.tienda.titular_daviplata ? `(${pedidoActivo.tienda.titular_daviplata})` : ''}</div>
                        )}
                        <label className="domi-btn-press" style={capturaTodoLista ? st.btnCapturaOk : st.btnCapturaPrimary}>
                          <Upload size={16} />{' '}
                          {subiendoCaptura === 'todo'
                            ? 'Subiendo captura...'
                            : capturaTodoLista
                              ? 'Captura enviada al chat ✓ (Subir otra)'
                              : 'Subir captura (Todo a la tienda)'}
                          <input type="file" accept="image/*" onChange={(e) => subirCapturaComprobante(e, 'todo')} disabled={Boolean(subiendoCaptura)} style={{ display: 'none' }} />
                        </label>
                      </div>
                    ) : (
                      <>
                        {esDigitalActivo ? (
                          <div style={{ padding: '12px', backgroundColor: '#ffffff', border: '1.5px solid #fdba74', borderRadius: '14px', fontSize: '13px', color: '#9a3412', lineHeight: '1.45' }}>
                            <div>
                              <strong>1. Tienda ({pedidoActivo.metodo_pago === 'daviplata' ? billetera2 : billetera1}):</strong>{' '}
                              <strong>{fmt(pedidoActivo.total_productos)}</strong> al{' '}
                              <strong>
                                {pedidoActivo.metodo_pago === 'daviplata'
                                  ? (pedidoActivo.tienda?.daviplata || 'Solicítalo en el chat')
                                  : (pedidoActivo.tienda?.nequi || 'Solicítalo en el chat')}
                              </strong>
                            </div>
                            <label className="domi-btn-press" style={capturaTiendaLista ? st.btnCapturaOk : st.btnCapturaPrimary}>
                              <Upload size={16} />{' '}
                              {subiendoCaptura === 'tienda'
                                ? 'Subiendo...'
                                : capturaTiendaLista
                                  ? 'Captura Tienda enviada ✓'
                                  : 'Subir Captura Tienda'}
                              <input type="file" accept="image/*" onChange={(e) => subirCapturaComprobante(e, 'tienda')} disabled={Boolean(subiendoCaptura)} style={{ display: 'none' }} />
                            </label>
                          </div>
                        ) : (
                          <div style={{ padding: '11px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '12px', fontSize: '13px', color: '#166534' }}>
                            💵 <strong>1. Tienda (Efectivo):</strong>{' '}
                            {infoEfectivoActivo && infoEfectivoActivo !== 'exacto' && Number(infoEfectivoActivo) > 0
                              ? `Pagas con ${fmt(infoEfectivoActivo)} (Productos: ${fmt(pedidoActivo.total_productos)}).`
                              : `Pagas ${fmt(pedidoActivo.total_productos)} exactos.`}
                          </div>
                        )}

                        {domiEsDigitalActivo ? (
                          <div style={{ padding: '12px', backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '14px', fontSize: '13px', color: '#1e3a8a', lineHeight: '1.45' }}>
                            <div>
                              <strong>2. Domiciliario ({pedidoActivo.repartidor?.nombres}):</strong>{' '}
                              <strong>{fmt(pedidoActivo.costo_domicilio)}</strong> ({formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)})
                            </div>
                            {(pedidoActivo.repartidor?.nequi_domi || pedidoActivo.repartidor?.nequi) && (
                              <div>{billetera1}: <strong>{pedidoActivo.repartidor.nequi_domi || pedidoActivo.repartidor.nequi}</strong></div>
                            )}
                            {(pedidoActivo.repartidor?.daviplata_domi || pedidoActivo.repartidor?.daviplata) && (
                              <div>{billetera2}: <strong>{pedidoActivo.repartidor.daviplata_domi || pedidoActivo.repartidor.daviplata}</strong></div>
                            )}
                            <label className="domi-btn-press" style={capturaDomiLista ? st.btnCapturaOk : st.btnCapturaBlue}>
                              <Upload size={16} />{' '}
                              {subiendoCaptura === 'domicilio'
                                ? 'Subiendo...'
                                : capturaDomiLista
                                  ? 'Captura Domicilio enviada ✓'
                                  : 'Subir Captura Domicilio'}
                              <input type="file" accept="image/*" onChange={(e) => subirCapturaComprobante(e, 'domicilio')} disabled={Boolean(subiendoCaptura)} style={{ display: 'none' }} />
                            </label>
                          </div>
                        ) : (
                          <div style={{ padding: '11px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', fontSize: '13px', color: '#1e3a8a' }}>
                            💵 <strong>2. Domiciliario (Efectivo):</strong> Pagas <strong>{fmt(pedidoActivo.costo_domicilio)}</strong> al recibir tu pedido.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              <ChatPedido
                pedidoId={pedidoActivo.id}
                perfil={perfil}
                modoFlotante={true}
                onNotificar={(titulo, cuerpo, tipo) =>
                  notificar(titulo, cuerpo, tipo, `domi-cli-chat-${pedidoActivo.id}-${Date.now()}`)
                }
              />

              {puedeCancelarCliente && (
                <button
                  type="button"
                  onClick={() => {
                    reproducirEfectoUI('tap', silenciado)
                    empujarHistorialVista('cancelar_pedido')
                    setModalCancelarPedido(true)
                  }}
                  style={st.btnCancelarPedidoFull}
                >
                  <XCircle size={16} /> Cancelar pedido
                </button>
              )}
            </div>
          ) : !pedidoPorCalificar && !tiendaSel ? (
            /* LISTA DE TIENDAS CERCANAS */
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 13px', gap: '8px', flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '16.5px', color: '#0f172a', fontWeight: '900' }}>
                  {estaEnOtroBarrio ? 'Tiendas en esta zona (Solo vista)' : 'Tiendas abiertas (2 km)'}
                </h4>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloTiendasFav(false); setCategoriaTiendaFiltro('Todas') }} style={!soloTiendasFav ? st.favFilterOn : st.favFilterOff}>
                    Todas ({tiendas.length})
                  </button>
                  <button type="button" onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloTiendasFav(true); setCategoriaTiendaFiltro('Todas') }} style={soloTiendasFav ? st.favFilterHeartOn : st.favFilterOff}>
                    <Heart size={13} fill={soloTiendasFav ? '#ffffff' : '#ea580c'} color={soloTiendasFav ? '#ffffff' : '#ea580c'} /> Favoritas ({tiendas.filter((t) => tiendasFavIds.has(t.id)).length})
                  </button>
                </div>
              </div>

              {baseTiendasFav.length > 0 && categoriasTiendasDisponibles.length > 2 && (
                <div style={{ ...st.catScroll, paddingTop: '0px', paddingBottom: '12px' }}>
                  {categoriasTiendasDisponibles.map((cat) => {
                    const activo = categoriaTiendaFiltro === cat
                    const conteo =
                      cat === 'Todas'
                        ? baseTiendasFav.length
                        : baseTiendasFav.filter((t) => (t.categoria_tienda || 'General') === cat).length
                    const labelCat =
                      cat === 'Todas'
                        ? 'Todas las categorías'
                        : cat.charAt(0).toUpperCase() + cat.slice(1)
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          reproducirEfectoUI('tap', silenciado)
                          setCategoriaTiendaFiltro(cat)
                        }}
                        style={activo ? st.catChipActive : st.catChip}
                      >
                        {labelCat} ({conteo})
                      </button>
                    )
                  })}
                </div>
              )}

              {tiendasVisibles.length === 0 && (
                <p style={{ textAlign: 'center', color: '#7c2d12', padding: '28px 16px', fontSize: '14.5px', backgroundColor: '#fff7ed', borderRadius: '18px', border: '1.5px dashed #fdba74', lineHeight: '1.45' }}>
                  {soloTiendasFav
                    ? 'Aún no has marcado tiendas favoritas. Toca el corazón ❤️ en cualquier tienda para guardarla aquí.'
                    : 'No hay tiendas disponibles con cupo en un radio de 2 km en este momento.'}
                </p>
              )}

              {!soloTiendasFav && <TarjetaImpulsoBarrio rol="cliente" cantidadActual={tiendas.length} />}

              <div style={st.tiendasGrid}>
                {tiendasVisibles.map((t) => {
                  const rat = ratingsTiendas[t.id]
                  const promedio = rat ? (rat.suma / rat.total).toFixed(1) : 'Nuevo'
                  const esFav = tiendasFavIds.has(t.id)
                  return (
                    <div
                      key={t.id}
                      onClick={() => seleccionarTienda(t)}
                      className="domi-store-card"
                      style={t.esNueva ? st.tiendaGridCardNueva : st.tiendaGridCard}
                    >
                      <div style={st.tiendaGridImgWrap}>
                        {t.foto_fachada_url ? (
                          <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaGridImg} />
                        ) : (
                          <div style={st.tiendaGridPlaceholder}>
                            {t.nombre_tienda?.charAt(0)}
                          </div>
                        )}

                        {t.esNueva && (
                          <span style={{ ...st.newBadge, position: 'absolute', top: '7px', left: '7px' }}>
                            <Sparkles size={10} /> NUEVA
                          </span>
                        )}

                        <span
  style={{
    ...st.gridCatBadge,
    top: t.esNueva ? '28px' : '7px',
    left: '7px'
  }}
>
  {t.categoria_tienda || 'General'}
</span>

                        {!t.habilitadaParaPedir && (
                          <span style={{ ...st.soloVistaBadge, position: 'absolute', bottom: '7px', left: '7px' }}>
                            Solo vista
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => toggleTiendaFavorita(e, t.id)}
                          className="domi-btn-press"
                          style={st.tiendaGridFavBtn}
                        >
                          <Heart size={15} fill={esFav ? '#ef4444' : 'none'} color={esFav ? '#ef4444' : '#475569'} />
                        </button>
                      </div>

                      <div style={{ padding: '10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '6px' }}>
                        <div>
                          <div style={st.tiendaGridTitle}>{t.nombre_tienda}</div>
                          <div style={st.tiendaGridDir}>{t.direccion_texto}</div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
                          <span style={st.tiendaGridDist}>
                            📍 {t.distancia < 1 ? `${(t.distancia * 1000).toFixed(0)} m` : `${t.distancia.toFixed(1)} km`}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => abrirResenasTienda(e, t)}
                            style={st.tiendaGridRatingBtn}
                          >
                            <Star size={11} fill="#f59e0b" color="#f59e0b" /> {promedio}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : !pedidoPorCalificar && tiendaSel && (
            /* CATÁLOGO + BOTONES FLOTANTES + MODAL CARRITO */
            <div className="domi-card-anim">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button onClick={regresarConFlecha} className="domi-btn-press" style={st.btnVolver}><ArrowLeft size={15} /> Tiendas</button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={(e) => toggleTiendaFavorita(e, tiendaSel.id)} className="domi-btn-press" style={tiendasFavIds.has(tiendaSel.id) ? st.heartPillOn : st.heartPillOff}>
                    <Heart size={14} fill={tiendasFavIds.has(tiendaSel.id) ? '#ef4444' : 'none'} color={tiendasFavIds.has(tiendaSel.id) ? '#ef4444' : '#64748b'} />
                    {tiendasFavIds.has(tiendaSel.id) ? 'Favorita' : 'Guardar'}
                  </button>
                  <button onClick={(e) => abrirResenasTienda(e, tiendaSel)} style={st.btnLeerResenas}>
                    <Star size={13} fill="#f59e0b" color="#f59e0b" /> ({ratingsTiendas[tiendaSel.id]?.total || 0})
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '14px 0 11px' }}>
                <h3 style={{ margin: 0, fontSize: '21px', fontWeight: '900', color: '#0f172a' }}>{tiendaSel.nombre_tienda}</h3>
                {totalUnidadesCarrito > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      reproducirEfectoUI('tap', silenciado)
                      empujarHistorialVista('carrito')
                      setModalCarrito(true)
                    }}
                    className="domi-btn-press"
                    style={st.cartCounterPill}
                  >
                    <ShoppingCart size={13} /> {totalUnidadesCarrito} {totalUnidadesCarrito === 1 ? 'ítem' : 'ítems'}
                  </button>
                )}
              </div>

              {motivoBloqueoPedido && (
                <div style={st.alertaRestriccionPedido}>
                  <Lock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{motivoBloqueoPedido}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '7px', alignItems: 'center' }}>
                <div style={st.searchWrapper}>
                  <Search size={16} color="#ea580c" />
                  <input type="text" placeholder="Buscar producto..." value={busquedaProd} onChange={(e) => setBusquedaProd(e.target.value)} style={st.searchInput} />
                </div>
                <button type="button" onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloProductosFav((v) => !v) }} style={soloProductosFav ? st.favProdFilterOn : st.favProdFilterOff}>
                  <Heart size={16} fill={soloProductosFav ? '#ffffff' : '#ef4444'} color={soloProductosFav ? '#ffffff' : '#ef4444'} />
                </button>
                <div style={st.viewToggle}>
                  <button type="button" onClick={() => setVistaCuadricula(true)} style={vistaCuadricula ? st.viewBtnActive : st.viewBtn}><LayoutGrid size={16} /></button>
                  <button type="button" onClick={() => setVistaCuadricula(false)} style={!vistaCuadricula ? st.viewBtnActive : st.viewBtn}><List size={16} /></button>
                </div>
              </div>

              {productos.length > 0 && (
                <div style={st.catScroll}>
                  {categoriasDisponibles.map((cat) => {
                    const activo = categoriaFiltro === cat
                    const conteo = cat === 'Todas' ? productos.length : productos.filter((p) => (p.categoria || 'General') === cat).length
                    return (
                      <button key={cat} type="button" onClick={() => { reproducirEfectoUI('tap', silenciado); setCategoriaFiltro(cat) }} style={activo ? st.catChipActive : st.catChip}>
                        {cat} ({conteo})
                      </button>
                    )
                  })}
                </div>
              )}

              <div style={{ marginTop: '13px', marginBottom: '16px' }}>
                {productos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '22px 14px', backgroundColor: '#fff7ed', borderRadius: '16px', border: '1.5px dashed #fdba74' }}>
                    <p style={{ color: '#7c2d12', margin: '0 0 11px', fontSize: '14px' }}>Esta tienda aún no tiene productos publicados en catálogo.</p>
                    <button type="button" onClick={() => { empujarHistorialVista('chat_precompra'); setModalChatPrecompra(true) }} style={st.btnPreguntarTienda}>
                      <MessageCircle size={15} /> Preguntarle a la tienda qué necesitas
                    </button>
                  </div>
                ) : productosFiltrados.length === 0 ? (
                  <p style={{ color: '#64748b', textAlign: 'center', padding: '22px 14px', fontSize: '14px', backgroundColor: '#fff7ed', borderRadius: '16px' }}>
                    {soloProductosFav ? 'Aún no tienes productos favoritos en esta tienda.' : 'No encontramos productos con ese filtro.'}
                  </p>
                ) : vistaCuadricula ? (
                  <div style={st.gridContainer}>
                    {productosFiltrados.map((p) => {
                      const cant = carrito[p.id]?.cantidad || 0
                      const esProdFav = productosFavIds.has(p.id)
                      const imgProd = p.imagen_url || p.foto_url
                      return (
                        <div key={p.id} className="domi-store-card" style={cant > 0 ? st.gridCardSelected : st.gridCard}>
                          <div style={st.gridImgWrapper}>
                            {imgProd ? <img src={imgProd} alt={p.nombre} style={st.gridImg} /> : <div style={st.gridPlaceholder}><Package size={28} color="#fb923c" /></div>}
                            <span style={st.gridCatBadge}>{p.categoria || 'General'}</span>
                            <button type="button" onClick={(e) => toggleProductoFavorito(e, p)} className="domi-btn-press" style={st.gridFavBtn}>
                              <Heart size={15} fill={esProdFav ? '#ef4444' : 'none'} color={esProdFav ? '#ef4444' : '#475569'} />
                            </button>
                            {cant > 0 && <span style={st.gridQtyBadge}>{cant}</span>}
                          </div>
                          <div style={{ padding: '10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                              <div style={st.gridTitle}>{p.nombre}</div>
                              <div style={st.gridPrice}>{fmt(p.precio)}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '9px' }}>
                              {cant > 0 ? (
                                <>
                                  <button onClick={() => modificarCantidad(p, -1)} className="domi-btn-press" style={st.btnCantGrid}><Minus size={15} /></button>
                                  <strong style={{ minWidth: '20px', textAlign: 'center', fontSize: '15px', color: '#0f172a' }}>{cant}</strong>
                                  <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnCantAddGrid}><Plus size={15} /></button>
                                </>
                              ) : (
                                <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnAgregarFull}><Plus size={15} /> Agregar</button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {productosFiltrados.map((p) => {
                      const cant = carrito[p.id]?.cantidad || 0
                      const esProdFav = productosFavIds.has(p.id)
                      const imgProd = p.imagen_url || p.foto_url
                      return (
                        <div key={p.id} className="domi-store-card" style={st.prodRow}>
                          {imgProd ? <img src={imgProd} alt={p.nombre} style={st.prodImg} /> : <div style={{ ...st.prodImg, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed', flexShrink: 0 }}><Package size={22} color="#fb923c" /></div>}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={st.miniCatTag}>{p.categoria || 'General'}</span>
                            <div style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nombre}</div>
                            <div style={{ color: '#ea580c', fontWeight: '800', fontSize: '16px' }}>{fmt(p.precio)}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button type="button" onClick={(e) => toggleProductoFavorito(e, p)} style={esProdFav ? st.heartBtnOn : st.heartBtnOff}>
                              <Heart size={15} fill={esProdFav ? '#ef4444' : 'none'} color={esProdFav ? '#ef4444' : '#94a3b8'} />
                            </button>
                            {cant > 0 && (
                              <>
                                <button onClick={() => modificarCantidad(p, -1)} className="domi-btn-press" style={st.btnCant}><Minus size={15} /></button>
                                <strong style={{ minWidth: '20px', textAlign: 'center', fontSize: '15px' }}>{cant}</strong>
                              </>
                            )}
                            <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnCantAdd}><Plus size={15} /></button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* ESPACIO PARA QUE LOS BOTONES FLOTANTES NO TAPEN EL ÚLTIMO PRODUCTO */}
              <div style={{ height: '105px' }} />

              {/* MODAL DEL CARRITO FLOTANTE */}
              {modalCarrito && (
                <div style={st.modalOverlay}>
                  <div className="domi-card-anim" style={{ ...st.modalBox, maxWidth: '460px', maxHeight: '88vh', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <div>
                        <span style={st.badge}>TU PEDIDO • {tiendaSel.nombre_tienda}</span>
                        <h3 style={{ margin: '6px 0 0', fontSize: '18.5px', fontWeight: '900', color: '#0f172a' }}>
                          Carrito ({totalUnidadesCarrito} {totalUnidadesCarrito === 1 ? 'ítem' : 'ítems'})
                        </h3>
                      </div>
                      <button type="button" onClick={() => setModalCarrito(false)} style={st.btnCloseModal}>
                        <X size={17} />
                      </button>
                    </div>

                    {itemsCarrito.length === 0 ? (
                      <p style={{ textAlign: 'center', color: '#64748b', padding: '26px 12px', fontSize: '14px', backgroundColor: '#fff7ed', borderRadius: '16px', border: '1.5px dashed #fdba74' }}>
                        Tu carrito está vacío. Agrega productos del catálogo para armar tu pedido.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={st.carritoItemsScroll}>
                          {itemsCarrito.map((item) => (
                            <div key={item.id} style={st.carritoItemRow}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {item.nombre}
                                </div>
                                <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#ea580c' }}>
                                  {fmt(item.precio * item.cantidad)}
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <button onClick={() => modificarCantidad(item, -1)} className="domi-btn-press" style={st.btnCant}>
                                  <Minus size={14} />
                                </button>
                                <strong style={{ minWidth: '22px', textAlign: 'center', fontSize: '14.5px', color: '#0f172a' }}>{item.cantidad}</strong>
                                <button onClick={() => modificarCantidad(item, 1)} className="domi-btn-press" style={st.btnCantAdd}>
                                  <Plus size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div style={st.checkoutBox}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a' }}>Subtotal productos</span>
                            <span style={{ fontSize: '18px', fontWeight: '900', color: '#ea580c' }}>{fmt(totalProductos)}</span>
                          </div>

                          {metodosTiendaSel.aceptaTodoJunto && (
                            <button
                              type="button"
                              onClick={() => {
                                reproducirEfectoUI('fav', silenciado)
                                setPagarTodoATienda((prev) => !prev)
                              }}
                              className="domi-btn-press"
                              style={pagarTodoATienda ? st.btnTodoTiendaOn : st.btnTodoTiendaOff}
                            >
                              <Store size={17} />
                              <div style={{ textAlign: 'left', flex: 1 }}>
                                <div style={{ fontWeight: '900', fontSize: '13.5px' }}>
                                  {pagarTodoATienda ? '✅ ' : ''}Recibir todo (Productos + Domicilio)
                                </div>
                                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>
                                  Pagas en 1 sola transferencia a la tienda
                                </div>
                              </div>
                            </button>
                          )}

                          {!pagarTodoATienda && (
                            <>
                              <div>
                                <label style={{ fontSize: '13px', fontWeight: '800', color: '#7c2d12', display: 'block', marginBottom: '6px' }}>
                                  Pago productos (tienda):
                                </label>
                                <div className="domi-cli-pay-row" style={{ display: 'flex', gap: '6px' }}>
                                  <button
                                    type="button"
                                    onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPago('efectivo_total') }}
                                    style={metodoPago === 'efectivo_total' ? st.pagoBtnOn : st.pagoBtnOff}
                                  >
                                    💵 Efectivo
                                  </button>
                                  {metodosTiendaSel.tieneB1 && (
                                    <button
                                      type="button"
                                      onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPago('nequi'); setPagoConEfectivo('') }}
                                      style={metodoPago === 'nequi' ? st.pagoBtnOn : st.pagoBtnOff}
                                    >
                                      {billetera1}
                                    </button>
                                  )}
                                  {metodosTiendaSel.tieneB2 && (
                                    <button
                                      type="button"
                                      onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPago('daviplata'); setPagoConEfectivo('') }}
                                      style={metodoPago === 'daviplata' ? st.pagoBtnOn : st.pagoBtnOff}
                                    >
                                      {billetera2}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {metodoPago === 'efectivo_total' && (
                                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                  <button type="button" onClick={() => setPagoConEfectivo('')} style={pagoConEfectivo === '' ? st.domiPillOn : st.domiPillOff}>Exacto</button>
                                  {billetes.filter((b) => b >= totalEstimadoConMinimo).map((b) => (
                                    <button key={b} type="button" onClick={() => setPagoConEfectivo(String(b))} style={Number(pagoConEfectivo) === b ? st.domiPillOn : st.domiPillOff}>{fmt(b)}</button>
                                  ))}
                                </div>
                              )}

                              <div>
                                <label style={{ fontSize: '13px', fontWeight: '800', color: '#7c2d12', display: 'block', marginBottom: '6px' }}>
                                  Pago domicilio (aparte al repartidor):
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                                  {METODOS_DOMICILIO.map((md) => (
                                    <button
                                      key={md.id} type="button"
                                      onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPagoDomi(md.id) }}
                                      style={metodoPagoDomi === md.id ? st.pagoBtnOn : st.pagoBtnOff}
                                    >
                                      {md.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}

                          <div style={st.avisoEnvioLimpio}>
                            <Bike size={16} color="#ea580c" style={{ flexShrink: 0 }} />
                            <span>
                              Envío mínimo: <strong>{fmt(domiBase)}</strong>, negociable con tu repartidor vecino.
                            </span>
                          </div>

                          {motivoBloqueoPedido ? (
                            <div style={st.btnPedirBloqueado}><Lock size={16} /> No disponible fuera de tu casa / barrio</div>
                          ) : (
                            <button onClick={confirmarPedido} disabled={enviando} className="domi-btn-press domi-pulse-cta" style={st.btnPedir}>
                              <ShoppingBag size={18} /> {enviando ? 'Enviando orden...' : `Crear orden (${fmt(totalProductos)} + envío)`}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* BOTONES FLOTANTES: SIEMPRE EN PANTALLA VIA PORTAL */}
      {!pedidoPorCalificar && !pedidoActivo && tiendaSel && createPortal(
        <div style={st.floatingShopDock}>
          <button
            type="button"
            onClick={() => {
              reproducirEfectoUI('tap', silenciado)
              empujarHistorialVista('chat_precompra')
              setModalChatPrecompra(true)
              setTimeout(() => finChatPrecompraRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
            }}
            className="domi-btn-press"
            style={st.fabPreguntar}
            title="Preguntar a la tienda"
          >
            <MessageCircle size={22} />
            {mensajesPrecompra.length > 0 && (
              <span style={st.fabBadgeCount}>{mensajesPrecompra.length}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              reproducirEfectoUI('tap', silenciado)
              empujarHistorialVista('carrito')
              setModalCarrito(true)
            }}
            className="domi-btn-press"
            style={st.fabCarritoWrap}
            title="Ver carrito"
          >
           <div style={totalUnidadesCarrito > 0 ? st.fabCarritoOn : st.fabCarritoOff}>
              <ShoppingCart size={24} />
              {totalUnidadesCarrito > 0 && (
                <span style={st.fabBadgeCarrito}>{totalUnidadesCarrito}</span>
              )}
            </div>
            <span style={st.fabTotalLabel}>{fmt(totalProductos)}</span>
          </button>
        </div>,
        document.body
      )}
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '14px', background: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 100%)' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '500px', borderRadius: '28px', boxShadow: '0 22px 48px rgba(194, 65, 12, 0.14)', border: '1.5px solid #fed7aa', height: 'fit-content', overflow: 'hidden' },
  heroHeader: { background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 58%, #c2410c 100%)', padding: '18px 18px 16px', color: '#ffffff', boxShadow: '0 6px 18px rgba(234, 88, 12, 0.2)' },
  heroEyebrow: { fontSize: '11px', fontWeight: '800', color: '#ffedd5', textTransform: 'uppercase', letterSpacing: '0.6px' },
  heroStarBtn: { backgroundColor: 'rgba(15, 23, 42, 0.28)', color: '#ffffff', padding: '6px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(255, 255, 255, 0.28)', cursor: 'pointer', backdropFilter: 'blur(4px)' },
  addressRow: { display: 'flex', alignItems: 'center', gap: '5px', marginTop: '3px' },
  addressText: { fontSize: '15.5px', fontWeight: '900', color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  heroIconBtn: { backgroundColor: 'rgba(255, 255, 255, 0.2)', border: '1px solid rgba(255, 255, 255, 0.3)', width: '35px', height: '35px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' },
  heroSalirBtn: { backgroundColor: '#ffffff', color: '#c2410c', border: 'none', padding: '7px 14px', borderRadius: '999px', fontWeight: '900', cursor: 'pointer', fontSize: '12px', boxShadow: '0 3px 10px rgba(0, 0, 0, 0.14)' },
  heroDirEdit: { color: '#ffffff', fontSize: '11.5px', fontWeight: '800', textDecoration: 'underline', opacity: 0.95 },
  heroDirLocked: { color: '#fed7aa', fontSize: '11px', fontWeight: '700' },
  badge: { backgroundColor: '#ffedd5', color: '#c2410c', padding: '4px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: '900', border: '1px solid #fdba74', letterSpacing: '0.3px' },
  toastFloat: { position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 1200, backgroundColor: '#0f172a', color: '#ffffff', padding: '11px 20px', borderRadius: '999px', fontSize: '13.5px', fontWeight: '800', boxShadow: '0 14px 30px rgba(15, 23, 42, 0.38)', border: '1.5px solid #fb923c', display: 'flex', alignItems: 'center', gap: '7px', maxWidth: '92vw', textAlign: 'center' },

  btnTodoTiendaOn: { width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '14px', border: '2px solid #16a34a', backgroundColor: '#dcfce7', color: '#14532d', cursor: 'pointer' },
  btnTodoTiendaOff: { width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '14px', border: '1.5px solid #86efac', backgroundColor: '#ffffff', color: '#166534', cursor: 'pointer' },
  avisoEnvioLimpio: { display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#ffffff', border: '1.5px dashed #fdba74', borderRadius: '12px', padding: '10px 12px', fontSize: '13px', color: '#7c2d12', fontWeight: '700' },
  negociacionHeroCard: { backgroundColor: '#ffffff', borderRadius: '18px', padding: '16px', border: '2px solid #fb923c', boxShadow: '0 12px 26px rgba(249, 115, 22, 0.16)' },
  btnAceptarBig: { flex: 1.4, minHeight: '48px', padding: '12px', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', border: 'none', borderRadius: '999px', fontWeight: '900', fontSize: '14.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 6px 16px rgba(22, 163, 74, 0.28)' },
  btnContraofertarBig: { flex: 1, minHeight: '48px', padding: '12px', backgroundColor: '#fff7ed', color: '#c2410c', border: '1.5px solid #fb923c', borderRadius: '999px', fontWeight: '800', fontSize: '14px', cursor: 'pointer' },
  btnCapturaPrimary: { marginTop: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '11px', borderRadius: '999px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontWeight: '800', fontSize: '13px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(234, 88, 12, 0.28)' },
  btnCapturaBlue: { marginTop: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '11px', borderRadius: '999px', background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: '#ffffff', fontWeight: '800', fontSize: '13px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.28)' },
  btnCapturaOk: { marginTop: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '11px', borderRadius: '999px', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#ffffff', fontWeight: '800', fontSize: '13px', cursor: 'pointer' },

  btnPreguntarTienda: { background: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)', color: '#ffffff', border: 'none', padding: '9px 15px', borderRadius: '999px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.25)' },
  precompraList: { flex: 1, minHeight: '220px', maxHeight: '350px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '9px', padding: '6px 2px' },
  preBubbleMine: { alignSelf: 'flex-end', maxWidth: '85%', background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)', color: '#ffffff', padding: '10px 13px', borderRadius: '16px 16px 4px 16px', boxShadow: '0 3px 10px rgba(234, 88, 12, 0.2)' },
  preBubbleStore: { alignSelf: 'flex-start', maxWidth: '92%', backgroundColor: '#fffaf5', color: '#0f172a', padding: '10px 13px', borderRadius: '16px 16px 16px 4px', border: '1.5px solid #fed7aa' },
  propuestaClienteCard: { marginTop: '8px', backgroundColor: '#ffffff', border: '1.5px solid #fb923c', borderRadius: '14px', padding: '11px' },
  miniPayOn: { flex: 1, padding: '8px 6px', borderRadius: '999px', border: '1.5px solid #ea580c', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  miniPayOff: { flex: 1, padding: '8px 6px', borderRadius: '999px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '12px', cursor: 'pointer' },
  precompraForm: { display: 'flex', alignItems: 'center', gap: '7px', borderTop: '1px solid #fed7aa', paddingTop: '10px', marginTop: '8px' },
  btnPreAttach: { width: '42px', height: '42px', borderRadius: '50%', border: '1.5px solid #fdba74', backgroundColor: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 },
  btnPreSend: { width: '42px', height: '42px', borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, boxShadow: '0 4px 10px rgba(234, 88, 12, 0.3)' },
  bannerOtroBarrio: { backgroundColor: '#fff7ed', border: '1.5px solid #fb923c', color: '#7c2d12', padding: '11px 13px', borderRadius: '16px', fontSize: '13px', lineHeight: '1.42', display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' },
  alertaRestriccionPedido: { backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: '14px', fontSize: '13px', fontWeight: '700', lineHeight: '1.4', display: 'flex', alignItems: 'flex-start', gap: '7px', marginBottom: '11px' },
  soloVistaBadge: { backgroundColor: '#ffedd5', color: '#9a3412', fontSize: '10.5px', fontWeight: '800', padding: '2px 9px', borderRadius: '999px' },
  btnPedirBloqueado: { padding: '14px', backgroundColor: '#e2e8f0', color: '#64748b', borderRadius: '999px', fontWeight: '800', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', textAlign: 'center' },
  histChipOn: { padding: '8px 14px', borderRadius: '999px', border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },
  histChipOff: { padding: '8px 14px', borderRadius: '999px', border: '1.5px solid #fed7aa', backgroundColor: '#fff7ed', color: '#7c2d12', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },
  btnCancelarPedidoFull: { width: '100%', minHeight: '46px', padding: '12px', backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '999px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '4px' },
  motivoBtnOn: { width: '100%', textAlign: 'left', padding: '11px 14px', borderRadius: '14px', border: '1.5px solid #dc2626', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '13.5px', fontWeight: '800', cursor: 'pointer' },
  motivoBtnOff: { width: '100%', textAlign: 'left', padding: '11px 14px', borderRadius: '14px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '13.5px', fontWeight: '600', cursor: 'pointer' },
  btnConfirmCancel: { flex: 1, minHeight: '46px', padding: '12px', background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: '#ffffff', border: 'none', borderRadius: '999px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  favFilterOn: { padding: '7px 14px', borderRadius: '999px', border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer', boxShadow: '0 3px 8px rgba(234, 88, 12, 0.22)' },
  favFilterHeartOn: { padding: '7px 14px', borderRadius: '999px', border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', boxShadow: '0 3px 8px rgba(234, 88, 12, 0.22)' },
  favFilterOff: { padding: '7px 14px', borderRadius: '999px', border: '1.5px solid #fed7aa', backgroundColor: '#fffaf5', color: '#9a3412', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartBtnOn: { width: '36px', height: '36px', borderRadius: '50%', border: '1.5px solid #fecaca', backgroundColor: '#fef2f2', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heartBtnOff: { width: '36px', height: '36px', borderRadius: '50%', border: '1.5px solid #fed7aa', backgroundColor: '#fffaf5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chevronCircle: { width: '30px', height: '30px', borderRadius: '50%', backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  heartPillOn: { backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', padding: '7px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartPillOff: { backgroundColor: '#fffaf5', color: '#9a3412', border: '1.5px solid #fed7aa', padding: '7px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  favProdFilterOn: { border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  favProdFilterOff: { border: '1.5px solid #fed7aa', backgroundColor: '#fffaf5', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  gridFavBtn: { position: 'absolute', bottom: '7px', right: '7px', width: '32px', height: '32px', borderRadius: '50%', border: '1px solid #fed7aa', backgroundColor: 'rgba(255,255,255,0.96)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(0,0,0,0.14)' },
  tiendaCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '13px', border: '1.5px solid #fed7aa', borderRadius: '20px', cursor: 'pointer', backgroundColor: '#ffffff', boxShadow: '0 5px 14px rgba(249, 115, 22, 0.06)' },
  tiendaCardNueva: { display: 'flex', alignItems: 'center', gap: '12px', padding: '13px', border: '2px solid #fb923c', borderRadius: '20px', cursor: 'pointer', backgroundColor: '#fffaf5', boxShadow: '0 8px 20px rgba(249, 115, 22, 0.14)' },
  newBadge: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '10px', fontWeight: '900', padding: '2px 9px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  tiendaImg: { width: '68px', height: '68px', objectFit: 'cover', borderRadius: '16px', border: '1.5px solid #fed7aa', flexShrink: 0 },
  btnLeerResenas: { backgroundColor: '#fffaf5', color: '#c2410c', border: '1px solid #fdba74', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  btnVerResenasMini: { backgroundColor: '#ffffff', color: '#c2410c', border: '1px solid #fdba74', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  btnVolver: { background: '#fffaf5', border: '1.5px solid #fdba74', color: '#9a3412', fontWeight: '800', cursor: 'pointer', padding: '7px 14px', borderRadius: '999px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  cartCounterPill: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', fontSize: '12.5px', fontWeight: '800', padding: '6px 13px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(234, 88, 12, 0.25)' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.68)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1100, backdropFilter: 'blur(5px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '440px', padding: '20px', borderRadius: '26px', border: '1.5px solid #fed7aa', boxShadow: '0 26px 52px rgba(0,0,0,0.28)' },
  resenaModalBox: { backgroundColor: '#fffaf5', width: '100%', maxWidth: '420px', padding: '22px', borderRadius: '26px', border: '2px solid #fb923c', boxShadow: '0 26px 52px rgba(0,0,0,0.34)' },
  obligatorioTag: { display: 'inline-block', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '900', padding: '5px 12px', borderRadius: '999px' },
  errorResenaBox: { marginTop: '8px', padding: '8px 11px', borderRadius: '10px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '12.5px', fontWeight: '800' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '34px', height: '34px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  reviewItem: { padding: '11px 13px', backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '14px' },
  searchWrapper: { flex: 1, display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fffaf5', border: '1.5px solid #fdba74', borderRadius: '999px', padding: '0 14px' },
  searchInput: { width: '100%', border: 'none', background: 'transparent', padding: '11px 0', fontSize: '15px', outline: 'none', color: '#0f172a' },
  viewToggle: { display: 'flex', backgroundColor: '#fffaf5', padding: '3px', borderRadius: '999px', border: '1px solid #fdba74' },
  viewBtn: { border: 'none', background: 'transparent', color: '#9a3412', padding: '8px 10px', borderRadius: '999px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  viewBtnActive: { border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', padding: '8px 10px', borderRadius: '999px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  catScroll: { display: 'flex', gap: '6px', overflowX: 'auto', padding: '11px 0 2px', scrollbarWidth: 'none' },
  catChip: { whiteSpace: 'nowrap', padding: '7px 14px', borderRadius: '999px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#7c2d12', fontSize: '13px', fontWeight: '700', cursor: 'pointer' },
  catChipActive: { whiteSpace: 'nowrap', padding: '7px 14px', borderRadius: '999px', border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '13px', fontWeight: '800', cursor: 'pointer', boxShadow: '0 3px 10px rgba(234, 88, 12, 0.25)' },
  gridContainer: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '11px' },
  gridCard: { border: '1.5px solid #fed7aa', borderRadius: '18px', overflow: 'hidden', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 12px rgba(249, 115, 22, 0.05)' },
  gridCardSelected: { border: '2px solid #ea580c', borderRadius: '18px', overflow: 'hidden', backgroundColor: '#fffaf5', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 20px rgba(234, 88, 12, 0.16)' },
  gridImgWrapper: { position: 'relative', width: '100%', height: '116px', backgroundColor: '#fff7ed' },
  gridImg: { width: '100%', height: '100%', objectFit: 'cover' },
  gridPlaceholder: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridCatBadge: { position: 'absolute', top: '7px', left: '7px', backgroundColor: 'rgba(15, 23, 42, 0.72)', color: '#ffffff', fontSize: '10px', fontWeight: '700', padding: '3px 8px', borderRadius: '999px', backdropFilter: 'blur(4px)' },
  gridQtyBadge: { position: 'absolute', top: '7px', right: '7px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '12px', fontWeight: '900', minWidth: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.22)', border: '1.5px solid #ffffff' },
  gridTitle: { fontSize: '14px', fontWeight: '800', color: '#0f172a', lineHeight: '1.28' },
  gridPrice: { color: '#ea580c', fontWeight: '900', fontSize: '15.5px', marginTop: '3px' },
  btnAgregarFull: { width: '100%', minHeight: '38px', padding: '8px', background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '999px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', boxShadow: '0 4px 10px rgba(234, 88, 12, 0.24)' },
  btnCantGrid: { flex: 1, height: '36px', borderRadius: '999px', border: '1.5px solid #fdba74', backgroundColor: '#fff7ed', color: '#9a3412', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAddGrid: { flex: 1, height: '36px', borderRadius: '999px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  prodRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '11px', border: '1.5px solid #fed7aa', borderRadius: '18px', backgroundColor: '#ffffff', boxShadow: '0 4px 12px rgba(249, 115, 22, 0.04)' },
  prodImg: { width: '58px', height: '58px', objectFit: 'cover', borderRadius: '14px', border: '1px solid #fed7aa', flexShrink: 0 },
  miniCatTag: { display: 'inline-block', fontSize: '10px', fontWeight: '700', color: '#9a3412', backgroundColor: '#ffedd5', padding: '2px 8px', borderRadius: '999px', marginBottom: '2px' },
  btnCant: { width: '36px', height: '36px', borderRadius: '50%', border: '1.5px solid #fdba74', backgroundColor: '#fff7ed', color: '#9a3412', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAdd: { width: '36px', height: '36px', borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(234, 88, 12, 0.25)' },
  checkoutBox: { backgroundColor: '#fffaf5', padding: '15px', borderRadius: '20px', border: '1.5px solid #fed7aa', display: 'flex', flexDirection: 'column', gap: '11px' },
  domiPillOn: { padding: '7px 12px', borderRadius: '999px', border: '1.5px solid #ea580c', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  domiPillOff: { padding: '7px 12px', borderRadius: '999px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#7c2d12', fontWeight: '700', fontSize: '12px', cursor: 'pointer' },
  pagoBtnOn: { flex: 1, minHeight: '42px', padding: '9px 10px', borderRadius: '999px', border: '2px solid #ea580c', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '12.5px', cursor: 'pointer' },
  pagoBtnOff: { flex: 1, minHeight: '42px', padding: '9px 10px', borderRadius: '999px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#7c2d12', fontWeight: '700', fontSize: '12.5px', cursor: 'pointer' },
  btnContraoferta: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', padding: '11px 16px', borderRadius: '999px', fontWeight: '800', fontSize: '13.5px', cursor: 'pointer' },
  btnCancelarBusquedaMini: { backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  acuerdoPendBox: { backgroundColor: '#fffaf5', border: '1.5px solid #fb923c', color: '#7c2d12', padding: '12px 14px', borderRadius: '16px' },
  btnPedir: { flex: 1, minHeight: '52px', padding: '14px', background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '999px', fontWeight: '900', fontSize: '15.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 10px 22px rgba(234, 88, 12, 0.34)' },
  btnOmitir: { minHeight: '44px', padding: '11px 16px', backgroundColor: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '999px', fontWeight: '700', fontSize: '14px', cursor: 'pointer' },
  starBtnOn: { flex: 1, padding: '10px 4px', borderRadius: '12px', border: '1.5px solid #f97316', backgroundColor: '#ffedd5', color: '#9a3412', fontWeight: '800', cursor: 'pointer', fontSize: '13.5px' },
  starBtnSelected: { flex: 1, padding: '10px 4px', borderRadius: '12px', border: '2px solid #ea580c', backgroundColor: '#fdba74', color: '#7c2d12', fontWeight: '900', cursor: 'pointer', fontSize: '13.5px' },
  starBtnOff: { flex: 1, padding: '10px 4px', borderRadius: '12px', border: '1px solid #fed7aa', backgroundColor: '#ffffff', color: '#64748b', cursor: 'pointer', fontSize: '13.5px' },
  input: { width: '100%', padding: '12px 14px', borderRadius: '14px', border: '1.5px solid #fdba74', fontSize: '15px', backgroundColor: '#ffffff', marginTop: '6px', boxSizing: 'border-box', outline: 'none' },
  pedidoBox: { display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '72px' },
  estadoBanner: { background: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)', color: '#ffffff', padding: '15px 16px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '12px', border: '1.5px solid #fdba74', boxShadow: '0 10px 22px rgba(234, 88, 12, 0.24)' },
  estadoIconWrap: { width: '42px', height: '42px', borderRadius: '14px', backgroundColor: 'rgba(255, 255, 255, 0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  repInfo: { backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', padding: '12px 14px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#14532d' },
  ticketCard: {
    backgroundColor: '#fef9c3',
    border: '1.5px solid #facc15',
    borderRadius: '20px',
    padding: '15px 16px',
    boxShadow: '0 8px 18px rgba(202, 138, 4, 0.12)'
  },
  ticketHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' },
  ticketTitle: { fontSize: '12.5px', fontWeight: '900', color: '#854d0e', letterSpacing: '0.4px', textTransform: 'uppercase' },
  ticketPayBadgeGreen: { backgroundColor: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', whiteSpace: 'nowrap' },
  ticketPayBadgeOrange: { backgroundColor: '#ffedd5', color: '#9a3412', padding: '4px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', whiteSpace: 'nowrap' },
  ticketPayBadgeBlue: { backgroundColor: '#dbeafe', color: '#1e40af', padding: '4px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', whiteSpace: 'nowrap' },
  ticketItemsList: { display: 'flex', flexDirection: 'column', gap: '9px' },
  ticketItemRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' },
  ticketQtyBadge: { backgroundColor: '#f59e0b', color: '#ffffff', fontSize: '12px', fontWeight: '900', padding: '3px 9px', borderRadius: '999px', flexShrink: 0, minWidth: '28px', textAlign: 'center' },
  ticketItemName: { fontSize: '14.5px', fontWeight: '800', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  ticketItemPrice: { fontSize: '14.5px', fontWeight: '900', color: '#0f172a', flexShrink: 0 },
  ticketDivider: { borderTop: '1.5px dashed #eab308', margin: '12px 0 10px' },
  ticketSubtotalRow: { display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', color: '#713f12', marginBottom: '5px' },
  ticketTotalRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' },
  ticketTotalLabel: { fontSize: '15px', fontWeight: '900', color: '#854d0e' },
  ticketTotalValue: { fontSize: '18.5px', fontWeight: '900', color: '#0f172a' },
  ticketLockBox: { marginTop: '12px', padding: '11px 13px', backgroundColor: 'rgba(255, 255, 255, 0.78)', border: '1.5px dashed #eab308', borderRadius: '14px' },

  /* ================================================================
     BOTONES FLOTANTES (PREGUNTAR + CARRITO CON TOTAL ABAJITO)
  ================================================================ */
  floatingShopDock: {
    position: 'fixed',
    bottom: 'calc(85px + env(safe-area-inset-bottom, 0px))',
    right: '18px',
    zIndex: 1050,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    pointerEvents: 'auto'
  },
  fabPreguntar: {
    position: 'relative',
    width: '50px',
    height: '50px',
    borderRadius: '50%',
    border: '2.5px solid #ffffff',
    background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.36)'
  },
  fabBadgeCount: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    backgroundColor: '#ef4444',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    minWidth: '20px',
    height: '20px',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #ffffff'
  },
  fabCarritoWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '5px',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer'
  },
  fabCarritoOn: {
    position: 'relative',
    width: '58px',
    height: '58px',
    borderRadius: '50%',
    border: '2.5px solid #ffffff',
    background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 12px 28px rgba(234, 88, 12, 0.45)'
  },
  fabCarritoOff: {
    position: 'relative',
    width: '58px',
    height: '58px',
    borderRadius: '50%',
    border: '2px solid #fdba74',
    backgroundColor: '#ffffff',
    color: '#ea580c',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 22px rgba(15, 23, 42, 0.16)'
  },
  fabBadgeCarrito: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    backgroundColor: '#0f172a',
    color: '#fbbf24',
    fontSize: '11px',
    fontWeight: '900',
    minWidth: '22px',
    height: '22px',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #ffffff'
  },
  fabTotalLabel: {
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 10px',
    borderRadius: '999px',
    boxShadow: '0 6px 14px rgba(15, 23, 42, 0.32)',
    border: '1.5px solid #fb923c',
    whiteSpace: 'nowrap'
  },
  carritoItemsScroll: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '220px',
    overflowY: 'auto',
    paddingRight: '2px'
  },
  carritoItemRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '14px',
    backgroundColor: '#ffffff',
    border: '1.5px solid #fed7aa',
    boxShadow: '0 2px 8px rgba(249, 115, 22, 0.05)'
  },

  /* ================================================================
     GRID CUADRADO DE TIENDAS (2 POR FILA)
  ================================================================ */
  tiendasGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '11px'
  },
  tiendaGridCard: {
    border: '1.5px solid #fed7aa',
    borderRadius: '18px',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(249, 115, 22, 0.06)'
  },
  tiendaGridCardNueva: {
    border: '2px solid #fb923c',
    borderRadius: '18px',
    overflow: 'hidden',
    backgroundColor: '#fffaf5',
    display: 'flex',
    flexDirection: 'column',
    cursor: 'pointer',
    boxShadow: '0 8px 18px rgba(249, 115, 22, 0.14)'
  },
  tiendaGridImgWrap: {
    position: 'relative',
    width: '100%',
    height: '140px',
    overflow: 'hidden',
    backgroundColor: '#fff7ed',
    flexShrink: 0
  },
  tiendaGridImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block'
  },
  tiendaGridPlaceholder: {
    width: '100%',
    height: '100%',
    background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '900',
    fontSize: '34px',
    color: '#ffffff'
  },
  tiendaGridFavBtn: {
    position: 'absolute',
    top: '7px',
    right: '7px',
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    border: '1px solid #fed7aa',
    backgroundColor: 'rgba(255,255,255,0.94)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(0,0,0,0.14)'
  },
  tiendaGridTitle: {
    fontSize: '14.5px',
    fontWeight: '900',
    color: '#0f172a',
    lineHeight: '1.25',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  },
  tiendaGridDir: {
    fontSize: '11.5px',
    color: '#64748b',
    marginTop: '2px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  tiendaGridDist: {
    color: '#c2410c',
    fontWeight: '800',
    fontSize: '11px',
    backgroundColor: '#ffedd5',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  tiendaGridRatingBtn: {
    backgroundColor: '#fffaf5',
    color: '#d97706',
    border: '1px solid #fdba74',
    padding: '2px 7px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  }
}