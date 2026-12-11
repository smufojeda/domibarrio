import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  ShoppingBag, Plus, Minus, CheckCircle, Clock, Sparkles, Star,
  ChevronRight, ShieldCheck, Search, LayoutGrid, List,
  Package, MessageSquareText, X, Edit3, XCircle, Zap, DollarSign, Heart, Lock, ArrowLeft, History, Camera, MapPin,
  MessageCircle, Send, Bike, Store, Volume2, VolumeX
} from 'lucide-react'
import ChatPedido, { registrarEventoChat } from './ChatPedido'
import MapaPedido from './MapaPedido'
import { sonarPedidoEntregado, sonarAlertaNueva } from './sonidos'
import { useGpsObligatorio, AvisoGpsObligatorio } from './useGpsObligatorio'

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

const METODOS_DOMICILIO = [
  { id: 'efectivo', label: '💵 Efectivo' },
  { id: 'nequi', label: '📱 Nequi' },
  { id: 'daviplata', label: '🔴 Daviplata' },
  { id: 'cualquiera', label: '🤝 Cualquiera' }
]

/* ============================================================================
   MOTOR DE SONIDOS UI (WEB AUDIO API - CERO ARCHIVOS EXTERNOS)
============================================================================ */
function reproducirEfectoUI(tipo = 'tap', silenciado = false) {
  if (silenciado || typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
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
      osc.start(now)
      osc.stop(now + 0.11)
    } else if (tipo === 'remove') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(440, now)
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.09)
      gain.gain.setValueAtTime(0.06, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.start(now)
      osc.stop(now + 0.1)
    } else if (tipo === 'fav') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(660, now)
      osc.frequency.setValueAtTime(990, now + 0.06)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
      osc.start(now)
      osc.stop(now + 0.16)
    } else if (tipo === 'miau') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(580, now)
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.12)
      osc.frequency.exponentialRampToValueAtTime(490, now + 0.28)
      gain.gain.setValueAtTime(0.07, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.start(now)
      osc.stop(now + 0.3)
    } else {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(600, now)
      gain.gain.setValueAtTime(0.04, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
      osc.start(now)
      osc.stop(now + 0.05)
    }
  } catch (e) {}
}

/* ============================================================================
   ESTILOS CSS GLOBALES INYECTADOS (ANIMACIONES DE MICHI Y MICROINTERACCIONES)
============================================================================ */
const ESTILOS_DINAMICOS_CLIENTE = `
@keyframes michiFloat {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-3.5px) rotate(1.2deg); }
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
  65% { transform: scale(0.94, 1.12) translateY(-8px) rotate(5deg); }
  100% { transform: scale(1) translateY(0) rotate(0deg); }
}
@keyframes pulseRing {
  0% { box-shadow: 0 0 0 0 rgba(249, 115, 22, 0.45); }
  70% { box-shadow: 0 0 0 9px rgba(249, 115, 22, 0); }
  100% { box-shadow: 0 0 0 0 rgba(249, 115, 22, 0); }
}
@keyframes slideUpFade {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
.domi-card-anim {
  animation: slideUpFade 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}
.domi-store-card {
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.domi-store-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.08);
  border-color: #fb923c !important;
}
.domi-store-card:active {
  transform: scale(0.985);
}
.domi-btn-press {
  transition: transform 0.14s ease, filter 0.14s ease, box-shadow 0.14s ease;
}
.domi-btn-press:hover {
  filter: brightness(1.04);
}
.domi-btn-press:active {
  transform: scale(0.96);
}
.michi-idle {
  animation: michiFloat 3.2s ease-in-out infinite;
}
.michi-jump {
  animation: michiJump 0.48s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.michi-ear-l {
  transform-origin: 24px 28px;
  animation: michiEarLeft 4.5s ease-in-out infinite;
}
.michi-ear-r {
  transform-origin: 56px 28px;
  animation: michiEarRight 5.2s ease-in-out infinite;
}
.domi-pulse-cta {
  animation: pulseRing 2.2s infinite;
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

function formatearMetodoDomi(metodo) {
  if (metodo === 'nequi') return '📱 Nequi'
  if (metodo === 'daviplata') return '🔴 Daviplata'
  if (metodo === 'cualquiera') return '🤝 Efectivo / Nequi / Daviplata'
  return '💵 Efectivo'
}

/* ============================================================================
   MASCOTA INTERACTIVA MICHI (PARPADEO, OREJAS MÓVILES, SALTO Y VOZ)
============================================================================ */
function MascotaVecina({ estadoContexto, nombreUsuario, silenciado }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [saltando, setSaltando] = useState(false)
  const [parpadeando, setParpadeando] = useState(false)
  const [burbujaMiau, setBurbujaMiau] = useState(false)

  const mensajesContextuales = {
    explorando: `¡Hola ${nombreUsuario || 'vecino'}! 🐾 Explora las tiendas de tu barrio a menos de 2 km y apoya el comercio local.`,
    visitando_barrio: '📍 Estás visitando otro barrio: puedes mirar las tiendas de esta zona, pero solo puedes pedir desde tu casa registrada.',
    catalogo: '¡Miau! 🛒 Envía tu orden primero; cuando la tienda asigne domiciliario verás los datos de transferencia.',
    negociando: '🏪 La tienda ya recibió tu orden. Acuerda el valor del envío y revisa los datos de pago desbloqueados.',
    en_camino: '🛵 ¡Tu domicilio va en camino! Quédate en tu casa registrada para recibir rápido.',
    calificando: '⭐ ¡Miau gracias! Tu calificación sincera ayuda a mejorar todo el barrio.'
  }

  const totalTips = CONSEJOS_MASCOTA_GENERALES.length + 1

  useEffect(() => {
    setIndiceTip(0)
  }, [estadoContexto])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % totalTips)
    }, 12000)
    return () => clearInterval(timer)
  }, [totalTips])

  // Parpadeo natural aleatorio del gato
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
    setMinimizado(false)
    setSaltando(true)
    setBurbujaMiau(true)
    reproducirEfectoUI('miau', silenciado)
    setIndiceTip((prev) => (prev + 1) % totalTips)
    setTimeout(() => setSaltando(false), 500)
    setTimeout(() => setBurbujaMiau(false), 1100)
  }

  const mensajeMostrar =
    indiceTip === 0 && mensajesContextuales[estadoContexto]
      ? mensajesContextuales[estadoContexto]
      : CONSEJOS_MASCOTA_GENERALES[(indiceTip - 1 + CONSEJOS_MASCOTA_GENERALES.length) % CONSEJOS_MASCOTA_GENERALES.length]

  return (
    <div style={stMascota.wrap}>
      <button
        type="button"
        onClick={tocarMascota}
        title="Toca a Michi para saludarlo y ver otro consejo"
        className={saltando ? 'michi-jump' : 'michi-idle'}
        style={stMascota.avatarBtn}
      >
        {burbujaMiau && <span style={stMascota.miauBadge}>¡Miau! 💛</span>}

        <svg width="54" height="54" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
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

          <ellipse cx="40" cy="74" rx="22" ry="4" fill="rgba(15, 23, 42, 0.16)" />

          {/* Pañoleta corporativa Dark Navy */}
          <path d="M22 61L40 71L58 61L51 55H29L22 61Z" fill="#0f172a" stroke="#f97316" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="40" cy="63.5" r="2.8" fill="#fbbf24" />

          {/* Orejas animadas */}
          <g className="michi-ear-l">
            <path d="M18 33L12 10L33 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.3" strokeLinejoin="round" />
            <path d="M20 29L16 14.5L29 22Z" fill="url(#michiOrejaInt)" />
          </g>
          <g className="michi-ear-r">
            <path d="M62 33L68 10L47 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.3" strokeLinejoin="round" />
            <path d="M60 29L64 14.5L51 22Z" fill="url(#michiOrejaInt)" />
          </g>

          {/* Cabeza */}
          <ellipse cx="40" cy="43" rx="26" ry="22" fill="url(#michiPelajeGrad)" stroke="#7c2d12" strokeWidth="2.3" />

          {/* Pelitos laterales */}
          <path d="M15 41L10.5 43L15 46L11 49L16.5 51" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65 41L69.5 43L65 46L69 49L63.5 51" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Rayitas de la frente */}
          <path d="M40 22V29M34 23.5L35.5 29M46 23.5L44.5 29" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />

          {/* Ojos expresivos (parpadeo + sonrisa al saltar) */}
          {saltando ? (
            <>
              <path d="M25.5 40.5C27.2 37.5 31.8 37.5 33.5 40.5" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M46.5 40.5C48.2 37.5 52.8 37.5 54.5 40.5" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
            </>
          ) : parpadeando ? (
            <>
              <path d="M25.5 40.5H33.5" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M46.5 40.5H54.5" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="29.5" cy="40" rx="3.9" ry="4.4" fill="#0f172a" />
              <ellipse cx="50.5" cy="40" rx="3.9" ry="4.4" fill="#0f172a" />
              <circle cx="30.9" cy="38.4" r="1.5" fill="#ffffff" />
              <circle cx="28.6" cy="41.2" r="0.7" fill="#ffffff" />
              <circle cx="51.9" cy="38.4" r="1.5" fill="#ffffff" />
              <circle cx="49.6" cy="41.2" r="0.7" fill="#ffffff" />
            </>
          )}

          {/* Mejillas */}
          <ellipse cx="21.5" cy="46.2" rx="3.8" ry="2.1" fill="#fb7185" opacity="0.8" />
          <ellipse cx="58.5" cy="46.2" rx="3.8" ry="2.1" fill="#fb7185" opacity="0.8" />

          {/* Hocico y boca */}
          <ellipse cx="40" cy="50.5" rx="11.2" ry="7.6" fill="url(#michiHocicoGrad)" />
          <path d="M37.5 46.5H42.5L40 49.5Z" fill="#e11d48" />
          {saltando ? (
            <path d="M35.5 51.5C37 55.5 43 55.5 44.5 51.5Z" fill="#f43f5e" stroke="#7c2d12" strokeWidth="1.6" />
          ) : (
            <path d="M34 51.5C36 54 38.8 54 40 51C41.2 54 44 54 46 51.5" stroke="#7c2d12" strokeWidth="2.1" strokeLinecap="round" />
          )}

          {/* Bigotes */}
          <path d="M13 44H22M12 48.5H21.5M58 44H67M58.5 48.5H68" stroke="#7c2d12" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <span style={stMascota.nombreTag}>Michi</span>
      </button>

      {!minimizado ? (
        <div style={stMascota.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascota.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#f97316" /> Asistente Michi
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={tocarMascota}
                  className="domi-btn-press"
                  style={stMascota.nextTipBtn}
                  title="Siguiente consejo"
                >
                  Tip {indiceTip + 1}/{totalTips} <ChevronRight size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => setMinimizado(true)}
                  style={stMascota.minBtn}
                  title="Ocultar globo"
                >
                  —
                </button>
              </div>
            </div>
            <p style={stMascota.bubbleText}>{mensajeMostrar}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={tocarMascota} className="domi-btn-press" style={stMascota.pillExpand}>
          💬 Toca a Michi para ver consejos ({totalTips})
        </button>
      )}
    </div>
  )
}

const stMascota = {
  wrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
    background: 'linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)',
    padding: '10px 12px',
    borderRadius: '20px',
    border: '1.5px solid #fed7aa',
    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.04)'
  },
  avatarBtn: {
    position: 'relative',
    width: '60px',
    height: '60px',
    borderRadius: '20px',
    border: '2px solid #f97316',
    background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, #ffedd5 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0,
    boxShadow: '0 8px 18px rgba(249, 115, 22, 0.24)'
  },
  miauBadge: {
    position: 'absolute',
    top: '-14px',
    left: '50%',
    transform: 'translateX(-50%)',
    backgroundColor: '#0f172a',
    color: '#fbbf24',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px',
    whiteSpace: 'nowrap',
    boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
    zIndex: 5
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-7px',
    backgroundColor: '#0f172a',
    color: '#fbbf24',
    fontSize: '8.5px',
    fontWeight: '900',
    padding: '1.5px 7px',
    borderRadius: '999px',
    letterSpacing: '0.4px',
    border: '1px solid #f97316'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '15px',
    padding: '9px 11px',
    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '10.5px',
    fontWeight: '800',
    color: '#ea580c',
    marginBottom: '3px'
  },
  bubbleText: {
    margin: 0,
    fontSize: '12px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.4'
  },
  nextTipBtn: {
    border: '1px solid #fed7aa',
    backgroundColor: '#fff7ed',
    color: '#ea580c',
    borderRadius: '7px',
    padding: '2px 6px',
    fontSize: '9.5px',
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
    width: '19px',
    height: '19px',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer',
    lineHeight: '1',
    padding: 0
  },
  pillExpand: {
    border: '1.5px dashed #fb923c',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    borderRadius: '14px',
    padding: '9px 12px',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    flex: 1,
    textAlign: 'left'
  }
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return Infinity
  }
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

export default function PanelCliente({ perfil, onAbrirEditarCasa, onCerrarSesion }) {
  const { estadoGps, coords: coordsGps, precision, errorDetalle, reintentarGps } = useGpsObligatorio({
    perfilId: perfil.id,
    activo: true
  })

  const [silenciado, setSilenciado] = useState(false)

  const latCasa = Number(perfil.latitud)
  const lngCasa = Number(perfil.longitud)
  const tieneCasaRegistrada = Number.isFinite(latCasa) && Number.isFinite(lngCasa) && (latCasa !== 0 || lngCasa !== 0)

  const latGpsVivo = Number.isFinite(coordsGps?.lat)
    ? coordsGps.lat
    : (perfil.lat_actual != null && Number.isFinite(Number(perfil.lat_actual)) ? Number(perfil.lat_actual) : latCasa)
  const lngGpsVivo = Number.isFinite(coordsGps?.lon)
    ? coordsGps.lon
    : (perfil.lng_actual != null && Number.isFinite(Number(perfil.lng_actual)) ? Number(perfil.lng_actual) : lngCasa)

  const distanciaDeCasaKm = tieneCasaRegistrada
    ? calcularDistanciaKm(latCasa, lngCasa, latGpsVivo, lngGpsVivo)
    : 0
  const estaEnOtroBarrio = tieneCasaRegistrada && distanciaDeCasaKm > 0.35
  const estaFueraDeCasaParaPedir = tieneCasaRegistrada && distanciaDeCasaKm > 0.12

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
  const [soloProductosFav, setSoloProductosFav] = useState(false)

  const [tiendaSel, setTiendaSel] = useState(null)
  const [productos, setProductos] = useState([])
  const [carrito, setCarrito] = useState({})

  const [metodoPago, setMetodoPago] = useState('efectivo_total')
  const [pagoConEfectivo, setPagoConEfectivo] = useState('')
  const [metodoPagoDomi, setMetodoPagoDomi] = useState('efectivo')
  const [ofertaInicialDomi, setOfertaInicialDomi] = useState(1000)

  const [modalChatPrecompra, setModalChatPrecompra] = useState(false)
  const [mensajesPrecompra, setMensajesPrecompra] = useState([])
  const [textoPrecompra, setTextoPrecompra] = useState('')
  const [enviandoPrecompra, setEnviandoPrecompra] = useState(false)
  const [subiendoFotoPrecompra, setSubiendoFotoPrecompra] = useState(false)
  const [pagoPropuestaSel, setPagoPropuestaSel] = useState({})
  const [billetePropuestaSel, setBilletePropuestaSel] = useState({})
  const [pagoDomiPropuestaSel, setPagoDomiPropuestaSel] = useState({})
  const [ofertaDomiPropuestaSel, setOfertaDomiPropuestaSel] = useState({})
  const [confirmandoPropuestaId, setConfirmandoPropuestaId] = useState(null)
  const finChatPrecompraRef = useRef(null)
  const prevPrecompraLenRef = useRef(null)

  const [pedidoActivo, setPedidoActivo] = useState(null)
  const [contraofertaInput, setContraofertaInput] = useState(1000)
  const [cambiandoModalidadDomi, setCambiandoModalidadDomi] = useState(false)
  const [pedidoPorCalificar, setPedidoPorCalificar] = useState(null)
  const [fotoEvidenciaCalificar, setFotoEvidenciaCalificar] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [respondiendoTarifa, setRespondiendoTarifa] = useState(false)
  const [toastAviso, setToastAviso] = useState(null)

  const [modalHistorial, setModalHistorial] = useState(false)
  const [historialPedidos, setHistorialPedidos] = useState([])
  const [pedidoHistorialSel, setPedidoHistorialSel] = useState(null)
  const [cargandoHistorial, setCargandoHistorial] = useState(false)

  const [modalCancelarPedido, setModalCancelarPedido] = useState(false)
  const [motivoCancelacion, setMotivoCancelacion] = useState(MOTIVOS_CANCELACION_CLIENTE[0])
  const [cancelandoPedido, setCancelandoPedido] = useState(false)

  const [modalResenas, setModalResenas] = useState(null)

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

  pedidoActivoRef.current = pedidoActivo
  tiendaSelRef.current = tiendaSel
  modalResenasRef.current = modalResenas
  modalCancelarRef.current = modalCancelarPedido
  modalHistorialRef.current = modalHistorial
  modalChatPrecompraRef.current = modalChatPrecompra

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  useEffect(() => {
    const manejarBotonAtrasCelular = () => {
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
    try {
      window.history.pushState({ panel: 'cliente', vista }, '')
    } catch (e) {}
  }

  const regresarConFlecha = () => {
    reproducirEfectoUI('tap', silenciado)
    if (window.history.state?.panel === 'cliente') {
      window.history.back()
    } else {
      setModalChatPrecompra(false)
      setModalCancelarPedido(false)
      setModalHistorial(false)
      setPedidoHistorialSel(null)
      setModalResenas(null)
      setTiendaSel(null)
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
      if (msgsFoto?.[0]?.imagen_url) {
        setFotoEvidenciaCalificar(msgsFoto[0].imagen_url)
      }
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => {
        if (tiendaSelRef.current?.id) {
          recargarProductosTienda(tiendaSelRef.current.id)
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos', filter: `cliente_id=eq.${perfil.id}` }, (payload) => {
        if (payload.new?.estado === 'entregado' && pedidoActivoRef.current) {
          const pedidoCerrado = pedidoActivoRef.current
          if (!silenciado) sonarPedidoEntregado()
          iniciarCalificacionObligatoria(pedidoCerrado)
          setPedidoActivo(null)
        } else if (payload.new?.estado === 'cancelado' && pedidoActivoRef.current) {
          if (!silenciado) sonarAlertaNueva()
          mostrarToast('❌ El pedido fue cancelado')
          setPedidoActivo(null)
        } else {
          cargarPedidoActivo(true)
        }
      })
      .subscribe()

    const intervalo = setInterval(() => {
      cargarPedidoActivo(true)
    }, 12000)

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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'mensajes_precompra', filter: `tienda_id=eq.${tId}` },
        () => cargarMensajesPrecompraTienda(tId)
      )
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
        if (ultimo && ultimo.emisor_rol === 'tendero') {
          if (!silenciado) sonarAlertaNueva()
          if (!modalChatPrecompraRef.current) {
            mostrarToast(`💬 ${tiendaSelRef.current?.nombre_tienda || 'La tienda'} te respondió`)
          }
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
      if (pedidoActivo.repartidor_id && !prevFirmaPedidoRef.current.startsWith(pedidoActivo.repartidor_id)) {
        if (!silenciado) sonarAlertaNueva()
        mostrarToast('🛵 ¡La tienda asignó domiciliario! Ya puedes ver Nequi y Daviplata.')
      } else if (pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente) {
        if (!silenciado) sonarAlertaNueva()
        mostrarToast(`🛵 El repartidor propone $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} por el envío`)
      } else if (pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor && pedidoActivo.ok_cliente) {
        if (!silenciado) sonarAlertaNueva()
        mostrarToast(`✅ ¡Tarifa acordada en $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}!`)
      } else if (pedidoActivo.pago_confirmado) {
        if (!silenciado) sonarAlertaNueva()
        mostrarToast('✅ La tienda confirmó tu transferencia')
      }
    }
    prevFirmaPedidoRef.current = firma
  }, [pedidoActivo, silenciado])

  function mostrarToast(texto) {
    setToastAviso(texto)
    setTimeout(() => setToastAviso(null), 4000)
  }

  const abrirHistorialChats = async () => {
    reproducirEfectoUI('tap', silenciado)
    empujarHistorialVista('historial')
    setModalHistorial(true)
    setPedidoHistorialSel(null)
    setCargandoHistorial(true)

    const { data } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(nombre_tienda), repartidor:repartidor_id(nombres, apellidos)`)
      .eq('cliente_id', perfil.id)
      .in('estado', ['entregado', 'cancelado'])
      .order('creado_en', { ascending: false })
      .limit(20)

    const lista = data || []
    setHistorialPedidos(lista)
    if (lista.length > 0) setPedidoHistorialSel(lista[0])
    setCargandoHistorial(false)
  }

  const bloqueoDir = verificarBloqueoDireccion(
    perfil.ultima_actualizacion_dir,
    perfil.creado_en
  )

  const manejarClickCambiarDireccion = () => {
    reproducirEfectoUI('tap', silenciado)
    if (pedidoActivo) {
      return alert('No puedes cambiar la dirección de tu casa mientras tienes un pedido activo.')
    }
    if (bloqueoDir.bloqueado) {
      return alert(
        `Por seguridad, solo puedes cambiar la dirección de tu casa 1 vez cada 30 días. Podrás modificarla nuevamente el ${bloqueoDir.fechaDisponible} (faltan ${bloqueoDir.diasRestantes} días).`
      )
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
      if (yaEsFav) next.delete(tiendaId)
      else next.add(tiendaId)
      return next
    })

    if (yaEsFav) {
      await supabase
        .from('tiendas_favoritas')
        .delete()
        .eq('usuario_id', perfil.id)
        .eq('tienda_id', tiendaId)
      mostrarToast('💔 Tienda quitada de favoritos')
    } else {
      await supabase
        .from('tiendas_favoritas')
        .insert([{ usuario_id: perfil.id, tienda_id: tiendaId }])
      mostrarToast('❤️ Tienda agregada a favoritos')
    }
  }

  const toggleProductoFavorito = async (e, prod) => {
    if (e) e.stopPropagation()
    const yaEsFav = productosFavIds.has(prod.id)
    reproducirEfectoUI(yaEsFav ? 'remove' : 'fav', silenciado)

    setProductosFavIds((prev) => {
      const next = new Set(prev)
      if (yaEsFav) next.delete(prod.id)
      else next.add(prod.id)
      return next
    })

    if (yaEsFav) {
      await supabase
        .from('productos_favoritos')
        .delete()
        .eq('usuario_id', perfil.id)
        .eq('producto_id', prod.id)
      mostrarToast('💔 Producto quitado de favoritos')
    } else {
      await supabase
        .from('productos_favoritos')
        .insert([{
          usuario_id: perfil.id,
          producto_id: prod.id,
          tienda_id: prod.tienda_id || tiendaSel.id
        }])
      mostrarToast('❤️ Producto guardado en favoritos')
    }
  }

  async function cargarTiendasCercanas(
    latExploracion = ubicacionExploracionRef.current.lat,
    lngExploracion = ubicacionExploracionRef.current.lng
  ) {
    const [{ data: tiendasData }, { data: resenasData }] = await Promise.all([
      supabase.from('tiendas').select('*').eq('tienda_abierta', true),
      supabase
        .from('resenas')
        .select('*, cliente:cliente_id(nombres), tienda:tienda_id(nombre_tienda), repartidor:repartidor_id(nombres, apellidos)')
        .order('creado_en', { ascending: false })
    ])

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
        .map((t) => {
          const rat = mapaTiendas[t.id]
          const promedioEstrellas = rat && rat.total > 0 ? rat.suma / rat.total : 0
          const distDesdeGps = calcularDistanciaKm(latExploracion, lngExploracion, t.latitud, t.longitud)
          const distDesdeCasa = tieneCasaRegistrada
            ? calcularDistanciaKm(latCasa, lngCasa, t.latitud, t.longitud)
            : distDesdeGps

          return {
            ...t,
            esNueva: esTiendaNueva24h(t.creada_en),
            promedioEstrellas,
            totalResenas: rat?.total || 0,
            distancia: distDesdeGps,
            distanciaDesdeCasa: distDesdeCasa,
            habilitadaParaPedir: distDesdeCasa <= 2.0
          }
        })
        .filter((t) => t.distancia <= 2.0)
        .sort((a, b) => {
          if (a.esNueva && !b.esNueva) return -1
          if (!a.esNueva && b.esNueva) return 1
          if (b.promedioEstrellas !== a.promedioEstrellas) {
            return b.promedioEstrellas - a.promedioEstrellas
          }
          if (b.totalResenas !== a.totalResenas) {
            return b.totalResenas - a.totalResenas
          }
          return a.distancia - b.distancia
        })
      setTiendas(cercanas)
    }
  }

  async function cargarPedidoActivo(esPolling = false) {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(id, nombre_tienda, nequi, titular_nequi, daviplata, titular_daviplata, direccion_texto, latitud, longitud), repartidor:repartidor_id(id, nombres, apellidos, foto_fachada_url, nequi, daviplata)`)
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
        if (!silenciado) sonarPedidoEntregado()
        iniciarCalificacionObligatoria(pedidoActivoRef.current)
      } else if (recienCerrado?.estado === 'cancelado') {
        if (!silenciado) sonarAlertaNueva()
        mostrarToast('❌ Tu pedido fue cancelado')
      }
    }

    setPedidoActivo(data || null)
    if (data && !esPolling) {
      setContraofertaInput(Math.max(1000, Number(data.costo_domicilio || 1000)))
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
    setTiendaSel(tienda)
    setCarrito({})
    setPagoConEfectivo('')
    setMetodoPagoDomi('efectivo')
    setOfertaInicialDomi(1000)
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
  const ofertaDomiActual = Math.min(15000, Math.max(1000, Number(ofertaInicialDomi) || 1000))
  const totalEstimado = totalProductos + ofertaDomiActual

  const distanciaTiendaDesdeCasa = tiendaSel && tieneCasaRegistrada
    ? calcularDistanciaKm(latCasa, lngCasa, tiendaSel.latitud, tiendaSel.longitud)
    : Infinity
  const tiendaPerteneceAlBarrioDelCliente = distanciaTiendaDesdeCasa <= 2.0
  const motivoBloqueoPedido = !tieneCasaRegistrada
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

  const crearPedidoDirectoATienda = async ({
    itemsLista,
    subTotal,
    metodoProductos,
    billeteEfectivo,
    metodoDomicilio,
    ofertaDomi,
    mensajePropuestaId = null
  }) => {
    if (motivoBloqueoPedido) {
      return alert(motivoBloqueoPedido)
    }

    const ofertaLimpia = Math.min(15000, Math.max(1000, Number(ofertaDomi) || 1000))
    const totalEst = subTotal + ofertaLimpia
    const montoBillete = Number(billeteEfectivo)

    if (metodoProductos === 'efectivo_total' && billeteEfectivo !== '' && montoBillete > 0 && montoBillete < totalEst) {
      return alert(
        `El billete con el que vas a pagar ($${montoBillete.toLocaleString('es-CO')}) es menor al total estimado ($${totalEst.toLocaleString('es-CO')}).`
      )
    }

    const metodoPagoGuardar =
      metodoProductos === 'efectivo_total'
        ? (billeteEfectivo !== '' && montoBillete > 0 ? `efectivo_total:${montoBillete}` : 'efectivo_total:exacto')
        : metodoProductos

    const esEfectivoProd = metodoProductos === 'efectivo_total'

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
          costo_domicilio: ofertaLimpia,
          metodo_pago: metodoPagoGuardar,
          metodo_pago_domicilio: metodoDomicilio,
          domicilio_pagado_a_tienda: false,
          pago_confirmado: esEfectivoProd,
          ok_cliente: true,
          ok_repartidor: false,
          ok_tienda: false,
          direccion_entrega: perfil.direccion_texto,
          latitud_entrega: latCasa,
          longitud_entrega: lngCasa,
          estado: 'buscando_repartidor'
        }])
        .select('id')
        .single()

      if (error) throw error

      if (mensajePropuestaId) {
        await supabase.from('mensajes_precompra').insert([{
          tienda_id: tiendaSel.id,
          cliente_id: perfil.id,
          emisor_id: perfil.id,
          emisor_rol: 'cliente',
          texto: `✅ Orden enviada a la tienda (Preferencia envío: ${formatearMetodoDomi(metodoDomicilio)} • Oferta base: $${ofertaLimpia.toLocaleString('es-CO')}).`
        }])
        setModalChatPrecompra(false)
      }

      if (pedidoCreado?.id) {
        const descProd = esEfectivoProd
          ? (billeteEfectivo !== '' && montoBillete > 0
              ? `Efectivo (paga con $${montoBillete.toLocaleString('es-CO')})`
              : 'Efectivo (monto exacto)')
          : (metodoProductos === 'daviplata' ? 'Daviplata' : 'Nequi')

        await registrarEventoChat({
          pedidoId: pedidoCreado.id,
          perfil,
          texto: `🛒 Nueva orden en ${tiendaSel.nombre_tienda}. Pago productos: ${descProd} • Preferencia pago domicilio: ${formatearMetodoDomi(metodoDomicilio)} (Oferta base: $${ofertaLimpia.toLocaleString('es-CO')}). Esperando que la tienda asigne domiciliario.`
        })
      }

      setTiendaSel(null)
      setCarrito({})
      setPagoConEfectivo('')
      if (!silenciado) sonarAlertaNueva()
      mostrarToast('✅ Orden enviada. Cuando la tienda asigne domiciliario verás Nequi y Daviplata.')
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
      ofertaDomi: ofertaDomiActual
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
      ofertaDomi: ofertaDomiPropuestaSel[mensajePropuesta.id] || 1000,
      mensajePropuestaId: mensajePropuesta.id
    })
  }

  const alternarDomicilioPagadoATienda = async (pagarATienda) => {
    if (!pedidoActivo || cambiandoModalidadDomi) return
    reproducirEfectoUI('tap', silenciado)
    setCambiandoModalidadDomi(true)

    const valorDomi = Number(pedidoActivo.costo_domicilio || 0)
    const totalUnificado = Number(pedidoActivo.total_productos || 0) + valorDomi
    const medioDigital = pedidoActivo.metodo_pago === 'daviplata' ? 'Daviplata' : 'Nequi'

    setPedidoActivo((prev) => ({
      ...prev,
      domicilio_pagado_a_tienda: pagarATienda
    }))

    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ domicilio_pagado_a_tienda: pagarATienda })
        .eq('id', pedidoActivo.id)

      if (error) throw error

      await registrarEventoChat({
        pedidoId: pedidoActivo.id,
        perfil,
        texto: pagarATienda
          ? `🏪➡️🛵 El cliente eligió transferir TODO junto ($${totalUnificado.toLocaleString('es-CO')}: productos + $${valorDomi.toLocaleString('es-CO')} del envío) por ${medioDigital} a la tienda, para que la tienda le entregue los $${valorDomi.toLocaleString('es-CO')} en efectivo al domiciliario.`
          : `🔄 El cliente eligió pagar por separado: $${Number(pedidoActivo.total_productos).toLocaleString('es-CO')} a la tienda y $${valorDomi.toLocaleString('es-CO')} directo al domiciliario (${formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}).`
      })

      mostrarToast(
        pagarATienda
          ? `✅ Pagas $${totalUnificado.toLocaleString('es-CO')} directo a la tienda`
          : '✅ Pagas productos a la tienda y envío aparte al domiciliario'
      )
    } catch (err) {
      alert('No se pudo actualizar la opción de pago del domicilio: ' + err.message)
      cargarPedidoActivo(true)
    } finally {
      setCambiandoModalidadDomi(false)
    }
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

      const { error } = await supabase
        .from('pedidos')
        .update({ estado: 'cancelado' })
        .eq('id', pedidoActivo.id)

      if (error) throw error

      reproducirEfectoUI('remove', silenciado)
      setModalCancelarPedido(false)
      setPedidoActivo(null)
      mostrarToast('❌ Pedido cancelado')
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
    const valorAcordado = Number(pedidoActivo.costo_domicilio || 1000)

    setPedidoActivo((prev) => ({
      ...prev,
      ok_cliente: true,
      estado: 'aceptado'
    }))

    await supabase
      .from('pedidos')
      .update({
        ok_cliente: true,
        estado: 'aceptado'
      })
      .eq('id', pedidoActivo.id)

    await registrarEventoChat({
      pedidoId: pedidoActivo.id,
      perfil,
      texto: `🤝 ¡Trato cerrado! El vecino ${perfil.nombres} aceptó $${valorAcordado.toLocaleString('es-CO')} por el domicilio.`
    })

    mostrarToast(`✅ Aceptaste $${valorAcordado.toLocaleString('es-CO')} de domicilio`)
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const enviarContraofertaDomi = async (valorPropuesto = null) => {
    if (!pedidoActivo || respondiendoTarifa) return
    reproducirEfectoUI('add', silenciado)
    const nuevoValor = Math.min(15000, Math.max(1000, Number(valorPropuesto ?? contraofertaInput) || 1000))
    setRespondiendoTarifa(true)

    setPedidoActivo((prev) => ({
      ...prev,
      costo_domicilio: nuevoValor,
      ok_cliente: true,
      ok_repartidor: false,
      domicilio_pagado_a_tienda: false,
      estado: 'negociando_domicilio'
    }))

    await supabase
      .from('pedidos')
      .update({
        costo_domicilio: nuevoValor,
        ok_cliente: true,
        ok_repartidor: false,
        domicilio_pagado_a_tienda: false,
        estado: 'negociando_domicilio'
      })
      .eq('id', pedidoActivo.id)

    await registrarEventoChat({
      pedidoId: pedidoActivo.id,
      perfil,
      texto: `💬 El vecino ${perfil.nombres} propuso $${nuevoValor.toLocaleString('es-CO')} por el domicilio.`
    })

    mostrarToast(`💸 Propuesta de $${nuevoValor.toLocaleString('es-CO')} enviada al repartidor`)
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
      repartidor_id: null,
      repartidor: null,
      costo_domicilio: 1000,
      ok_repartidor: false,
      ok_cliente: true,
      domicilio_pagado_a_tienda: false,
      estado: 'buscando_repartidor',
      estado_repartidor_tienda: 'sin_postular'
    }))

    await supabase
      .from('pedidos')
      .update({
        repartidor_id: null,
        costo_domicilio: 1000,
        ok_repartidor: false,
        ok_cliente: true,
        domicilio_pagado_a_tienda: false,
        estado: 'buscando_repartidor',
        estado_repartidor_tienda: 'sin_postular'
      })
      .eq('id', idPed)

    await registrarEventoChat({
      pedidoId: idPed,
      perfil,
      texto: `⚠️ El vecino ${perfil.nombres} no acordó el envío con ${nombreRep}. La tienda buscará otro domiciliario.`
    })

    mostrarToast('🔄 Repartidor liberado, la tienda buscará otro disponible...')
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const guardarResenaCliente = async (pedidoObj, camposActualizar) => {
    const { data: existente, error: errBusca } = await supabase
      .from('resenas')
      .select('id')
      .eq('pedido_id', pedidoObj.id)
      .maybeSingle()

    if (errBusca) throw errBusca

    if (existente) {
      const { error: errUpd } = await supabase
        .from('resenas')
        .update(camposActualizar)
        .eq('id', existente.id)

      if (errUpd) throw errUpd
    } else {
      const { error: errIns } = await supabase
        .from('resenas')
        .insert([{
          pedido_id: pedidoObj.id,
          cliente_id: perfil.id,
          tienda_id: pedidoObj.tienda_id,
          repartidor_id: pedidoObj.repartidor_id || null,
          ...camposActualizar
        }])

      if (errIns) {
        if (errIns.code === '23505' || errIns.message?.includes('duplicate') || errIns.status === 409) {
          const { error: errRetry } = await supabase
            .from('resenas')
            .update(camposActualizar)
            .eq('pedido_id', pedidoObj.id)
          if (errRetry) throw errRetry
        } else {
          throw errIns
        }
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
    setErrorResena('')
    setEnviandoResena(true)

    try {
      const payloadPaso1 = { estrellas_repartidor: estrellasRep }
      if (comentarioResena.trim()) payloadPaso1.comentario = comentarioResena.trim()

      await guardarResenaCliente(pedidoPorCalificar, payloadPaso1)
      reproducirEfectoUI('fav', silenciado)
      setPasoCalificacion('tienda')
    } catch (err) {
      setErrorResena('Error al guardar calificación del domicilio: ' + (err.message || 'Intenta de nuevo'))
    } finally {
      setEnviandoResena(false)
    }
  }

  const finalizarCalificacionTienda = async (e) => {
    e.preventDefault()
    if (!pedidoPorCalificar || enviandoResena) return
    if (!estrellasTienda || estrellasTienda < 1) {
      setErrorResena('Debes elegir de 1 a 5 estrellas para la tienda.')
      return
    }
    setErrorResena('')
    setEnviandoResena(true)

    try {
      const payloadPaso2 = { estrellas_tienda: estrellasTienda }
      if (pedidoPorCalificar.repartidor_id && estrellasRep > 0) {
        payloadPaso2.estrellas_repartidor = estrellasRep
      }
      if (comentarioResena.trim()) payloadPaso2.comentario = comentarioResena.trim()

      await guardarResenaCliente(pedidoPorCalificar, payloadPaso2)

      reproducirEfectoUI('fav', silenciado)
      setPedidoPorCalificar(null)
      setFotoEvidenciaCalificar(null)
      setComentarioResena('')
      mostrarToast('⭐ ¡Gracias por calificar tu domicilio y la tienda!')
      cargarTiendasCercanas(ubicacionExploracionRef.current.lat, ubicacionExploracionRef.current.lng)
    } catch (err) {
      setErrorResena('Error al guardar reseña: ' + (err.message || 'Intenta de nuevo'))
    } finally {
      setEnviandoResena(false)
    }
  }

  const misResenasComoCliente = todasResenas.filter((r) => r.cliente_id === perfil.id && r.estrellas_cliente)
  const promedioCliente = misResenasComoCliente.length > 0
    ? (misResenasComoCliente.reduce((acc, r) => acc + Number(r.estrellas_cliente), 0) / misResenasComoCliente.length).toFixed(1)
    : null

  const tiendasVisibles = soloTiendasFav
    ? tiendas.filter((t) => tiendasFavIds.has(t.id))
    : tiendas

  const categoriasDisponibles = ['Todas', ...new Set(productos.map((p) => p.categoria || 'General'))]
  const productosFiltrados = productos
    .filter((p) => {
      const catActual = p.categoria || 'General'
      const coincideCat = categoriaFiltro === 'Todas' || catActual === categoriaFiltro
      const coincideTexto = p.nombre.toLowerCase().includes(busquedaProd.toLowerCase().trim())
      const coincideFav = !soloProductosFav || productosFavIds.has(p.id)
      return coincideCat && coincideTexto && coincideFav
    })
    .sort((a, b) => {
      const aFav = productosFavIds.has(a.id) ? 1 : 0
      const bFav = productosFavIds.has(b.id) ? 1 : 0
      return bFav - aFav
    })

  const cuentasDesbloqueadas = Boolean(pedidoActivo && pedidoActivo.repartidor_id)

  const acuerdoListo = Boolean(
    pedidoActivo &&
    pedidoActivo.ok_tienda &&
    pedidoActivo.ok_repartidor &&
    pedidoActivo.ok_cliente
  )

  const esperandoPropuestaRepartidor = Boolean(
    pedidoActivo &&
    pedidoActivo.repartidor_id &&
    !pedidoActivo.ok_repartidor
  )

  const repartidorPropusoTarifa = Boolean(
    pedidoActivo &&
    pedidoActivo.repartidor_id &&
    pedidoActivo.ok_repartidor &&
    !pedidoActivo.ok_cliente
  )

  const puedeCancelarCliente = Boolean(
    pedidoActivo &&
    pedidoActivo.estado !== 'en_camino' &&
    pedidoActivo.estado !== 'entregado'
  )

  const esDigitalActivo = Boolean(
    pedidoActivo && (pedidoActivo.metodo_pago === 'nequi' || pedidoActivo.metodo_pago === 'daviplata')
  )
  const esperandoValidacionPagoTienda = Boolean(
    cuentasDesbloqueadas && esDigitalActivo && !pedidoActivo.pago_confirmado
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
          <Zap size={15} color="#fbbf24" /> {toastAviso}
        </div>
      )}

      {/* MODAL BLOQUEANTE OBLIGATORIO AL ENTREGAR PEDIDO */}
      {pedidoPorCalificar && (
        <div style={st.modalOverlay}>
          {pasoCalificacion === 'domicilio' && pedidoPorCalificar.repartidor_id ? (
            <form onSubmit={avanzarCalificacionDomicilio} className="domi-card-anim" style={st.resenaModalBox}>
              <span style={st.obligatorioTag}>⚠️ OBLIGATORIO • PASO 1 DE 2 (DOMICILIO)</span>
              <h3 style={{ margin: '8px 0 4px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
                Califica el domicilio ({pedidoPorCalificar.repartidor?.nombres || 'Repartidor'})
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
                Elige estrellas obligatorias para continuar (el comentario es opcional).
              </p>

              {fotoEvidenciaCalificar && (
                <div style={{ marginBottom: '10px', backgroundColor: '#ffffff', padding: '8px', borderRadius: '12px', border: '1px solid #fde68a', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: '#92400e', marginBottom: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    <Camera size={12} /> Evidencia fotográfica de entrega:
                  </div>
                  <img src={fotoEvidenciaCalificar} alt="Evidencia de entrega" style={{ width: '100%', maxHeight: '130px', objectFit: 'cover', borderRadius: '9px' }} />
                </div>
              )}

              <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="domi-btn-press"
                    onClick={() => { reproducirEfectoUI('fav', silenciado); setEstrellasRep(n); setErrorResena('') }}
                    style={estrellasRep === n ? st.starBtnSelected : estrellasRep >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Comentario opcional del domicilio..."
                value={comentarioResena}
                onChange={(e) => setComentarioResena(e.target.value)}
                style={st.input}
              />

              {errorResena && <div style={st.errorResenaBox}>{errorResena}</div>}

              <button type="submit" disabled={enviandoResena} className="domi-btn-press" style={{ ...st.btnPedir, width: '100%', marginTop: '12px' }}>
                {enviandoResena ? 'Guardando...' : 'Siguiente: Calificar Tienda →'}
              </button>
            </form>
          ) : (
            <form onSubmit={finalizarCalificacionTienda} className="domi-card-anim" style={st.resenaModalBox}>
              <span style={st.obligatorioTag}>
                {pedidoPorCalificar.repartidor_id
                  ? '⚠️ OBLIGATORIO • PASO 2 DE 2 (TIENDA)'
                  : '⚠️ OBLIGATORIO • CALIFICAR TIENDA'}
              </span>
              <h3 style={{ margin: '8px 0 4px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
                Califica a {pedidoPorCalificar.tienda?.nombre_tienda || 'la tienda'}
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
                Elige estrellas obligatorias para finalizar (el comentario es opcional).
              </p>

              <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="domi-btn-press"
                    onClick={() => { reproducirEfectoUI('fav', silenciado); setEstrellasTienda(n); setErrorResena('') }}
                    style={estrellasTienda === n ? st.starBtnSelected : estrellasTienda >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Comentario opcional (Ej: Llegó súper rápido y completo)"
                value={comentarioResena}
                onChange={(e) => setComentarioResena(e.target.value)}
                style={st.input}
              />

              {errorResena && <div style={st.errorResenaBox}>{errorResena}</div>}

              <button type="submit" disabled={enviandoResena} className="domi-btn-press" style={{ ...st.btnPedir, width: '100%', marginTop: '12px' }}>
                {enviandoResena ? 'Guardando...' : 'Completar Calificación'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* MODAL CHAT PRE-COMPRA CON LA TIENDA */}
      {modalChatPrecompra && tiendaSel && (
        <div style={st.modalOverlay}>
          <div className="domi-card-anim" style={{ ...st.modalBox, maxWidth: '440px', padding: '14px', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '8px' }}>
              <div>
                <span style={st.badge}>CONSULTA DIRECTA</span>
                <h3 style={{ margin: '4px 0 0', fontSize: '15.5px', fontWeight: '800', color: '#0f172a' }}>
                  Chat con {tiendaSel.nombre_tienda}
                </h3>
              </div>
              <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={16} /></button>
            </div>

            <div style={{ fontSize: '11.5px', color: '#7c2d12', backgroundColor: '#fff7ed', padding: '7px 10px', borderRadius: '10px', border: '1px solid #fed7aa', marginBottom: '8px' }}>
              💬 Pregunta por productos que no veas en el catálogo. Cuando envíes tu orden y la tienda asigne domiciliario, verás las cuentas para transferir.
            </div>

            <div style={st.precompraList}>
              {mensajesPrecompra.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12.5px', margin: 'auto 0', padding: '24px 10px' }}>
                  Escribe tu consulta abajo (Ej: "¿Tienes cilantro fresco o cable tipo C?")
                </p>
              ) : (
                mensajesPrecompra.map((m) => {
                  const esMio = m.emisor_rol === 'cliente'
                  const prop = m.propuesta_pedido
                  const metodoProp = pagoPropuestaSel[m.id] || 'efectivo_total'
                  const billeteProp = billetePropuestaSel[m.id] || ''
                  const metodoDomiProp = pagoDomiPropuestaSel[m.id] || 'efectivo'
                  const ofertaDomiProp = Math.min(15000, Math.max(1000, Number(ofertaDomiPropuestaSel[m.id] ?? 1000)))
                  const subTotalProp = prop ? Number(prop.precio || 0) * Math.max(1, Number(prop.cantidad || 1)) : 0
                  const totalEstProp = subTotalProp + ofertaDomiProp

                  return (
                    <div key={m.id} style={esMio ? st.preBubbleMine : st.preBubbleStore}>
                      {m.imagen_url && (
                        <img
                          src={m.imagen_url}
                          alt="Adjunto"
                          style={{ width: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '10px', marginBottom: '5px' }}
                        />
                      )}
                      {m.texto && <div style={{ fontSize: '13px', lineHeight: '1.35' }}>{m.texto}</div>}

                      {prop && (
                        <div style={st.propuestaClienteCard}>
                          <div style={{ fontSize: '11px', fontWeight: '900', color: '#15803d', textTransform: 'uppercase' }}>
                            🛍️ Producto listo para ordenar
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a', marginTop: '3px' }}>
                            {prop.cantidad}x {prop.nombre}
                          </div>
                          <div style={{ fontSize: '13px', fontWeight: '800', color: '#ea580c', marginTop: '2px' }}>
                            Productos: ${subTotalProp.toLocaleString('es-CO')}
                          </div>

                          <div style={{ marginTop: '8px' }}>
                            <div style={{ fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                              1. Pago de productos (a la tienda):
                            </div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                type="button"
                                onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'efectivo_total' })}
                                style={metodoProp === 'efectivo_total' ? st.miniPayOn : st.miniPayOff}
                              >
                                💵 Efectivo
                              </button>
                              <button
                                type="button"
                                onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'nequi' })}
                                style={metodoProp === 'nequi' ? st.miniPayOn : st.miniPayOff}
                              >
                                📱 Nequi
                              </button>
                              <button
                                type="button"
                                onClick={() => setPagoPropuestaSel({ ...pagoPropuestaSel, [m.id]: 'daviplata' })}
                                style={metodoProp === 'daviplata' ? st.miniPayOn : st.miniPayOff}
                              >
                                🔴 Daviplata
                              </button>
                            </div>
                          </div>

                          {metodoProp === 'efectivo_total' && (
                            <div style={{ marginTop: '6px' }}>
                              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => setBilletePropuestaSel({ ...billetePropuestaSel, [m.id]: '' })}
                                  style={billeteProp === '' ? st.domiPillOn : st.domiPillOff}
                                >
                                  Exacto
                                </button>
                                {[10000, 20000, 50000, 100000]
                                  .filter((b) => b >= totalEstProp)
                                  .map((b) => (
                                    <button
                                      key={b}
                                      type="button"
                                      onClick={() => setBilletePropuestaSel({ ...billetePropuestaSel, [m.id]: String(b) })}
                                      style={Number(billeteProp) === b ? st.domiPillOn : st.domiPillOff}
                                    >
                                      ${b.toLocaleString('es-CO')}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          )}

                          <div style={{ marginTop: '8px', paddingTop: '7px', borderTop: '1px dashed #fed7aa' }}>
                            <div style={{ fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                              2. Preferencia de pago del domicilio:
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', marginBottom: '6px' }}>
                              {METODOS_DOMICILIO.map((md) => (
                                <button
                                  key={md.id}
                                  type="button"
                                  onClick={() => setPagoDomiPropuestaSel({ ...pagoDomiPropuestaSel, [m.id]: md.id })}
                                  style={metodoDomiProp === md.id ? st.miniPayOn : st.miniPayOff}
                                >
                                  {md.label}
                                </button>
                              ))}
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                              {[1000, 1500, 2000, 3000].map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => setOfertaDomiPropuestaSel({ ...ofertaDomiPropuestaSel, [m.id]: val })}
                                  style={ofertaDomiProp === val ? st.domiPillOn : st.domiPillOff}
                                >
                                  Envío ${val.toLocaleString('es-CO')}
                                </button>
                              ))}
                            </div>
                          </div>

                          {motivoBloqueoPedido ? (
                            <div style={{ ...st.btnPedirBloqueado, marginTop: '8px', padding: '9px', fontSize: '11.5px' }}>
                              <Lock size={13} /> Solo disponible en tu barrio / casa
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => confirmarPedidoDesdePropuestaChat(m)}
                              disabled={confirmandoPropuestaId === m.id}
                              style={{ ...st.btnPedir, width: '100%', padding: '10px', fontSize: '12.5px', marginTop: '8px' }}
                            >
                              <ShoppingBag size={14} />{' '}
                              {confirmandoPropuestaId === m.id
                                ? 'Creando orden...'
                                : `Crear orden en tienda ($${totalEstProp.toLocaleString('es-CO')})`}
                            </button>
                          )}
                        </div>
                      )}

                      <div style={{ fontSize: '9.5px', opacity: 0.72, marginTop: '3px', textAlign: 'right' }}>
                        {new Date(m.creado_en).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={finChatPrecompraRef} />
            </div>

            <form onSubmit={enviarMensajePrecompra} style={st.precompraForm}>
              <label style={st.btnPreAttach} title="Enviar foto">
                <Camera size={16} color="#ea580c" />
                <input type="file" accept="image/*" onChange={subirFotoPrecompra} disabled={subiendoFotoPrecompra} style={{ display: 'none' }} />
              </label>
              <input
                type="text"
                placeholder="Escribe tu pregunta a la tienda..."
                value={textoPrecompra}
                onChange={(e) => setTextoPrecompra(e.target.value)}
                style={{ ...st.input, marginTop: 0, flex: 1, padding: '9px 11px' }}
              />
              <button type="submit" disabled={enviandoPrecompra || !textoPrecompra.trim()} style={st.btnPreSend}>
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="domi-card-anim" style={st.card}>
        {/* CABECERA LIGERA ESTILO APP DE DOMICILIOS */}
        <div style={st.heroHeader}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={st.heroEyebrow}>Entregar en</span>
                <button
                  type="button"
                  onClick={abrirMisResenasCliente}
                  className="domi-btn-press"
                  style={st.heroStarBtn}
                  title="Ver las reseñas que tiendas y repartidores han dejado sobre ti"
                >
                  <Star size={11} fill="#f59e0b" color="#f59e0b" /> {promedioCliente || 'Nuevo'} ({misResenasComoCliente.length})
                </button>
              </div>

              <div style={st.addressRow}>
                <MapPin size={15} color="#f97316" style={{ flexShrink: 0 }} />
                <span style={st.addressText}>{perfil.direccion_texto}</span>
                {onAbrirEditarCasa && (
                  <button
                    type="button"
                    onClick={manejarClickCambiarDireccion}
                    style={bloqueoDir.bloqueado ? st.heroDirLocked : st.heroDirEdit}
                  >
                    {bloqueoDir.bloqueado ? (
                      <>
                        <Lock size={10} /> {bloqueoDir.diasRestantes}d
                      </>
                    ) : bloqueoDir.enPeriodoGracia ? (
                      <>
                        <Edit3 size={10} /> Corregir
                      </>
                    ) : (
                      <>
                        <Edit3 size={10} /> Cambiar
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setSilenciado((s) => !s)}
                className="domi-btn-press"
                style={st.heroIconBtn}
                title={silenciado ? 'Activar efectos de sonido' : 'Silenciar efectos'}
              >
                {silenciado ? <VolumeX size={15} color="#94a3b8" /> : <Volume2 size={15} color="#f97316" />}
              </button>
              <button type="button" onClick={abrirHistorialChats} className="domi-btn-press" style={st.heroHistBtn} title="Historial de pedidos">
                <History size={15} />
              </button>
              <button onClick={onCerrarSesion} className="domi-btn-press" style={st.heroSalirBtn}>
                Salir
              </button>
            </div>
          </div>

          <div style={st.greetingLine}>
            Hola, <strong>{perfil.nombres}</strong> 👋 ¿Qué se te antoja hoy en tu barrio?
          </div>
        </div>

        <div style={{ padding: '16px 18px 20px' }}>
          {mostrarAvisoGpsSoloError && (
            <AvisoGpsObligatorio
              estadoGps={estadoGps}
              precision={precision}
              errorDetalle={errorDetalle}
              onReintentar={reintentarGps}
              rolTexto="cliente / vecino"
            />
          )}

          {!pedidoActivo && estaEnOtroBarrio && (
            <div style={st.bannerOtroBarrio}>
              <MapPin size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <div>
                <strong>Estás explorando otro barrio ({distanciaDeCasaKm.toFixed(1)} km de tu casa).</strong> Puedes ver las tiendas abiertas de esta zona, pero <strong>no puedes realizar pedidos</strong> porque tu casa registrada pertenece a otro sector.
              </div>
            </div>
          )}

          <MascotaVecina estadoContexto={contextoMascota} nombreUsuario={perfil.nombres} silenciado={silenciado} />

          {/* MODAL HISTORIAL DE CHATS Y EVIDENCIAS DE ENTREGA */}
          {modalHistorial && (
            <div style={st.modalOverlay}>
              <div className="domi-card-anim" style={{ ...st.modalBox, maxWidth: '450px', maxHeight: '88vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={st.badge}>HISTORIAL • CHATS Y FOTOS</span>
                    <h3 style={{ margin: '5px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      Mis pedidos anteriores
                    </h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={16} /></button>
                </div>

                {cargandoHistorial ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>Cargando historial...</p>
                ) : historialPedidos.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
                    Aún no tienes pedidos finalizados o cancelados.
                  </p>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '8px' }}>
                      {historialPedidos.map((h) => {
                        const sel = pedidoHistorialSel?.id === h.id
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => { reproducirEfectoUI('tap', silenciado); setPedidoHistorialSel(h) }}
                            style={sel ? st.histChipOn : st.histChipOff}
                          >
                            <div style={{ fontWeight: '800', fontSize: '11.5px' }}>
                              {h.tienda?.nombre_tienda || 'Tienda'}
                            </div>
                            <div style={{ fontSize: '10px', opacity: 0.85 }}>
                              {new Date(h.creado_en).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })} • {h.estado === 'entregado' ? '✅' : '❌'}
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {pedidoHistorialSel && (
                      <div style={{ marginTop: '8px' }}>
                        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '10px', fontSize: '12px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', color: '#0f172a' }}>
                            <span>🏪 {pedidoHistorialSel.tienda?.nombre_tienda}</span>
                            <span style={{ color: pedidoHistorialSel.estado === 'entregado' ? '#16a34a' : '#dc2626' }}>
                              {pedidoHistorialSel.estado.toUpperCase()}
                            </span>
                          </div>
                          <div style={{ color: '#475569', marginTop: '3px' }}>
                            🛵 Repartidor: <strong>{pedidoHistorialSel.repartidor ? `${pedidoHistorialSel.repartidor.nombres} ${pedidoHistorialSel.repartidor.apellidos}` : 'Sin asignar'}</strong>
                          </div>
                          <div style={{ color: '#ea580c', fontWeight: '800', marginTop: '3px' }}>
                            Total: ${(Number(pedidoHistorialSel.total_productos || 0) + Number(pedidoHistorialSel.costo_domicilio || 0)).toLocaleString('es-CO')}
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

          {/* MODAL CANCELAR PEDIDO (CLIENTE) */}
          {modalCancelarPedido && pedidoActivo && (
            <div style={st.modalOverlay}>
              <form onSubmit={cancelarPedidoCliente} className="domi-card-anim" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={{ ...st.badge, backgroundColor: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}>CANCELAR PEDIDO</span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      ¿Seguro deseas cancelar el pedido?
                    </h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={16} /></button>
                </div>

                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 10px' }}>
                  Selecciona el motivo para avisarle a la tienda y al repartidor:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                  {MOTIVOS_CANCELACION_CLIENTE.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMotivoCancelacion(m)}
                      style={motivoCancelacion === m ? st.motivoBtnOn : st.motivoBtnOff}
                    >
                      {motivoCancelacion === m ? '● ' : '○ '} {m}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={regresarConFlecha} style={st.btnOmitir}>Volver</button>
                  <button type="submit" disabled={cancelandoPedido} style={st.btnConfirmCancel}>
                    <XCircle size={15} /> {cancelandoPedido ? 'Cancelando...' : 'Sí, cancelar pedido'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL PARA LEER RESEÑAS 360° */}
          {modalResenas && (
            <div style={st.modalOverlay}>
              <div className="domi-card-anim" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={st.badge}>
                      {modalResenas.tipo === 'tienda'
                        ? 'RESEÑAS DE LA TIENDA'
                        : modalResenas.tipo === 'repartidor'
                          ? 'RESEÑAS DEL REPARTIDOR'
                          : 'TUS RESEÑAS COMO VECINO'}
                    </span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>{modalResenas.titulo}</h3>
                  </div>
                  <button onClick={regresarConFlecha} style={st.btnCloseModal}><X size={16} /></button>
                </div>

                <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {modalResenas.lista.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
                      Aún no tiene reseñas escritas.
                    </p>
                  ) : (
                    modalResenas.lista.map((r) => {
                      const est =
                        modalResenas.tipo === 'tienda'
                          ? r.estrellas_tienda
                          : modalResenas.tipo === 'repartidor'
                            ? r.estrellas_repartidor
                            : r.estrellas_cliente
                      const textoComentario =
                        modalResenas.tipo === 'cliente'
                          ? r.comentario_cliente
                          : modalResenas.tipo === 'tienda'
                            ? [r.comentario, r.comentario_tienda_rep ? `(Repartidor: ${r.comentario_tienda_rep})` : '']
                                .filter(Boolean)
                                .join(' • ')
                            : r.comentario
                      const nombreAutor =
                        modalResenas.tipo === 'cliente'
                          ? `${r.tienda?.nombre_tienda || 'Tienda'}${r.repartidor ? ` / ${r.repartidor.nombres}` : ''}`
                          : r.cliente?.nombres || 'Vecino'

                      return (
                        <div key={r.id} style={st.reviewItem}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '13px', color: '#0f172a' }}>{nombreAutor}</strong>
                            <span style={{ fontSize: '12px' }}>{'⭐'.repeat(Number(est || 5))}</span>
                          </div>
                          <small style={{ color: '#94a3b8', fontSize: '11px' }}>
                            {new Date(r.creado_en).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </small>
                          {textoComentario ? (
                            <p style={{ margin: '5px 0 0', fontSize: '13px', color: '#334155' }}>"{textoComentario}"</p>
                          ) : (
                            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>Calificación sin comentario.</p>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SEGUIMIENTO DE PEDIDO ACTIVO EN LA TIENDA */}
          {!pedidoPorCalificar && pedidoActivo ? (
            <div className="domi-card-anim" style={st.pedidoBox}>
              <div style={st.estadoBanner}>
                <div style={st.estadoIconWrap}>
                  <Clock size={20} color="#0f172a" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '11.5px', fontWeight: '600', color: '#cbd5e1' }}>Pedido en {pedidoActivo.tienda?.nombre_tienda}:</div>
                  <strong style={{ fontSize: '14.5px', textTransform: 'uppercase', letterSpacing: '0.4px', color: '#ffffff' }}>
                    {!pedidoActivo.repartidor_id
                      ? 'TIENDA ASIGNANDO DOMICILIARIO'
                      : !acuerdoListo
                        ? 'NEGOCIANDO VALOR DE DOMICILIO'
                        : esperandoValidacionPagoTienda
                          ? 'SUBE TU COMPROBANTE DE PAGO'
                          : pedidoActivo.estado.replace('_', ' ')}
                  </strong>
                </div>
              </div>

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

              <div style={acuerdoListo ? st.acuerdoOkBox : st.acuerdoPendBox}>
                <div style={{ fontSize: '13px', fontWeight: '800' }}>
                  💵 Domicilio: <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>{' '}
                  {pedidoActivo.metodo_pago_domicilio && (
                    <span>
                      - Preferencia envío:{' '}
                      <strong>
                        {pedidoActivo.domicilio_pagado_a_tienda
                          ? '🏪 Pagado a la tienda (tienda entrega efectivo al domi)'
                          : formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}
                      </strong>
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', fontWeight: '800' }}>
                  <span style={pedidoActivo.repartidor_id ? st.chipOk : st.chipWait}>
                    {pedidoActivo.repartidor_id ? '✅ Domiciliario asignado' : '⏳ Esperando domiciliario'}
                  </span>
                  {esDigitalActivo && (
                    <span style={pedidoActivo.pago_confirmado ? st.chipOk : st.chipWait}>
                      {pedidoActivo.pago_confirmado ? '✅ Comprobante validado' : '⏳ Comprobante pendiente'}
                    </span>
                  )}
                  <span style={pedidoActivo.ok_tienda ? st.chipOk : st.chipWait}>
                    {pedidoActivo.ok_tienda ? '✅ Tienda confirmó' : '⏳ Tienda alistando'}
                  </span>
                  <span style={pedidoActivo.ok_repartidor ? st.chipOk : st.chipWait}>
                    {pedidoActivo.ok_repartidor ? '✅ Tarifa repartidor' : '⏳ Repartidor'}
                  </span>
                  <span style={pedidoActivo.ok_cliente ? st.chipOk : st.chipWait}>
                    {pedidoActivo.ok_cliente ? '✅ Tú aceptaste' : '⏳ Tu confirmación'}
                  </span>
                </div>

                {esperandoPropuestaRepartidor && (
                  <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: '700', color: '#92400e' }}>
                    🛵 La tienda ya asignó a tu domiciliario. En segundos confirmará o propondrá el valor del envío.
                  </div>
                )}

                {repartidorPropusoTarifa && (
                  <div style={{ marginTop: '10px', padding: '12px', backgroundColor: '#ffffff', borderRadius: '14px', border: '1.5px solid #f59e0b', boxShadow: '0 4px 12px rgba(245,158,11,0.12)' }}>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#92400e', marginBottom: '8px' }}>
                      🛵 Tu domiciliario propone cobrar <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong> por el envío:
                    </div>

                    <button
                      onClick={aceptarPropuestaRepartidor}
                      disabled={respondiendoTarifa}
                      className="domi-btn-press"
                      style={{ ...st.btnPedir, width: '100%', padding: '11px', fontSize: '13px', marginBottom: '8px', background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', boxShadow: '0 4px 12px rgba(22,163,74,0.25)' }}
                    >
                      <ShieldCheck size={16} /> Aceptar ${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} y cerrar trato
                    </button>

                    <div style={{ fontSize: '11px', fontWeight: '800', color: '#475569', marginBottom: '5px' }}>
                      O propón otro valor ($1.000 - $15.000):
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '7px' }}>
                      {[1000, 1500, 2000, 2500, 3000, 4000, 5000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => { reproducirEfectoUI('tap', silenciado); setContraofertaInput(val) }}
                          style={Number(contraofertaInput) === val ? st.domiPillOn : st.domiPillOff}
                        >
                          ${val.toLocaleString('es-CO')}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#fff7ed', border: '1.5px solid #f97316', borderRadius: '10px', padding: '0 8px', flex: 1 }}>
                        <DollarSign size={14} color="#ea580c" />
                        <input
                          type="number"
                          min={1000}
                          max={15000}
                          step={100}
                          value={contraofertaInput}
                          onChange={(e) => setContraofertaInput(e.target.value)}
                          style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0', fontSize: '14px', fontWeight: '800', outline: 'none' }}
                        />
                      </div>
                      <button onClick={() => enviarContraofertaDomi()} disabled={respondiendoTarifa} className="domi-btn-press" style={st.btnContraoferta}>
                        Proponer
                      </button>
                      <button onClick={rechazarOfertaRepartidor} disabled={respondiendoTarifa} className="domi-btn-press" style={st.btnRechazarDomi} title="Rechazar para que la tienda asigne otro repartidor">
                        <XCircle size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {pedidoActivo.repartidor_id && pedidoActivo.ok_cliente && !pedidoActivo.ok_repartidor && (
                  <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: '700', color: '#92400e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>⏳ Oferta actual de domicilio: <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>. Esperando respuesta del repartidor...</span>
                    <button type="button" onClick={rechazarOfertaRepartidor} style={st.btnCancelarBusquedaMini}>
                      Pedir otro repartidor
                    </button>
                  </div>
                )}
              </div>

              {pedidoActivo.repartidor ? (
                <div style={st.repInfo}>
                  <CheckCircle size={18} color="#16a34a" />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                      <strong>Repartidor: {pedidoActivo.repartidor.nombres} {pedidoActivo.repartidor.apellidos}</strong>
                      <button
                        type="button"
                        onClick={() => abrirResenasRepartidor(pedidoActivo.repartidor)}
                        style={st.btnVerResenasMini}
                      >
                        ⭐ {ratingsRepartidores[pedidoActivo.repartidor.id]
                          ? `${(ratingsRepartidores[pedidoActivo.repartidor.id].suma / ratingsRepartidores[pedidoActivo.repartidor.id].total).toFixed(1)} (${ratingsRepartidores[pedidoActivo.repartidor.id].total})`
                          : 'Ver reseñas'}
                      </button>
                    </div>
                    <div style={{ fontSize: '12px', color: '#15803d', fontWeight: '600' }}>
                      {!acuerdoListo
                        ? 'Asignado por la tienda • Acordando tarifa de envío...'
                        : 'Trato cerrado y en marcha'}
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: '#9a3412', backgroundColor: '#ffedd5', border: '1px solid #fed7aa', padding: '11px', borderRadius: '12px', margin: 0, fontWeight: '600' }}>
                  🏪 Tu orden ya llegó a <strong>{pedidoActivo.tienda?.nombre_tienda}</strong>. La tienda está revisando tu preferencia de pago de envío ({formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}) para asignarte un domiciliario compatible...
                </p>
              )}

              <div style={st.resumenBox}>
                <strong style={{ color: '#0f172a' }}>Resumen del pedido:</strong>
                {pedidoActivo.items.map((it, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginTop: '5px', color: '#334155' }}>
                    <span>{it.cantidad}x {it.nombre}</span>
                    <span style={{ fontWeight: '600' }}>${(it.precio * it.cantidad).toLocaleString('es-CO')}</span>
                  </div>
                ))}
                <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '10px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#475569' }}>
                  <span>Domicilio barrio ({formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}):</span>
                  <span>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '900', marginTop: '6px', fontSize: '16px', color: '#ea580c' }}>
                  <span>Total:</span>
                  <span>${(Number(pedidoActivo.total_productos) + Number(pedidoActivo.costo_domicilio)).toLocaleString('es-CO')}</span>
                </div>

                {!cuentasDesbloqueadas ? (
                  <div style={{ marginTop: '10px', padding: '11px', backgroundColor: '#f8fafc', border: '1.5px dashed #cbd5e1', borderRadius: '10px', fontSize: '12px', color: '#475569', lineHeight: '1.45' }}>
                    <div style={{ fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Lock size={14} color="#ea580c" /> Datos de Nequi y Daviplata bloqueados
                    </div>
                    <div style={{ marginTop: '4px' }}>
                      Apenas la tienda asigne a tu domiciliario, aquí se desbloquearán los números de <strong>Nequi y Daviplata</strong> para que realices el pago y subas los comprobantes en el chat.
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#15803d', textTransform: 'uppercase' }}>
                      🔓 ¡Domiciliario asignado! Datos desbloqueados para pago:
                    </div>

                    {acuerdoListo && (
                      <div style={{ padding: '10px', backgroundColor: '#f0fdf4', border: '1.5px solid #22c55e', borderRadius: '11px', fontSize: '12px' }}>
                        <div style={{ fontWeight: '800', color: '#14532d', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Store size={14} color="#16a34a" /> ¿Cómo deseas pagar el envío acordado (${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')})?
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            disabled={cambiandoModalidadDomi}
                            onClick={() => alternarDomicilioPagadoATienda(false)}
                            style={!pedidoActivo.domicilio_pagado_a_tienda ? st.modalidadDomiOn : st.modalidadDomiOff}
                          >
                            🛵 Aparte al domiciliario ({formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)})
                          </button>
                          <button
                            type="button"
                            disabled={cambiandoModalidadDomi}
                            onClick={() => alternarDomicilioPagadoATienda(true)}
                            style={pedidoActivo.domicilio_pagado_a_tienda ? st.modalidadDomiOn : st.modalidadDomiOff}
                          >
                            🏪 Todo directo a la tienda (tienda le da efectivo al domi)
                          </button>
                        </div>
                        {pedidoActivo.domicilio_pagado_a_tienda && (
                          <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#166534', fontWeight: '700', lineHeight: '1.4' }}>
                            ✅ Transfieres <strong>${montoTransferirTienda.toLocaleString('es-CO')}</strong> en un solo pago a la tienda y subes el comprobante abajo; la tienda le entregará los <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong> en efectivo al domiciliario.
                          </div>
                        )}
                      </div>
                    )}

                    {pedidoActivo.metodo_pago?.startsWith('efectivo_total') && !pedidoActivo.domicilio_pagado_a_tienda && (
                      <div style={{ padding: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '10px', fontSize: '12px', color: '#166534' }}>
                        💵 <strong>Tienda (Efectivo):</strong>{' '}
                        {infoEfectivoActivo && infoEfectivoActivo !== 'exacto' && Number(infoEfectivoActivo) > 0
                          ? `Pagas con $${Number(infoEfectivoActivo).toLocaleString('es-CO')} (Productos: $${Number(pedidoActivo.total_productos).toLocaleString('es-CO')}).`
                          : `Pagas $${Number(pedidoActivo.total_productos).toLocaleString('es-CO')} exactos de productos.`}
                      </div>
                    )}

                    {(pedidoActivo.metodo_pago === 'nequi' || (pedidoActivo.domicilio_pagado_a_tienda && pedidoActivo.metodo_pago !== 'daviplata')) && (
                      <div style={{ padding: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', fontSize: '12px', color: '#92400e', lineHeight: '1.45' }}>
                        <div>
                          📱 <strong>Tienda (Nequi):</strong> Transfiere <strong>${montoTransferirTienda.toLocaleString('es-CO')}</strong>{' '}
                          {pedidoActivo.domicilio_pagado_a_tienda ? '(Productos + Domicilio)' : '(Productos)'} al{' '}
                          <strong>{pedidoActivo.tienda?.nequi || 'Solicítalo en el chat'}</strong>
                        </div>
                        {pedidoActivo.tienda?.titular_nequi && (
                          <div>👤 Titular: <strong>{pedidoActivo.tienda.titular_nequi}</strong></div>
                        )}
                        <div style={{ fontSize: '11px', marginTop: '3px', fontWeight: '800' }}>
                          📸 Sube el comprobante de pago en el chat de abajo.
                        </div>
                      </div>
                    )}

                    {pedidoActivo.metodo_pago === 'daviplata' && (
                      <div style={{ padding: '10px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', fontSize: '12px', color: '#991b1b', lineHeight: '1.45' }}>
                        <div>
                          🔴 <strong>Tienda (Daviplata):</strong> Transfiere <strong>${montoTransferirTienda.toLocaleString('es-CO')}</strong>{' '}
                          {pedidoActivo.domicilio_pagado_a_tienda ? '(Productos + Domicilio)' : '(Productos)'} al{' '}
                          <strong>{pedidoActivo.tienda?.daviplata || 'Solicítalo en el chat'}</strong>
                        </div>
                        {pedidoActivo.tienda?.titular_daviplata && (
                          <div>👤 Titular: <strong>{pedidoActivo.tienda.titular_daviplata}</strong></div>
                        )}
                        <div style={{ fontSize: '11px', marginTop: '3px', fontWeight: '800' }}>
                          📸 Sube el comprobante de pago en el chat de abajo.
                        </div>
                      </div>
                    )}

                    {!pedidoActivo.domicilio_pagado_a_tienda && (
                      <div style={{ padding: '10px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', fontSize: '12px', color: '#1e3a8a', lineHeight: '1.45' }}>
                        <div>
                          🛵 <strong>Domiciliario ({pedidoActivo.repartidor?.nombres}):</strong>{' '}
                          <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong> vía{' '}
                          <strong>{formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}</strong>
                        </div>
                        {pedidoActivo.metodo_pago_domicilio === 'efectivo' ? (
                          <div style={{ fontSize: '11px', marginTop: '2px' }}>
                            💵 Págale el envío en efectivo al recibir tu pedido.
                          </div>
                        ) : (
                          <div style={{ fontSize: '11.5px', marginTop: '3px' }}>
                            {pedidoActivo.repartidor?.nequi && (
                              <div>📱 Nequi Domiciliario: <strong>{pedidoActivo.repartidor.nequi}</strong></div>
                            )}
                            {pedidoActivo.repartidor?.daviplata && (
                              <div>🔴 Daviplata Domiciliario: <strong>{pedidoActivo.repartidor.daviplata}</strong></div>
                            )}
                            {!pedidoActivo.repartidor?.nequi && !pedidoActivo.repartidor?.daviplata && (
                              <div>💬 Pídele su número en el chat de abajo y sube el comprobante de envío.</div>
                            )}
                            <div style={{ fontSize: '11px', marginTop: '2px', fontWeight: '800' }}>
                              📸 Sube el comprobante del domicilio en el chat de abajo.
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <ChatPedido pedidoId={pedidoActivo.id} perfil={perfil} />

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
                  <XCircle size={15} /> Cancelar pedido
                </button>
              )}
            </div>
          ) : !pedidoPorCalificar && !tiendaSel ? (
            /* LISTA DE TIENDAS CERCANAS EN 2 KM */
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 12px', gap: '8px', flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '15px', color: '#0f172a', fontWeight: '900' }}>
                  {estaEnOtroBarrio ? 'Tiendas en esta zona (Solo vista)' : 'Tiendas abiertas (2 km)'}
                </h4>
                <div style={{ display: 'flex', gap: '5px' }}>
                  <button
                    type="button"
                    onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloTiendasFav(false) }}
                    style={!soloTiendasFav ? st.favFilterOn : st.favFilterOff}
                  >
                    Todas ({tiendas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloTiendasFav(true) }}
                    style={soloTiendasFav ? st.favFilterHeartOn : st.favFilterOff}
                  >
                    <Heart size={12} fill={soloTiendasFav ? '#ffffff' : '#ef4444'} color={soloTiendasFav ? '#ffffff' : '#ef4444'} /> Favoritas ({tiendas.filter((t) => tiendasFavIds.has(t.id)).length})
                  </button>
                </div>
              </div>

              {tiendasVisibles.length === 0 && (
                <p style={{ textAlign: 'center', color: '#64748b', padding: '28px 16px', fontSize: '14px', backgroundColor: '#f8fafc', borderRadius: '16px', border: '1.5px dashed #cbd5e1' }}>
                  {soloTiendasFav
                    ? 'Aún no has marcado tiendas favoritas. Toca el corazón ❤️ en cualquier tienda para guardarla aquí.'
                    : 'No hay tiendas abiertas en un radio de 2 km aún.'}
                </p>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {tiendasVisibles.map((t) => {
                  const rat = ratingsTiendas[t.id]
                  const promedio = rat ? (rat.suma / rat.total).toFixed(1) : 'Nuevo'
                  const esFav = tiendasFavIds.has(t.id)
                  return (
                    <div
                      key={t.id}
                      onClick={() => seleccionarTienda(t)}
                      className="domi-store-card"
                      style={t.esNueva ? st.tiendaCardNueva : st.tiendaCard}
                    >
                      {t.foto_fachada_url ? (
                        <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaImg} />
                      ) : (
                        <div style={{ ...st.tiendaImg, background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '20px', color: '#fbbf24' }}>
                          {t.nombre_tienda?.charAt(0)}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '15px', color: '#0f172a', fontWeight: '800' }}>{t.nombre_tienda}</strong>
                          {t.esNueva && (
                            <span style={st.newBadge}><Sparkles size={10} /> NUEVA</span>
                          )}
                          {!t.habilitadaParaPedir && (
                            <span style={st.soloVistaBadge}>Solo vista</span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{t.direccion_texto}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '12px', flexWrap: 'wrap' }}>
                          <span style={{ color: '#ea580c', fontWeight: '800', backgroundColor: '#fff7ed', padding: '2px 7px', borderRadius: '6px' }}>
                            📍 {t.distancia < 1 ? `${(t.distancia * 1000).toFixed(0)} m` : `${t.distancia.toFixed(1)} km`}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: '800', color: '#d97706' }}>
                            <Star size={12} fill="#f59e0b" color="#f59e0b" /> {promedio}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => abrirResenasTienda(e, t)}
                            style={st.btnLeerResenas}
                          >
                            <MessageSquareText size={11} /> ({rat?.total || 0})
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={(e) => toggleTiendaFavorita(e, t.id)}
                          className="domi-btn-press"
                          style={esFav ? st.heartBtnOn : st.heartBtnOff}
                          title={esFav ? 'Quitar tienda de favoritos' : 'Agregar tienda a favoritos'}
                        >
                          <Heart size={16} fill={esFav ? '#ef4444' : 'none'} color={esFav ? '#ef4444' : '#94a3b8'} />
                        </button>
                        <div style={st.chevronCircle}>
                          <ChevronRight size={17} color="#0f172a" />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : !pedidoPorCalificar && tiendaSel && (
            /* CATÁLOGO DE LA TIENDA */
            <div className="domi-card-anim">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button onClick={regresarConFlecha} className="domi-btn-press" style={st.btnVolver}>
                  <ArrowLeft size={14} /> Tiendas
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      reproducirEfectoUI('tap', silenciado)
                      empujarHistorialVista('chat_precompra')
                      setModalChatPrecompra(true)
                      setTimeout(() => finChatPrecompraRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
                    }}
                    className="domi-btn-press"
                    style={st.btnPreguntarTienda}
                  >
                    <MessageCircle size={13} /> Preguntar
                    {mensajesPrecompra.length > 0 && (
                      <span style={st.badgeMiniChatCount}>{mensajesPrecompra.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => toggleTiendaFavorita(e, tiendaSel.id)}
                    className="domi-btn-press"
                    style={tiendasFavIds.has(tiendaSel.id) ? st.heartPillOn : st.heartPillOff}
                  >
                    <Heart
                      size={13}
                      fill={tiendasFavIds.has(tiendaSel.id) ? '#ef4444' : 'none'}
                      color={tiendasFavIds.has(tiendaSel.id) ? '#ef4444' : '#64748b'}
                    />
                    {tiendasFavIds.has(tiendaSel.id) ? 'Favorita' : 'Guardar'}
                  </button>
                  <button onClick={(e) => abrirResenasTienda(e, tiendaSel)} style={st.btnLeerResenas}>
                    <Star size={12} fill="#f59e0b" color="#f59e0b" /> ({ratingsTiendas[tiendaSel.id]?.total || 0})
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '12px 0 10px' }}>
                <h3 style={{ margin: 0, fontSize: '19px', fontWeight: '900', color: '#0f172a' }}>{tiendaSel.nombre_tienda}</h3>
                {totalUnidadesCarrito > 0 && (
                  <span style={st.cartCounterPill}>
                    <ShoppingBag size={12} /> {totalUnidadesCarrito} {totalUnidadesCarrito === 1 ? 'ítem' : 'ítems'}
                  </span>
                )}
              </div>

              {motivoBloqueoPedido && (
                <div style={st.alertaRestriccionPedido}>
                  <Lock size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>{motivoBloqueoPedido}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <div style={st.searchWrapper}>
                  <Search size={15} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Buscar producto..."
                    value={busquedaProd}
                    onChange={(e) => setBusquedaProd(e.target.value)}
                    style={st.searchInput}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => { reproducirEfectoUI('tap', silenciado); setSoloProductosFav((v) => !v) }}
                  style={soloProductosFav ? st.favProdFilterOn : st.favProdFilterOff}
                  title="Mostrar solo mis productos favoritos de esta tienda"
                >
                  <Heart size={14} fill={soloProductosFav ? '#ffffff' : '#ef4444'} color={soloProductosFav ? '#ffffff' : '#ef4444'} />
                </button>

                <div style={st.viewToggle}>
                  <button type="button" onClick={() => setVistaCuadricula(true)} style={vistaCuadricula ? st.viewBtnActive : st.viewBtn}>
                    <LayoutGrid size={15} />
                  </button>
                  <button type="button" onClick={() => setVistaCuadricula(false)} style={!vistaCuadricula ? st.viewBtnActive : st.viewBtn}>
                    <List size={15} />
                  </button>
                </div>
              </div>

              {productos.length > 0 && (
                <div style={st.catScroll}>
                  {categoriasDisponibles.map((cat) => {
                    const activo = categoriaFiltro === cat
                    const conteo = cat === 'Todas'
                      ? productos.length
                      : productos.filter((p) => (p.categoria || 'General') === cat).length
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => { reproducirEfectoUI('tap', silenciado); setCategoriaFiltro(cat) }}
                        style={activo ? st.catChipActive : st.catChip}
                      >
                        {cat} ({conteo})
                      </button>
                    )
                  })}
                </div>
              )}

              <div style={{ marginTop: '12px', marginBottom: '16px' }}>
                {productos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '20px 12px', backgroundColor: '#f8fafc', borderRadius: '14px', border: '1.5px dashed #cbd5e1' }}>
                    <p style={{ color: '#475569', margin: '0 0 10px', fontSize: '13px' }}>
                      Esta tienda aún no tiene productos publicados en catálogo.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        empujarHistorialVista('chat_precompra')
                        setModalChatPrecompra(true)
                      }}
                      style={st.btnPreguntarTienda}
                    >
                      <MessageCircle size={14} /> Preguntarle a la tienda qué necesitas
                    </button>
                  </div>
                ) : productosFiltrados.length === 0 ? (
                  <p style={{ color: '#64748b', textAlign: 'center', padding: '20px 12px', fontSize: '13px', backgroundColor: '#f8fafc', borderRadius: '14px' }}>
                    {soloProductosFav
                      ? 'Aún no tienes productos favoritos en esta tienda. Toca el ❤️ en cualquier producto para guardarlo.'
                      : 'No encontramos productos con ese filtro. Puedes preguntarle directo a la tienda en el botón de arriba.'}
                  </p>
                ) : vistaCuadricula ? (
                  <div style={st.gridContainer}>
                    {productosFiltrados.map((p) => {
                      const cant = carrito[p.id]?.cantidad || 0
                      const esProdFav = productosFavIds.has(p.id)
                      return (
                        <div key={p.id} className="domi-store-card" style={cant > 0 ? st.gridCardSelected : st.gridCard}>
                          <div style={st.gridImgWrapper}>
                            {p.foto_url ? (
                              <img src={p.foto_url} alt={p.nombre} style={st.gridImg} />
                            ) : (
                              <div style={st.gridPlaceholder}><Package size={26} color="#94a3b8" /></div>
                            )}
                            <span style={st.gridCatBadge}>{p.categoria || 'General'}</span>

                            <button
                              type="button"
                              onClick={(e) => toggleProductoFavorito(e, p)}
                              className="domi-btn-press"
                              style={st.gridFavBtn}
                              title={esProdFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                            >
                              <Heart size={14} fill={esProdFav ? '#ef4444' : 'none'} color={esProdFav ? '#ef4444' : '#475569'} />
                            </button>

                            {cant > 0 && <span style={st.gridQtyBadge}>{cant}</span>}
                          </div>

                          <div style={{ padding: '9px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                              <div style={st.gridTitle}>{p.nombre}</div>
                              <div style={st.gridPrice}>${Number(p.precio).toLocaleString('es-CO')}</div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '8px' }}>
                              {cant > 0 ? (
                                <>
                                  <button onClick={() => modificarCantidad(p, -1)} className="domi-btn-press" style={st.btnCantGrid}><Minus size={14} /></button>
                                  <strong style={{ minWidth: '18px', textAlign: 'center', fontSize: '14px', color: '#0f172a' }}>{cant}</strong>
                                  <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnCantAddGrid}><Plus size={14} /></button>
                                </>
                              ) : (
                                <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnAgregarFull}>
                                  <Plus size={14} /> Agregar
                                </button>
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
                      return (
                        <div key={p.id} className="domi-store-card" style={st.prodRow}>
                          {p.foto_url ? (
                            <img src={p.foto_url} alt={p.nombre} style={st.prodImg} />
                          ) : (
                            <div style={{ ...st.prodImg, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', flexShrink: 0 }}>
                              <Package size={20} color="#94a3b8" />
                            </div>
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={st.miniCatTag}>{p.categoria || 'General'}</span>
                            <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {p.nombre}
                            </div>
                            <div style={{ color: '#ea580c', fontWeight: '800', fontSize: '15px' }}>${Number(p.precio).toLocaleString('es-CO')}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={(e) => toggleProductoFavorito(e, p)}
                              style={esProdFav ? st.heartBtnOn : st.heartBtnOff}
                            >
                              <Heart size={14} fill={esProdFav ? '#ef4444' : 'none'} color={esProdFav ? '#ef4444' : '#94a3b8'} />
                            </button>
                            {cant > 0 && (
                              <>
                                <button onClick={() => modificarCantidad(p, -1)} className="domi-btn-press" style={st.btnCant}><Minus size={14} /></button>
                                <strong style={{ minWidth: '18px', textAlign: 'center' }}>{cant}</strong>
                              </>
                            )}
                            <button onClick={() => modificarCantidad(p, 1)} className="domi-btn-press" style={st.btnCantAdd}><Plus size={14} /></button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {itemsCarrito.length > 0 && (
                <div className="domi-card-anim" style={st.checkoutBox}>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '6px' }}>
                      1. Método de pago de productos (para la tienda):
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPago('efectivo_total') }}
                        style={metodoPago === 'efectivo_total' ? st.pagoBtnOn : st.pagoBtnOff}
                      >
                        💵 Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reproducirEfectoUI('tap', silenciado)
                          setMetodoPago('nequi')
                          setPagoConEfectivo('')
                        }}
                        style={metodoPago === 'nequi' ? st.pagoBtnOn : st.pagoBtnOff}
                      >
                        📱 Nequi
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reproducirEfectoUI('tap', silenciado)
                          setMetodoPago('daviplata')
                          setPagoConEfectivo('')
                        }}
                        style={metodoPago === 'daviplata' ? st.pagoBtnOn : st.pagoBtnOff}
                      >
                        🔴 Daviplata
                      </button>
                    </div>
                  </div>

                  {(metodoPago === 'nequi' || metodoPago === 'daviplata') && (
                    <div style={st.digitalPreviewBox}>
                      <div style={{ fontSize: '12px', fontWeight: '800', color: '#92400e', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Lock size={14} color="#d97706" /> Nequi y Daviplata se desbloquean con domiciliario
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#78350f', marginTop: '4px', lineHeight: '1.4' }}>
                        Primero creas tu orden; cuando <strong>{tiendaSel.nombre_tienda}</strong> asigne al domiciliario según tu preferencia de pago, verás los datos de <strong>{metodoPago === 'nequi' ? 'Nequi' : 'Daviplata'}</strong> para transferir y cargar los comprobantes.
                      </div>
                    </div>
                  )}

                  {metodoPago === 'efectivo_total' && (
                    <div style={{ backgroundColor: '#ffffff', padding: '10px 12px', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                      <label style={{ fontSize: '12px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '6px' }}>
                        💵 ¿Con cuánto vas a pagar en efectivo?:
                      </label>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '7px' }}>
                        <button
                          type="button"
                          onClick={() => setPagoConEfectivo('')}
                          style={pagoConEfectivo === '' ? st.domiPillOn : st.domiPillOff}
                        >
                          Monto exacto
                        </button>
                        {[10000, 20000, 50000, 100000]
                          .filter((billete) => billete >= totalEstimado)
                          .map((billete) => (
                            <button
                              key={billete}
                              type="button"
                              onClick={() => setPagoConEfectivo(String(billete))}
                              style={Number(pagoConEfectivo) === billete ? st.domiPillOn : st.domiPillOff}
                            >
                              ${billete.toLocaleString('es-CO')}
                            </button>
                          ))}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '0 10px' }}>
                        <DollarSign size={14} color="#ea580c" />
                        <input
                          type="number"
                          min={totalEstimado}
                          step={500}
                          placeholder="Ej: 20000 (deja vacío si pagas exacto)"
                          value={pagoConEfectivo}
                          onChange={(e) => setPagoConEfectivo(e.target.value)}
                          style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0', fontSize: '13px', fontWeight: '800', outline: 'none', color: '#0f172a' }}
                        />
                      </div>
                    </div>
                  )}

                  <div style={{ backgroundColor: '#ffffff', padding: '11px 12px', borderRadius: '12px', border: '1.5px solid #f97316' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '6px' }}>
                      2. 🛵 Preferencia para pagar el domicilio (la tienda asignará según esto):
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px', marginBottom: '9px' }}>
                      {METODOS_DOMICILIO.map((md) => (
                        <button
                          key={md.id}
                          type="button"
                          onClick={() => { reproducirEfectoUI('tap', silenciado); setMetodoPagoDomi(md.id) }}
                          style={metodoPagoDomi === md.id ? st.pagoBtnOn : st.pagoBtnOff}
                        >
                          {md.label}
                        </button>
                      ))}
                    </div>

                    <label style={{ fontSize: '12px', fontWeight: '800', color: '#0f172a', display: 'block', marginBottom: '5px' }}>
                      💸 Tu oferta inicial por el envío (Base $1.000):
                    </label>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      {[1000, 1500, 2000, 2500, 3000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => { reproducirEfectoUI('tap', silenciado); setOfertaInicialDomi(val) }}
                          style={ofertaDomiActual === val ? st.domiPillOn : st.domiPillOff}
                        >
                          ${val.toLocaleString('es-CO')}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#fff7ed', border: '1.5px solid #fdba74', borderRadius: '10px', padding: '0 10px' }}>
                      <DollarSign size={14} color="#ea580c" />
                      <input
                        type="number"
                        min={1000}
                        max={15000}
                        step={100}
                        value={ofertaInicialDomi}
                        onChange={(e) => setOfertaInicialDomi(e.target.value)}
                        style={{ border: 'none', background: 'transparent', width: '100%', padding: '7px 0', fontSize: '13px', fontWeight: '800', outline: 'none', color: '#0f172a' }}
                      />
                    </div>
                  </div>

                  <div style={{ fontSize: '12px', color: '#334155', backgroundColor: '#f1f5f9', padding: '9px 11px', borderRadius: '10px', fontWeight: '600' }}>
                    🏪 Primero se crea la orden en <strong>{tiendaSel.nombre_tienda}</strong>; cuando la tienda asigne domiciliario verás Nequi/Daviplata y podrás cargar los comprobantes.
                  </div>

                  {motivoBloqueoPedido ? (
                    <div style={st.btnPedirBloqueado}>
                      <Lock size={15} /> No disponible fuera de tu casa / barrio
                    </div>
                  ) : (
                    <button onClick={confirmarPedido} disabled={enviando} className="domi-btn-press domi-pulse-cta" style={st.btnPedir}>
                      <Bike size={18} /> {enviando ? 'Creando orden...' : `Crear orden en la tienda ($${totalEstimado.toLocaleString('es-CO')})`}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '14px', backgroundColor: '#f1f5f9' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', borderRadius: '26px', boxShadow: '0 18px 42px rgba(15, 23, 42, 0.1)', border: '1px solid #e2e8f0', height: 'fit-content', overflow: 'hidden' },

  /* Cabecera Ligera Estilo App */
  heroHeader: {
    background: 'linear-gradient(180deg, #fff7ed 0%, #ffffff 100%)',
    padding: '16px 18px 12px',
    borderBottom: '1px solid #f1f5f9'
  },
  heroEyebrow: {
    fontSize: '11px',
    fontWeight: '800',
    color: '#ea580c',
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  heroStarBtn: {
    backgroundColor: '#fef3c7',
    color: '#b45309',
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '10.5px',
    fontWeight: '800',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    border: '1px solid #fde68a',
    cursor: 'pointer'
  },
  addressRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    marginTop: '4px'
  },
  addressText: {
    fontSize: '14px',
    fontWeight: '900',
    color: '#0f172a',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '215px'
  },
  heroIconBtn: {
    backgroundColor: '#ffffff',
    border: '1.5px solid #e2e8f0',
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#475569'
  },
  heroHistBtn: {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    border: '1.5px solid #e2e8f0',
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroSalirBtn: {
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    border: 'none',
    padding: '7px 11px',
    borderRadius: '10px',
    fontWeight: '800',
    cursor: 'pointer',
    fontSize: '11.5px'
  },
  heroDirEdit: {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    border: 'none',
    padding: '3px 8px',
    borderRadius: '8px',
    fontSize: '10.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    flexShrink: 0
  },
  heroDirLocked: {
    backgroundColor: '#f1f5f9',
    color: '#94a3b8',
    border: 'none',
    padding: '3px 8px',
    borderRadius: '8px',
    fontSize: '10.5px',
    fontWeight: '700',
    cursor: 'not-allowed',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    flexShrink: 0
  },
  greetingLine: {
    marginTop: '10px',
    fontSize: '13px',
    color: '#475569',
    fontWeight: '500'
  },

  badge: { backgroundColor: '#ffedd5', color: '#c2410c', padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', border: '1px solid #fed7aa' },
  toastFloat: { position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 1200, backgroundColor: '#0f172a', color: '#ffffff', padding: '10px 18px', borderRadius: '999px', fontSize: '12.5px', fontWeight: '800', boxShadow: '0 12px 28px rgba(15, 23, 42, 0.35)', border: '1px solid #f97316', display: 'flex', alignItems: 'center', gap: '7px', maxWidth: '92vw', textAlign: 'center' },

  btnPreguntarTienda: { backgroundColor: '#0f172a', color: '#fbbf24', border: '1.5px solid #f97316', padding: '6px 10px', borderRadius: '10px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  badgeMiniChatCount: { backgroundColor: '#f97316', color: '#ffffff', fontSize: '10px', fontWeight: '900', padding: '1px 5px', borderRadius: '999px' },
  precompraList: { flex: 1, minHeight: '220px', maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', padding: '6px 2px' },
  preBubbleMine: { alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: '#f97316', color: '#ffffff', padding: '8px 11px', borderRadius: '14px 14px 3px 14px' },
  preBubbleStore: { alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: '#f8fafc', color: '#0f172a', padding: '9px 11px', borderRadius: '14px 14px 14px 3px', border: '1.5px solid #cbd5e1' },
  propuestaClienteCard: { marginTop: '7px', backgroundColor: '#ffffff', border: '1.5px solid #16a34a', borderRadius: '12px', padding: '10px' },
  miniPayOn: { flex: 1, padding: '6px 4px', borderRadius: '8px', border: '1.5px solid #f97316', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '11px', cursor: 'pointer' },
  miniPayOff: { flex: 1, padding: '6px 4px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '11px', cursor: 'pointer' },
  precompraForm: { display: 'flex', alignItems: 'center', gap: '6px', borderTop: '1px solid #e2e8f0', paddingTop: '8px', marginTop: '8px' },
  btnPreAttach: { width: '36px', height: '36px', borderRadius: '10px', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 },
  btnPreSend: { width: '36px', height: '36px', borderRadius: '10px', border: 'none', backgroundColor: '#f97316', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 },
  digitalPreviewBox: { backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '12px', padding: '10px 12px' },

  modalidadDomiOn: { flex: 1, padding: '8px 6px', borderRadius: '9px', border: '2px solid #16a34a', backgroundColor: '#dcfce7', color: '#14532d', fontWeight: '800', fontSize: '11px', cursor: 'pointer', lineHeight: '1.25' },
  modalidadDomiOff: { flex: 1, padding: '8px 6px', borderRadius: '9px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '11px', cursor: 'pointer', lineHeight: '1.25' },

  bannerOtroBarrio: { backgroundColor: '#eff6ff', border: '1.5px solid #93c5fd', color: '#1e3a8a', padding: '10px 12px', borderRadius: '14px', fontSize: '12px', lineHeight: '1.4', display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' },
  alertaRestriccionPedido: { backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', color: '#991b1b', padding: '9px 11px', borderRadius: '12px', fontSize: '12px', fontWeight: '700', lineHeight: '1.35', display: 'flex', alignItems: 'flex-start', gap: '7px', marginBottom: '10px' },
  soloVistaBadge: { backgroundColor: '#e2e8f0', color: '#475569', fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '999px' },
  btnPedirBloqueado: { padding: '13px', backgroundColor: '#e2e8f0', color: '#64748b', borderRadius: '14px', fontWeight: '800', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', textAlign: 'center' },

  histChipOn: { padding: '7px 11px', borderRadius: '11px', border: '1.5px solid #f97316', backgroundColor: '#f97316', color: '#ffffff', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },
  histChipOff: { padding: '7px 11px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#334155', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },

  btnCancelarPedidoFull: { width: '100%', padding: '11px', backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '4px' },
  motivoBtnOn: { width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: '11px', border: '1.5px solid #dc2626', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' },
  motivoBtnOff: { width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' },
  btnConfirmCancel: { flex: 1, padding: '12px', backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },

  favFilterOn: { padding: '5px 11px', borderRadius: '10px', border: '1.5px solid #0f172a', backgroundColor: '#0f172a', color: '#ffffff', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  favFilterHeartOn: { padding: '5px 11px', borderRadius: '10px', border: '1.5px solid #ef4444', backgroundColor: '#ef4444', color: '#ffffff', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  favFilterOff: { padding: '5px 11px', borderRadius: '10px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartBtnOn: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #fecaca', backgroundColor: '#fef2f2', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heartBtnOff: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chevronCircle: { width: '28px', height: '28px', borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  heartPillOn: { backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', padding: '5px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartPillOff: { backgroundColor: '#f8fafc', color: '#475569', border: '1.5px solid #e2e8f0', padding: '5px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  favProdFilterOn: { border: '1.5px solid #ef4444', backgroundColor: '#ef4444', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  favProdFilterOff: { border: '1.5px solid #fecaca', backgroundColor: '#fef2f2', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridFavBtn: { position: 'absolute', bottom: '6px', right: '6px', width: '28px', height: '28px', borderRadius: '50%', border: '1px solid #fecaca', backgroundColor: 'rgba(255,255,255,0.95)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' },

  tiendaCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1.5px solid #e2e8f0', borderRadius: '18px', cursor: 'pointer', backgroundColor: '#ffffff', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.03)' },
  tiendaCardNueva: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1.5px solid #fed7aa', borderRadius: '18px', cursor: 'pointer', backgroundColor: '#ffffff', boxShadow: '0 6px 18px rgba(249, 115, 22, 0.08)' },
  newBadge: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '9.5px', fontWeight: '900', padding: '2px 8px', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  tiendaImg: { width: '62px', height: '62px', objectFit: 'cover', borderRadius: '14px', border: '1px solid #e2e8f0', flexShrink: 0 },
  btnLeerResenas: { backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', padding: '2px 7px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  btnVerResenasMini: { backgroundColor: '#ffffff', color: '#b45309', border: '1px solid #fde68a', padding: '3px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  btnVolver: { background: '#f8fafc', border: '1.5px solid #cbd5e1', color: '#0f172a', fontWeight: '800', cursor: 'pointer', padding: '6px 12px', borderRadius: '10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  cartCounterPill: { backgroundColor: '#0f172a', color: '#fbbf24', fontSize: '11.5px', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '5px' },

  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1100, backdropFilter: 'blur(4px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', padding: '20px', borderRadius: '22px', border: '1.5px solid #e2e8f0', boxShadow: '0 24px 48px rgba(0,0,0,0.28)' },
  resenaModalBox: { backgroundColor: '#fffbeb', width: '100%', maxWidth: '400px', padding: '20px', borderRadius: '22px', border: '2.5px solid #f59e0b', boxShadow: '0 24px 50px rgba(0,0,0,0.35)' },
  obligatorioTag: { display: 'inline-block', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '900', padding: '4px 11px', borderRadius: '999px' },
  errorResenaBox: { marginTop: '8px', padding: '7px 10px', borderRadius: '10px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '11.5px', fontWeight: '800' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  reviewItem: { padding: '10px 12px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px' },

  searchWrapper: { flex: 1, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '0 10px' },
  searchInput: { width: '100%', border: 'none', background: 'transparent', padding: '9px 0', fontSize: '13px', outline: 'none', color: '#0f172a' },
  viewToggle: { display: 'flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '10px', border: '1px solid #e2e8f0' },
  viewBtn: { border: 'none', background: 'transparent', color: '#64748b', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  viewBtnActive: { border: 'none', backgroundColor: '#0f172a', color: '#ffffff', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  catScroll: { display: 'flex', gap: '6px', overflowX: 'auto', padding: '10px 0 2px', scrollbarWidth: 'none' },
  catChip: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  catChipActive: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #f97316', backgroundColor: '#f97316', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },

  gridContainer: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' },
  gridCard: { border: '1.5px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column' },
  gridCardSelected: { border: '2px solid #f97316', borderRadius: '16px', overflow: 'hidden', backgroundColor: '#fffaf5', display: 'flex', flexDirection: 'column', boxShadow: '0 6px 16px rgba(249, 115, 22, 0.14)' },
  gridImgWrapper: { position: 'relative', width: '100%', height: '105px', backgroundColor: '#f8fafc' },
  gridImg: { width: '100%', height: '100%', objectFit: 'cover' },
  gridPlaceholder: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridCatBadge: { position: 'absolute', top: '6px', left: '6px', backgroundColor: 'rgba(15, 23, 42, 0.82)', color: '#ffffff', fontSize: '10px', fontWeight: '700', padding: '2px 7px', borderRadius: '8px' },
  gridQtyBadge: { position: 'absolute', top: '6px', right: '6px', backgroundColor: '#f97316', color: '#ffffff', fontSize: '11px', fontWeight: '900', minWidth: '22px', height: '22px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' },
  gridTitle: { fontSize: '13px', fontWeight: '800', color: '#0f172a', lineHeight: '1.25' },
  gridPrice: { color: '#ea580c', fontWeight: '900', fontSize: '14.5px', marginTop: '3px' },
  btnAgregarFull: { width: '100%', padding: '7px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' },
  btnCantGrid: { flex: 1, height: '30px', borderRadius: '9px', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#0f172a', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAddGrid: { flex: 1, height: '30px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  prodRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px', border: '1.5px solid #e2e8f0', borderRadius: '16px', backgroundColor: '#ffffff' },
  prodImg: { width: '52px', height: '52px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #e2e8f0', flexShrink: 0 },
  miniCatTag: { display: 'inline-block', fontSize: '10px', fontWeight: '700', color: '#0f172a', backgroundColor: '#f1f5f9', padding: '1px 7px', borderRadius: '6px', marginBottom: '2px' },
  btnCant: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#0f172a', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAdd: { width: '32px', height: '32px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  checkoutBox: { backgroundColor: '#f8fafc', padding: '14px', borderRadius: '18px', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '12px' },
  domiPillOn: { padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #f97316', backgroundColor: '#f97316', color: '#ffffff', fontWeight: '800', fontSize: '11px', cursor: 'pointer' },
  domiPillOff: { padding: '6px 9px', borderRadius: '8px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#334155', fontWeight: '700', fontSize: '11px', cursor: 'pointer' },
  pagoBtnOn: { flex: 1, padding: '10px 6px', borderRadius: '11px', border: '2px solid #f97316', backgroundColor: '#fff7ed', color: '#7c2d12', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  pagoBtnOff: { flex: 1, padding: '10px 6px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '12px', cursor: 'pointer' },
  btnContraoferta: { backgroundColor: '#0f172a', color: '#fbbf24', border: 'none', padding: '9px 12px', borderRadius: '10px', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  btnRechazarDomi: { backgroundColor: '#fee2e2', color: '#dc2626', border: 'none', padding: '9px 10px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCancelarBusquedaMini: { backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', padding: '4px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  acuerdoPendBox: { backgroundColor: '#fffbeb', border: '1.5px solid #f59e0b', color: '#78350f', padding: '12px', borderRadius: '14px' },
  acuerdoOkBox: { backgroundColor: '#f0fdf4', border: '1.5px solid #10b981', color: '#14532d', padding: '12px', borderRadius: '14px' },
  chipOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '8px', border: '1px solid #86efac' },
  chipWait: { backgroundColor: '#ffffff', color: '#b45309', padding: '3px 8px', borderRadius: '8px', border: '1px solid #fcd34d' },
  btnPedir: { flex: 1, padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontWeight: '900', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 8px 20px rgba(234, 88, 12, 0.32)' },
  btnOmitir: { padding: '12px 16px', backgroundColor: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: '700', cursor: 'pointer' },
  starBtnOn: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '1.5px solid #f59e0b', backgroundColor: '#fef3c7', color: '#92400e', fontWeight: '800', cursor: 'pointer', fontSize: '12px' },
  starBtnSelected: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '2px solid #d97706', backgroundColor: '#fde68a', color: '#78350f', fontWeight: '900', cursor: 'pointer', fontSize: '12px' },
  starBtnOff: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#64748b', cursor: 'pointer', fontSize: '12px' },
  input: { width: '100%', padding: '11px 13px', borderRadius: '12px', border: '1.5px solid #cbd5e1', fontSize: '13px', backgroundColor: '#ffffff', marginTop: '6px', boxSizing: 'border-box' },
  pedidoBox: { display: 'flex', flexDirection: 'column', gap: '10px' },
  estadoBanner: { background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#fbbf24', padding: '14px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '12px', border: '1.5px solid #f97316', boxShadow: '0 8px 20px rgba(15, 23, 42, 0.16)' },
  estadoIconWrap: { width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  repInfo: { backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', padding: '11px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#14532d' },
  resumenBox: { border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', padding: '14px', borderRadius: '16px', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.03)' }
}