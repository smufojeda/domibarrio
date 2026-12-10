import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import {
  Store, Bike, ShoppingBag, MapPin, Camera, Image as ImageIcon, LogIn, UserPlus,
  CheckCircle, Sparkles, Home, X, Save, Package, KeyRound, Mail,
  ArrowLeft, ArrowRight, Volume2, VolumeX, RefreshCw, ShieldCheck, Navigation, ChevronRight,
  Menu, Lock
} from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'

const STORAGE_VISTA_KEY = 'domibarrio_vista_activa'
const STORAGE_SONIDO_KEY = 'domibarrio_sonido_activo'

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

export function reproducirEfectoUI(tipo = 'tap', silenciado = false) {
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
      const notas = [523.25, 659.25, 783.99, 1046.5]
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const inicio = ahora + idx * 0.1
        osc.frequency.setValueAtTime(freq, inicio)
        gain.gain.setValueAtTime(0.15, inicio)
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.36)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(inicio)
        osc.stop(inicio + 0.37)
      })
    }
  } catch (e) {}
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
        <Camera size={16} color="#ea580c" /> {etiqueta}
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
              borderRadius: '12px',
              border: '1.5px solid #fdba74',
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
// MASCOTA VIRTUAL PROFESIONAL DE BIENVENIDA E INGRESO (CAPIBARRIO PRO)
// ============================================================================
const BANCO_CONSEJOS_AUTH = {
  login: [
    '👋 ¡Qué alegría verte de nuevo! Ingresa tu correo y clave para conectarte con tu barrio al instante.',
    '⚡ Al iniciar sesión sincronizamos tu GPS en tiempo real sin alterar la dirección oficial de tu casa.',
    '🔄 Recuerda que dentro de la app puedes alternar arriba entre Pedir, Repartir o manejar tu Tienda.'
  ],
  paso1_cliente: [
    '🛒 Como Vecino exploras tiendas a menos de 2 km, armas tu carrito y recibes en minutos.',
    '💬 Negocia el valor del domicilio directamente con repartidores verificados de tu propio sector.',
    '📸 Subir una foto de tu fachada ayuda a que el repartidor identifique tu casa sin demoras.'
  ],
  paso1_repartidor: [
    '🛵 Como Repartidor recibes alertas sonoras en vivo de pedidos listos para recoger cerca de ti.',
    '💰 Tú propones la tarifa del envío y cobras directo al entregar, sin comisiones abusivas.',
    '📍 Tu GPS en tiempo real te da prioridad en las tiendas más cercanas a tu ubicación.'
  ],
  paso1_tendero: [
    '🏪 Como Tendero tu negocio sale destacado en primer lugar como "Nueva Tienda" por 24 horas.',
    '📦 Publica tu catálogo con fotos y precios en segundos; los vecinos de 2 km te verán de inmediato.',
    '🤝 Coordina entregas con repartidores aliados de confianza en el chat integrado de cada pedido.'
  ],
  paso2: [
    '📍 Capturamos tu ubicación GPS exacta para fijar tu casa o tienda oficial en el mapa.',
    '📷 Puedes tomar una foto instantánea de tu fachada o elegir una de tu galería para facilitar las entregas.',
    '🛡️ Tus datos están protegidos y te permiten usar los 3 modos de DomiBarrio con una sola cuenta.'
  ],
  recuperacion: [
    '🔐 Crea una clave nueva de al menos 6 caracteres combinando letras y números.',
    '✅ Apenas la guardes quedarás conectado automáticamente a tu panel de DomiBarrio.'
  ]
}

function MascotaAuth({ contexto, sonidoActivo }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [animando, setAnimando] = useState(false)

  const listaTips = BANCO_CONSEJOS_AUTH[contexto] || BANCO_CONSEJOS_AUTH.login

  useEffect(() => {
    setIndiceTip(0)
  }, [contexto])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % listaTips.length)
    }, 11000)
    return () => clearInterval(timer)
  }, [listaTips.length])

  const siguienteTip = () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setMinimizado(false)
    setAnimando(true)
    setIndiceTip((prev) => (prev + 1) % listaTips.length)
    setTimeout(() => setAnimando(false), 380)
  }

  return (
    <div style={stMascotaAuth.wrap}>
      <button
        type="button"
        onClick={siguienteTip}
        title="Toca a CapiBarrio para ver más consejos"
        style={{
          ...stMascotaAuth.avatarBtn,
          transform: animando ? 'scale(1.1) rotate(-5deg)' : 'scale(1) rotate(0deg)'
        }}
      >
        <svg width="52" height="52" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="capiPelajeBase" cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#d98a3c" />
              <stop offset="60%" stopColor="#a96024" />
              <stop offset="100%" stopColor="#733c12" />
            </radialGradient>
            <radialGradient id="capiHocicoGrad" cx="45%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#eab06b" />
              <stop offset="75%" stopColor="#c47b35" />
              <stop offset="100%" stopColor="#94521c" />
            </radialGradient>
            <linearGradient id="capiGorraGrad" x1="16" y1="10" x2="64" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
            <linearGradient id="capiViseraGrad" x1="14" y1="24" x2="66" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          <ellipse cx="40" cy="73" rx="22" ry="4.5" fill="rgba(124, 45, 18, 0.22)" />
          <path d="M22 61L40 71L58 61L52 55H28L22 61Z" fill="#ea580c" stroke="#5c2109" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M33 60L40 67L47 60" stroke="#fed7aa" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

          <g>
            <ellipse cx="19" cy="28" rx="6" ry="8" transform="rotate(-24 19 28)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.2" />
            <ellipse cx="19.5" cy="28.5" rx="3" ry="4.5" transform="rotate(-24 19.5 28.5)" fill="#592b0c" />
            <ellipse cx="61" cy="28" rx="6" ry="8" transform="rotate(24 61 28)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.2" />
            <ellipse cx="60.5" cy="28.5" rx="3" ry="4.5" transform="rotate(24 60.5 28.5)" fill="#592b0c" />
          </g>

          <rect x="15" y="21" width="50" height="42" rx="21" fill="url(#capiPelajeBase)" stroke="#451a03" strokeWidth="2.4" />

          <path d="M18 39L14.5 41L18.5 43.5L15 46L19.5 47.5" stroke="#5c2c0c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M62 39L65.5 41L61.5 43.5L65 46L60.5 47.5" stroke="#5c2c0c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M27 31C28.5 30 30.5 30 32 31" stroke="#6b3410" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M48 31C49.5 30 51.5 30 53 31" stroke="#6b3410" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M22 52L24.5 54M58 52L55.5 54M30 58L31.5 60M50 58L48.5 60" stroke="#6b3410" strokeWidth="1.5" strokeLinecap="round" />

          <path d="M18 25C18 14.5 27.5 10 40 10C52.5 10 62 14.5 62 25H18Z" fill="url(#capiGorraGrad)" stroke="#5c2109" strokeWidth="2.3" />
          <path d="M31 11.5C30 16 29.5 20 29.5 25M49 11.5C50 16 50.5 20 50.5 25" stroke="#9a3412" strokeWidth="1.4" />
          <circle cx="40" cy="17.5" r="4.3" fill="#ffffff" stroke="#7c2d12" strokeWidth="1.4" />
          <circle cx="40" cy="17.5" r="2" fill="#f97316" />
          <path d="M15 24.5H65L60.5 29.2H19.5L15 24.5Z" fill="url(#capiViseraGrad)" stroke="#5c2109" strokeWidth="1.9" strokeLinejoin="round" />

          <ellipse cx="28.5" cy="37.5" rx="3.3" ry="3.7" fill="#0f172a" />
          <ellipse cx="51.5" cy="37.5" rx="3.3" ry="3.7" fill="#0f172a" />
          <circle cx="29.6" cy="36.2" r="1.2" fill="#ffffff" />
          <circle cx="27.7" cy="38.6" r="0.6" fill="#ffffff" opacity="0.8" />
          <circle cx="52.6" cy="36.2" r="1.2" fill="#ffffff" />
          <circle cx="50.7" cy="38.6" r="0.6" fill="#ffffff" opacity="0.8" />

          <ellipse cx="22.5" cy="43" rx="3.4" ry="1.8" fill="#fb7185" opacity="0.5" />
          <ellipse cx="57.5" cy="43" rx="3.4" ry="1.8" fill="#fb7185" opacity="0.5" />

          <ellipse cx="40" cy="48" rx="12.5" ry="8.8" fill="url(#capiHocicoGrad)" stroke="#451a03" strokeWidth="2" />
          <ellipse cx="35.3" cy="44.8" rx="1.8" ry="1.3" transform="rotate(-15 35.3 44.8)" fill="#3b1604" />
          <ellipse cx="44.7" cy="44.8" rx="1.8" ry="1.3" transform="rotate(15 44.7 44.8)" fill="#3b1604" />
          <path d="M40 47.5V51.2" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M34.5 51.5C36.5 53.8 43.5 53.8 45.5 51.5" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span style={stMascotaAuth.nombreTag}>CapiBarrio</span>
      </button>

      {!minimizado ? (
        <div style={stMascotaAuth.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascotaAuth.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#ea580c" /> Asistente CapiBarrio
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={siguienteTip}
                  style={stMascotaAuth.nextTipBtn}
                  title="Siguiente consejo"
                >
                  Tip {indiceTip + 1}/{listaTips.length} <ChevronRight size={11} />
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
            <p style={stMascotaAuth.bubbleText}>{listaTips[indiceTip]}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={siguienteTip} style={stMascotaAuth.pillExpand}>
          💬 Ver consejos de CapiBarrio ({listaTips.length})
        </button>
      )}
    </div>
  )
}

const stMascotaAuth = {
  wrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '14px',
    background: 'linear-gradient(135deg, #fffaf5 0%, #fff7ed 100%)',
    padding: '9px 11px',
    borderRadius: '18px',
    border: '1.5px solid #fed7aa',
    boxShadow: '0 4px 12px rgba(249, 115, 22, 0.08)'
  },
  avatarBtn: {
    position: 'relative',
    width: '58px',
    height: '58px',
    borderRadius: '18px',
    border: '2px solid #f97316',
    background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, #ffedd5 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
    padding: 0,
    boxShadow: '0 6px 14px rgba(249, 115, 22, 0.24)'
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-6px',
    backgroundColor: '#18181b',
    color: '#fbbf24',
    fontSize: '8.5px',
    fontWeight: '900',
    padding: '1.5px 6px',
    borderRadius: '999px',
    letterSpacing: '0.25px',
    border: '1px solid #f97316'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    border: '1px solid #fde68a',
    borderRadius: '14px',
    padding: '8px 10px',
    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '10px',
    fontWeight: '800',
    color: '#c2410c',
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
    border: '1px solid #fed7aa',
    backgroundColor: '#fff7ed',
    color: '#ea580c',
    borderRadius: '6px',
    padding: '1px 5px',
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
    borderRadius: '6px',
    width: '18px',
    height: '18px',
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
    borderRadius: '12px',
    padding: '8px 12px',
    fontSize: '11.5px',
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
}
button, a, [role="button"] {
  transition: transform 0.12s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}
button:active, a:active, [role="button"]:active {
  transform: scale(0.97);
}
@keyframes subirBurbuja {
  0% { transform: translateY(110vh) scale(0.75) rotate(0deg); opacity: 0; }
  15% { opacity: 0.45; }
  85% { opacity: 0.35; }
  100% { transform: translateY(-20vh) scale(1.15) rotate(18deg); opacity: 0; }
}
@keyframes flotarCaja {
  0%, 100% { transform: translateY(0px) rotate(-6deg); }
  50% { transform: translateY(-14px) rotate(6deg); }
}
@keyframes rodarRepartidor {
  0% { left: 6%; transform: translateY(0px); }
  25% { transform: translateY(-3px); }
  50% { left: 74%; transform: translateY(0px); }
  75% { transform: translateY(-3px); }
  100% { left: 6%; transform: translateY(0px); }
}
@keyframes pulsarRadar {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.65; }
}
@keyframes reboteFlecha {
  0%, 100% { transform: translateX(0px); }
  50% { transform: translateX(6px); }
}
@keyframes entrarPaso {
  0% { opacity: 0; transform: translateY(14px) scale(0.98); }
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
`

function FondoAnimadoBarrio({ intenso = false }) {
  const burbujas = [
    { size: 54, left: '6%', dur: '14s', delay: '0s', bg: 'rgba(255,255,255,0.24)' },
    { size: 32, left: '18%', dur: '11s', delay: '2s', bg: 'rgba(251,191,36,0.26)' },
    { size: 70, left: '34%', dur: '17s', delay: '4s', bg: 'rgba(255,255,255,0.2)' },
    { size: 42, left: '52%', dur: '12s', delay: '1s', bg: 'rgba(249,115,22,0.14)' },
    { size: 64, left: '70%', dur: '16s', delay: '3s', bg: 'rgba(255,255,255,0.22)' },
    { size: 36, left: '86%', dur: '13s', delay: '5s', bg: 'rgba(251,191,36,0.22)' }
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
            border: '1.5px solid rgba(255,255,255,0.4)',
            animation: `subirBurbuja ${b.dur} linear ${b.delay} infinite`
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: '12%', left: '6%', opacity: intenso ? 0.3 : 0.11, animation: 'flotarCaja 4.5s ease-in-out infinite' }}>
        <Package size={42} color={intenso ? '#ffffff' : '#ea580c'} />
      </div>
      <div style={{ position: 'absolute', top: '24%', right: '7%', opacity: intenso ? 0.3 : 0.11, animation: 'flotarCaja 5.2s ease-in-out 1s infinite' }}>
        <ShoppingBag size={38} color={intenso ? '#ffffff' : '#f97316'} />
      </div>
      <div style={{ position: 'absolute', bottom: '16%', left: '8%', opacity: intenso ? 0.28 : 0.1, animation: 'flotarCaja 4.8s ease-in-out 1.8s infinite' }}>
        <Store size={40} color={intenso ? '#ffffff' : '#ea580c'} />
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
          <Sparkles size={14} color="#ea580c" /> {info.esNuevo ? '¡CUENTA CREADA!' : '¡BIENVENIDO DE VUELTA!'}
        </div>

        <h2 style={{ margin: '12px 0 4px', fontSize: '26px', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.5px' }}>
          ¡Hola, <span style={{ color: '#f97316' }}>{info.nombre || 'Vecino'}</span>!
        </h2>
        <p style={{ margin: '0 0 18px', fontSize: '14px', fontWeight: '700', color: '#64748b' }}>
          {rolTexto}
        </p>

        <div style={styles.cinematicaPista}>
          <div style={styles.cinematicaNodoIzq}>
            <Store size={20} color="#ea580c" />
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

  const [modo, setModo] = useState('registro')
  const [pasoRegistro, setPasoRegistro] = useState(1)
  const [rolRegistro, setRolRegistro] = useState('cliente')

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

  const [modalCasa, setModalCasa] = useState(false)
  const [menuNavAbierto, setMenuNavAbierto] = useState(false)
  const [editDirCasa, setEditDirCasa] = useState('')
  const [editGpsCasa, setEditGpsCasa] = useState({ lat: null, lon: null })
  const [editFotoCasa, setEditFotoCasa] = useState(null)
  const [guardandoCasa, setGuardandoCasa] = useState(false)

  const [form, setForm] = useState({
    cedula: '', nombres: '', apellidos: '', usuario: '',
    correo: '', clave: '', confirmarClave: '', nombreTienda: '', direccionTexto: ''
  })

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Detectando ubicación GPS...' })
  const [fotoArchivo, setFotoArchivo] = useState(null)

  const modalCasaRef = useRef(false)
  const vistaActivaRef = useRef(vistaActiva)
  const modoRef = useRef('registro')
  const pasoRegistroRef = useRef(1)
  modalCasaRef.current = modalCasa
  vistaActivaRef.current = vistaActiva
  modoRef.current = modo
  pasoRegistroRef.current = pasoRegistro

  useEffect(() => {
    const manejarClickGlobal = (e) => {
      if (!sonidoActivo) return
      const target = e.target?.closest?.('button, [role="button"], select')
      if (!target || target.disabled) return
      reproducirEfectoUI('tap', false)
    }
    document.addEventListener('pointerdown', manejarClickGlobal, { passive: true })
    return () => document.removeEventListener('pointerdown', manejarClickGlobal)
  }, [sonidoActivo])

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

  // SOLO actualiza lat_actual / lng_actual (GPS en vivo), NUNCA sobrescribe la casa oficial (latitud / longitud)
  const sincronizarGpsAlEntrar = useCallback((userId) => {
    if (!userId || typeof navigator === 'undefined' || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
        setGps((prev) => ({
          ...prev,
          lat,
          lon,
          estado: `Ubicación capturada (${lat.toFixed(4)}, ${lon.toFixed(4)})`
        }))
        const ahoraIso = new Date().toISOString()
        const { error } = await supabase
          .from('perfiles')
          .update({
            lat_actual: lat,
            lng_actual: lon,
            gps_actualizado_en: ahoraIso
          })
          .eq('id', userId)
        if (!error) {
          setPerfil((prev) => (prev ? { ...prev, lat_actual: lat, lng_actual: lon, gps_actualizado_en: ahoraIso } : prev))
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
    setGps((prev) => ({ ...prev, estado: 'Capturando tu ubicación GPS automáticamente...' }))
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (reproducirSonido) {
          reproducirEfectoUI('gps', !sonidoActivo)
        }
        setGps({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          estado: `Ubicación capturada (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        })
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
  }, [sonidoActivo])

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
    reproducirEfectoUI('pop', !sonidoActivo)
    try {
      window.history.pushState({ modoAuth: nuevoModo }, '')
    } catch (e) {}
    setModo(nuevoModo)
    setPasoRegistro(1)
    setMensaje({ tipo: '', texto: '' })
  }

  const seleccionarRolPaso1 = (rol) => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setRolRegistro(rol)
  }

  const avanzarPaso2Registro = () => {
    reproducirEfectoUI('avanzar', !sonidoActivo)
    setMensaje({ tipo: '', texto: '' })
    try {
      window.history.pushState({ modoAuth: 'registro', paso: 2 }, '')
    } catch (e) {}
    setPasoRegistro(2)
    capturarGpsRegistroAuto(true)
  }

  const volverPaso1Registro = () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setMensaje({ tipo: '', texto: '' })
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
    }, 2350)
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
      return setMensaje({ tipo: 'error', texto: 'Escribe primero tu correo electrónico arriba y luego toca "¿Olvidaste tu contraseña?".' })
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
        const { error } = await supabase.from('perfiles').update({ es_repartidor: true }).eq('id', perfil.id)
        if (error) throw error
      }

      if (rolAActivar === 'tendero') {
        if (!nuevoNombreTienda.trim()) {
          reproducirEfectoUI('error', !sonidoActivo)
          return alert('Escribe el nombre de tu tienda')
        }
        let fotoUrl = perfil.foto_fachada_url || ''
        if (fotoTiendaFile) {
          fotoUrl = await subirFachada(perfil.id, fotoTiendaFile)
        }

        const ahoraIso = new Date().toISOString()

        const { error: tiendaErr } = await supabase.from('tiendas').insert([{
          propietario_id: perfil.id,
          nombre_tienda: nuevoNombreTienda.trim(),
          direccion_texto: nuevaDirTienda.trim() || perfil.direccion_texto,
          latitud: gpsTienda.lat || perfil.latitud,
          longitud: gpsTienda.lon || perfil.longitud,
          foto_fachada_url: fotoUrl,
          tienda_abierta: true,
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
      // Verificar que el usuario esté físicamente en el lugar que está fijando (<= 200 m)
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

      const ahoraIso = new Date().toISOString()

      const { error } = await supabase.from('perfiles').update({
        direccion_texto: editDirCasa.trim(),
        latitud: editGpsCasa.lat,
        longitud: editGpsCasa.lon,
        lat_actual: editGpsCasa.lat,
        lng_actual: editGpsCasa.lon,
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

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleRegistro = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (form.clave !== form.confirmarClave) {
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
        setGps({
          lat: latFinal,
          lon: lonFinal,
          estado: `Ubicación capturada (${latFinal.toFixed(4)}, ${lonFinal.toFixed(4)})`
        })
      } catch {
        reproducirEfectoUI('error', !sonidoActivo)
        return setMensaje({ tipo: 'error', texto: 'Activa el GPS de tu dispositivo y toca "Capturar Ubicación GPS" para continuar.' })
      }
    }

    setCargando(true)
    dispararCinematicaRef.current = { esNuevo: true }
    guardarVistaPersistente(rolRegistro)

    try {
      const correoLimpio = form.correo.trim().toLowerCase()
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
            throw new Error('Este correo ya está registrado. Entra por la pestaña "Entrar" con tu contraseña.')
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

      if (!sesionActiva) {
        dispararCinematicaRef.current = null
        reproducirEfectoUI('exito', !sonidoActivo)
        setMensaje({
          tipo: 'exito',
          texto: 'Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta y luego entra por "Entrar".'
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
        usuario: form.usuario.trim().toLowerCase(),
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        cedula: form.cedula.trim(),
        correo: correoLimpio,
        clave_texto: form.clave,
        nombre_tienda: rolRegistro === 'tendero' ? form.nombreTienda.trim() : null,
        direccion_texto: form.direccionTexto.trim(),
        latitud: latFinal,
        longitud: lonFinal,
        lat_actual: latFinal,
        lng_actual: lonFinal,
        gps_actualizado_en: ahoraIso,
        creado_en: ahoraIso,
        ultima_actualizacion_dir: ahoraIso,
        foto_fachada_url: fotoPublicUrl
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
    dispararCinematicaRef.current = { esNuevo: false }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.correo.trim().toLowerCase(),
        password: form.clave
      })
      if (error) throw error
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
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={styles.iconCircle}>
              <KeyRound size={28} color="#ea580c" />
            </div>
            <h2 style={{ margin: '12px 0 4px', fontSize: '22px', fontWeight: '900', color: '#0f172a' }}>
              Crear nueva contraseña
            </h2>
            <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
              Escribe tu nueva clave de acceso para DomiBarrio
            </p>
          </div>

          <MascotaAuth contexto="recuperacion" sonidoActivo={sonidoActivo} />

          {mensaje.texto && (
            <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>
              {mensaje.texto}
            </div>
          )}

          <form onSubmit={handleGuardarNuevaClave} style={styles.form}>
            <input
              type="password"
              placeholder="Nueva contraseña (mín. 6 caracteres)"
              value={nuevaClaveRecup}
              onChange={(e) => setNuevaClaveRecup(e.target.value)}
              required
              minLength={6}
              style={styles.input}
            />
            <input
              type="password"
              placeholder="Confirmar nueva contraseña"
              value={confirmarClaveRecup}
              onChange={(e) => setConfirmarClaveRecup(e.target.value)}
              required
              minLength={6}
              style={styles.input}
            />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>
              {cargando ? 'Guardando clave...' : 'Guardar nueva contraseña'}
            </button>
            <button
              type="button"
              onClick={() => {
                setModoRecuperacion(false)
                window.history.replaceState(null, '', window.location.pathname)
              }}
              style={{ ...styles.tab, width: '100%', marginTop: '4px' }}
            >
              Cancelar
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (session && cargandoPerfil && !perfil) {
    return (
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, textAlign: 'center', position: 'relative', zIndex: 1 }}>
          <div style={styles.iconCircle}>
            <Bike size={30} color="#ea580c" />
          </div>
          <h2 style={{ margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Entrando a DomiBarrio...</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>Preparando tiendas y domicilios a menos de 2 km</p>
        </div>
      </div>
    )
  }

  if (session && perfil) {
    return (
      <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', position: 'relative', overflowX: 'hidden', width: '100%' }}>
        <FondoAnimadoBarrio intenso={false} />

        {cinematica && <CinematicaBienvenida info={cinematica} />}

        {/* BARRA SUPERIOR TIPO APP DE DOMICILIOS */}
        <div style={styles.navWrapper}>
          <div style={styles.navContainer}>
            <div style={styles.brandMini}>
              <div style={styles.brandLogoBox}>
                <Bike size={15} color="#ffffff" />
              </div>
              <div>
                <div style={{ lineHeight: '1.1', fontSize: '14px', fontWeight: '900', color: '#ffffff' }}>
                  Domi<span style={{ color: '#fb923c' }}>Barrio</span>
                </div>
                <div style={styles.liveTagRow}>
                  <span style={styles.liveRadarDot} />
                  <span>2 KM</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', position: 'relative' }}>
              <div style={styles.switcherPill}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('cliente')
                  }}
                  style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}
                >
                  <ShoppingBag size={12} /> Pedir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('repartidor')
                  }}
                  style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}
                >
                  <Bike size={12} /> Repartir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuNavAbierto(false)
                    cambiarVistaRol('tendero')
                  }}
                  style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}
                >
                  <Store size={12} /> Tienda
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
                {menuNavAbierto ? <X size={16} color="#fb923c" /> : <Menu size={16} color="#ffffff" />}
              </button>

              {menuNavAbierto && (
                <>
                  <div
                    onClick={() => setMenuNavAbierto(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 90 }}
                  />
                  <div style={styles.dropdownNav}>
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

        {/* MODAL EDITAR DIRECCIÓN Y FOTO DE CASA */}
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

              <button type="submit" disabled={guardandoCasa} style={{ ...styles.btnPrimary, marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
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
              <PanelRepartidor perfil={{ ...perfil, rol: 'repartidor' }} onCerrarSesion={cerrarSesion} />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={14} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Bike size={30} color="#ea580c" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Activar modo Repartidor</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Usaremos tu cédula ({perfil.cedula}) y datos verificados para que recibas alertas de pedidos en tu barrio.
                  </p>
                  <button type="button" onClick={() => activarRolAdicional('repartidor')} disabled={cargando} style={styles.btnPrimary}>
                    Activar Perfil Repartidor
                  </button>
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
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <button type="button" onClick={() => cambiarVistaRol('cliente')} style={styles.btnBackPill}>
                    <ArrowLeft size={14} /> Volver a Pedir
                  </button>
                  <div style={styles.iconCircle}><Store size={30} color="#ea580c" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a', fontWeight: '900' }}>Abrir mi primera Tienda</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Tu tienda aparecerá <strong>de primera</strong> con el sello <Sparkles size={13} color="#ea580c" style={{ display: 'inline' }} /> <strong>Nueva Tienda</strong> por 24 horas en un radio de <strong>2 km</strong>.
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

                    <button type="submit" disabled={cargando} style={styles.btnPrimary}>
                      {cargando ? 'Publicando...' : 'Publicar mi Tienda ahora'}
                    </button>
                  </form>
                </div>
              </div>
            )
          )}
        </div>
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
        ? 'paso2'
        : `paso1_${rolRegistro}`

  return (
    <div style={styles.authBg}>
      <FondoAnimadoBarrio intenso={true} />

      <div className="anim-card" style={{ ...styles.card, position: 'relative', zIndex: 1 }}>
        <button
          type="button"
          onClick={alternarSonidoGlobal}
          style={styles.btnMuteFloat}
          title={sonidoActivo ? 'Silenciar efectos de sonido' : 'Activar efectos de sonido'}
        >
          {sonidoActivo ? <Volume2 size={15} color="#ea580c" /> : <VolumeX size={15} color="#94a3b8" />}
        </button>

        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <span className="float-pill" style={styles.heroPill}>
            🛵 Entregas ultrarrápidas • Radio 2 km
          </span>
          <h1 style={{ margin: '10px 0 3px', fontSize: '31px', fontWeight: '900', letterSpacing: '-0.8px', color: '#0f172a' }}>
            Domi<span style={{ color: '#f97316' }}>Barrio</span>
          </h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '13.5px', fontWeight: '600' }}>
            Tu tienda y repartidores de confianza en minutos
          </p>

          <div style={styles.escenaBarrio}>
            <div style={styles.nodoEscena}>
              <div style={styles.nodoEscenaIcon}><Store size={15} color="#ea580c" /></div>
              <span style={{ fontSize: '9px', fontWeight: '800', color: '#7c2d12' }}>Tienda</span>
            </div>

            <div style={styles.calleEscena}>
              <div style={styles.repartidorMovil}>
                <div style={styles.motoTagMini}>
                  <Bike size={15} color="#ffffff" />
                  <Package size={10} color="#fde047" />
                </div>
              </div>
            </div>

            <div style={styles.nodoEscena}>
              <div style={{ ...styles.nodoEscenaIcon, backgroundColor: '#dcfce7' }}><Home size={15} color="#16a34a" /></div>
              <span style={{ fontSize: '9px', fontWeight: '800', color: '#14532d' }}>Tu Casa</span>
            </div>
          </div>
        </div>

        <div style={styles.tabGroup}>
          <button type="button" onClick={() => cambiarModoAuth('registro')} style={modo === 'registro' ? styles.tabActive : styles.tab}>
            <UserPlus size={16} /> Crear Cuenta
          </button>
          <button type="button" onClick={() => cambiarModoAuth('login')} style={modo === 'login' ? styles.tabActive : styles.tab}>
            <LogIn size={16} /> Entrar
          </button>
        </div>

        <MascotaAuth contexto={contextoMascotaAuth} sonidoActivo={sonidoActivo} />

        {mensaje.texto && <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>{mensaje.texto}</div>}

        {modo === 'login' ? (
          <form onSubmit={handleLogin} style={{ ...styles.form, animation: 'entrarPaso 0.3s ease' }}>
            <input type="email" name="correo" value={form.correo} placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />
            <input type="password" name="clave" value={form.clave} placeholder="Contraseña" required onChange={handleChange} style={styles.input} />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Conectando...' : 'Entrar a mi barrio'}</button>
            <button
              type="button"
              onClick={handleEnviarRecuperacion}
              disabled={enviandoCorreoRecup}
              style={styles.btnOlvideClave}
            >
              <Mail size={14} /> {enviandoCorreoRecup ? 'Enviando enlace...' : '¿Olvidaste tu contraseña?'}
            </button>
          </form>
        ) : pasoRegistro === 1 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', animation: 'entrarPaso 0.3s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={styles.label}>¿Cómo vas a usar DomiBarrio?</label>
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
              {rolRegistro === 'cliente' && '🛒 Pide mercado, pan o lo que necesites en las tiendas de tu barrio con entrega directa.'}
              {rolRegistro === 'repartidor' && '🛵 Recibe alertas de domicilios cercanos, negocia tu tarifa y gana dinero en tu sector.'}
              {rolRegistro === 'tendero' && '🏪 Publica tus productos gratis y recibe pedidos de vecinos a menos de 2 km.'}
            </div>

            <button type="button" onClick={avanzarPaso2Registro} style={styles.btnContinuarFlecha}>
              <span style={styles.shimmerOverlay} />
              <span>Continuar como {etiquetaRol}</span>
              <span style={styles.flechaCircle}>
                <ArrowRight size={18} color="#ea580c" style={{ animation: 'reboteFlecha 1.1s ease-in-out infinite' }} />
              </span>
            </button>

            <div style={styles.trustFooter}>
              <ShieldCheck size={14} color="#16a34a" />
              <span>Puedes activar los otros roles después con esta misma cuenta</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegistro} style={{ ...styles.form, animation: 'entrarPaso 0.3s ease' }}>
            <div style={styles.paso2TopBar}>
              <button type="button" onClick={volverPaso1Registro} style={styles.btnVolverPaso1}>
                <ArrowLeft size={14} /> Cambiar rol
              </button>
              <span style={styles.rolElegidoChip}>
                {rolRegistro === 'tendero' ? <Store size={13} /> : rolRegistro === 'repartidor' ? <Bike size={13} /> : <ShoppingBag size={13} />}
                {etiquetaRol} • Paso 2/2
              </span>
            </div>

            {rolRegistro === 'tendero' && (
              <input type="text" name="nombreTienda" value={form.nombreTienda} placeholder="Nombre de tu tienda" required onChange={handleChange} style={styles.input} />
            )}

            <input type="text" name="cedula" value={form.cedula} placeholder="Número de Cédula" required onChange={handleChange} style={styles.input} />
            <div style={{ display: 'flex', gap: '10px' }}>
              <input type="text" name="nombres" value={form.nombres} placeholder="Nombres" required onChange={handleChange} style={styles.input} />
              <input type="text" name="apellidos" value={form.apellidos} placeholder="Apellidos" required onChange={handleChange} style={styles.input} />
            </div>
            <input type="text" name="usuario" value={form.usuario} placeholder="Usuario (sin espacios)" required onChange={handleChange} style={styles.input} />
            <input type="email" name="correo" value={form.correo} placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />

            <div style={{ display: 'flex', gap: '10px' }}>
              <input type="password" name="clave" value={form.clave} placeholder="Clave (mín. 6)" required minLength={6} onChange={handleChange} style={styles.input} />
              <input type="password" name="confirmarClave" value={form.confirmarClave} placeholder="Confirmar clave" required minLength={6} onChange={handleChange} style={styles.input} />
            </div>

            <input
              type="text"
              name="direccionTexto"
              value={form.direccionTexto}
              placeholder={rolRegistro === 'tendero' ? 'Dirección de la tienda y barrio' : 'Dirección de tu casa y barrio'}
              required
              onChange={handleChange}
              style={styles.input}
            />

            <button type="button" onClick={obtenerUbicacionGPS} style={gps.lat ? styles.btnGpsOk : styles.btnGps}>
              {gps.lat ? <CheckCircle size={18} /> : <RefreshCw size={18} />}
              {gps.lat ? 'GPS Capturado con éxito (Actualizar)' : 'Capturar Ubicación GPS'}
            </button>
            <small style={{ color: '#64748b', textAlign: 'center', fontSize: '12px' }}>{gps.estado}</small>

            <SelectorFotoFachada
              etiqueta={rolRegistro === 'tendero' ? 'Foto fachada tienda (opcional):' : 'Foto fachada de tu casa (opcional):'}
              archivo={fotoArchivo}
              onSeleccionar={setFotoArchivo}
              sonidoActivo={sonidoActivo}
            />

            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Creando cuenta...' : 'Registrarme ahora'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  authBg: { minHeight: '100vh', background: 'linear-gradient(145deg, #ea580c 0%, #f97316 42%, #fbbf24 100%)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px', position: 'relative', overflow: 'hidden' },
  btnMuteFloat: { position: 'absolute', top: '14px', right: '14px', width: '34px', height: '34px', borderRadius: '50%', backgroundColor: '#fff7ed', border: '1.5px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 5, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
  escenaBarrio: { marginTop: '12px', padding: '8px 14px', background: 'linear-gradient(90deg, #fff7ed 0%, #ffffff 50%, #f0fdf4 100%)', borderRadius: '16px', border: '1.5px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' },
  nodoEscena: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', zIndex: 2 },
  nodoEscenaIcon: { width: '28px', height: '28px', borderRadius: '9px', backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  calleEscena: { flex: 1, height: '26px', margin: '0 10px', borderBottom: '2px dashed #fdba74', position: 'relative' },
  repartidorMovil: { position: 'absolute', bottom: '3px', display: 'flex', alignItems: 'center', animation: 'rodarRepartidor 4.2s ease-in-out infinite' },
  motoTagMini: { backgroundColor: '#18181b', padding: '3px 7px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '3px', boxShadow: '0 3px 8px rgba(0,0,0,0.18)' },

  stepPill: { backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px' },
  rolGroup: { display: 'flex', gap: '10px', marginBottom: '2px' },
  rolBtn: { flex: 1, padding: '13px 8px', border: '2px solid #e2e8f0', borderRadius: '18px', background: '#ffffff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '800', color: '#475569', fontSize: '13.5px' },
  rolActive: { flex: 1, padding: '13px 8px', border: '2.5px solid #f97316', borderRadius: '18px', background: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 100%)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '900', color: '#ea580c', fontSize: '13.5px', boxShadow: '0 10px 22px rgba(249,115,22,0.22)', transform: 'translateY(-3px)' },
  rolSubTag: { fontSize: '10px', fontWeight: '700', opacity: 0.8 },
  rolIconCircle: { width: '42px', height: '42px', borderRadius: '14px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' },
  rolIconCircleActive: { width: '42px', height: '42px', borderRadius: '14px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ea580c', boxShadow: '0 4px 12px rgba(234,88,12,0.2)' },
  rolDescBox: { backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#78350f', padding: '10px 12px', borderRadius: '14px', fontSize: '12.5px', fontWeight: '600', lineHeight: '1.45', textAlign: 'center' },
  btnContinuarFlecha: { position: 'relative', overflow: 'hidden', width: '100%', padding: '13px 16px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 10px 24px rgba(234,88,12,0.36)', marginTop: '2px' },
  flechaCircle: { width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)' },
  shimmerOverlay: { position: 'absolute', top: 0, width: '40%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)', transform: 'skewX(-20deg)', animation: 'brilloBoton 2.4s infinite' },
  trustFooter: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '11.5px', fontWeight: '600', color: '#64748b', marginTop: '2px' },
  paso2TopBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff7ed', padding: '7px 10px', borderRadius: '12px', border: '1px solid #fed7aa' },
  btnVolverPaso1: { background: '#ffffff', color: '#ea580c', border: '1px solid #fdba74', padding: '5px 10px', borderRadius: '9px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  rolElegidoChip: { fontSize: '12px', fontWeight: '800', color: '#9a3412', display: 'inline-flex', alignItems: 'center', gap: '5px' },

  cinematicaOverlay: { position: 'fixed', inset: 0, zIndex: 2000, background: 'linear-gradient(135deg, #ea580c 0%, #f97316 50%, #fbbf24 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' },
  cinematicaCard: { position: 'relative', zIndex: 2, width: '100%', maxWidth: '380px', backgroundColor: '#ffffff', borderRadius: '28px', padding: '26px 22px', textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.3)', border: '2px solid #fed7aa', animation: 'cinematicaPop 0.45s ease forwards' },
  cinematicaBadge: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '900', padding: '5px 12px', borderRadius: '999px' },
  cinematicaPista: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff7ed', border: '2px solid #fdba74', borderRadius: '18px', padding: '14px 14px', marginBottom: '16px', position: 'relative', overflow: 'hidden' },
  cinematicaNodoIzq: { width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaNodoDer: { width: '38px', height: '38px', borderRadius: '12px', backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  cinematicaCalle: { flex: 1, height: '34px', margin: '0 8px', borderBottom: '2.5px dashed #f97316', position: 'relative' },
  cinematicaCorredor: { position: 'absolute', bottom: '3px', animation: 'cinematicaMoto 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards' },
  cinematicaMotoPill: { background: 'linear-gradient(135deg, #18181b 0%, #ea580c 100%)', padding: '5px 9px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '3px', boxShadow: '0 6px 14px rgba(234,88,12,0.4)' },
  cinematicaBarraFondo: { width: '100%', height: '7px', backgroundColor: '#ffedd5', borderRadius: '999px', overflow: 'hidden' },
  cinematicaBarraRelleno: { height: '100%', background: 'linear-gradient(90deg, #f97316, #16a34a)', borderRadius: '999px', animation: 'cinematicaProgreso 2.25s linear forwards' },

  navWrapper: { backgroundColor: '#111827', borderBottom: '2px solid #f97316', padding: '8px 10px', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 6px 20px rgba(17,24,39,0.22)', width: '100%', boxSizing: 'border-box' },
  navContainer: { maxWidth: '480px', width: '100%', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', boxSizing: 'border-box' },
  brandMini: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 },
  brandLogoBox: { width: '26px', height: '26px', borderRadius: '8px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(249,115,22,0.45)', flexShrink: 0 },
  liveTagRow: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '8px', fontWeight: '900', color: '#4ade80', letterSpacing: '0.3px' },
  liveRadarDot: { width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#22c55e', animation: 'pulsarRadar 1.6s ease-in-out infinite' },
  switcherPill: { display: 'flex', backgroundColor: '#1f2937', padding: '3px', borderRadius: '10px', gap: '2px', border: '1px solid #374151' },
  swBtn: { padding: '5px 7px', border: 'none', background: 'transparent', color: '#9ca3af', borderRadius: '7px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' },
  swBtnActive: { padding: '5px 7px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', borderRadius: '7px', fontSize: '11px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px', boxShadow: '0 3px 10px rgba(249,115,22,0.45)', whiteSpace: 'nowrap' },
  btnMenuNav: { backgroundColor: '#1f2937', border: '1px solid #374151', width: '30px', height: '30px', borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  btnMenuNavActive: { backgroundColor: '#27272a', border: '1.5px solid #f97316', width: '30px', height: '30px', borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 },
  dropdownNav: { position: 'absolute', top: '38px', right: 0, backgroundColor: '#1f2937', border: '1.5px solid #374151', borderRadius: '14px', padding: '6px', minWidth: '175px', boxShadow: '0 14px 32px rgba(0,0,0,0.45)', zIndex: 100, display: 'flex', flexDirection: 'column', gap: '4px' },
  dropdownItem: { width: '100%', background: 'transparent', border: 'none', color: '#f8fafc', padding: '9px 10px', borderRadius: '9px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left' },

  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(4px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', padding: '20px', borderRadius: '24px', border: '1.5px solid #fed7aa', boxShadow: '0 24px 50px rgba(0,0,0,0.28)' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackMini: { background: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackPill: { background: '#fff7ed', color: '#ea580c', border: '1.5px solid #fdba74', padding: '6px 12px', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '12px' },
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '440px', padding: '24px', borderRadius: '26px', boxShadow: '0 20px 50px rgba(15,23,42,0.16)', border: '1.5px solid #fed7aa' },
  heroPill: { display: 'inline-block', backgroundColor: '#fef3c7', color: '#b45309', padding: '5px 14px', borderRadius: '20px', fontSize: '11.5px', fontWeight: '800', border: '1px solid #fde68a' },
  iconCircle: { width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#ffedd5', border: '2px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' },
  tabGroup: { display: 'flex', gap: '6px', marginBottom: '14px', backgroundColor: '#f1f5f9', padding: '4px', borderRadius: '14px' },
  tab: { flex: 1, padding: '10px', border: 'none', background: 'transparent', cursor: 'pointer', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#64748b', fontWeight: '700', fontSize: '14px' },
  tabActive: { flex: 1, padding: '10px', border: 'none', background: '#ffffff', cursor: 'pointer', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#ea580c', fontWeight: '900', fontSize: '14px', boxShadow: '0 3px 10px rgba(15,23,42,0.08)' },
  form: { display: 'flex', flexDirection: 'column', gap: '11px' },
  input: { width: '100%', padding: '12px 14px', borderRadius: '13px', border: '1.5px solid #e2e8f0', fontSize: '14px', backgroundColor: '#f8fafc', color: '#0f172a', boxSizing: 'border-box', outline: 'none' },
  label: { fontSize: '13px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnPrimary: { width: '100%', padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '15px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', marginTop: '4px', boxShadow: '0 8px 20px rgba(234,88,12,0.34)' },
  btnOlvideClave: { width: '100%', padding: '10px', backgroundColor: '#fff7ed', color: '#c2410c', border: '1.5px solid #fed7aa', borderRadius: '12px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  btnGps: { padding: '12px', backgroundColor: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#b45309', fontSize: '13.5px' },
  btnGpsOk: { padding: '12px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '13.5px' },
  fileBox: { border: '1.5px solid #fed7aa', padding: '12px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#fff7ed' },
  btnFotoCamara: { flex: 1, padding: '10px 12px', backgroundColor: '#ea580c', color: '#ffffff', border: 'none', borderRadius: '11px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 3px 10px rgba(234,88,12,0.22)' },
  btnFotoGaleria: { flex: 1, padding: '10px 12px', backgroundColor: '#ffffff', color: '#c2410c', border: '1.5px solid #fdba74', borderRadius: '11px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  btnQuitarFoto: { position: 'absolute', top: '6px', right: '6px', backgroundColor: 'rgba(15,23,42,0.78)', color: '#ffffff', border: 'none', borderRadius: '8px', padding: '4px 8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  alertError: { padding: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '13px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' },
  alertExito: { padding: '12px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '13px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }
}