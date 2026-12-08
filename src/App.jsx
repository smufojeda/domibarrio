import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  Store, Bike, ShoppingBag, MapPin, Camera, LogIn, UserPlus,
  CheckCircle, Sparkles, Home, X, Save, Package, KeyRound, Mail,
  ArrowLeft, ArrowRight, Volume2, VolumeX
} from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'

const STORAGE_VISTA_KEY = 'domibarrio_vista_activa'

// ============================================================================
// MOTOR DE EFECTOS DE SONIDO SINTETIZADOS (Web Audio API - Cero archivos extra)
// ============================================================================
function reproducirEfectoUI(tipo = 'pop', silenciado = false) {
  if (silenciado) return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const ahora = ctx.currentTime

    if (tipo === 'pop') {
      // Toque suave y moderno al seleccionar rol o pestaña
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, ahora)
      osc.frequency.exponentialRampToValueAtTime(780, ahora + 0.08)
      gain.gain.setValueAtTime(0.12, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.09)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.09)
    } else if (tipo === 'avanzar') {
      // Sonido dinámico al pulsar la flecha de continuar
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(380, ahora)
      osc.frequency.exponentialRampToValueAtTime(860, ahora + 0.16)
      gain.gain.setValueAtTime(0.15, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.18)
    } else if (tipo === 'gps') {
      // Confirmación cristalina de GPS capturado
      [660, 990].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ahora + idx * 0.08)
        gain.gain.setValueAtTime(0.12, ahora + idx * 0.08)
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + idx * 0.08 + 0.14)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ahora + idx * 0.08)
        osc.stop(ahora + idx * 0.08 + 0.14)
      })
    } else if (tipo === 'cinematica') {
      // Fanfarria triunfal al entrar a la cuenta
      const notas = [523.25, 659.25, 783.99, 1046.5] // Do - Mi - Sol - Do alto
      notas.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const inicio = ahora + idx * 0.11
        osc.frequency.setValueAtTime(freq, inicio)
        gain.gain.setValueAtTime(0.16, inicio)
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.35)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(inicio)
        osc.stop(inicio + 0.36)
      })
    }
  } catch (e) {
    // Ignorar si el navegador bloquea audio sin interacción previa
  }
}

// ============================================================================
// MASCOTA VIRTUAL DE BIENVENIDA E INGRESO (CAPIBARRIO)
// ============================================================================
const CONSEJOS_AUTH_GENERALES = [
  'Con una sola cuenta puedes pedir como Vecino, repartir o abrir tu Tienda 🔄',
  'Conectamos tiendas, repartidores y vecinos reales a menos de 2 km de distancia 📍',
  'Tu ubicación GPS exacta ayuda a que los domicilios lleguen directo a tu puerta 🏡',
  'Trato directo y transparente entre vecinos de confianza, sin intermediarios lejanos 🤝',
  '¡Tócame si quieres leer otro dato rápido sobre DomiBarrio! 🧡'
]

function MascotaAuth({ contexto, sonidoActivo }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [animando, setAnimando] = useState(false)

  const mensajesContextuales = {
    login: '👋 ¡Qué alegría verte de nuevo! Escribe tu correo y clave para entrar a tu barrio.',
    paso1_cliente: '🛒 Como Vecino podrás ver tiendas cercanas, armar tu carrito y negociar el envío.',
    paso1_repartidor: '🛵 Como Repartidor recibirás alertas de pedidos cerca de ti para ganar dinero extra.',
    paso1_tendero: '🏪 Como Tendero tu negocio saldrá destacado 24h como "Nueva Tienda" en 2 km.',
    paso2: '📍 Completa tus datos y toca "Capturar Ubicación GPS" para ubicarte en el mapa del barrio.',
    recuperacion: '🔐 Elige una contraseña segura de al menos 6 caracteres que recuerdes fácilmente.'
  }

  useEffect(() => {
    setIndiceTip(0)
  }, [contexto])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % CONSEJOS_AUTH_GENERALES.length)
    }, 14000)
    return () => clearInterval(timer)
  }, [])

  const tocarMascota = () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    setMinimizado(false)
    setAnimando(true)
    setIndiceTip((prev) => (prev + 1) % CONSEJOS_AUTH_GENERALES.length)
    setTimeout(() => setAnimando(false), 350)
  }

  const mensajeMostrar =
    indiceTip === 0 && mensajesContextuales[contexto]
      ? mensajesContextuales[contexto]
      : CONSEJOS_AUTH_GENERALES[indiceTip]

  return (
    <div style={stMascotaAuth.wrap}>
      <button
        type="button"
        onClick={tocarMascota}
        title="Toca a CapiBarrio para ver consejos"
        style={{
          ...stMascotaAuth.avatarBtn,
          transform: animando ? 'scale(1.12) rotate(-6deg)' : 'scale(1) rotate(0deg)'
        }}
      >
        {/* Capibara anfitrión con visera naranja y pin de barrio */}
        <svg width="42" height="42" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Orejas */}
          <ellipse cx="16" cy="23" rx="4.5" ry="6" transform="rotate(-20 16 23)" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <ellipse cx="48" cy="23" rx="4.5" ry="6" transform="rotate(20 48 23)" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          {/* Cabeza */}
          <rect x="13" y="19" width="38" height="33" rx="16" fill="#b45309" stroke="#451a03" strokeWidth="2.4" />
          {/* Gorra / Visera DomiBarrio */}
          <path d="M16 22C16 14 23 10 32 10C41 10 48 14 48 22H16Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2.2" />
          <path d="M14 22H50L47 25.5H17L14 22Z" fill="#fbbf24" stroke="#7c2d12" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="32" cy="16" r="2.5" fill="#ffffff" />
          {/* Ojos brillantes */}
          <circle cx="23" cy="33" r="2.6" fill="#0f172a" />
          <circle cx="41" cy="33" r="2.6" fill="#0f172a" />
          <circle cx="23.8" cy="32.2" r="0.9" fill="#ffffff" />
          <circle cx="41.8" cy="32.2" r="0.9" fill="#ffffff" />
          {/* Mejillas */}
          <ellipse cx="18.5" cy="37" rx="2.6" ry="1.5" fill="#fb7185" opacity="0.6" />
          <ellipse cx="45.5" cy="37" rx="2.6" ry="1.5" fill="#fb7185" opacity="0.6" />
          {/* Hocico */}
          <ellipse cx="32" cy="40.5" rx="9.5" ry="6.5" fill="#d97706" stroke="#451a03" strokeWidth="1.8" />
          <circle cx="28.5" cy="38.5" r="1.4" fill="#451a03" />
          <circle cx="35.5" cy="38.5" r="1.4" fill="#451a03" />
          <path d="M28 43C29.5 44.8 34.5 44.8 36 43" stroke="#451a03" strokeWidth="1.9" strokeLinecap="round" />
          {/* Pañoleta naranja */}
          <path d="M20 52L32 58L44 52" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
        <span style={stMascotaAuth.nombreTag}>CapiBarrio</span>
      </button>

      {!minimizado ? (
        <div style={stMascotaAuth.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascotaAuth.bubbleHeader}>
              <span>🧡 Guía de CapiBarrio</span>
              <button
                type="button"
                onClick={() => setMinimizado(true)}
                style={stMascotaAuth.minBtn}
                title="Ocultar guía"
              >
                —
              </button>
            </div>
            <p style={stMascotaAuth.bubbleText}>{mensajeMostrar}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={tocarMascota} style={stMascotaAuth.pillExpand}>
          💬 Ayuda de CapiBarrio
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
    backgroundColor: '#fffaf5',
    padding: '8px 10px',
    borderRadius: '18px',
    border: '1.5px solid #fed7aa'
  },
  avatarBtn: {
    position: 'relative',
    width: '52px',
    height: '52px',
    borderRadius: '16px',
    border: '2px solid #f97316',
    backgroundColor: '#ffedd5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'transform 0.25s ease',
    padding: 0,
    boxShadow: '0 4px 10px rgba(249, 115, 22, 0.22)'
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-6px',
    backgroundColor: '#18181b',
    color: '#fbbf24',
    fontSize: '8px',
    fontWeight: '900',
    padding: '1px 5px',
    borderRadius: '999px',
    letterSpacing: '0.2px'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    border: '1px solid #fde68a',
    borderRadius: '14px',
    padding: '7px 10px',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '10px',
    fontWeight: '800',
    color: '#c2410c',
    marginBottom: '2px'
  },
  bubbleText: {
    margin: 0,
    fontSize: '12px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.35'
  },
  minBtn: {
    border: 'none',
    backgroundColor: '#ffedd5',
    color: '#9a3412',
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
    border: '1px dashed #fb923c',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    borderRadius: '12px',
    padding: '7px 11px',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer'
  }
}

const ESTILOS_ANIMACION_BARRIO = `
@keyframes subirBurbuja {
  0% { transform: translateY(110vh) scale(0.75) rotate(0deg); opacity: 0; }
  15% { opacity: 0.55; }
  85% { opacity: 0.45; }
  100% { transform: translateY(-20vh) scale(1.15) rotate(18deg); opacity: 0; }
}
@keyframes flotarCaja {
  0%, 100% { transform: translateY(0px) rotate(-6deg); }
  50% { transform: translateY(-16px) rotate(6deg); }
}
@keyframes rodarRepartidor {
  0% { left: 8%; transform: translateY(0px); }
  25% { transform: translateY(-3px); }
  50% { left: 74%; transform: translateY(0px); }
  75% { transform: translateY(-3px); }
  100% { left: 8%; transform: translateY(0px); }
}
@keyframes pulsarTienda {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.1); }
}
@keyframes reboteFlecha {
  0%, 100% { transform: translateX(0px); }
  50% { transform: translateX(6px); }
}
@keyframes entrarPaso {
  0% { opacity: 0; transform: translateY(18px) scale(0.97); }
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
  0% { opacity: 0; transform: scale(0.75) translateY(16px); }
  70% { opacity: 1; transform: scale(1.04) translateY(-2px); }
  100% { opacity: 1; transform: scale(1) translateY(0px); }
}
`

function FondoAnimadoBarrio({ intenso = false }) {
  const burbujas = [
    { size: 54, left: '6%', dur: '14s', delay: '0s', bg: 'rgba(255,255,255,0.28)' },
    { size: 32, left: '18%', dur: '11s', delay: '2s', bg: 'rgba(251,191,36,0.32)' },
    { size: 70, left: '34%', dur: '17s', delay: '4s', bg: 'rgba(255,255,255,0.22)' },
    { size: 42, left: '52%', dur: '12s', delay: '1s', bg: 'rgba(249,115,22,0.18)' },
    { size: 64, left: '70%', dur: '16s', delay: '3s', bg: 'rgba(255,255,255,0.26)' },
    { size: 36, left: '86%', dur: '13s', delay: '5s', bg: 'rgba(251,191,36,0.28)' },
    { size: 48, left: '92%', dur: '15s', delay: '2.5s', bg: 'rgba(255,255,255,0.2)' }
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
            border: '1.5px solid rgba(255,255,255,0.45)',
            boxShadow: 'inset 0 0 12px rgba(255,255,255,0.4)',
            animation: `subirBurbuja ${b.dur} linear ${b.delay} infinite`
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: '12%', left: '6%', opacity: intenso ? 0.35 : 0.16, animation: 'flotarCaja 4.5s ease-in-out infinite' }}>
        <Package size={44} color={intenso ? '#ffffff' : '#ea580c'} />
      </div>
      <div style={{ position: 'absolute', top: '24%', right: '7%', opacity: intenso ? 0.35 : 0.16, animation: 'flotarCaja 5.2s ease-in-out 1s infinite' }}>
        <ShoppingBag size={40} color={intenso ? '#ffffff' : '#f97316'} />
      </div>
      <div style={{ position: 'absolute', bottom: '16%', left: '8%', opacity: intenso ? 0.32 : 0.14, animation: 'flotarCaja 4.8s ease-in-out 1.8s infinite' }}>
        <Store size={42} color={intenso ? '#ffffff' : '#ea580c'} />
      </div>
      <div style={{ position: 'absolute', bottom: '20%', right: '8%', opacity: intenso ? 0.34 : 0.15, animation: 'flotarCaja 5.6s ease-in-out 0.6s infinite' }}>
        <Package size={38} color={intenso ? '#ffffff' : '#f59e0b'} />
      </div>
    </div>
  )
}

// ============================================================================
// PANTALLA CINEMÁTICA DE BIENVENIDA AL COMPLETAR REGISTRO O LOGIN
// ============================================================================
function CinematicaBienvenida({ info }) {
  const rolTexto =
    info.rol === 'tendero' ? 'Tu Tienda en el Barrio' :
    info.rol === 'repartidor' ? 'Modo Repartidor Activo' :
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

        {/* Pista animada donde el repartidor llega hasta la casa/tienda */}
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

        {/* Barra de carga fluida */}
        <div style={styles.cinematicaBarraFondo}>
          <div style={styles.cinematicaBarraRelleno} />
        </div>
        <span style={{ fontSize: '12px', fontWeight: '700', color: '#9a3412', marginTop: '8px', display: 'block' }}>
          Conectando con tiendas a 2 km...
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

  // Control de autenticación y paso 1 vs paso 2 del registro
  const [modo, setModo] = useState('registro')
  const [pasoRegistro, setPasoRegistro] = useState(1) // 1 = Solo selector de rol, 2 = Formulario
  const [rolRegistro, setRolRegistro] = useState('cliente')
  const [sonidoActivo, setSonidoActivo] = useState(true)

  // Estado de la mini cinemática de entrada
  const [cinematica, setCinematica] = useState(null) // { nombre, rol, esNuevo }
  const dispararCinematicaRef = useRef(null)

  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

  // Estados para recuperación y cambio de contraseña
  const [modoRecuperacion, setModoRecuperacion] = useState(false)
  const [nuevaClaveRecup, setNuevaClaveRecup] = useState('')
  const [confirmarClaveRecup, setConfirmarClaveRecup] = useState('')
  const [enviandoCorreoRecup, setEnviandoCorreoRecup] = useState(false)

  // Formulario para abrir primera tienda
  const [nuevoNombreTienda, setNuevoNombreTienda] = useState('')
  const [nuevaDirTienda, setNuevaDirTienda] = useState('')
  const [gpsTienda, setGpsTienda] = useState({ lat: null, lon: null })
  const [fotoTiendaFile, setFotoTiendaFile] = useState(null)

  // Modal editar dirección/foto de casa del usuario
  const [modalCasa, setModalCasa] = useState(false)
  const [editDirCasa, setEditDirCasa] = useState('')
  const [editGpsCasa, setEditGpsCasa] = useState({ lat: null, lon: null })
  const [editFotoCasa, setEditFotoCasa] = useState(null)
  const [guardandoCasa, setGuardandoCasa] = useState(false)

  const [form, setForm] = useState({
    cedula: '', nombres: '', apellidos: '', usuario: '',
    correo: '', clave: '', confirmarClave: '', nombreTienda: '', direccionTexto: ''
  })

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Sin capturar' })
  const [fotoArchivo, setFotoArchivo] = useState(null)

  const modalCasaRef = useRef(false)
  const vistaActivaRef = useRef(vistaActiva)
  const modoRef = useRef('registro')
  const pasoRegistroRef = useRef(1)
  modalCasaRef.current = modalCasa
  vistaActivaRef.current = vistaActiva
  modoRef.current = modo
  pasoRegistroRef.current = pasoRegistro

  const guardarVistaPersistente = (vista) => {
    try {
      localStorage.setItem(STORAGE_VISTA_KEY, vista)
    } catch (e) {}
  }

  // Interceptar botón "Atrás" físico del celular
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
      if (session) cargarPerfil(session.user.id, true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') {
        setModoRecuperacion(true)
        setMensaje({ tipo: '', texto: '' })
      }
      if (session) {
        cargarPerfil(session.user.id, true)
      } else {
        setPerfil(null)
        setCargandoPerfil(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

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

          // Respeta la pestaña en la que estaba el usuario (ej. al volver de la cámara o recargar);
          // si entra por primera vez sin historial guardado, abre por defecto en 'cliente' (Pedir).
          let vistaInicial =
            vistaGuardada === 'cliente' || vistaGuardada === 'repartidor' || vistaGuardada === 'tendero'
              ? vistaGuardada
              : 'cliente'

          if (vistaInicial === 'tendero' && !data.es_tendero) vistaInicial = 'cliente'
          if (vistaInicial === 'repartidor' && !data.es_repartidor) vistaInicial = 'cliente'

          guardarVistaPersistente(vistaInicial)
          setVistaActiva(vistaInicial)

          // Si el usuario acaba de iniciar sesión o registrarse, lanzar la mini cinemática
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
    try {
      localStorage.removeItem(STORAGE_VISTA_KEY)
    } catch (e) {}
    setVistaActiva('cliente')
    await supabase.auth.signOut()
  }

  // Enviar correo de recuperación desde el login
  const handleEnviarRecuperacion = async () => {
    const correoLimpio = form.correo.trim().toLowerCase()
    if (!correoLimpio) {
      return setMensaje({ tipo: 'error', texto: 'Escribe primero tu correo electrónico arriba y luego toca "¿Olvidaste tu contraseña?".' })
    }
    setEnviandoCorreoRecup(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(correoLimpio, {
        redirectTo: window.location.origin
      })
      if (error) throw error
      setMensaje({
        tipo: 'exito',
        texto: `Te enviamos un enlace a ${correoLimpio}. Ábrelo desde tu correo para crear una contraseña nueva.`
      })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message || 'No se pudo enviar el correo de recuperación.' })
    } finally {
      setEnviandoCorreoRecup(false)
    }
  }

  // Guardar la nueva contraseña cuando el usuario entra desde el enlace del correo
  const handleGuardarNuevaClave = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (nuevaClaveRecup.length < 6) {
      return setMensaje({ tipo: 'error', texto: 'La nueva contraseña debe tener mínimo 6 caracteres.' })
    }
    if (nuevaClaveRecup !== confirmarClaveRecup) {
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

      setNuevaClaveRecup('')
      setConfirmarClaveRecup('')
      setModoRecuperacion(false)
      window.history.replaceState(null, '', window.location.pathname)
      alert('¡Contraseña actualizada con éxito! Ya puedes usar DomiBarrio.')
    } catch (err) {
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
        if (!nuevoNombreTienda.trim()) return alert('Escribe el nombre de tu tienda')
        let fotoUrl = perfil.foto_fachada_url || ''
        if (fotoTiendaFile) {
          fotoUrl = await subirFachada(perfil.id, fotoTiendaFile)
        }

        const { error: tiendaErr } = await supabase.from('tiendas').insert([{
          propietario_id: perfil.id,
          nombre_tienda: nuevoNombreTienda.trim(),
          direccion_texto: nuevaDirTienda.trim() || perfil.direccion_texto,
          latitud: gpsTienda.lat || perfil.latitud,
          longitud: gpsTienda.lon || perfil.longitud,
          foto_fachada_url: fotoUrl,
          tienda_abierta: true,
          creada_en: new Date().toISOString()
        }])
        if (tiendaErr) throw tiendaErr

        const { error: perfErr } = await supabase.from('perfiles').update({
          es_tendero: true,
          tienda_abierta: true,
          nombre_tienda: nuevoNombreTienda.trim(),
          tienda_creada_en: new Date().toISOString()
        }).eq('id', perfil.id)
        if (perfErr) throw perfErr
      }

      await cargarPerfil(perfil.id, false)
      lanzarCinematicaEntrada(perfil.nombres, rolAActivar, true)
      cambiarVistaRol(rolAActivar)
    } catch (err) {
      alert('Error: ' + err.message)
    } finally {
      setCargando(false)
    }
  }

  const abrirModalCasa = () => {
    reproducirEfectoUI('pop', !sonidoActivo)
    try {
      window.history.pushState({ modalApp: 'casa', vistaApp: vistaActiva }, '')
    } catch (e) {}
    setEditDirCasa(perfil.direccion_texto || '')
    setEditGpsCasa({ lat: perfil.latitud, lon: perfil.longitud })
    setEditFotoCasa(null)
    setModalCasa(true)
  }

  const capturarGpsModalCasa = () => {
    if (!navigator.geolocation) return alert('Tu navegador no soporta GPS')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        reproducirEfectoUI('gps', !sonidoActivo)
        setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      },
      () => alert('Activa el GPS para actualizar ubicación'),
      { enableHighAccuracy: true }
    )
  }

  const guardarDatosCasa = async (e) => {
    e.preventDefault()
    setGuardandoCasa(true)
    try {
      let nuevaFotoUrl = perfil.foto_fachada_url || ''
      if (editFotoCasa) {
        nuevaFotoUrl = await subirFachada(perfil.id, editFotoCasa)
      }

      const { error } = await supabase.from('perfiles').update({
        direccion_texto: editDirCasa.trim(),
        latitud: editGpsCasa.lat,
        longitud: editGpsCasa.lon,
        foto_fachada_url: nuevaFotoUrl
      }).eq('id', perfil.id)

      if (error) throw error
      reproducirEfectoUI('gps', !sonidoActivo)
      await cargarPerfil(perfil.id, false)
      cerrarModalCasaConHistorial()
    } catch (err) {
      alert('Error actualizando casa: ' + err.message)
    } finally {
      setGuardandoCasa(false)
    }
  }

  const obtenerUbicacionGPS = () => {
    if (!navigator.geolocation) return setMensaje({ tipo: 'error', texto: 'Tu navegador no soporta GPS.' })
    setGps({ ...gps, estado: 'Buscando ubicación...' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        reproducirEfectoUI('gps', !sonidoActivo)
        setGps({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          estado: `Ubicación capturada (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        })
      },
      () => setGps({ lat: null, lon: null, estado: 'Error: Activa el GPS y da permiso al navegador' }),
      { enableHighAccuracy: true }
    )
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleRegistro = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (form.clave !== form.confirmarClave) return setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' })
    if (!gps.lat || !gps.lon) return setMensaje({ tipo: 'error', texto: 'Debes capturar tu ubicación GPS obligatoriamente.' })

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
        latitud: gps.lat,
        longitud: gps.lon,
        foto_fachada_url: fotoPublicUrl
      }])
      if (dbError) throw dbError

      if (rolRegistro === 'tendero') {
        await supabase.from('tiendas').insert([{
          propietario_id: userId,
          nombre_tienda: form.nombreTienda.trim(),
          direccion_texto: form.direccionTexto.trim(),
          latitud: gps.lat,
          longitud: gps.lon,
          foto_fachada_url: fotoPublicUrl,
          tienda_abierta: true,
          creada_en: ahoraIso
        }])
      }

      await cargarPerfil(userId, true)
    } catch (error) {
      dispararCinematicaRef.current = null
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
      const { error } = await supabase.auth.signInWithPassword({
        email: form.correo.trim().toLowerCase(),
        password: form.clave
      })
      if (error) throw error
    } catch {
      dispararCinematicaRef.current = null
      setMensaje({ tipo: 'error', texto: 'Correo o clave incorrectos.' })
    } finally {
      setCargando(false)
    }
  }

  // PANTALLA DE CAMBIO DE CONTRASEÑA (AL ABRIR ENLACE DEL CORREO)
  if (modoRecuperacion) {
    return (
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={styles.iconCircle}>
              <KeyRound size={28} color="#ea580c" />
            </div>
            <h2 style={{ margin: '12px 0 4px', fontSize: '22px', fontWeight: '800', color: '#0f172a' }}>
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

  // Pantalla de transición mientras carga el perfil
  if (session && cargandoPerfil && !perfil) {
    return (
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, textAlign: 'center', position: 'relative', zIndex: 1 }}>
          <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>Entrando a DomiBarrio...</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>Preparando tu tienda y domicilios del barrio</p>
        </div>
      </div>
    )
  }

  if (session && perfil) {
    return (
      <div style={{ background: 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 35%, #f8fafc 100%)', minHeight: '100vh', position: 'relative' }}>
        <FondoAnimadoBarrio intenso={false} />

        {/* MINI CINEMÁTICA AL TERMINAR REGISTRO O LOGIN */}
        {cinematica && <CinematicaBienvenida info={cinematica} />}

        <div style={styles.navWrapper}>
          <div style={styles.navContainer}>
            <div style={styles.brandMini}>
              <span className="pulse-dot" style={styles.brandDot} />
              <span>Domi<span style={{ color: '#f97316' }}>Barrio</span></span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button type="button" onClick={abrirModalCasa} style={styles.btnCasaNav} title="Editar dirección y foto de mi casa">
                <Home size={14} /> Mi Casa
              </button>

              <div style={styles.switcherPill}>
                <button type="button" onClick={() => cambiarVistaRol('cliente')} style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}>
                  <ShoppingBag size={13} /> Pedir
                </button>
                <button type="button" onClick={() => cambiarVistaRol('repartidor')} style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}>
                  <Bike size={13} /> Repartir
                </button>
                <button type="button" onClick={() => cambiarVistaRol('tendero')} style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}>
                  <Store size={13} /> Tienda
                </button>
              </div>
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
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Dirección y fachada de mi casa</h3>
                </div>
                <button type="button" onClick={cerrarModalCasaConHistorial} style={styles.btnCloseModal}><X size={16} /></button>
              </div>

              <label style={styles.label}>Dirección de tu casa / barrio:</label>
              <input
                type="text"
                value={editDirCasa}
                onChange={(e) => setEditDirCasa(e.target.value)}
                required
                style={{ ...styles.input, marginTop: '4px', marginBottom: '10px' }}
              />

              <button type="button" onClick={capturarGpsModalCasa} style={{ ...styles.btnGpsOk, width: '100%', marginBottom: '10px' }}>
                <MapPin size={16} /> Actualizar GPS actual ({editGpsCasa.lat?.toFixed(4)}, {editGpsCasa.lon?.toFixed(4)})
              </button>

              <div style={styles.fileBox}>
                <label style={styles.label}><Camera size={15} color="#ea580c" /> Cambiar foto de fachada de tu casa (opcional):</label>
                {perfil.foto_fachada_url && !editFotoCasa && (
                  <img src={perfil.foto_fachada_url} alt="Casa actual" style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '10px' }} />
                )}
                <input type="file" accept="image/*" onChange={(e) => setEditFotoCasa(e.target.files?.[0] || null)} />
              </div>

              <button type="submit" disabled={guardandoCasa} style={{ ...styles.btnPrimary, marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <Save size={16} /> {guardandoCasa ? 'Guardando...' : 'Guardar cambios de casa'}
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
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a' }}>Activar modo Repartidor</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Usaremos tu cédula ({perfil.cedula}) y datos de residencia ya verificados para que solicites domicilios en las tiendas de tu barrio.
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
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a' }}>Abrir mi primera Tienda</h2>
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
                        navigator.geolocation?.getCurrentPosition((pos) =>
                          setGpsTienda({ lat: pos.coords.latitude, lon: pos.coords.longitude })
                        )
                      }}
                      style={gpsTienda.lat ? styles.btnGpsOk : styles.btnGps}
                    >
                      <MapPin size={16} /> {gpsTienda.lat ? 'GPS de tienda capturado' : 'Capturar GPS exacto de la tienda (opcional)'}
                    </button>
                    <div style={styles.fileBox}>
                      <label style={styles.label}><Camera size={15} color="#ea580c" /> Foto fachada de la tienda (opcional):</label>
                      <input type="file" accept="image/*" onChange={(e) => setFotoTiendaFile(e.target.files?.[0] || null)} />
                    </div>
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
        {/* Botón sutil para activar/silenciar efectos de sonido */}
        <button
          type="button"
          onClick={() => setSonidoActivo((s) => !s)}
          style={styles.btnMuteFloat}
          title={sonidoActivo ? 'Silenciar sonidos' : 'Activar sonidos'}
        >
          {sonidoActivo ? <Volume2 size={15} color="#ea580c" /> : <VolumeX size={15} color="#94a3b8" />}
        </button>

        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <span className="float-pill" style={styles.heroPill}>🛵 Domicilios locales maximo (2 km)</span>
          <h1 style={{ margin: '10px 0 4px', fontSize: '30px', fontWeight: '800', letterSpacing: '-0.6px', color: '#0f172a' }}>
            Domi<span style={{ color: '#f97316' }}>Barrio</span>
          </h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '14px', fontWeight: '500' }}>Tu tienda de confianza en minutos</p>

          <div style={styles.escenaBarrio}>
            <div style={styles.nodoEscena}>
              <Store size={18} color="#ea580c" />
              <span style={{ fontSize: '9px', fontWeight: '800', color: '#7c2d12' }}>Tienda</span>
            </div>

            <div style={styles.calleEscena}>
              <div style={styles.repartidorMovil}>
                <Bike size={18} color="#18181b" />
                <Package size={12} color="#ea580c" style={{ marginLeft: '-2px', marginTop: '-6px' }} />
              </div>
            </div>

            <div style={styles.nodoEscena}>
              <Home size={18} color="#16a34a" />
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

        {/* MASCOTA ANFITRIONA DE REGISTRO E INGRESO */}
        <MascotaAuth contexto={contextoMascotaAuth} sonidoActivo={sonidoActivo} />

        {mensaje.texto && <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>{mensaje.texto}</div>}

        {modo === 'login' ? (
          <form onSubmit={handleLogin} style={{ ...styles.form, animation: 'entrarPaso 0.35s ease' }}>
            <input type="email" name="correo" value={form.correo} placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />
            <input type="password" name="clave" value={form.clave} placeholder="Contraseña" required onChange={handleChange} style={styles.input} />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Entrando...' : 'Iniciar Sesión'}</button>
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
          /* =================================================================
             PASO 1 DEL REGISTRO: SOLO SELECCIÓN DE ROL + FLECHA PARA CONTINUAR
             ================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', animation: 'entrarPaso 0.35s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={styles.label}>¿Cómo vas a empezar hoy?</label>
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
              </button>
            </div>

            {/* Descripción dinámica del rol seleccionado */}
            <div style={styles.rolDescBox}>
              {rolRegistro === 'cliente' && '🛒 Pide mercado, pan o lo que necesites en las tiendas de tu barrio con envío rápido.'}
              {rolRegistro === 'repartidor' && '🛵 Recibe alertas de domicilios cercanos, negocia tu tarifa y gana dinero en tu sector.'}
              {rolRegistro === 'tendero' && '🏪 Publica tus productos gratis y recibe pedidos de vecinos a menos de 2 km.'}
            </div>

            {/* Botón llamativo con flecha animada para ir al formulario */}
            <button type="button" onClick={avanzarPaso2Registro} style={styles.btnContinuarFlecha}>
              <span style={styles.shimmerOverlay} />
              <span>Continuar como {etiquetaRol}</span>
              <span style={styles.flechaCircle}>
                <ArrowRight size={18} color="#ea580c" style={{ animation: 'reboteFlecha 1.1s ease-in-out infinite' }} />
              </span>
            </button>
          </div>
        ) : (
          /* =================================================================
             PASO 2 DEL REGISTRO: FORMULARIO COMPLETO DEL ROL ELEGIDO
             ================================================================= */
          <form onSubmit={handleRegistro} style={{ ...styles.form, animation: 'entrarPaso 0.35s ease' }}>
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
              {gps.lat ? <CheckCircle size={18} /> : <MapPin size={18} />}
              {gps.lat ? 'GPS Capturado con éxito' : 'Capturar Ubicación GPS'}
            </button>
            <small style={{ color: '#64748b', textAlign: 'center', fontSize: '12px' }}>{gps.estado}</small>

            <div style={styles.fileBox}>
              <label style={styles.label}>
                <Camera size={16} color="#ea580c" /> {rolRegistro === 'tendero' ? 'Foto fachada tienda (opcional):' : 'Foto fachada de tu casa (opcional):'}
              </label>
              <input type="file" accept="image/*" onChange={(e) => setFotoArchivo(e.target.files?.[0] || null)} />
            </div>

            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Creando cuenta...' : 'Registrarme ahora'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  authBg: { minHeight: '100vh', background: 'linear-gradient(135deg, #f97316 0%, #fbbf24 55%, #fff7ed 100%)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px', position: 'relative', overflow: 'hidden' },
  btnMuteFloat: { position: 'absolute', top: '14px', right: '14px', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#fff7ed', border: '1px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 5 },
  escenaBarrio: { marginTop: '12px', padding: '8px 12px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1.5px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' },
  nodoEscena: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', zIndex: 2, animation: 'pulsarTienda 2.5s ease-in-out infinite' },
  calleEscena: { flex: 1, height: '24px', margin: '0 8px', borderBottom: '2px dashed #fdba74', position: 'relative' },
  repartidorMovil: { position: 'absolute', bottom: '2px', display: 'flex', alignItems: 'center', animation: 'rodarRepartidor 4.5s ease-in-out infinite' },

  // Paso 1 y Paso 2 Registro
  stepPill: { backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px' },
  rolGroup: { display: 'flex', gap: '10px', marginBottom: '2px' },
  rolBtn: { flex: 1, padding: '14px 8px', border: '2px solid #e2e8f0', borderRadius: '16px', background: '#ffffff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px', fontWeight: '700', color: '#64748b', fontSize: '13.5px', transition: 'all 0.2s ease' },
  rolActive: { flex: 1, padding: '14px 8px', border: '2.5px solid #f97316', borderRadius: '16px', background: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 100%)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px', fontWeight: '900', color: '#ea580c', fontSize: '13.5px', boxShadow: '0 8px 20px rgba(249,115,22,0.22)', transform: 'translateY(-3px)', transition: 'all 0.2s ease' },
  rolIconCircle: { width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' },
  rolIconCircleActive: { width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ea580c', boxShadow: '0 4px 10px rgba(234,88,12,0.18)' },
  rolDescBox: { backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#78350f', padding: '10px 12px', borderRadius: '12px', fontSize: '12.5px', fontWeight: '600', lineHeight: '1.45', textAlign: 'center' },
  btnContinuarFlecha: { position: 'relative', overflow: 'hidden', width: '100%', padding: '13px 16px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '16px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 8px 22px rgba(234,88,12,0.38)', marginTop: '2px' },
  flechaCircle: { width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.15)' },
  shimmerOverlay: { position: 'absolute', top: 0, width: '40%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)', transform: 'skewX(-20deg)', animation: 'brilloBoton 2.4s infinite' },
  paso2TopBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff7ed', padding: '7px 10px', borderRadius: '12px', border: '1px solid #fed7aa' },
  btnVolverPaso1: { background: '#ffffff', color: '#ea580c', border: '1px solid #fdba74', padding: '5px 10px', borderRadius: '9px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  rolElegidoChip: { fontSize: '12px', fontWeight: '800', color: '#9a3412', display: 'inline-flex', alignItems: 'center', gap: '5px' },

  // Cinemática de bienvenida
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

  navWrapper: { backgroundColor: '#18181b', borderBottom: '2px solid #f97316', padding: '10px 12px', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 4px 16px rgba(24,24,27,0.18)' },
  navContainer: { maxWidth: '480px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' },
  brandMini: { fontWeight: '800', fontSize: '15px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px', letterSpacing: '-0.3px' },
  brandDot: { width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#f97316' },
  btnCasaNav: { backgroundColor: '#27272a', color: '#fbbf24', border: '1px solid #52525b', padding: '6px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  switcherPill: { display: 'flex', backgroundColor: '#27272a', padding: '3px', borderRadius: '12px', gap: '3px' },
  swBtn: { padding: '6px 9px', border: 'none', background: 'transparent', color: '#a1a1aa', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  swBtnActive: { padding: '6px 9px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', borderRadius: '9px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 3px 10px rgba(249,115,22,0.45)' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(3px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', padding: '20px', borderRadius: '22px', border: '1.5px solid #fed7aa', boxShadow: '0 20px 45px rgba(0,0,0,0.25)' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackMini: { background: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnBackPill: { background: '#fff7ed', color: '#ea580c', border: '1.5px solid #fdba74', padding: '6px 12px', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', marginBottom: '12px' },
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '440px', padding: '26px', borderRadius: '24px', boxShadow: '0 16px 40px rgba(15,23,42,0.12)', border: '1px solid #fed7aa' },
  heroPill: { display: 'inline-block', backgroundColor: '#fef3c7', color: '#b45309', padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '800', border: '1px solid #fde68a' },
  iconCircle: { width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#ffedd5', border: '2px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' },
  tabGroup: { display: 'flex', gap: '8px', marginBottom: '14px', backgroundColor: '#fff7ed', padding: '5px', borderRadius: '14px', border: '1px solid #fed7aa' },
  tab: { flex: 1, padding: '10px', border: 'none', background: 'transparent', cursor: 'pointer', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#78716c', fontWeight: '600', fontSize: '14px' },
  tabActive: { flex: 1, padding: '10px', border: 'none', background: '#ffffff', cursor: 'pointer', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#ea580c', fontWeight: '800', fontSize: '14px', boxShadow: '0 3px 8px rgba(249,115,22,0.15)' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid #e2e8f0', fontSize: '14px', backgroundColor: '#f8fafc', color: '#0f172a', boxSizing: 'border-box' },
  label: { fontSize: '13px', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnPrimary: { width: '100%', padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '6px', boxShadow: '0 6px 18px rgba(234,88,12,0.35)' },
  btnOlvideClave: { width: '100%', padding: '10px', backgroundColor: '#fff7ed', color: '#c2410c', border: '1.5px solid #fed7aa', borderRadius: '12px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  btnGps: { padding: '12px', backgroundColor: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '700', color: '#b45309', fontSize: '14px' },
  btnGpsOk: { padding: '12px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '14px' },
  fileBox: { border: '1.5px solid #fed7aa', padding: '12px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#fff7ed' },
  alertError: { padding: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' },
  alertExito: { padding: '12px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }
}