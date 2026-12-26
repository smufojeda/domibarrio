import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  Bike, Send, CheckCircle, Clock, Power, Navigation, PackageCheck,
  Hand, Star, ShieldAlert, DollarSign, XCircle, MessageSquare, Zap, X, ArrowLeft,
  Camera, MapPin, Wallet, AlertTriangle, History, Sparkles, ChevronRight, CreditCard, Crown,
  Volume2, VolumeX, Store, Unlink, Menu, LogOut, Eye, EyeOff
} from 'lucide-react'
import ChatPedido, { registrarEventoChat, subirFotoEvidenciaChat } from './ChatPedido'
import MapaPedido from './MapaPedido'
import { sonarPedidoEntregado, sonarAlertaNueva } from './sonidos'
import { lanzarNotificacionNativa } from './notificaciones'
import { useGpsObligatorio, AvisoGpsObligatorio } from './useGpsObligatorio'
import ModalTuPlan, { BannerTuPlan } from './components/ModalTuPlan'
import TarjetaImpulsoBarrio from './components/TarjetaImpulsoBarrio'
import MapaFlotante from './components/MapaFlotante'
import * as MonedasLatam from './utils/monedasLatam'

const MOTIVOS_CANCELACION_REPARTIDOR = [
  'Problema mecánico con la moto / bicicleta',
  'Imprevisto personal urgente en el camino',
  'Tiempo de espera demasiado largo',
  'No logramos acuerdo con el valor del envío'
]

const MENSAJES_RAPIDOS_REPARTIDOR = [
  '🛵 Voy en camino hacia allá',
  '🏪 Ya llegué a la tienda',
  '📦 Ya salí con el pedido',
  '🚪 Estoy afuera / en la portería'
]

const PERIODOS_GANANCIAS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'ayer', label: 'Ayer' },
  { id: '7dias', label: '7 días' },
  { id: '1mes', label: '1 mes' }
]

const CONSEJOS_REPARTIDOR_GENERALES = [
  'Un saludo amable al tendero y al vecino te abre puertas y suma 5 estrellas ⭐',
  'Cuida cada bolsa de la tienda en el camino como si fuera tu propio mercado 📦',
  'Si hay tráfico o demora, usa los mensajes rápidos: avisar a tiempo evita molestias 💬',
  'Carga buen sencillo en efectivo para dar vueltas rápido al llegar donde el cliente 💵',
  '¡Tócame para ver otro consejo de ruta, tiendas y atención al vecino! 🛵'
]

const INACTIVIDAD_OFFLINE_MS = 15 * 60 * 1000 // 15 minutos sin actividad

const CSS_RESPONSIVE_REPARTIDOR = `
  .pr-card {
    box-sizing: border-box;
  }
  @keyframes prFadeIn {
    from { opacity: 0; transform: translateY(-6px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .pr-menu-panel {
    animation: prFadeIn 0.16s ease-out;
  }
  .pr-menu-item:hover {
    background-color: #fff7ed !important;
  }
  @media (max-width: 440px) {
    .pr-card {
      padding: 15px 13px !important;
      border-radius: 20px !important;
    }
    .pr-periodos-row {
      display: grid !important;
      grid-template-columns: repeat(2, 1fr) !important;
      gap: 6px !important;
    }
    .pr-pay-row {
      flex-direction: column !important;
      gap: 6px !important;
    }
    .pr-maps-row {
      flex-direction: column !important;
    }
    .pr-actions-row {
      flex-direction: column !important;
    }
    .pr-tienda-card {
      flex-wrap: wrap !important;
      gap: 10px !important;
    }
    .pr-tienda-action {
      width: 100% !important;
      justify-content: center !important;
    }
    .pr-modal-box {
      padding: 16px 14px !important;
      border-radius: 18px !important;
    }
  }
`

/* ============================================================================
   ADAPTADOR DE MONEDA LATAM (ALINEADO CON monedasLatam.js Y PanelCliente.jsx)
============================================================================ */
function obtenerInfoMoneda(perfil, monedaOPaisOverride = null) {
  const codigo =
    monedaOPaisOverride ||
    perfil?.pais_codigo ||
    perfil?.moneda_codigo ||
    'CO'

  const cfg =
    (typeof MonedasLatam.obtenerConfigMoneda === 'function' && MonedasLatam.obtenerConfigMoneda(codigo)) ||
    (typeof MonedasLatam.obtenerMoneda === 'function' && MonedasLatam.obtenerMoneda(codigo, perfil?.pais_codigo || 'CO')) ||
    (typeof MonedasLatam.getMoneda === 'function' && MonedasLatam.getMoneda(codigo, perfil?.pais_codigo || 'CO')) ||
    MonedasLatam.MONEDAS_LATAM?.[codigo] ||
    MonedasLatam.PAISES_LATAM?.[codigo] ||
    {}

  const codigoPais = cfg.paisCodigo || perfil?.pais_codigo || 'CO'
  const codigoMoneda = cfg.moneda || perfil?.moneda_codigo || 'COP'
  const esColombia = codigoPais === 'CO' || codigoMoneda === 'COP'

  const domiBase = Number(cfg.domiBase ?? cfg.base ?? (esColombia ? 1000 : 1))
  const domiMax = Number(cfg.domiMax ?? cfg.max ?? domiBase * 15)
  const step = Number(cfg.step ?? cfg.paso ?? (domiBase >= 100 ? 100 : domiBase >= 10 ? 5 : 0.5))
  const decimales = Number(cfg.decimales ?? (domiBase < 1 || step < 1 ? 2 : 0))
  const simbolo = cfg.simbolo || '$'
  const locale = cfg.locale || (esColombia ? 'es-CO' : 'es-419')

  const rawB1 = typeof cfg.billetera1 === 'object' ? cfg.billetera1?.label : cfg.billetera1
  const rawB2 = typeof cfg.billetera2 === 'object' ? cfg.billetera2?.label : cfg.billetera2

  const billetera1ConIcono = rawB1 || (esColombia ? '📱 Nequi' : '💳 Billetera Digital')
  const billetera2ConIcono = rawB2 || (esColombia ? '🔴 Daviplata' : '🏦 Transferencia')
  const billetera1 = billetera1ConIcono.replace(/^[^\p{L}\p{N}]+/u, '').trim() || billetera1ConIcono
  const billetera2 = billetera2ConIcono.replace(/^[^\p{L}\p{N}]+/u, '').trim() || billetera2ConIcono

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
    codigoMoneda,
    codigoPais,
    esColombia,
    domiBase,
    domiMax,
    step,
    decimales,
    simbolo,
    billetera1,
    billetera2,
    billetera1ConIcono,
    billetera2ConIcono,
    fmt
  }
}

async function comprimirImagenEvidencia(archivo, maxAncho = 850, calidad = 0.78) {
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
      if (!ctx) {
        resolve(archivo)
        return
      }

      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(archivo)
            return
          }
          const nombreBase = (archivo.name || 'evidencia').replace(/\.[^/.]+$/, '')
          const comprimido = new File([blob], `${nombreBase}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now()
          })
          resolve(comprimido)
        },
        'image/jpeg',
        calidad
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(urlTemp)
      resolve(archivo)
    }

    img.src = urlTemp
  })
}

function MascotaRepartidor({ contexto, nombreRepartidor, libresCount, infoMoneda }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [animando, setAnimando] = useState(false)

  const mensajesContextuales = {
    sin_tokens: `👑 ¡Ey ${nombreRepartidor}! Te quedaste sin tokens disponibles. Recarga tu paquete en "Tu Plan" para volver a rodar.`,
    offline: `¡Hola ${nombreRepartidor}! ⚪ Estás Offline. Activa "En turno" cuando estés listo para rodar y ganar domicilios.`,
    esperando_tienda: '⏳ Postulación enviada. Ten paciencia mientras la tienda revisa y te asigna el pedido.',
    negociando: `🤝 Elige cómo deseas cobrar tu envío (Efectivo, ${infoMoneda.billetera1} o ${infoMoneda.billetera2}) y negocia con respeto con el vecino.`,
    comprando: '🏪 Ya estás en la tienda. Saluda con amabilidad y verifica que el pedido esté completo.',
    en_camino: '🚦 ¡Vas en camino! Conduce con precaución y avisa al vecino cuando estés afuera.',
    pedidos_libres: `🔔 ¡Hay ${libresCount} domicilio(s) libre(s)! Postúlate rápido y brinda un servicio de 5 estrellas.`,
    en_turno_libre: '🟢 Estás en turno y con GPS activo. Mantente cerca de tus tiendas aliadas para recibir alertas.'
  }

  const totalTips = CONSEJOS_REPARTIDOR_GENERALES.length + 1

  useEffect(() => {
    setIndiceTip(0)
  }, [contexto])

  useEffect(() => {
    const timer = setInterval(() => {
      setIndiceTip((prev) => (prev + 1) % totalTips)
    }, 12000)
    return () => clearInterval(timer)
  }, [totalTips])

  const tocarMascota = () => {
    setMinimizado(false)
    setAnimando(true)
    setIndiceTip((prev) => (prev + 1) % totalTips)
    setTimeout(() => setAnimando(false), 350)
  }

  const mensajeMostrar =
    indiceTip === 0 && mensajesContextuales[contexto]
      ? mensajesContextuales[contexto]
      : CONSEJOS_REPARTIDOR_GENERALES[(indiceTip - 1 + CONSEJOS_REPARTIDOR_GENERALES.length) % CONSEJOS_REPARTIDOR_GENERALES.length]

  return (
    <div style={stMascota.wrap}>
      <button
        type="button"
        onClick={tocarMascota}
        title="Toca a CapiRuta para otro consejo"
        style={{
          ...stMascota.avatarBtn,
          transform: animando ? 'scale(1.1) rotate(-5deg)' : 'scale(1) rotate(0deg)'
        }}
      >
        <svg width="46" height="46" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="capiPelajeGrad" cx="42%" cy="35%" r="68%">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="60%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#451a03" />
            </radialGradient>
            <linearGradient id="capiCascoGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id="capiVisorGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="50%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <ellipse cx="40" cy="74" rx="22" ry="4" fill="rgba(69, 26, 3, 0.22)" />
          <ellipse cx="19" cy="30" rx="5.5" ry="7.5" transform="rotate(-22 19 30)" fill="#78350f" stroke="#451a03" strokeWidth="2.2" />
          <ellipse cx="61" cy="30" rx="5.5" ry="7.5" transform="rotate(22 61 30)" fill="#78350f" stroke="#451a03" strokeWidth="2.2" />
          <rect x="16" y="25" width="48" height="40" rx="20" fill="url(#capiPelajeGrad)" stroke="#451a03" strokeWidth="2.4" />
          <path d="M16 33C16 17 26 10 40 10C54 10 64 17 64 33H16Z" fill="url(#capiCascoGrad)" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M29 11.5H51L48.5 19.5H31.5L29 11.5Z" fill="#fbbf24" />
          <path d="M18 29.5H62L58.5 37H21.5L18 29.5Z" fill="url(#capiVisorGrad)" stroke="#fb923c" strokeWidth="1.2" />
          <path d="M24 32.5H38" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <path d="M42 32.5H47" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
          <circle cx="28.5" cy="43.5" r="3" fill="#0f172a" />
          <circle cx="51.5" cy="43.5" r="3" fill="#0f172a" />
          <circle cx="29.5" cy="42.4" r="1.1" fill="#ffffff" />
          <circle cx="52.5" cy="42.4" r="1.1" fill="#ffffff" />
          <ellipse cx="40" cy="52" rx="12" ry="8" fill="#f59e0b" stroke="#451a03" strokeWidth="2" />
          <circle cx="35.5" cy="49.5" r="1.6" fill="#451a03" />
          <circle cx="44.5" cy="49.5" r="1.6" fill="#451a03" />
          <path d="M35 55C37 57.2 43 57.2 45 55" stroke="#451a03" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M24 64L40 71.5L56 64" fill="#16a34a" stroke="#14532d" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="40" cy="67.5" r="2.5" fill="#fbbf24" />
        </svg>
        <span style={stMascota.nombreTag}>CapiRuta</span>
      </button>

      {!minimizado ? (
        <div style={stMascota.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascota.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#ea580c" /> CapiRuta
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button type="button" onClick={tocarMascota} style={stMascota.nextTipBtn} title="Siguiente consejo">
                  Tip {indiceTip + 1}/{totalTips} <ChevronRight size={11} />
                </button>
                <button type="button" onClick={() => setMinimizado(true)} style={stMascota.minBtn} title="Ocultar globo">
                  —
                </button>
              </div>
            </div>
            <p style={stMascota.bubbleText}>{mensajeMostrar}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={tocarMascota} style={stMascota.pillExpand}>
          💬 Consejo de CapiRuta ({totalTips})
        </button>
      )}
    </div>
  )
}

const stMascota = {
  wrap: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', background: 'linear-gradient(135deg, #fffaf5 0%, #fff7ed 100%)', padding: '10px 12px', borderRadius: '18px', border: '1px solid #fed7aa', boxShadow: '0 2px 10px rgba(234, 88, 12, 0.06)' },
  avatarBtn: { position: 'relative', width: '52px', height: '52px', borderRadius: '16px', border: '2px solid #ea580c', background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, #ffedd5 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, transition: 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)', padding: 0, boxShadow: '0 4px 12px rgba(234, 88, 12, 0.18)' },
  nombreTag: { position: 'absolute', bottom: '-6px', backgroundColor: '#0f172a', color: '#fbbf24', fontSize: '9px', fontWeight: '900', padding: '1.5px 6px', borderRadius: '999px', letterSpacing: '0.3px', border: '1px solid #ea580c' },
  bubble: { flex: 1, backgroundColor: '#ffffff', border: '1px solid #fde68a', borderRadius: '14px', padding: '9px 11px', boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)' },
  bubbleHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: '800', color: '#c2410c', marginBottom: '3px' },
  bubbleText: { margin: 0, fontSize: '13px', fontWeight: '600', color: '#334155', lineHeight: '1.4' },
  nextTipBtn: { border: '1px solid #fed7aa', backgroundColor: '#fff7ed', color: '#ea580c', borderRadius: '6px', padding: '2px 6px', fontSize: '10.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '2px' },
  minBtn: { border: 'none', backgroundColor: '#f1f5f9', color: '#64748b', borderRadius: '6px', width: '20px', height: '20px', fontSize: '12px', fontWeight: '900', cursor: 'pointer', lineHeight: '1', padding: 0 },
  pillExpand: { border: '1.5px dashed #fb923c', backgroundColor: '#ffffff', color: '#c2410c', borderRadius: '12px', padding: '9px 12px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', flex: 1, textAlign: 'left' }
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return null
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

function formatearDistancia(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return null
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(2)} km`
}

function abrirGoogleMaps(lat, lng, etiqueta = '') {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    alert('No hay coordenadas disponibles para abrir el mapa.')
    return
  }
  const destino = encodeURIComponent(`${lat},${lng}`)
  const url = etiqueta
    ? `https://www.google.com/maps/search/?api=1&query=${destino}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destino}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

export default function PanelRepartidor({ perfil, onCerrarSesion }) {
  if (!perfil) return null

  const { estadoGps, coords: coordsGps, precision, errorDetalle, reintentarGps } = useGpsObligatorio({
    perfilId: perfil.id,
    activo: true
  })

  const [menuAbierto, setMenuAbierto] = useState(false)
  const [modalDeudasAbierto, setModalDeudasAbierto] = useState(false)
  const [modalGananciasAbierto, setModalGananciasAbierto] = useState(false)
  const [silenciado, setSilenciado] = useState(false)
  const silenciadoRef = useRef(silenciado)
  silenciadoRef.current = silenciado

  const [coordsLiveWatch, setCoordsLiveWatch] = useState(null)
  const latActual = coordsLiveWatch?.lat ?? coordsGps?.lat ?? perfil.latitud
  const lonActual = coordsLiveWatch?.lon ?? coordsGps?.lon ?? perfil.longitud
  const gpsListo = estadoGps === 'activo' || Boolean(coordsLiveWatch)

  const [disponible, setDisponible] = useState(Boolean(perfil.disponible))
  const [cambiandoEstado, setCambiandoEstado] = useState(false)

  // Auto-offline inteligente (15 min sin actividad)
  const [modalSiguesEnLinea, setModalSiguesEnLinea] = useState(false)
  const [segundosAutoOffline, setSegundosAutoOffline] = useState(60)
  const ultimaActividadLocalRef = useRef(Date.now())

  // Estados de Plan, Tokens y Modo Prueba / Cobro Oficial
  const [perfilVivo, setPerfilVivo] = useState(perfil)
  const [configApp, setConfigApp] = useState(null)
  const [modalPlanAbierto, setModalPlanAbierto] = useState(false)

  const correoActual = String(perfilVivo?.correo || perfil?.correo || perfilVivo?.email || perfil?.email || '').trim().toLowerCase()
  const esCuentaPruebas = correoActual === 'pruebas@gmail.com'

  const [tiendasCercanas, setTiendasCercanas] = useState([])
  const [mostrarTiendas, setMostrarTiendas] = useState(true)
  const [tabTiendas, setTabTiendas] = useState('verificado') // 'verificado' | 'no_verificado'
  const [misSolicitudes, setMisSolicitudes] = useState({})
  const [pedidoActivo, setPedidoActivo] = useState(null)
  const [pedidosLibres, setPedidosLibres] = useState([])
  const [entregasHistorial, setEntregasHistorial] = useState([])
  const [periodoGanancias, setPeriodoGanancias] = useState('hoy')

  // Mini-panel "Me deben las tiendas"
  const [procesandoDeudaTiendaId, setProcesandoDeudaTiendaId] = useState(null)
  const [tiendaDesvincularPrompt, setTiendaDesvincularPrompt] = useState(null)

  // Moneda LATAM
  const moneda = obtenerInfoMoneda(perfilVivo, pedidoActivo?.moneda_codigo || null)
  const { domiBase, domiMax, step, simbolo, fmt, billetera1, billetera2, esColombia } = moneda

  // Método de cobro del domicilio + datos guardados del repartidor
  const [metodoCobroDomi, setMetodoCobroDomi] = useState('efectivo')
  const [nequiRepInput, setNequiRepInput] = useState(perfil.nequi || '')
  const [titularNequiRepInput, setTitularNequiRepInput] = useState(perfil.titular_nequi || `${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim())
  const [daviplataRepInput, setDaviplataRepInput] = useState(perfil.daviplata || '')
  const [titularDaviplataRepInput, setTitularDaviplataRepInput] = useState(perfil.titular_daviplata || `${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim())

  const [modalBilleteraPerfil, setModalBilleteraPerfil] = useState(false)
  const [guardandoBilleteraPerfil, setGuardandoBilleteraPerfil] = useState(false)

  const [modalHistorialChats, setModalHistorialChats] = useState(false)
  const [historialChatsPedidos, setHistorialChatsPedidos] = useState([])
  const [pedidoChatHistorialSel, setPedidoChatHistorialSel] = useState(null)
  const [cargandoHistorialChats, setCargandoHistorialChats] = useState(false)

  const [modalEvidencia, setModalEvidencia] = useState(null)
  const [fotoEvidencia, setFotoEvidencia] = useState(null)
  const [previewEvidencia, setPreviewEvidencia] = useState(null)
  const [notaEvidencia, setNotaEvidencia] = useState('')
  const [procesandoEvidencia, setProcesandoEvidencia] = useState(false)

  const [todasResenas, setTodasResenas] = useState([])
  const [modalVerResenas, setModalVerResenas] = useState(null)

  const [pedidoParaCalificar, setPedidoParaCalificar] = useState(null)
  const [pasoCalificacion, setPasoCalificacion] = useState('cliente')
  const [estrellasCliente, setEstrellasCliente] = useState(0)
  const [comentarioCliente, setComentarioCliente] = useState('')
  const [estrellasTienda, setEstrellasTienda] = useState(0)
  const [comentarioTienda, setComentarioTienda] = useState('')
  const [enviandoCalif, setEnviandoCalif] = useState(false)
  const [errorCalif, setErrorCalif] = useState('')

  const [modalCancelarDomi, setModalCancelarDomi] = useState(false)
  const [motivoCancelacion, setMotivoCancelacion] = useState(MOTIVOS_CANCELACION_REPARTIDOR[0])
  const [cancelandoDomi, setCancelandoDomi] = useState(false)

  const [mostrarInputNegociar, setMostrarInputNegociar] = useState(false)
  const [precioManual, setPrecioManual] = useState('')
  const [enviandoOferta, setEnviandoOferta] = useState(false)
  const [toastAviso, setToastAviso] = useState(null)

  const prevEstadoRef = useRef(null)
  const prevPedidoIdRef = useRef(null)
  const prevLibresCountRef = useRef(0)
  const ultimoEnvioGpsRef = useRef({ ts: 0, lat: null, lon: null })

  const sistemaTokensActivo =
    configApp?.modo_sistema === 'cobro_oficial' || Boolean(perfilVivo?.modo_prueba_activo)
  const tokensDisponibles = Number(perfilVivo?.tokens_repartidor ?? 0)
  const bloqueadoSinTokens = sistemaTokensActivo && tokensDisponibles <= 0

  const formatearMetodoDomiEtiqueta = (metodo) => {
    if (metodo === 'nequi') return billetera1
    if (metodo === 'daviplata') return billetera2
    if (metodo === 'cualquiera') return `Efectivo / ${billetera1} / ${billetera2}`
    return 'Efectivo'
  }

  function mostrarToast(texto) {
    setToastAviso(texto)
    setTimeout(() => setToastAviso(null), 4000)
  }

  /* ============================================================================
     AUTO-OFFLINE INTELIGENTE (15 MINUTOS SIN ACTIVIDAD)
  ============================================================================ */
  useEffect(() => {
    const marcarActividad = () => {
      ultimaActividadLocalRef.current = Date.now()
    }
    window.addEventListener('pointerdown', marcarActividad, { passive: true })
    window.addEventListener('keydown', marcarActividad, { passive: true })
    window.addEventListener('scroll', marcarActividad, { passive: true })

    return () => {
      window.removeEventListener('pointerdown', marcarActividad)
      window.removeEventListener('keydown', marcarActividad)
      window.removeEventListener('scroll', marcarActividad)
    }
  }, [])

  useEffect(() => {
    if (!disponible || pedidoActivo) {
      setModalSiguesEnLinea(false)
      return
    }
    const chequear = setInterval(() => {
      if (Date.now() - ultimaActividadLocalRef.current >= INACTIVIDAD_OFFLINE_MS && !modalSiguesEnLinea) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        lanzarNotificacionNativa({
          titulo: '⏱️ ¿Sigues en línea?',
          cuerpo: 'Llevas 15 min sin actividad. Entra para no pasar a Offline.',
          tag: `domibarrio-turno-${Date.now()}`
        })
        setSegundosAutoOffline(60)
        setModalSiguesEnLinea(true)
      }
    }, 30000)
    return () => clearInterval(chequear)
  }, [disponible, pedidoActivo, modalSiguesEnLinea])

  useEffect(() => {
    if (!modalSiguesEnLinea) return
    const timer = setInterval(() => {
      setSegundosAutoOffline((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          pasarAOfflinePorInactividad()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [modalSiguesEnLinea])

  const pasarAOfflinePorInactividad = async () => {
    setModalSiguesEnLinea(false)
    setDisponible(false)
    await supabase.from('perfiles').update({ disponible: false }).eq('id', perfil.id)
    mostrarToast('⚪ Pasaste a Fuera de turno por inactividad.')
  }

  const confirmarSigoEnLinea = () => {
    ultimaActividadLocalRef.current = Date.now()
    setModalSiguesEnLinea(false)
    supabase.from('perfiles').update({ ultima_actividad: new Date().toISOString() }).eq('id', perfil.id)
    mostrarToast('🟢 ¡Perfecto! Sigues en turno.')
  }

  useEffect(() => {
    if (bloqueadoSinTokens && disponible && !pedidoActivo) {
      supabase
        .from('perfiles')
        .update({ disponible: false })
        .eq('id', perfil.id)
        .then(() => {
          setDisponible(false)
          mostrarToast('👑 Te quedaste sin tokens: tu turno pasó a Offline.')
        })
    }
  }, [bloqueadoSinTokens, disponible, pedidoActivo, perfil.id])

  useEffect(() => {
    async function cargarDatosBilleteraPerfil() {
      const { data } = await supabase
        .from('perfiles')
        .select('nequi, titular_nequi, daviplata, titular_daviplata')
        .eq('id', perfil.id)
        .maybeSingle()

      if (data) {
        if (data.nequi) setNequiRepInput(data.nequi)
        if (data.titular_nequi) setTitularNequiRepInput(data.titular_nequi)
        if (data.daviplata) setDaviplataRepInput(data.daviplata)
        if (data.titular_daviplata) setTitularDaviplataRepInput(data.titular_daviplata)
      }
    }
    cargarDatosBilleteraPerfil()
  }, [perfil.id])

  useEffect(() => {
    if (!pedidoActivo) return
    if (pedidoActivo.metodo_pago_domicilio) {
      setMetodoCobroDomi(pedidoActivo.metodo_pago_domicilio)
    }
    if (pedidoActivo.nequi_repartidor) setNequiRepInput(pedidoActivo.nequi_repartidor)
    if (pedidoActivo.titular_nequi_repartidor) setTitularNequiRepInput(pedidoActivo.titular_nequi_repartidor)
    if (pedidoActivo.daviplata_repartidor) setDaviplataRepInput(pedidoActivo.daviplata_repartidor)
    if (pedidoActivo.titular_daviplata_repartidor) setTitularDaviplataRepInput(pedidoActivo.titular_daviplata_repartidor)
  }, [pedidoActivo?.id, pedidoActivo?.metodo_pago_domicilio])

  useEffect(() => {
    if (!perfil?.id || typeof navigator === 'undefined' || !('geolocation' in navigator)) return

    const sincronizarCoordenadaDb = async (latRaw, lonRaw) => {
      const lat = Number(latRaw)
      const lon = Number(lonRaw)
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return

      setCoordsLiveWatch({ lat, lon })

      const ahora = Date.now()
      const prev = ultimoEnvioGpsRef.current
      const cambioReal = prev.lat !== lat || prev.lon !== lon

      if (!cambioReal || ahora - prev.ts < 2500) return
      ultimoEnvioGpsRef.current = { ts: ahora, lat, lon }

      const { error } = await supabase
        .from('perfiles')
        .update({ latitud: lat, longitud: lon })
        .eq('id', perfil.id)

      if (error) {
        mostrarToast(`⚠️ Error guardando GPS: ${error.message}`)
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        sincronizarCoordenadaDb(pos.coords.latitude, pos.coords.longitude)
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 12000 }
    )

    return () => {
      navigator.geolocation.clearWatch(watchId)
    }
  }, [perfil?.id])

  useEffect(() => {
    const lat = Number(coordsGps?.lat)
    const lon = Number(coordsGps?.lon)
    if (!perfil?.id || !Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return

    const ahora = Date.now()
    const prev = ultimoEnvioGpsRef.current
    if ((prev.lat === lat && prev.lon === lon) || ahora - prev.ts < 2500) return

    ultimoEnvioGpsRef.current = { ts: ahora, lat, lon }
    supabase
      .from('perfiles')
      .update({ latitud: lat, longitud: lon })
      .eq('id', perfil.id)
      .then(({ error }) => {
        if (error) mostrarToast(`⚠️ Error guardando GPS: ${error.message}`)
      })
  }, [coordsGps?.lat, coordsGps?.lon, perfil?.id])

  useEffect(() => {
    return () => {
      if (previewEvidencia && previewEvidencia.startsWith('blob:')) {
        URL.revokeObjectURL(previewEvidencia)
      }
    }
  }, [previewEvidencia])

  const modalesRepRef = useRef({})
  modalesRepRef.current = {
    menuAbierto, modalDeudasAbierto, modalGananciasAbierto, modalEvidencia, modalCancelarDomi, modalVerResenas, mostrarInputNegociar,
    modalHistorialChats, modalBilleteraPerfil, modalPlanAbierto, tiendaDesvincularPrompt
  }

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  useEffect(() => {
    const manejarAtrasCelular = () => {
      const m = modalesRepRef.current
      if (m.menuAbierto) { setMenuAbierto(false); return }
      if (m.modalDeudasAbierto) { setModalDeudasAbierto(false); return }
      if (m.modalGananciasAbierto) { setModalGananciasAbierto(false); return }
      if (m.tiendaDesvincularPrompt) { setTiendaDesvincularPrompt(null); return }
      if (m.modalPlanAbierto) { setModalPlanAbierto(false); return }
      if (m.modalEvidencia) {
        setModalEvidencia(null); setFotoEvidencia(null); setPreviewEvidencia(null); return
      }
      if (m.modalHistorialChats) { setModalHistorialChats(false); setPedidoChatHistorialSel(null); return }
      if (m.modalBilleteraPerfil) { setModalBilleteraPerfil(false); return }
      if (m.modalCancelarDomi) { setModalCancelarDomi(false); return }
      if (m.modalVerResenas) { setModalVerResenas(null); return }
      if (m.mostrarInputNegociar) { setMostrarInputNegociar(false); return }
    }

    window.addEventListener('popstate', manejarAtrasCelular)
    return () => window.removeEventListener('popstate', manejarAtrasCelular)
  }, [])

  const empujarHistorialRep = (vista) => {
    try { window.history.pushState({ panel: 'repartidor', vista }, '') } catch (e) {}
  }

  const cerrarOverlayRep = () => {
    if (window.history.state?.panel === 'repartidor') {
      window.history.back()
    } else {
      setMenuAbierto(false)
      setModalDeudasAbierto(false)
      setModalGananciasAbierto(false)
      setTiendaDesvincularPrompt(null)
      setModalPlanAbierto(false)
      setModalEvidencia(null)
      setFotoEvidencia(null)
      setPreviewEvidencia(null)
      setModalHistorialChats(false)
      setPedidoChatHistorialSel(null)
      setModalBilleteraPerfil(false)
      setModalCancelarDomi(false)
      setModalVerResenas(null)
      setMostrarInputNegociar(false)
    }
  }

  useEffect(() => {
    cargarTodo()

    const canal = supabase
      .channel(`rep_live_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => {
        cargarPedidos()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tiendas' }, () => {
        cargarTiendasYSolicitudes()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles', filter: `id=eq.${perfil.id}` }, () => {
        cargarEstadoDisponible()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_app' }, () => {
        cargarConfiguracionPlanes()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'repartidores_autorizados', filter: `repartidor_id=eq.${perfil.id}` }, () => {
        cargarTiendasYSolicitudes()
        cargarPedidos()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resenas' }, () => {
        cargarTodasResenas()
      })
      .subscribe()

    const intervalo = setInterval(() => {
      cargarPedidos()
      cargarTodasResenas()
      cargarEstadoDisponible()
    }, 15000)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(intervalo)
    }
  }, [perfil.id])

  useEffect(() => {
    if (latActual && lonActual) {
      cargarTiendasYSolicitudes()
    }
  }, [latActual, lonActual, esCuentaPruebas])

  useEffect(() => {
    if (!pedidoActivo) {
      prevEstadoRef.current = null
      prevPedidoIdRef.current = null
      return
    }

    const monAct = obtenerInfoMoneda(perfilVivo, pedidoActivo.moneda_codigo)

    if (prevPedidoIdRef.current !== pedidoActivo.id) {
      prevPedidoIdRef.current = pedidoActivo.id
      if (pedidoActivo.ok_tienda && !pedidoActivo.ok_repartidor) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        mostrarToast(`🛵 ¡${pedidoActivo.tienda?.nombre_tienda || 'Una tienda'} te asignó un domicilio!`)
        lanzarNotificacionNativa({
          titulo: '🛵 ¡Te asignaron un domicilio!',
          cuerpo: `${pedidoActivo.tienda?.nombre_tienda || 'Una tienda'} te escogió para un pedido.`,
          tag: `domibarrio-asignado-${Date.now()}`
        })
      }
    }

    const firmaActual = `${pedidoActivo.costo_domicilio}_${pedidoActivo.ok_cliente}_${pedidoActivo.ok_repartidor}_${pedidoActivo.ok_tienda}_${pedidoActivo.domicilio_pagado_a_tienda}_${pedidoActivo.estado}`
    if (prevEstadoRef.current && prevEstadoRef.current !== firmaActual) {
      if (pedidoActivo.ok_cliente && !pedidoActivo.ok_repartidor && pedidoActivo.ok_tienda) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        const msg = `El vecino propone ${monAct.fmt(pedidoActivo.costo_domicilio)} por el domicilio`
        mostrarToast(`💬 ${msg}`)
        lanzarNotificacionNativa({
          titulo: '💬 Nueva contraoferta del vecino',
          cuerpo: msg,
          tag: `domibarrio-oferta-${Date.now()}`
        })
      } else if (pedidoActivo.ok_cliente && pedidoActivo.ok_repartidor && pedidoActivo.ok_tienda) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        const msg = `¡Trato cerrado por ${monAct.fmt(pedidoActivo.costo_domicilio)}!`
        mostrarToast(`✅ ${msg}`)
        lanzarNotificacionNativa({
          titulo: '✅ ¡Trato cerrado!',
          cuerpo: msg,
          tag: `domibarrio-trato-${Date.now()}`
        })
      } else if (pedidoActivo.ok_tienda && !pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        mostrarToast('✅ ¡La tienda te escogió! Elige cómo cobrar el envío')
        lanzarNotificacionNativa({
          titulo: '✅ ¡La tienda te escogió!',
          cuerpo: 'Elige cómo cobrar el envío y negocia el valor.',
          tag: `domibarrio-tienda-${Date.now()}`
        })
      }
    }
    prevEstadoRef.current = firmaActual
  }, [pedidoActivo])

  const abrirHistorialChatsRep = async (pedidoEspecifico = null) => {
    setMenuAbierto(false)
    setModalGananciasAbierto(false)
    empujarHistorialRep('historial_chats')
    setModalHistorialChats(true)
    setCargandoHistorialChats(true)

    const { data } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(nombre_tienda), cliente:cliente_id(nombres, apellidos)`)
      .eq('repartidor_id', perfil.id)
      .in('estado', ['entregado', 'cancelado'])
      .order('creado_en', { ascending: false })
      .limit(20)

    const lista = data || []
    setHistorialChatsPedidos(lista)
    if (pedidoEspecifico) {
      const encontrado = lista.find((p) => p.id === pedidoEspecifico.id) || pedidoEspecifico
      setPedidoChatHistorialSel(encontrado)
    } else if (lista.length > 0) {
      setPedidoChatHistorialSel(lista[0])
    } else {
      setPedidoChatHistorialSel(null)
    }
    setCargandoHistorialChats(false)
  }

  async function cargarConfiguracionPlanes() {
    const { data: cfg } = await supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle()
    if (cfg) setConfigApp(cfg)
  }

  async function cargarTodo() {
    await Promise.all([
      cargarEstadoDisponible(),
      cargarConfiguracionPlanes(),
      cargarTiendasYSolicitudes(),
      cargarPedidos(),
      cargarTodasResenas()
    ])
  }

  async function cargarEstadoDisponible() {
    const { data } = await supabase.from('perfiles').select('*').eq('id', perfil.id).single()
    if (data) {
      setDisponible(Boolean(data.disponible))
      setPerfilVivo(data)
    }
  }

  async function cargarTodasResenas() {
    const { data } = await supabase
      .from('resenas')
      .select(`
        *,
        cliente:cliente_id(id, nombres, apellidos),
        repartidor:repartidor_id(id, nombres, apellidos),
        tienda:tienda_id(id, nombre_tienda)
      `)
      .order('creado_en', { ascending: false })

    if (Array.isArray(data)) setTodasResenas(data)
  }

  async function cargarPedidos() {
    const { data: asignado } = await supabase
      .from('pedidos')
      .select(`
        *,
        tienda:tienda_id(id, nombre_tienda, direccion_texto, latitud, longitud),
        cliente:cliente_id(id, nombres, apellidos, direccion_texto, latitud, longitud)
      `)
      .eq('repartidor_id', perfil.id)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    setPedidoActivo(asignado || null)

    const hace30Dias = new Date()
    hace30Dias.setHours(0, 0, 0, 0)
    hace30Dias.setDate(hace30Dias.getDate() - 30)

    const { data: entregados } = await supabase
      .from('pedidos')
      .select(`
        id, tienda_id, costo_domicilio, total_productos, moneda_codigo, metodo_pago, metodo_pago_domicilio,
        domicilio_pagado_a_tienda, liquidacion_domi_estado, estado, creado_en,
        tienda:tienda_id(id, nombre_tienda),
        cliente:cliente_id(nombres, apellidos)
      `)
      .eq('repartidor_id', perfil.id)
      .eq('estado', 'entregado')
      .gte('creado_en', hace30Dias.toISOString())
      .order('creado_en', { ascending: false })

    if (Array.isArray(entregados)) setEntregasHistorial(entregados)

    if (asignado) {
      setPedidosLibres([])
      return
    }

    const { data: aprobadas } = await supabase
      .from('repartidores_autorizados')
      .select('tienda_id')
      .eq('repartidor_id', perfil.id)
      .eq('estado', 'aprobado')

    if (Array.isArray(aprobadas) && aprobadas.length > 0) {
      const idsTiendas = aprobadas.map((a) => a.tienda_id)
      const { data: libres } = await supabase
        .from('pedidos')
        .select(`
          *,
          tienda:tienda_id(id, nombre_tienda, direccion_texto, latitud, longitud),
          cliente:cliente_id(id, nombres, apellidos, direccion_texto, latitud, longitud)
        `)
        .in('tienda_id', idsTiendas)
        .is('repartidor_id', null)
        .neq('estado', 'entregado')
        .neq('estado', 'cancelado')
        .order('creado_en', { ascending: true })

      const listaLibres = Array.isArray(libres) ? libres : []
      if (listaLibres.length > prevLibresCountRef.current && disponible) {
        if (!silenciadoRef.current) sonarAlertaNueva()
        const nuevo = listaLibres[listaLibres.length - 1]
        lanzarNotificacionNativa({
          titulo: '🔔 ¡Nuevo domicilio en tu zona!',
          cuerpo: `${nuevo?.tienda?.nombre_tienda || 'Una tienda'} tiene un pedido disponible.`,
          tag: `domibarrio-libre-${Date.now()}`
        })
      }
      prevLibresCountRef.current = listaLibres.length
      setPedidosLibres(listaLibres)
    } else {
      prevLibresCountRef.current = 0
      setPedidosLibres([])
    }
  }

  async function cargarTiendasYSolicitudes() {
    const { data: tiendas } = await supabase.from('tiendas').select('*')

    if (Array.isArray(tiendas)) {
      const cercanas = tiendas
        .map((t) => ({
          ...t,
          distancia: calcularDistanciaKm(latActual, lonActual, t.latitud, t.longitud)
        }))
        .filter((t) => esCuentaPruebas || (t.distancia !== null && t.distancia <= 2.0))
        .sort((a, b) => {
          if (a.distancia === null && b.distancia === null) return 0
          if (a.distancia === null) return 1
          if (b.distancia === null) return -1
          return a.distancia - b.distancia
        })
      setTiendasCercanas(cercanas)
    }

    const { data: sols } = await supabase
      .from('repartidores_autorizados')
      .select('tienda_id, estado')
      .eq('repartidor_id', perfil.id)

    if (Array.isArray(sols)) {
      const mapa = {}
      sols.forEach((s) => { mapa[s.tienda_id] = s.estado })
      setMisSolicitudes(mapa)
    }
  }

  /* ============================================================================
     CÁLCULO Y ACCIONES DEL MINI-PANEL "ME DEBEN LAS TIENDAS"
  ============================================================================ */
  const deudasPorTiendaMap = {}
  entregasHistorial.forEach((p) => {
    if (!p.domicilio_pagado_a_tienda) return
    if (p.liquidacion_domi_estado === 'confirmado') return
    const tId = p.tienda_id || p.tienda?.id
    if (!tId) return

    if (!deudasPorTiendaMap[tId]) {
      deudasPorTiendaMap[tId] = {
        tienda_id: tId,
        nombre_tienda: p.tienda?.nombre_tienda || 'Tienda aliada',
        total: 0,
        pedidosIds: [],
        tienePagoPendienteConfirmar: false,
        moneda_codigo: p.moneda_codigo
      }
    }
    deudasPorTiendaMap[tId].total += Number(p.costo_domicilio || 0)
    deudasPorTiendaMap[tId].pedidosIds.push(p.id)
    if (p.liquidacion_domi_estado === 'pendiente_confirmacion') {
      deudasPorTiendaMap[tId].tienePagoPendienteConfirmar = true
    }
  })
  const listaDeudasTiendas = Object.values(deudasPorTiendaMap)

  const confirmarPagoTiendaRecibido = async (deuda) => {
    if (!deuda || procesandoDeudaTiendaId) return
    setProcesandoDeudaTiendaId(deuda.tienda_id)
    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ liquidacion_domi_estado: 'confirmado' })
        .in('id', deuda.pedidosIds)

      if (error) throw error
      if (!silenciadoRef.current) sonarPedidoEntregado()
      mostrarToast(`✅ Pago de ${deuda.nombre_tienda} confirmado. Deuda en $0.`)
      await cargarPedidos()
    } catch (err) {
      alert('No se pudo confirmar el pago: ' + err.message)
    } finally {
      setProcesandoDeudaTiendaId(null)
    }
  }

  const rechazarPagoTiendaNoRecibido = async (deuda) => {
    if (!deuda || procesandoDeudaTiendaId) return
    setProcesandoDeudaTiendaId(deuda.tienda_id)
    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ liquidacion_domi_estado: 'no_recibido' })
        .in('id', deuda.pedidosIds)

      if (error) throw error
      mostrarToast(`⚠️ Reportado como NO recibido. La deuda con ${deuda.nombre_tienda} sigue pendiente.`)
      setTiendaDesvincularPrompt({
        tienda_id: deuda.tienda_id,
        nombre_tienda: deuda.nombre_tienda
      })
      await cargarPedidos()
    } catch (err) {
      alert('No se pudo reportar: ' + err.message)
    } finally {
      setProcesandoDeudaTiendaId(null)
    }
  }

  const confirmarDesvincularTienda = async () => {
    if (!tiendaDesvincularPrompt) return
    const { tienda_id, nombre_tienda } = tiendaDesvincularPrompt
    try {
      await supabase
        .from('repartidores_autorizados')
        .delete()
        .eq('tienda_id', tienda_id)
        .eq('repartidor_id', perfil.id)

      setTiendaDesvincularPrompt(null)
      mostrarToast(`🔌 Te desvinculaste de ${nombre_tienda}.`)
      cargarTiendasYSolicitudes()
    } catch (err) {
      alert('No se pudo desvincular: ' + err.message)
    }
  }

  const abrirReputacion = (idObjetivo, titulo, rol) => {
    if (!idObjetivo) return
    setMenuAbierto(false)
    empujarHistorialRep('resenas')
    if (rol === 'repartidor') {
      const filtradas = todasResenas.filter((r) => r.repartidor_id === idObjetivo && r.estrellas_repartidor)
      const prom = filtradas.length > 0
        ? (filtradas.reduce((a, b) => a + Number(b.estrellas_repartidor), 0) / filtradas.length).toFixed(1)
        : null
      setModalVerResenas({
        titulo, rol: 'Repartidor', promedio: prom,
        lista: filtradas.map((r) => ({ id: r.id, autor: `${r.cliente?.nombres || 'Vecino'} (en ${r.tienda?.nombre_tienda || 'Tienda'})`, estrellas: r.estrellas_repartidor, comentario: r.comentario }))
      })
    } else if (rol === 'tienda') {
      const filtradas = todasResenas.filter((r) => r.tienda_id === idObjetivo && r.estrellas_tienda)
      const prom = filtradas.length > 0
        ? (filtradas.reduce((a, b) => a + Number(b.estrellas_tienda), 0) / filtradas.length).toFixed(1)
        : null
      setModalVerResenas({
        titulo, rol: 'Tienda', promedio: prom,
        lista: filtradas.map((r) => ({ id: r.id, autor: r.cliente?.nombres || 'Vecino', estrellas: r.estrellas_tienda, comentario: r.comentario }))
      })
    } else {
      const filtradas = todasResenas.filter((r) => r.cliente_id === idObjetivo && r.estrellas_cliente)
      const prom = filtradas.length > 0
        ? (filtradas.reduce((a, b) => a + Number(b.estrellas_cliente), 0) / filtradas.length).toFixed(1)
        : null
      setModalVerResenas({
        titulo, rol: 'Cliente / Vecino', promedio: prom,
        lista: filtradas.map((r) => ({ id: r.id, autor: r.tienda?.nombre_tienda || 'Tienda / Repartidor', estrellas: r.estrellas_cliente, comentario: r.comentario_cliente }))
      })
    }
  }

  const toggleDisponible = async () => {
    if (cambiandoEstado) return
    const nuevo = !disponible

    if (nuevo && bloqueadoSinTokens) {
      empujarHistorialRep('mi_plan')
      setModalPlanAbierto(true)
      return
    }

    if (nuevo && !gpsListo) {
      reintentarGps()
      alert('Activa el GPS de alta precisión en tu celular antes de entrar en turno.')
      return
    }

    setCambiandoEstado(true)
    setDisponible(nuevo)
    ultimaActividadLocalRef.current = Date.now()

    const { data, error } = await supabase
      .from('perfiles')
      .update({ disponible: nuevo, ultima_actividad: new Date().toISOString() })
      .eq('id', perfil.id)
      .select('disponible')
      .single()

    if (error) {
      setDisponible(!nuevo)
      alert('No se pudo cambiar tu turno: ' + error.message)
    } else if (data) {
      setDisponible(Boolean(data.disponible))
      if (data.disponible) cargarPedidos()
    }
    setCambiandoEstado(false)
  }

  const postularseAlPedido = async (pedido) => {
    if (!gpsListo) {
      reintentarGps()
      return alert('Debes tener tu GPS activo en tiempo real para postularte a un domicilio.')
    }
    if (pedidoActivo) {
      return alert('Ya tienes un domicilio en curso. Debes entregarlo antes de tomar otro.')
    }
    if (bloqueadoSinTokens) {
      empujarHistorialRep('mi_plan')
      setModalPlanAbierto(true)
      return
    }

    const [{ data: cfgVivo }, { data: perfActual }] = await Promise.all([
      supabase.from('configuracion_app').select('modo_sistema').eq('id', 1).maybeSingle(),
      supabase.from('perfiles').select('tokens_repartidor, modo_prueba_activo').eq('id', perfil.id).maybeSingle()
    ])

    const cobroVivo = cfgVivo?.modo_sistema === 'cobro_oficial' || Boolean(perfActual?.modo_prueba_activo)
    const tokensVivos = Number(perfActual?.tokens_repartidor ?? tokensDisponibles)

    if (cobroVivo && tokensVivos <= 0) {
      await cargarEstadoDisponible()
      empujarHistorialRep('mi_plan')
      setModalPlanAbierto(true)
      return
    }

    const monPed = obtenerInfoMoneda(perfilVivo, pedido.moneda_codigo)
    const costoInicial = Number(pedido.costo_domicilio || monPed.domiBase)

    setPedidoActivo({
      ...pedido,
      repartidor_id: perfil.id,
      estado_repartidor_tienda: 'pendiente_tienda',
      costo_domicilio: costoInicial,
      ok_repartidor: false,
      ok_cliente: false,
      ok_tienda: false
    })
    setPedidosLibres([])

    const { error } = await supabase
      .from('pedidos')
      .update({
        repartidor_id: perfil.id,
        estado_repartidor_tienda: 'pendiente_tienda',
        costo_domicilio: costoInicial,
        ok_repartidor: false,
        ok_cliente: false,
        ok_tienda: false
      })
      .eq('id', pedido.id)
      .is('repartidor_id', null)

    if (!error) {
      await registrarEventoChat({
        pedidoId: pedido.id,
        perfil,
        texto: `🛵 ${perfil.nombres} se postuló para hacer el domicilio (base ${monPed.fmt(costoInicial)}).`
      })
      mostrarToast('📩 Postulación enviada a la tienda')
    }
    cargarPedidos()
  }

  const guardarBilleteraEnPerfil = async (e) => {
    e.preventDefault()
    if (guardandoBilleteraPerfil) return

    const nequiLimpio = nequiRepInput.trim()
    const titularNequiLimpio = titularNequiRepInput.trim()
    const daviLimpio = daviplataRepInput.trim()
    const titularDaviLimpio = titularDaviplataRepInput.trim()

    if (nequiLimpio && nequiLimpio.length < 7) return alert(`Ingresa un número/alias de ${billetera1} válido.`)
    if (nequiLimpio && !titularNequiLimpio) return alert(`Ingresa el nombre del titular de tu cuenta ${billetera1}.`)
    if (daviLimpio && daviLimpio.length < 7) return alert(`Ingresa un número/cuenta de ${billetera2} válido.`)
    if (daviLimpio && !titularDaviLimpio) return alert(`Ingresa el nombre del titular de tu cuenta ${billetera2}.`)

    setGuardandoBilleteraPerfil(true)
    const payload = {
      nequi: nequiLimpio || null,
      titular_nequi: titularNequiLimpio || null,
      daviplata: daviLimpio || null,
      titular_daviplata: titularDaviLimpio || null
    }

    const { error } = await supabase.from('perfiles').update(payload).eq('id', perfil.id)
    setGuardandoBilleteraPerfil(false)
    if (error) return alert('No se pudieron guardar tus datos de cobro: ' + error.message)

    setNequiRepInput(nequiLimpio)
    setTitularNequiRepInput(titularNequiLimpio)
    setDaviplataRepInput(daviLimpio)
    setTitularDaviplataRepInput(titularDaviLimpio)
    cerrarOverlayRep()
    mostrarToast(`✅ Datos de ${billetera1} y ${billetera2} guardados`)
  }

  const validarYGuardarDatosCobroDomi = async () => {
    const nequiLimpio = nequiRepInput.trim()
    const titularNequiLimpio = titularNequiRepInput.trim()
    const daviLimpio = daviplataRepInput.trim()
    const titularDaviLimpio = titularDaviplataRepInput.trim()

    if (metodoCobroDomi === 'nequi') {
      if (!nequiLimpio || nequiLimpio.length < 7) {
        alert(`Ingresa tu número o cuenta de ${billetera1} para recibir el pago del domicilio.`)
        return null
      }
      if (!titularNequiLimpio) {
        alert(`Ingresa el nombre del titular de tu cuenta ${billetera1}.`)
        return null
      }
    }

    if (metodoCobroDomi === 'daviplata') {
      if (!daviLimpio || daviLimpio.length < 7) {
        alert(`Ingresa tu número o cuenta de ${billetera2} para recibir el pago del domicilio.`)
        return null
      }
      if (!titularDaviLimpio) {
        alert(`Ingresa el nombre del titular de tu cuenta ${billetera2}.`)
        return null
      }
    }

    await supabase
      .from('perfiles')
      .update({
        nequi: nequiLimpio || null,
        titular_nequi: titularNequiLimpio || null,
        daviplata: daviLimpio || null,
        titular_daviplata: titularDaviLimpio || null
      })
      .eq('id', perfil.id)

    return {
      metodo_pago_domicilio: metodoCobroDomi,
      nequi_repartidor: metodoCobroDomi === 'nequi' ? nequiLimpio : null,
      titular_nequi_repartidor: metodoCobroDomi === 'nequi' ? titularNequiLimpio : null,
      daviplata_repartidor: metodoCobroDomi === 'daviplata' ? daviLimpio : null,
      titular_daviplata_repartidor: metodoCobroDomi === 'daviplata' ? titularDaviLimpio : null
    }
  }

  const construirTextoDetalleCobro = (tarifa) => {
    if (metodoCobroDomi === 'nequi') {
      return `📱 Cobro del envío (${fmt(tarifa)}) por ${billetera1}: ${nequiRepInput.trim()} • Titular: ${titularNequiRepInput.trim()}`
    }
    if (metodoCobroDomi === 'daviplata') {
      return `🔴 Cobro del envío (${fmt(tarifa)}) por ${billetera2}: ${daviplataRepInput.trim()} • Titular: ${titularDaviplataRepInput.trim()}`
    }
    return `💵 Cobro del envío (${fmt(tarifa)}) en efectivo contra entrega.`
  }

  const aceptarTarifaActual = async () => {
    if (!pedidoActivo || enviandoOferta) return
    const datosCobro = await validarYGuardarDatosCobroDomi()
    if (!datosCobro) return

    setEnviandoOferta(true)

    const tarifaActual = Number(pedidoActivo.costo_domicilio || domiBase)
    const clienteYaAcepto = Boolean(pedidoActivo.ok_cliente)
    const nuevoEstado = clienteYaAcepto ? 'aceptado' : 'negociando_domicilio'

    setPedidoActivo((prev) => ({
      ...prev,
      ...datosCobro,
      ok_repartidor: true,
      estado: nuevoEstado
    }))
    setMostrarInputNegociar(false)

    const { error } = await supabase
      .from('pedidos')
      .update({
        ...datosCobro,
        ok_repartidor: true,
        estado: nuevoEstado,
        estado_repartidor_tienda: 'autorizado_tienda'
      })
      .eq('id', pedidoActivo.id)

    if (!error) {
      const detalleCobro = construirTextoDetalleCobro(tarifaActual)
      await registrarEventoChat({
        pedidoId: pedidoActivo.id,
        perfil,
        texto: clienteYaAcepto
          ? `✅ ${perfil.nombres} aceptó el domicilio por ${fmt(tarifaActual)}. ¡Trato cerrado!\n${detalleCobro}`
          : `✅ ${perfil.nombres} aceptó la tarifa de ${fmt(tarifaActual)} por el domicilio.\n${detalleCobro}`
      })
    }

    setEnviandoOferta(false)
    cargarPedidos()
  }

  const enviarPropuestaManual = async (e) => {
    e.preventDefault()
    if (!pedidoActivo || enviandoOferta) return
    const valor = Number(precioManual)
    if (!valor || valor < domiBase || valor > domiMax) {
      return alert(`Escribe un valor válido entre ${fmt(domiBase)} y ${fmt(domiMax)}`)
    }

    const datosCobro = await validarYGuardarDatosCobroDomi()
    if (!datosCobro) return

    setEnviandoOferta(true)

    setPedidoActivo((prev) => ({
      ...prev,
      ...datosCobro,
      costo_domicilio: valor,
      ok_repartidor: true,
      ok_cliente: false,
      estado: 'negociando_domicilio'
    }))
    setMostrarInputNegociar(false)
    setPrecioManual('')

    const { error } = await supabase
      .from('pedidos')
      .update({
        ...datosCobro,
        costo_domicilio: valor,
        ok_repartidor: true,
        ok_cliente: false,
        estado: 'negociando_domicilio',
        estado_repartidor_tienda: 'autorizado_tienda'
      })
      .eq('id', pedidoActivo.id)

    if (!error) {
      const detalleCobro = construirTextoDetalleCobro(valor)
      await registrarEventoChat({
        pedidoId: pedidoActivo.id,
        perfil,
        texto: `💸 ${perfil.nombres} propone ${fmt(valor)} por el domicilio.\n${detalleCobro}`
      })
      mostrarToast(`💸 Oferta de ${fmt(valor)} enviada al vecino`)
    }

    setEnviandoOferta(false)
    cargarPedidos()
  }

  const confirmarCancelarSoltarDomicilio = async (e) => {
    e.preventDefault()
    if (!pedidoActivo || cancelandoDomi) return
    setCancelandoDomi(true)

    const idPed = pedidoActivo.id
    const monPed = obtenerInfoMoneda(perfilVivo, pedidoActivo.moneda_codigo)

    try {
      await registrarEventoChat({
        pedidoId: idPed,
        perfil,
        texto: `⚠️ El repartidor ${perfil.nombres} liberó este domicilio (${motivoCancelacion}).`
      })

      const { error } = await supabase
        .from('pedidos')
        .update({
          repartidor_id: null,
          costo_domicilio: monPed.domiBase,
          metodo_pago_domicilio: 'efectivo',
          domicilio_pagado_a_tienda: false,
          nequi_repartidor: null,
          titular_nequi_repartidor: null,
          daviplata_repartidor: null,
          titular_daviplata_repartidor: null,
          ok_tienda: false,
          ok_repartidor: false,
          ok_cliente: false,
          estado: 'buscando_repartidor',
          estado_repartidor_tienda: 'sin_postular'
        })
        .eq('id', idPed)

      if (error) throw error

      setPedidoActivo(null)
      setMostrarInputNegociar(false)
      setModalCancelarDomi(false)
      mostrarToast('🔄 Domicilio liberado para otro repartidor')
      cargarPedidos()
    } catch (err) {
      alert('Error al liberar domicilio: ' + err.message)
    } finally {
      setCancelandoDomi(false)
    }
  }

  const enviarMensajeRapido = async (textoRapido) => {
    if (!pedidoActivo) return
    await registrarEventoChat({ pedidoId: pedidoActivo.id, perfil, texto: textoRapido })
    mostrarToast('💬 Mensaje rápido enviado al chat')
  }

  const reportarNovedadEnRuta = async () => {
    if (!pedidoActivo) return
    await registrarEventoChat({
      pedidoId: pedidoActivo.id,
      perfil,
      texto: `⚠️ Novedad en ruta reportada por ${perfil.nombres}: revisemos coordinación de entrega o dirección.`
    })
    mostrarToast('⚠️ Novedad registrada en el chat del pedido')
  }

  const solicitarAprobacion = async (tiendaId) => {
    setMisSolicitudes((prev) => ({ ...prev, [tiendaId]: 'pendiente' }))
    const { error } = await supabase.from('repartidores_autorizados').insert([{
      tienda_id: tiendaId,
      repartidor_id: perfil.id,
      estado: 'pendiente'
    }])
    if (!error) cargarTiendasYSolicitudes()
  }

  const abrirModalEvidencia = (nuevoEstado) => {
    if (!pedidoActivo) return
    empujarHistorialRep('evidencia_foto')
    if (previewEvidencia && previewEvidencia.startsWith('blob:')) URL.revokeObjectURL(previewEvidencia)
    setFotoEvidencia(null)
    setPreviewEvidencia(null)
    setNotaEvidencia('')

    if (nuevoEstado === 'comprando') {
      setModalEvidencia({
        nuevoEstado: 'comprando',
        titulo: '📸 Foto en la tienda',
        textoDefault: `🏪 ${perfil.nombres} ya está en ${pedidoActivo.tienda?.nombre_tienda || 'la tienda'} recogiendo el pedido.`
      })
    } else if (nuevoEstado === 'entregado') {
      setModalEvidencia({
        nuevoEstado: 'entregado',
        titulo: '📸 Foto de entrega',
        textoDefault: `📦 ${perfil.nombres} entregó el pedido a ${pedidoActivo.cliente?.nombres || 'el vecino'}.`
      })
    }
  }

  const manejarFotoEvidencia = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (previewEvidencia && previewEvidencia.startsWith('blob:')) URL.revokeObjectURL(previewEvidencia)
    setFotoEvidencia(file)
    setPreviewEvidencia(URL.createObjectURL(file))
    e.target.value = ''
  }

  const confirmarEstadoConEvidencia = async (e) => {
    e.preventDefault()
    if (!pedidoActivo || !modalEvidencia || procesandoEvidencia) return
    setProcesandoEvidencia(true)

    const { nuevoEstado, textoDefault } = modalEvidencia
    const copiaPedido = { ...pedidoActivo }
    const textoMensaje = notaEvidencia.trim() || textoDefault

    try {
      let imagenUrl = null
      if (fotoEvidencia) {
        const fotoOptimizada = await comprimirImagenEvidencia(fotoEvidencia, 850, 0.78)
        imagenUrl = await subirFotoEvidenciaChat(fotoOptimizada, copiaPedido.id, perfil.id)
      }
      await registrarEventoChat({
        pedidoId: copiaPedido.id,
        perfil,
        texto: textoMensaje,
        imagenUrl
      })

      await supabase.from('pedidos').update({ estado: nuevoEstado }).eq('id', copiaPedido.id)

      if (previewEvidencia && previewEvidencia.startsWith('blob:')) URL.revokeObjectURL(previewEvidencia)
      setModalEvidencia(null)
      setFotoEvidencia(null)
      setPreviewEvidencia(null)
      setNotaEvidencia('')

      if (nuevoEstado === 'entregado') {
        await cargarEstadoDisponible()
        if (!silenciadoRef.current) sonarPedidoEntregado()
        setPedidoActivo(null)
        setPedidoParaCalificar(copiaPedido)
        setPasoCalificacion('cliente')
        setEstrellasCliente(0)
        setComentarioCliente('')
        setEstrellasTienda(0)
        setComentarioTienda('')
        setErrorCalif('')
        mostrarToast('🎉 ¡Entregado! Debes calificar al cliente y a la tienda')
      } else {
        setPedidoActivo((prev) => ({ ...prev, estado: nuevoEstado }))
        mostrarToast('🏪 Estado actualizado en tienda')
      }

      cargarPedidos()
    } catch (err) {
      alert('Error al guardar evidencia: ' + err.message)
    } finally {
      setProcesandoEvidencia(false)
    }
  }

  const cambiarEstadoPedido = async (nuevoEstado) => {
    if (!pedidoActivo) return
    if (nuevoEstado === 'comprando' || nuevoEstado === 'entregado') {
      abrirModalEvidencia(nuevoEstado)
      return
    }
    setPedidoActivo((prev) => ({ ...prev, estado: nuevoEstado }))
    const { error } = await supabase.from('pedidos').update({ estado: nuevoEstado }).eq('id', pedidoActivo.id)
    if (error) {
      console.error('Error cambiando estado:', error)
      return
    }

    if (nuevoEstado === 'en_camino') {
      await registrarEventoChat({
        pedidoId: pedidoActivo.id,
        perfil,
        texto: `🛵 ${perfil.nombres} ya salió de la tienda y va en camino hacia ${pedidoActivo.cliente?.nombres || 'el vecino'}.`
      })
    }

    cargarPedidos()
  }

  const guardarResenaRepartidor = async (pedidoObj, camposActualizar) => {
    const { data: existente, error: errBusca } = await supabase
      .from('resenas').select('id').eq('pedido_id', pedidoObj.id).maybeSingle()
    if (errBusca) throw errBusca
    if (existente) {
      const { error: errUpd } = await supabase.from('resenas').update(camposActualizar).eq('id', existente.id)
      if (errUpd) throw errUpd
    } else {
      const { error: errIns } = await supabase.from('resenas').insert([{
        pedido_id: pedidoObj.id, tienda_id: pedidoObj.tienda_id,
        cliente_id: pedidoObj.cliente_id, repartidor_id: perfil.id,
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

  const avanzarCalificacionCliente = async (e) => {
    e.preventDefault()
    if (!pedidoParaCalificar || enviandoCalif) return
    if (!estrellasCliente || estrellasCliente < 1) {
      setErrorCalif('Debes elegir de 1 a 5 estrellas para el cliente.')
      return
    }
    setErrorCalif(''); setEnviandoCalif(true)
    try {
      await guardarResenaRepartidor(pedidoParaCalificar, {
        estrellas_cliente: estrellasCliente,
        comentario_cliente: comentarioCliente.trim() || null
      })
      await cargarTodasResenas()
      setPasoCalificacion('tienda')
    } catch (err) {
      setErrorCalif('Error al guardar calificación del cliente: ' + (err.message || 'Intenta de nuevo'))
    } finally { setEnviandoCalif(false) }
  }

  const finalizarCalificacionTienda = async (e) => {
    e.preventDefault()
    if (!pedidoParaCalificar || enviandoCalif) return
    if (!estrellasTienda || estrellasTienda < 1) {
      setErrorCalif('Debes elegir de 1 a 5 estrellas para la tienda.')
      return
    }
    setErrorCalif(''); setEnviandoCalif(true)
    try {
      const payloadPaso2 = { estrellas_tienda: estrellasTienda }
      if (estrellasCliente > 0) payloadPaso2.estrellas_cliente = estrellasCliente
      if (comentarioTienda.trim()) payloadPaso2.comentario_tienda_rep = comentarioTienda.trim()
      await guardarResenaRepartidor(pedidoParaCalificar, payloadPaso2)
      setPedidoParaCalificar(null)
      await cargarTodasResenas()
      mostrarToast('⭐ ¡Calificaciones completadas! Ya puedes seguir recibiendo pedidos')
    } catch (err) {
      setErrorCalif('Error al guardar calificación de la tienda: ' + (err.message || 'Intenta de nuevo'))
    } finally { setEnviandoCalif(false) }
  }

  const misResenasRecibidas = todasResenas.filter((r) => r.repartidor_id === perfil.id && r.estrellas_repartidor)
  const promedioEstrellas = misResenasRecibidas.length > 0
    ? (misResenasRecibidas.reduce((acc, r) => acc + Number(r.estrellas_repartidor), 0) / misResenasRecibidas.length).toFixed(1)
    : null

  const ahora = new Date()
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const inicioAyer = new Date(inicioHoy); inicioAyer.setDate(inicioAyer.getDate() - 1)
  const inicio7Dias = new Date(inicioHoy); inicio7Dias.setDate(inicio7Dias.getDate() - 6)
  const inicio1Mes = new Date(inicioHoy); inicio1Mes.setDate(inicio1Mes.getDate() - 29)

  const entregasFiltradas = entregasHistorial.filter((p) => {
    const fecha = new Date(p.creado_en)
    if (periodoGanancias === 'hoy') return fecha >= inicioHoy
    if (periodoGanancias === 'ayer') return fecha >= inicioAyer && fecha < inicioHoy
    if (periodoGanancias === '7dias') return fecha >= inicio7Dias
    return fecha >= inicio1Mes
  })

  const etiquetaPeriodo =
    periodoGanancias === 'hoy' ? 'de hoy'
      : periodoGanancias === 'ayer' ? 'de ayer'
        : periodoGanancias === '7dias' ? 'últimos 7 días' : 'último mes'

  const totalGanadoPeriodo = entregasFiltradas.reduce((acc, p) => acc + Number(p.costo_domicilio || 0), 0)
  const entregasEfectivoPeriodo = entregasFiltradas.filter((p) => (p.metodo_pago_domicilio || 'efectivo') === 'efectivo').length
  const entregasDigitalPeriodo = entregasFiltradas.length - entregasEfectivoPeriodo

  const acuerdoConfirmado = Boolean(
    pedidoActivo && pedidoActivo.ok_cliente && pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor
  )

  const clienteContraoferto = Boolean(
    pedidoActivo && pedidoActivo.ok_tienda && pedidoActivo.ok_cliente && !pedidoActivo.ok_repartidor
  )

  const clienteMapaActivo = pedidoActivo
    ? (pedidoActivo.cliente || {
        id: pedidoActivo.cliente_id, nombres: 'Vecino',
        direccion_texto: pedidoActivo.direccion_entrega,
        latitud: pedidoActivo.latitud_entrega, longitud: pedidoActivo.longitud_entrega
      })
    : null

  const itemsPedidoActivo = Array.isArray(pedidoActivo?.items) ? pedidoActivo.items : []
  const totalCobrarActivo = pedidoActivo
    ? Number(pedidoActivo.total_productos || 0) + Number(pedidoActivo.costo_domicilio || 0)
    : 0

  const esEfectivoProductos = pedidoActivo?.metodo_pago?.startsWith('efectivo_total')
  const billeteEfectivoActivo = esEfectivoProductos ? pedidoActivo.metodo_pago.split(':')[1] : null
  const metodoDomiAcordado = pedidoActivo?.metodo_pago_domicilio || metodoCobroDomi
  const domiPagadoATienda = Boolean(pedidoActivo?.domicilio_pagado_a_tienda)

  const contextoMascota = bloqueadoSinTokens
    ? 'sin_tokens'
    : pedidoActivo
      ? !pedidoActivo.ok_tienda ? 'esperando_tienda' : !acuerdoConfirmado ? 'negociando' : pedidoActivo.estado === 'comprando' ? 'comprando' : 'en_camino'
      : !disponible ? 'offline' : pedidosLibres.length > 0 ? 'pedidos_libres' : 'en_turno_libre'

  const mostrarAvisoGpsSoloError =
    !coordsLiveWatch && (estadoGps === 'denegado' || estadoGps === 'error' || estadoGps === 'no_soportado')

  // Listas separadas para las 2 pestañas de tiendas
  const tiendasVerificadas = tiendasCercanas.filter((t) => misSolicitudes[t.id] === 'aprobado')
  const tiendasNoVerificadas = tiendasCercanas.filter((t) => misSolicitudes[t.id] !== 'aprobado')
  const tiendasMostradas = tabTiendas === 'verificado' ? tiendasVerificadas : tiendasNoVerificadas

  const renderSelectorCobroDomicilio = () => (
    <div style={st.cobroDomiBox}>
      <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#7c2d12', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
        <CreditCard size={14} color="#ea580c" /> ¿Cómo deseas recibir el pago de tu domicilio?
      </div>
      <div className="pr-pay-row" style={{ display: 'flex', gap: '5px' }}>
        <button type="button" onClick={() => setMetodoCobroDomi('efectivo')} style={metodoCobroDomi === 'efectivo' ? st.payMethodOn : st.payMethodOff}>
          💵 Efectivo
        </button>
        <button type="button" onClick={() => setMetodoCobroDomi('nequi')} style={metodoCobroDomi === 'nequi' ? st.payMethodOn : st.payMethodOff}>
          📱 {billetera1}
        </button>
        <button type="button" onClick={() => setMetodoCobroDomi('daviplata')} style={metodoCobroDomi === 'daviplata' ? st.payMethodOn : st.payMethodOff}>
          🔴 {billetera2}
        </button>
      </div>

      {metodoCobroDomi === 'nequi' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
          <input type="text" placeholder={esColombia ? 'Tu número Nequi (Ej: 3001234567)' : `Tu número / alias ${billetera1}`} value={nequiRepInput} onChange={(e) => setNequiRepInput(e.target.value)} style={st.inputBilletera} />
          <input type="text" placeholder={`Nombre del titular ${billetera1}`} value={titularNequiRepInput} onChange={(e) => setTitularNequiRepInput(e.target.value)} style={st.inputBilletera} />
        </div>
      )}

      {metodoCobroDomi === 'daviplata' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
          <input type="text" placeholder={esColombia ? 'Tu número Daviplata (Ej: 3001234567)' : `Tu cuenta / CLABE / alias ${billetera2}`} value={daviplataRepInput} onChange={(e) => setDaviplataRepInput(e.target.value)} style={st.inputBilletera} />
          <input type="text" placeholder={`Nombre del titular ${billetera2}`} value={titularDaviplataRepInput} onChange={(e) => setTitularDaviplataRepInput(e.target.value)} style={st.inputBilletera} />
        </div>
      )}
    </div>
  )

  return (
    <div style={st.container}>
      <style>{CSS_RESPONSIVE_REPARTIDOR}</style>

      {toastAviso && (
        <div className="anim-card" style={st.toastFloat}>
          <Zap size={15} color="#fbbf24" /> {toastAviso}
        </div>
      )}

      

      {/* MODAL AUTO-OFFLINE INTELIGENTE (15 MIN SIN ACTIVIDAD) */}
      {modalSiguesEnLinea && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={st.intrusiveBox}>
            <div style={st.intrusiveBadge}>⏱️ CONTROL DE TURNO</div>
            <h3 style={{ margin: '10px 0 6px', fontSize: '19px', fontWeight: '900', color: '#0f172a' }}>
              ¿Sigues en línea para repartir?
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#475569', lineHeight: '1.45' }}>
              Llevas 15 minutos sin actividad. Si no confirmas en <strong>{segundosAutoOffline}s</strong>, pasarás automáticamente a Fuera de turno.
            </p>
            <div className="pr-actions-row" style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={pasarAOfflinePorInactividad} style={st.btnCancelMini}>
                Pasar a Offline
              </button>
              <button type="button" onClick={confirmarSigoEnLinea} style={{ ...st.btnApproveBig, flex: 1 }}>
                ✅ Sí, sigo en línea
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL "ME DEBEN LAS TIENDAS" (AHORA DESDE EL MENÚ) */}
      {modalDeudasAbierto && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, maxWidth: '420px', maxHeight: '88vh', overflowY: 'auto', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <span style={st.badge}>SALDOS PENDIENTES</span>
                <h3 style={{ margin: '5px 0 0', fontSize: '17px', fontWeight: '900', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Store size={17} color="#ea580c" /> Me deben las tiendas ({listaDeudasTiendas.length})
                </h3>
              </div>
              <button type="button" onClick={() => setModalDeudasAbierto(false)} style={st.btnCloseMini}><X size={16} /></button>
            </div>

            {listaDeudasTiendas.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13.5px', padding: '20px 0', backgroundColor: '#f8fafc', borderRadius: '14px' }}>
                🎉 ¡Todo al día! Ninguna tienda te debe domicilios en este momento.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {listaDeudasTiendas.map((d) => (
                  <div key={d.tienda_id} style={st.deudaItem}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{d.nombre_tienda}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{d.pedidosIds.length} domicilio(s) cobrado(s) por la tienda</div>
                      </div>
                      <strong style={{ fontSize: '16px', fontWeight: '900', color: '#ea580c' }}>
                        {obtenerInfoMoneda(perfilVivo, d.moneda_codigo).fmt(d.total)}
                      </strong>
                    </div>

                    {d.tienePagoPendienteConfirmar ? (
                      <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #fed7aa' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#15803d', marginBottom: '6px' }}>
                          💸 La tienda marcó este saldo como PAGADO. ¿Lo recibiste?
                        </div>
                        <div className="pr-actions-row" style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            disabled={procesandoDeudaTiendaId === d.tienda_id}
                            onClick={() => confirmarPagoTiendaRecibido(d)}
                            style={{ ...st.btnApproveBig, padding: '9px 10px', fontSize: '13px' }}
                          >
                            <CheckCircle size={14} /> Aceptar (Recibido)
                          </button>
                          <button
                            type="button"
                            disabled={procesandoDeudaTiendaId === d.tienda_id}
                            onClick={() => rechazarPagoTiendaNoRecibido(d)}
                            style={{ ...st.btnRejectBig, padding: '9px 10px', fontSize: '13px' }}
                          >
                            <XCircle size={14} /> No recibido
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '11.5px', color: '#9a3412', fontWeight: '700', marginTop: '5px' }}>
                        ⏳ Pendiente que la tienda marque como pagado.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL "GANANCIAS" (AHORA DESDE EL MENÚ) */}
      {modalGananciasAbierto && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, maxWidth: '420px', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <span style={{ ...st.badge, backgroundColor: '#dcfce7', color: '#15803d', borderColor: '#86efac' }}>RESUMEN FINANCIERO</span>
                <h3 style={{ margin: '5px 0 0', fontSize: '17px', fontWeight: '900', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Wallet size={17} color="#16a34a" /> Mis Ganancias
                </h3>
              </div>
              <button type="button" onClick={() => setModalGananciasAbierto(false)} style={st.btnCloseMini}><X size={16} /></button>
            </div>

            <div style={{ ...st.gananciasBox, marginBottom: 0 }}>
              <div className="pr-periodos-row" style={st.periodosRow}>
                {PERIODOS_GANANCIAS.map((per) => (
                  <button key={per.id} type="button" onClick={() => setPeriodoGanancias(per.id)} style={periodoGanancias === per.id ? st.periodoBtnOn : st.periodoBtnOff}>
                    {per.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: '800', color: '#14532d', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  Ganancias {etiquetaPeriodo} ({entregasFiltradas.length} {entregasFiltradas.length === 1 ? 'entrega' : 'entregas'})
                </span>
                <strong style={{ fontSize: '22px', fontWeight: '900', color: '#15803d' }}>{fmt(totalGanadoPeriodo)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', fontSize: '12.5px', color: '#166534', fontWeight: '700', flexWrap: 'wrap', gap: '6px' }}>
                <span>💵 Efectivo: {entregasEfectivoPeriodo} • 📱 Digital: {entregasDigitalPeriodo}</span>
                {entregasFiltradas.length > 0 && (
                  <button type="button" onClick={() => abrirHistorialChatsRep(entregasFiltradas[0])} style={st.btnMiniChatHist}>
                    <History size={12} /> Ver último chat
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DESVINCULAR TIENDA SI REPORTÓ PAGO NO RECIBIDO */}
      {tiendaDesvincularPrompt && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={st.intrusiveBox}>
            <div style={{ ...st.intrusiveBadge, backgroundColor: '#fee2e2', color: '#b91c1c' }}>
              <Unlink size={13} /> REPORTADO COMO NO RECIBIDO
            </div>
            <h3 style={{ margin: '10px 0 6px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
              ¿Quieres dejar de trabajar con {tiendaDesvincularPrompt.nombre_tienda}?
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b', lineHeight: '1.45' }}>
              La deuda <strong>no se borró</strong> y quedó pendiente. Si deseas, puedes desvincularte de esta tienda ahora mismo.
            </p>
            <div className="pr-actions-row" style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => setTiendaDesvincularPrompt(null)} style={st.btnCancelMini}>
                Seguir vinculado
              </button>
              <button type="button" onClick={confirmarDesvincularTienda} style={{ ...st.btnRejectBig, flex: 1 }}>
                <Unlink size={15} /> Sí, dejar tienda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL MI PLAN / RECARGA DE TOKENS REPARTIDOR */}
      <ModalTuPlan
        abierto={modalPlanAbierto}
        onCerrar={() => {
          cerrarOverlayRep()
          cargarEstadoDisponible()
        }}
        perfil={perfilVivo}
        rolActual="repartidor"
      />

      {/* MODAL BILLETERA */}
      {modalBilleteraPerfil && (
        <div style={st.intrusiveOverlay}>
          <form onSubmit={guardarBilleteraEnPerfil} className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, maxWidth: '410px', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <span style={st.badge}>MIS DATOS DE COBRO ({moneda.codigoMoneda})</span>
                <h3 style={{ margin: '5px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>
                  {billetera1} y {billetera2}
                </h3>
              </div>
              <button type="button" onClick={() => setModalBilleteraPerfil(false)} style={st.btnCloseMini}><X size={16} /></button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#64748b' }}>
              Guarda tus cuentas para que las tiendas te escojan más rápido en pedidos con pago digital.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={st.cobroDomiBox}>
                <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#7c2d12', marginBottom: '6px' }}>📱 Cuenta {billetera1}</div>
                <input type="text" placeholder={esColombia ? 'Número Nequi (Ej: 3001234567)' : `Número / alias ${billetera1}`} value={nequiRepInput} onChange={(e) => setNequiRepInput(e.target.value)} style={st.inputBilletera} />
                <input type="text" placeholder={`Nombre del titular ${billetera1}`} value={titularNequiRepInput} onChange={(e) => setTitularNequiRepInput(e.target.value)} style={{ ...st.inputBilletera, marginTop: '6px' }} />
              </div>
              <div style={st.cobroDomiBox}>
                <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#7c2d12', marginBottom: '6px' }}>🔴 Cuenta {billetera2}</div>
                <input type="text" placeholder={esColombia ? 'Número Daviplata (Ej: 3001234567)' : `Cuenta / CLABE / alias ${billetera2}`} value={daviplataRepInput} onChange={(e) => setDaviplataRepInput(e.target.value)} style={st.inputBilletera} />
                <input type="text" placeholder={`Nombre del titular ${billetera2}`} value={titularDaviplataRepInput} onChange={(e) => setTitularDaviplataRepInput(e.target.value)} style={{ ...st.inputBilletera, marginTop: '6px' }} />
              </div>
            </div>
            <div className="pr-actions-row" style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCancelMini}>Cancelar</button>
              <button type="submit" disabled={guardandoBilleteraPerfil} style={{ ...st.btnApproveBig, flex: 1 }}>
                {guardandoBilleteraPerfil ? 'Guardando...' : 'Guardar datos de cobro'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL HISTORIAL DE CHATS */}
      {modalHistorialChats && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, maxWidth: '440px', maxHeight: '88vh', overflowY: 'auto', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <span style={st.badge}>HISTORIAL • CHATS Y EVIDENCIAS</span>
                <h3 style={{ margin: '5px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>Mis entregas recientes</h3>
              </div>
              <button type="button" onClick={() => { setModalHistorialChats(false); setPedidoChatHistorialSel(null) }} style={st.btnCloseMini}><X size={16} /></button>
            </div>
            {cargandoHistorialChats ? (
              <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', padding: '20px 0' }}>Cargando historial...</p>
            ) : historialChatsPedidos.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', padding: '20px 0' }}>Aún no tienes entregas registradas en tu historial.</p>
            ) : (
              <>
                <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '8px' }}>
                  {historialChatsPedidos.map((h) => {
                    const sel = pedidoChatHistorialSel?.id === h.id
                    return (
                      <button key={h.id} type="button" onClick={() => setPedidoChatHistorialSel(h)} style={sel ? st.histChipOn : st.histChipOff}>
                        <div style={{ fontWeight: '800', fontSize: '12.5px' }}>{h.tienda?.nombre_tienda || 'Tienda'}</div>
                        <div style={{ fontSize: '11px', opacity: 0.85 }}>
                          {new Date(h.creado_en).toLocaleDateString('es-419', { day: '2-digit', month: 'short' })} • {h.estado === 'entregado' ? '✅' : '❌'}
                        </div>
                      </button>
                    )
                  })}
                </div>
                {pedidoChatHistorialSel && (
                  <div style={{ marginTop: '8px' }}>
                    <div style={{ backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '12px', padding: '10px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', color: '#0f172a' }}>
                        <span>🏪 {pedidoChatHistorialSel.tienda?.nombre_tienda}</span>
                        <span style={{ color: pedidoChatHistorialSel.estado === 'entregado' ? '#16a34a' : '#dc2626' }}>{pedidoChatHistorialSel.estado.toUpperCase()}</span>
                      </div>
                      <div style={{ color: '#475569', marginTop: '3px' }}>
                        👤 Vecino: <strong>{pedidoChatHistorialSel.cliente?.nombres} {pedidoChatHistorialSel.cliente?.apellidos}</strong>
                      </div>
                      <div style={{ color: '#15803d', fontWeight: '800', marginTop: '3px' }}>
                        Ganancia domicilio: {obtenerInfoMoneda(perfilVivo, pedidoChatHistorialSel.moneda_codigo).fmt(pedidoChatHistorialSel.costo_domicilio || 0)}
                      </div>
                    </div>
                    <ChatPedido pedidoId={pedidoChatHistorialSel.id} perfil={perfil} soloLectura={true} />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL CALIFICACIÓN OBLIGATORIA */}
      {pedidoParaCalificar && (
        <div style={st.intrusiveOverlay}>
          {pasoCalificacion === 'cliente' ? (
            <form onSubmit={avanzarCalificacionCliente} className="anim-card pr-modal-box" style={st.intrusiveBox}>
              <div style={st.intrusiveBadge}>⚠️ OBLIGATORIO • PASO 1 DE 2 (CLIENTE)</div>
              <h3 style={{ margin: '8px 0 4px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
                Califica al cliente: {pedidoParaCalificar.cliente?.nombres || 'Vecino'}
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#64748b' }}>
                Selecciona las estrellas obligatorias para continuar (el comentario es opcional).
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
                {[1, 2, 3, 4, 5].map((num) => (
                  <button key={num} type="button" onClick={() => { setEstrellasCliente(num); setErrorCalif('') }}
                    style={{ border: estrellasCliente === num ? '2px solid #f59e0b' : '1px solid transparent', background: estrellasCliente >= num ? '#fef3c7' : '#f1f5f9', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', fontSize: '20px' }}>
                    {estrellasCliente >= num ? '⭐' : '☆'}
                  </button>
                ))}
              </div>
              <textarea rows={2} placeholder="Comentario opcional sobre el cliente..." value={comentarioCliente} onChange={(e) => setComentarioCliente(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '12px', border: '1.5px solid #fdba74', fontSize: '14px', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'none' }} />
              {errorCalif && <div style={st.errorCalifText}>{errorCalif}</div>}
              <button type="submit" disabled={enviandoCalif} style={{ ...st.btnApproveBig, marginTop: '12px' }}>
                {enviandoCalif ? 'Guardando...' : 'Siguiente: Calificar Tienda →'}
              </button>
            </form>
          ) : (
            <form onSubmit={finalizarCalificacionTienda} className="anim-card pr-modal-box" style={st.intrusiveBox}>
              <div style={st.intrusiveBadge}>⚠️ OBLIGATORIO • PASO 2 DE 2 (TIENDA)</div>
              <h3 style={{ margin: '8px 0 4px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
                Califica a la tienda: {pedidoParaCalificar.tienda?.nombre_tienda || 'Tienda'}
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#64748b' }}>
                Selecciona las estrellas obligatorias de la tienda para finalizar (comentario opcional).
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
                {[1, 2, 3, 4, 5].map((num) => (
                  <button key={num} type="button" onClick={() => { setEstrellasTienda(num); setErrorCalif('') }}
                    style={{ border: estrellasTienda === num ? '2px solid #f59e0b' : '1px solid transparent', background: estrellasTienda >= num ? '#fef3c7' : '#f1f5f9', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', fontSize: '20px' }}>
                    {estrellasTienda >= num ? '⭐' : '☆'}
                  </button>
                ))}
              </div>
              <textarea rows={2} placeholder="Comentario opcional sobre la tienda..." value={comentarioTienda} onChange={(e) => setComentarioTienda(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '12px', border: '1.5px solid #fdba74', fontSize: '14px', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'none' }} />
              {errorCalif && <div style={st.errorCalifText}>{errorCalif}</div>}
              <button type="submit" disabled={enviandoCalif} style={{ ...st.btnApproveBig, marginTop: '12px' }}>
                {enviandoCalif ? 'Guardando...' : 'Completar y Continuar'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* MODAL EVIDENCIA */}
      {modalEvidencia && (
        <div style={st.intrusiveOverlay}>
          <form onSubmit={confirmarEstadoConEvidencia} className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>{modalEvidencia.titulo}</h3>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCloseMini}><X size={16} /></button>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#64748b' }}>
              Toma o sube una foto para enviarla al chat del pedido (opcional).
            </p>
            <label style={st.camUploadBox}>
              <Camera size={18} color="#ea580c" />
              <span>{fotoEvidencia ? fotoEvidencia.name : 'Abrir cámara o elegir foto'}</span>
              <input type="file" accept="image/*" capture="environment" onChange={manejarFotoEvidencia} style={{ display: 'none' }} />
            </label>
            {previewEvidencia && <img src={previewEvidencia} alt="Evidencia" style={st.evidenciaPreview} />}
            <input type="text" placeholder="Comentario opcional para el chat..." value={notaEvidencia} onChange={(e) => setNotaEvidencia(e.target.value)} style={st.notaInput} />
            <div className="pr-actions-row" style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCancelMini}>Cancelar</button>
              <button type="submit" disabled={procesandoEvidencia} style={{ ...st.btnApproveBig, flex: 1 }}>
                <Send size={15} /> {procesandoEvidencia ? 'Enviando...' : fotoEvidencia ? 'Enviar foto y continuar' : 'Continuar sin foto'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CANCELAR / SOLTAR DOMICILIO */}
      {modalCancelarDomi && pedidoActivo && (
        <div style={st.intrusiveOverlay}>
          <form onSubmit={confirmarCancelarSoltarDomicilio} className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <span style={{ ...st.badge, backgroundColor: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}>LIBERAR DOMICILIO</span>
                <h3 style={{ margin: '6px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>¿Soltar pedido de {pedidoActivo.tienda?.nombre_tienda}?</h3>
              </div>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCloseMini}><X size={16} /></button>
            </div>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 10px' }}>El pedido quedará libre nuevamente para que otro repartidor del barrio lo tome:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
              {MOTIVOS_CANCELACION_REPARTIDOR.map((m) => (
                <button key={m} type="button" onClick={() => setMotivoCancelacion(m)} style={motivoCancelacion === m ? st.motivoBtnOn : st.motivoBtnOff}>
                  {motivoCancelacion === m ? '● ' : '○ '} {m}
                </button>
              ))}
            </div>
            <div className="pr-actions-row" style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCancelMini}>Volver</button>
              <button type="submit" disabled={cancelandoDomi} style={{ ...st.btnRejectBig, flex: 1 }}>
                <XCircle size={15} /> {cancelandoDomi ? 'Liberando...' : 'Sí, liberar pedido'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL VER RESEÑAS 360° */}
      {modalVerResenas && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div>
                <span style={st.badge}>{modalVerResenas.rol.toUpperCase()}</span>
                <h3 style={{ margin: '4px 0 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>{modalVerResenas.titulo}</h3>
              </div>
              <button type="button" onClick={cerrarOverlayRep} style={st.btnCloseMini}><X size={16} /></button>
            </div>
            <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '10px', borderRadius: '12px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#92400e' }}>Promedio:</span>
              <strong style={{ fontSize: '16px', color: '#b45309' }}>
                {modalVerResenas.promedio ? `⭐ ${modalVerResenas.promedio} / 5 (${modalVerResenas.lista.length})` : 'Sin reseñas aún'}
              </strong>
            </div>
            <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {modalVerResenas.lista.length === 0 ? (
                <p style={{ textAlign: 'center', fontSize: '13px', color: '#64748b', padding: '14px' }}>Aún no hay comentarios registrados.</p>
              ) : (
                modalVerResenas.lista.map((item) => (
                  <div key={item.id} style={{ padding: '9px 11px', borderRadius: '11px', border: '1px solid #fed7aa', backgroundColor: '#fffaf5', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <strong style={{ color: '#0f172a' }}>{item.autor}</strong>
                      <span>{'⭐'.repeat(Number(item.estrellas || 0))}</span>
                    </div>
                    {item.comentario && <p style={{ margin: 0, color: '#475569' }}>"{item.comentario}"</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONTRAOFERTA DEL CLIENTE */}
      {clienteContraoferto && (
        <div style={st.intrusiveOverlay}>
          <div className="anim-card pr-modal-box" style={{ ...st.intrusiveBox, maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={st.intrusiveBadge}>🔔 NUEVA CONTRAOFERTA DEL VECINO</div>
            <h3 style={{ margin: '8px 0 4px', fontSize: '19px', fontWeight: '900', color: '#0f172a' }}>
              {pedidoActivo.cliente?.nombres} propone:
            </h3>
            <div style={st.intrusivePrice}>{fmt(pedidoActivo.costo_domicilio)}</div>
            <p style={{ margin: '0 0 10px', fontSize: '13.5px', color: '#475569' }}>
              Elige cómo cobrar tu domicilio y decide si aceptas o contraofertas:
            </p>
            <div style={{ textAlign: 'left', marginBottom: '12px' }}>
              {renderSelectorCobroDomicilio()}
            </div>
            {!mostrarInputNegociar ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button onClick={aceptarTarifaActual} disabled={enviandoOferta} style={st.btnApproveBig}>
                  <CheckCircle size={17} /> Aceptar {fmt(pedidoActivo.costo_domicilio)}
                </button>
                <div className="pr-actions-row" style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => { empujarHistorialRep('negociar_modal'); setPrecioManual(String(pedidoActivo.costo_domicilio)); setMostrarInputNegociar(true) }} style={st.btnNegotiateBig}>
                    <DollarSign size={16} /> Negociar
                  </button>
                  <button type="button" onClick={() => { empujarHistorialRep('cancelar_domi'); setModalCancelarDomi(true) }} style={st.btnRejectBig}>
                    <XCircle size={16} /> Rechazar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={enviarPropuestaManual} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={st.manualInputWrap}>
                  <span style={{ fontSize: '17px', fontWeight: '900', color: '#ea580c' }}>{simbolo}</span>
                  <input type="number" min={domiBase} max={domiMax} step={step} autoFocus placeholder={`Ej: ${domiBase * 2}`} value={precioManual} onChange={(e) => setPrecioManual(e.target.value)} required style={st.manualInput} />
                </div>
                <div className="pr-actions-row" style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={cerrarOverlayRep} style={st.btnCancelMini}><ArrowLeft size={13} /> Volver</button>
                  <button type="submit" disabled={enviandoOferta} style={{ ...st.btnApproveBig, flex: 1 }}><Send size={15} /> Enviar oferta</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TARJETA PRINCIPAL REDISEÑADA */}
      <div className="anim-card pr-card" style={st.card}>
        {/* ENCABEZADO LIMPIO Y PROFESIONAL CON BOTÓN DE MENÚ */}
        <div style={st.topBar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div style={st.avatarCircle}>
              <span style={{ fontSize: '17px', fontWeight: '900', color: '#ffffff' }}>
                {(perfil.nombres || 'R').charAt(0).toUpperCase()}
              </span>
              <span style={{ ...st.statusDot, backgroundColor: disponible ? '#22c55e' : '#94a3b8' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={st.userName}>{perfil.nombres} {perfil.apellidos}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={toggleDisponible}
                  disabled={cambiandoEstado}
                  style={disponible ? st.turnoPillOn : st.turnoPillOff}
                  title="Toca para cambiar tu estado"
                >
                  <Power size={11} />
                  <span>{cambiandoEstado ? '...' : disponible ? 'En turno' : 'Offline'}</span>
                  <span style={disponible ? st.miniTrackOn : st.miniTrackOff}>
                    <span style={st.miniThumb} />
                  </span>
                </button>
                <span style={st.badge}>REPARTIDOR • {moneda.codigoMoneda}</span>
              </div>
            </div>
          </div>

          <div style={{ position: 'relative', flexShrink: 0, zIndex: 1050 }}>
            {menuAbierto && (
              <div
                onClick={() => setMenuAbierto(false)}
                style={st.menuBackdrop}
              />
            )}
            <button
              type="button"
              onClick={() => setMenuAbierto((v) => !v)}
              style={menuAbierto ? st.menuBtnActive : st.menuBtn}
              aria-label="Abrir menú"
            >
              {menuAbierto ? <X size={19} /> : <Menu size={19} />}
              <span style={{ fontSize: '13px', fontWeight: '800' }}>Menú</span>
              {listaDeudasTiendas.length > 0 && !menuAbierto && (
                <span style={st.menuDotBadge}>{listaDeudasTiendas.length}</span>
              )}
            </button>

            {menuAbierto && (
            <div className="pr-menu-panel" style={st.menuDropdown} onClick={(e) => e.stopPropagation()}>
                <div style={st.menuHeader}>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', letterSpacing: '0.5px' }}>
                    MI CUENTA Y OPCIONES
                  </span>
                </div>

                {/* GANANCIAS */}
                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => { setMenuAbierto(false); empujarHistorialRep('ganancias'); setModalGananciasAbierto(true) }}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Wallet size={15} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>Mis ganancias</div>
                    <div style={st.menuItemSub}>{fmt(totalGanadoPeriodo)} ({etiquetaPeriodo})</div>
                  </div>
                  <ChevronRight size={15} color="#94a3b8" />
                </button>

                {/* ME DEBEN LAS TIENDAS */}
                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => { setMenuAbierto(false); empujarHistorialRep('deudas'); setModalDeudasAbierto(true) }}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#ffedd5', color: '#ea580c' }}>
                    <Store size={15} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>Me deben las tiendas</div>
                    <div style={st.menuItemSub}>
                      {listaDeudasTiendas.length > 0 ? `${listaDeudasTiendas.length} pendiente(s)` : 'Todo al día'}
                    </div>
                  </div>
                  {listaDeudasTiendas.length > 0 ? (
                    <span style={st.menuCountPill}>{listaDeudasTiendas.length}</span>
                  ) : (
                    <ChevronRight size={15} color="#94a3b8" />
                  )}
                </button>

                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => abrirReputacion(perfil.id, `${perfil.nombres} ${perfil.apellidos}`, 'repartidor')}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#fef3c7', color: '#d97706' }}>
                    <Star size={15} fill="#f59e0b" />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>Mi reputación</div>
                    <div style={st.menuItemSub}>{promedioEstrellas ? `⭐ ${promedioEstrellas} / 5` : 'Nuevo'} • {misResenasRecibidas.length} reseñas</div>
                  </div>
                  <ChevronRight size={15} color="#94a3b8" />
                </button>

                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => { setMenuAbierto(false); empujarHistorialRep('billetera_perfil'); setModalBilleteraPerfil(true) }}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#ffedd5', color: '#ea580c' }}>
                    <CreditCard size={15} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>{esColombia ? 'Mi Nequi / Daviplata' : 'Mis cuentas de cobro'}</div>
                    <div style={st.menuItemSub}>Configura tus billeteras digitales</div>
                  </div>
                  <ChevronRight size={15} color="#94a3b8" />
                </button>

                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => abrirHistorialChatsRep()}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#e0f2fe', color: '#0284c7' }}>
                    <History size={15} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>Chats y fotos</div>
                    <div style={st.menuItemSub}>Historial de entregas y evidencias</div>
                  </div>
                  <ChevronRight size={15} color="#94a3b8" />
                </button>

                {sistemaTokensActivo && (
                  <button
                    type="button"
                    className="pr-menu-item"
                    onClick={() => { setMenuAbierto(false); empujarHistorialRep('mi_plan'); setModalPlanAbierto(true) }}
                    style={st.menuItem}
                  >
                    <div style={{ ...st.menuIconBox, backgroundColor: '#fef9c3', color: '#ca8a04' }}>
                      <Crown size={15} />
                    </div>
                    <div style={{ flex: 1, textAlign: 'left' }}>
                      <div style={st.menuItemTitle}>Tu Plan y Tokens</div>
                      <div style={st.menuItemSub}>{tokensDisponibles} tokens disponibles</div>
                    </div>
                    <ChevronRight size={15} color="#94a3b8" />
                  </button>
                )}

                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => setSilenciado((s) => !s)}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: silenciado ? '#fee2e2' : '#dcfce7', color: silenciado ? '#dc2626' : '#16a34a' }}>
                    {silenciado ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={st.menuItemTitle}>Sonido de alertas</div>
                    <div style={st.menuItemSub}>{silenciado ? 'Silenciado' : 'Activado'}</div>
                  </div>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: silenciado ? '#dc2626' : '#16a34a' }}>
                    {silenciado ? 'OFF' : 'ON'}
                  </span>
                </button>

                <div style={{ height: '1px', backgroundColor: '#f1f5f9', margin: '6px 0' }} />

                <button
                  type="button"
                  className="pr-menu-item"
                  onClick={() => { setMenuAbierto(false); onCerrarSesion() }}
                  style={st.menuItem}
                >
                  <div style={{ ...st.menuIconBox, backgroundColor: '#fee2e2', color: '#dc2626' }}>
                    <LogOut size={15} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ ...st.menuItemTitle, color: '#dc2626' }}>Cerrar sesión</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>

        <BannerTuPlan perfil={perfilVivo} rolActual="repartidor" onAbrirPlanes={() => { empujarHistorialRep('mi_plan'); setModalPlanAbierto(true) }} />

        {bloqueadoSinTokens && (
          <div className="anim-card" style={st.limitBlockedBanner}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '9px' }}>
              <Crown size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '14px', fontWeight: '900', color: '#991b1b' }}>Sin tokens disponibles (0 tokens)</div>
                <p style={{ margin: '3px 0 8px', fontSize: '12.5px', color: '#7f1d1d', lineHeight: '1.4' }}>
                  Necesitas al menos <strong>1 token</strong> para ponerte en turno y postularte a domicilios del barrio.
                </p>
                <button type="button" onClick={() => { empujarHistorialRep('mi_plan'); setModalPlanAbierto(true) }} style={st.btnUpgradeLimit}>
                  <Crown size={14} /> Recargar Tokens Ahora
                </button>
              </div>
            </div>
          </div>
        )}

        {mostrarAvisoGpsSoloError && (
          <AvisoGpsObligatorio estadoGps={estadoGps} precision={precision} errorDetalle={errorDetalle} onReintentar={reintentarGps} rolTexto="repartidor" />
        )}

        {!pedidoActivo && (
  <MascotaRepartidor contexto={contextoMascota} nombreRepartidor={perfil.nombres} libresCount={pedidosLibres.length} infoMoneda={moneda} />
)}

        {/* DOMICILIOS DISPONIBLES */}
        {!pedidoActivo && pedidosLibres.length > 0 && (
          <div className="anim-card" style={st.alertaLibre}>
            <strong className="float-pill" style={{ color: '#9a3412', display: 'inline-block', marginBottom: '8px', fontSize: '14.5px', fontWeight: '800' }}>
              🔔 ¡Nuevo domicilio disponible en tu zona!
            </strong>
            {pedidosLibres.map((p) => {
              const monPed = obtenerInfoMoneda(perfilVivo, p.moneda_codigo)
              const distTienda = calcularDistanciaKm(latActual, lonActual, p.tienda?.latitud, p.tienda?.longitud)
              const distEntrega = calcularDistanciaKm(
                p.tienda?.latitud, p.tienda?.longitud,
                p.latitud_entrega ?? p.cliente?.latitud, p.longitud_entrega ?? p.cliente?.longitud
              )
              return (
                <div key={p.id} style={st.freeOrderCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>{p.tienda?.nombre_tienda}</div>
                    <button type="button" onClick={() => abrirReputacion(p.cliente_id, `${p.cliente?.nombres || 'Vecino'}`, 'cliente')} style={st.btnMiniReputacion}>⭐ Vecino</button>
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>Entregar en: {p.direccion_entrega}</div>
                  <div style={{ fontSize: '12.5px', color: '#7c2d12', fontWeight: '700', marginTop: '4px' }}>
                    {formatearDistancia(distTienda) ? `A tienda: ${formatearDistancia(distTienda)}` : ''}
                    {formatearDistancia(distTienda) && formatearDistancia(distEntrega) ? ' • ' : ''}
                    {formatearDistancia(distEntrega) ? `Ruta tienda → cliente: ${formatearDistancia(distEntrega)}` : ''}
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                    Preferencia cliente envío: <strong style={{ color: '#0f172a' }}>{formatearMetodoDomiEtiqueta(p.metodo_pago_domicilio).toUpperCase()}</strong>
                  </div>
                  <div style={{ fontSize: '14px', color: '#15803d', fontWeight: '800', margin: '5px 0 9px' }}>
                    Base mínima: {monPed.fmt(p.costo_domicilio || monPed.domiBase)} • Compra: {monPed.fmt(p.total_productos)}
                  </div>
                  <button onClick={() => postularseAlPedido(p)} style={st.btnTomar}>
                    <Hand size={15} /> {bloqueadoSinTokens ? 'Recargar tokens para tomar' : 'Postularme a este domicilio'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* DOMICILIO ACTIVO (PRIORIDAD: 1. NEGOCIACIÓN, 2. MAPA, 3. CHAT) */}
        {pedidoActivo && (
          <div className="anim-card" style={st.pedidoCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
              <strong style={{ color: '#ea580c', fontSize: '14.5px', fontWeight: '800' }}>DOMICILIO EN CURSO (1/1)</strong>
              <span style={st.estadoTag}>{pedidoActivo.estado.replace('_', ' ').toUpperCase()}</span>
            </div>

            {/* 1. TARJETA DE NEGOCIACIÓN Y COBRO (ARRIBA DEL TODO) */}
            <div style={{ marginBottom: '10px', padding: '12px', borderRadius: '14px', backgroundColor: '#ffffff', border: '1.5px solid #fdba74', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: '800', color: '#15803d', fontSize: '15px' }}>
                  💵 Domicilio: {fmt(pedidoActivo.costo_domicilio)}
                </span>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b' }}>
                  Productos:{' '}
                  {esEfectivoProductos
                    ? (billeteEfectivoActivo && billeteEfectivoActivo !== 'exacto' && Number(billeteEfectivoActivo) > 0
                        ? `Efectivo (${fmt(billeteEfectivoActivo)})`
                        : 'Efectivo exacto')
                    : pedidoActivo.metodo_pago === 'daviplata'
                      ? (pedidoActivo.pago_confirmado ? `${billetera2} (Confirmado ✅)` : `${billetera2} (Por confirmar)`)
                      : (pedidoActivo.pago_confirmado ? `${billetera1} (Confirmado ✅)` : `${billetera1} (Por confirmar)`)}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '7px', fontSize: '12px', fontWeight: '800' }}>
                <span style={pedidoActivo.ok_tienda ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_tienda ? '✅ Tienda te escogió' : '⏳ Esperando tienda'}
                </span>
                <span style={pedidoActivo.ok_repartidor ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_repartidor ? '✅ Tu oferta lista' : '⏳ Tu respuesta'}
                </span>
                <span style={pedidoActivo.ok_cliente ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_cliente ? '✅ Vecino aceptó' : '⏳ Vecino'}
                </span>
              </div>

              {pedidoActivo.ok_tienda && !acuerdoConfirmado && (
                <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #fed7aa' }}>
                  {renderSelectorCobroDomicilio()}
                  <div style={{ marginTop: '8px' }}>
                    {!mostrarInputNegociar ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                        {!pedidoActivo.ok_repartidor && (
                          <button onClick={aceptarTarifaActual} disabled={enviandoOferta} style={st.btnApproveBig}>
                            <CheckCircle size={15} /> Aceptar {fmt(pedidoActivo.costo_domicilio)} ({metodoCobroDomi === 'nequi' ? billetera1 : metodoCobroDomi === 'daviplata' ? billetera2 : 'Efectivo'})
                          </button>
                        )}
                        <div className="pr-actions-row" style={{ display: 'flex', gap: '7px' }}>
                          <button type="button" onClick={() => { empujarHistorialRep('negociar_inline'); setPrecioManual(''); setMostrarInputNegociar(true) }} style={st.btnNegotiateBig}>
                            <DollarSign size={15} /> Negociar precio
                          </button>
                          <button type="button" onClick={() => { empujarHistorialRep('cancelar_domi'); setModalCancelarDomi(true) }} style={st.btnRejectBig}>
                            <XCircle size={15} /> Rechazar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={enviarPropuestaManual} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12' }}>
                          Escribe el valor que pides por el domicilio ({fmt(domiBase)} - {fmt(domiMax)}):
                        </label>
                        <div style={st.manualInputWrap}>
                          <span style={{ fontSize: '16px', fontWeight: '900', color: '#ea580c' }}>{simbolo}</span>
                          <input type="number" min={domiBase} max={domiMax} step={step} autoFocus placeholder={`Ej: ${domiBase * 1.5} o ${domiBase * 2}`} value={precioManual} onChange={(e) => setPrecioManual(e.target.value)} required style={st.manualInput} />
                        </div>
                        <div className="pr-actions-row" style={{ display: 'flex', gap: '7px' }}>
                          <button type="button" onClick={cerrarOverlayRep} style={st.btnCancelMini}>Cancelar</button>
                          <button type="submit" disabled={enviandoOferta} style={{ ...st.btnApproveBig, flex: 1 }}><Send size={14} /> Proponer precio</button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 2. MAPA EN VIVO FLOTANTE */}
            <MapaFlotante titulo="Ruta HD en Vivo">
              <MapaPedido
                pedidoId={pedidoActivo.id}
                usuarioActualId={perfil.id}
                tienda={pedidoActivo.tienda}
                cliente={clienteMapaActivo}
                clienteId={pedidoActivo.cliente_id}
                repartidorId={pedidoActivo.repartidor_id}
                latCliente={pedidoActivo.latitud_entrega ?? pedidoActivo.cliente?.latitud}
                lngCliente={pedidoActivo.longitud_entrega ?? pedidoActivo.cliente?.longitud}
                estadoPedido={pedidoActivo.estado}
              />
            </MapaFlotante>

            <div className="pr-maps-row" style={{ display: 'flex', gap: '7px', marginTop: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => abrirGoogleMaps(pedidoActivo.tienda?.latitud, pedidoActivo.tienda?.longitud, pedidoActivo.tienda?.nombre_tienda)} style={st.btnMapsMini}>
                <Navigation size={14} /> Mapa a Tienda
              </button>
              <button type="button" onClick={() => abrirGoogleMaps(pedidoActivo.latitud_entrega ?? pedidoActivo.cliente?.latitud, pedidoActivo.longitud_entrega ?? pedidoActivo.cliente?.longitud, pedidoActivo.cliente?.nombres || 'Entrega')} style={st.btnMapsMini}>
                <MapPin size={14} /> Mapa a Cliente
              </button>
            </div>

            {domiPagadoATienda && (
              <div style={st.bannerDomiTienda}>
                <strong style={{ display: 'block', fontSize: '13.5px', color: '#14532d' }}>
                  🏪 ¡Envío pagado directo a la tienda!
                </strong>
                <span style={{ fontSize: '12.5px', color: '#166534' }}>
                  El cliente transfirió tus <strong>{fmt(pedidoActivo.costo_domicilio)}</strong> a la tienda. Se sumará a tu saldo <strong>"Me deben las tiendas"</strong> y <strong>no se los cobres al cliente</strong>.
                </span>
              </div>
            )}

            {!pedidoActivo.ok_tienda ? (
              <div style={st.esperaTiendaBox}>
                <ShieldAlert size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>1. Esperando que la tienda te escoja</strong>
                  <div style={{ fontSize: '12.5px', marginTop: '2px' }}>
                    <strong>{pedidoActivo.tienda?.nombre_tienda}</strong> recibió tu postulación. Apenas te autorice podrás elegir si cobras en Efectivo, {billetera1} o {billetera2} y acordar el valor.
                  </div>
                </div>
              </div>
            ) : !acuerdoConfirmado ? (
              <div style={st.esperaTiendaBox}>
                <MessageSquare size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong>2. Negociando con {pedidoActivo.cliente?.nombres}</strong>
                    <button type="button" onClick={() => abrirReputacion(pedidoActivo.cliente_id, `${pedidoActivo.cliente?.nombres || ''} ${pedidoActivo.cliente?.apellidos || ''}`, 'cliente')} style={st.btnMiniReputacion}>
                      ⭐ Ver reseñas
                    </button>
                  </div>
                  <div style={{ fontSize: '12.5px', marginTop: '2px' }}>
                    {pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente
                      ? `Ya enviaste tu oferta de ${fmt(pedidoActivo.costo_domicilio)} (${formatearMetodoDomiEtiqueta(metodoDomiAcordado).toUpperCase()}). Esperando respuesta del vecino...`
                      : `Elige tu medio de cobro arriba y toca "Aceptar" o "Negociar precio".`}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: '14px', margin: '10px 0', lineHeight: '1.6', color: '#1e293b' }}>
                  <div><strong>Tienda:</strong> {pedidoActivo.tienda?.nombre_tienda} ({pedidoActivo.tienda?.direccion_texto})</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span><strong>Cliente:</strong> {pedidoActivo.cliente?.nombres} — {pedidoActivo.direccion_entrega}</span>
                    <button type="button" onClick={() => abrirReputacion(pedidoActivo.cliente_id, `${pedidoActivo.cliente?.nombres || ''} ${pedidoActivo.cliente?.apellidos || ''}`, 'cliente')} style={st.btnMiniReputacion}>
                      ⭐ Reseñas
                    </button>
                  </div>
                  <div>
                    <strong>Productos:</strong> {fmt(pedidoActivo.total_productos)} • <strong>Domi:</strong> {fmt(pedidoActivo.costo_domicilio)}{' '}
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', fontSize: '11.5px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px' }}>
                      {domiPagadoATienda
                        ? '🏪 PAGADO EN TIENDA'
                        : metodoDomiAcordado === 'nequi' ? `📱 ${billetera1.toUpperCase()}`
                          : metodoDomiAcordado === 'daviplata' ? `🔴 ${billetera2.toUpperCase()}` : '💵 EFECTIVO'}
                    </span>
                  </div>
                  <div style={{ color: '#ea580c', fontWeight: '800' }}>Total pedido + domi: {fmt(totalCobrarActivo)}</div>
                </div>

                <div style={{ backgroundColor: '#ffffff', padding: '11px', borderRadius: '12px', fontSize: '13.5px', border: '1.5px solid #fed7aa' }}>
                  <strong style={{ color: '#0f172a' }}>Lista de productos:</strong>
                  {itemsPedidoActivo.map((it, idx) => (
                    <div key={idx} style={{ color: '#334155', marginTop: '3px' }}>• {it.cantidad}x {it.nombre} ({fmt(it.precio * it.cantidad)})</div>
                  ))}
                </div>

                <div className="pr-actions-row" style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor' || pedidoActivo.estado === 'negociando_domicilio') && (
                    <button onClick={() => cambiarEstadoPedido('comprando')} style={st.btnAccion}>
                      <Camera size={16} /> Ya estoy en la tienda
                    </button>
                  )}
                  {pedidoActivo.estado === 'comprando' && (
                    <button onClick={() => cambiarEstadoPedido('en_camino')} style={st.btnAccion}>
                      <Navigation size={16} /> Voy en camino al cliente
                    </button>
                  )}
                  {pedidoActivo.estado === 'en_camino' && (
                    <button onClick={() => cambiarEstadoPedido('entregado')} style={st.btnEntregado}>
                      <PackageCheck size={16} /> Marcar como Entregado
                    </button>
                  )}
                </div>
              </>
            )}

            <div style={st.rapidosWrap}>
              {MENSAJES_RAPIDOS_REPARTIDOR.map((txt) => (
                <button key={txt} type="button" onClick={() => enviarMensajeRapido(txt)} style={st.btnRapido}>{txt}</button>
              ))}
              <button type="button" onClick={reportarNovedadEnRuta} style={st.btnNovedad}>
                <AlertTriangle size={12} /> Reportar novedad
              </button>
            </div>

            {/* 3. CHAT DE 3 PARTES */}
            <ChatPedido pedidoId={pedidoActivo.id} perfil={perfil} modoFlotante={true} />

            <button type="button" onClick={() => { empujarHistorialRep('cancelar_domi'); setModalCancelarDomi(true) }} style={st.btnLiberarDomicilio}>
              <XCircle size={14} /> Cancelar / Soltar domicilio
            </button>
          </div>
        )}

        <div style={disponible ? st.infoBoxOn : st.infoBox}>
          <Bike size={20} color={disponible ? '#16a34a' : '#ea580c'} style={{ flexShrink: 0 }} />
          <span>
            {pedidoActivo
              ? 'Tienes 1 domicilio activo. Entrégalo y califica para quedar disponible nuevamente.'
              : disponible
                ? 'Estás en turno y libre. Te llegarán alertas en vivo de tus tiendas aprobadas.'
                : 'Activa tu turno arriba para recibir alertas de nuevos domicilios.'}
          </span>
        </div>

        {!pedidoActivo && (
          <TarjetaImpulsoBarrio rol="repartidor" cantidadActual={tiendasCercanas.length} />
        )}

        {/* TIENDAS EN TU SECTOR CON OJITO, 2 PESTAÑAS Y SCROLL */}
        {!pedidoActivo && (
          <div style={{ marginTop: '16px' }}>
            <div style={st.tiendasHeader}>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>
                {esCuentaPruebas ? 'Todas las tiendas' : 'Tiendas en tu sector (2 km)'} ({tiendasCercanas.length})
              </h4>
              <button
                type="button"
                onClick={() => setMostrarTiendas((v) => !v)}
                style={st.btnEye}
                title={mostrarTiendas ? 'Ocultar tiendas' : 'Mostrar tiendas'}
              >
                {mostrarTiendas ? <Eye size={16} /> : <EyeOff size={16} />}
                <span>{mostrarTiendas ? 'Ocultar' : 'Mostrar'}</span>
              </button>
            </div>

            {mostrarTiendas && (
              <>
                <div style={st.tabsRow}>
                  <button
                    type="button"
                    onClick={() => setTabTiendas('verificado')}
                    style={tabTiendas === 'verificado' ? st.tabBtnOn : st.tabBtnOff}
                  >
                    <CheckCircle size={14} /> Verificado ({tiendasVerificadas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabTiendas('no_verificado')}
                    style={tabTiendas === 'no_verificado' ? st.tabBtnOnOrange : st.tabBtnOff}
                  >
                    <Clock size={14} /> No verificado ({tiendasNoVerificadas.length})
                  </button>
                </div>

                <div style={st.tiendasScroll}>
                  {tiendasMostradas.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#78716c', padding: '16px', fontSize: '13.5px', backgroundColor: '#fff7ed', borderRadius: '14px', margin: 0 }}>
                      {tabTiendas === 'verificado'
                        ? 'Aún no tienes tiendas verificadas.'
                        : 'No hay tiendas pendientes o sin solicitar.'}
                    </p>
                  ) : (
                    tiendasMostradas.map((t) => {
                      const estado = misSolicitudes[t.id]
                      const resTienda = todasResenas.filter((r) => r.tienda_id === t.id && r.estrellas_tienda)
                      const promTienda = resTienda.length > 0
                        ? (resTienda.reduce((a, b) => a + Number(b.estrellas_tienda), 0) / resTienda.length).toFixed(1)
                        : null

                      return (
                        <div key={t.id} className="pr-tienda-card" style={st.tiendaCard}>
                          {t.foto_fachada_url ? (
                            <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaImg} />
                          ) : (
                            <div style={{ ...st.tiendaImg, backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: '#ea580c' }}>
                              {t.nombre_tienda?.charAt(0)}
                            </div>
                          )}
                          <div style={{ flex: 1, minWidth: '140px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>{t.nombre_tienda}</strong>
                              <button type="button" onClick={() => abrirReputacion(t.id, t.nombre_tienda, 'tienda')} style={st.btnMiniReputacion}>
                                ⭐ {promTienda || 'Nueva'} ({resTienda.length})
                              </button>
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>{t.direccion_texto}</div>
                            <div style={{ fontSize: '11.5px', color: '#ea580c', fontWeight: '800', marginTop: '2px' }}>
                              {formatearDistancia(t.distancia) ? `A ${formatearDistancia(t.distancia)}` : 'Sin GPS registrado'}
                            </div>
                          </div>
                          {!estado && (
                            <button className="pr-tienda-action" onClick={() => solicitarAprobacion(t.id)} style={st.btnSolicitar}>
                              <Send size={13} /> Solicitar
                            </button>
                          )}
                          {estado === 'pendiente' && <span className="pr-tienda-action" style={st.tagPend}><Clock size={12} /> Pendiente</span>}
                          {estado === 'aprobado' && <span className="pr-tienda-action" style={st.tagOk}><CheckCircle size={12} /> Verificado</span>}
                        </div>
                      )
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '12px', fontSize: '15px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', padding: '16px', borderRadius: '26px', boxShadow: '0 16px 40px rgba(15,23,42,0.08)', border: '1px solid #f1f5f9', height: 'fit-content', position: 'relative' },

  // Header limpio con Avatar + Turno compacto + Menú
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' },
  avatarCircle: { position: 'relative', width: '44px', height: '44px', borderRadius: '14px', background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(234,88,12,0.28)' },
  statusDot: { position: 'absolute', bottom: '-2px', right: '-2px', width: '12px', height: '12px', borderRadius: '999px', border: '2px solid #ffffff' },
  userName: { margin: 0, fontSize: '16.5px', fontWeight: '900', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '205px' },
  badge: { backgroundColor: '#fef3c7', color: '#b45309', padding: '2px 7px', borderRadius: '20px', fontSize: '9.5px', fontWeight: '900', border: '1px solid #fde68a', letterSpacing: '0.3px' },

  // Switch compacto de Turno
  turnoPillOn: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 6px 3px 8px', borderRadius: '999px', border: '1.5px solid #86efac', backgroundColor: '#dcfce7', color: '#15803d', fontSize: '11.5px', fontWeight: '900', cursor: 'pointer' },
  turnoPillOff: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 6px 3px 8px', borderRadius: '999px', border: '1.5px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#475569', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer' },
  miniTrackOn: { width: '24px', height: '14px', borderRadius: '999px', backgroundColor: '#16a34a', display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', padding: '2px', boxSizing: 'border-box' },
  miniTrackOff: { width: '24px', height: '14px', borderRadius: '999px', backgroundColor: '#94a3b8', display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-start', padding: '2px', boxSizing: 'border-box' },
  miniThumb: { width: '10px', height: '10px', borderRadius: '999px', backgroundColor: '#ffffff' },

  // Botón Menú y Dropdown
  menuBackdrop: { position: 'fixed', inset: 0, zIndex: 1040, backgroundColor: 'rgba(15,23,42,0.08)' },
  menuBtn: { position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 13px', borderRadius: '13px', border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#0f172a', cursor: 'pointer', boxShadow: '0 2px 6px rgba(15,23,42,0.04)' },
  menuBtnActive: { position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 13px', borderRadius: '13px', border: '1.5px solid #ea580c', backgroundColor: '#fff7ed', color: '#ea580c', cursor: 'pointer' },
  menuDotBadge: { position: 'absolute', top: '-5px', right: '-5px', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '10px', fontWeight: '900', minWidth: '18px', height: '18px', borderRadius: '999px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #ffffff', padding: '0 3px' },
  menuCountPill: { backgroundColor: '#ea580c', color: '#ffffff', fontSize: '11px', fontWeight: '900', padding: '2px 7px', borderRadius: '999px' },
  menuDropdown: { position: 'absolute', top: '48px', right: 0, width: '265px', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0', boxShadow: '0 20px 45px rgba(15,23,42,0.16)', padding: '8px', zIndex: 1060, maxHeight: '78vh', overflowY: 'auto', pointerEvents: 'auto' },
  menuHeader: { padding: '6px 10px 4px' },
  menuItem: { width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '12px', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', transition: 'background-color 0.15s ease' },
  menuIconBox: { width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  menuItemTitle: { fontSize: '13.5px', fontWeight: '800', color: '#0f172a' },
  menuItemSub: { fontSize: '11.5px', fontWeight: '600', color: '#64748b' },

  // Sección de Tiendas (ojito + pestañas + scroll)
  tiendasHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px' },
  btnEye: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '10px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#334155', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  tabsRow: { display: 'flex', gap: '8px', marginBottom: '10px' },
  tabBtnOn: { flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '9px 10px', borderRadius: '12px', border: '1.5px solid #16a34a', backgroundColor: '#dcfce7', color: '#15803d', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' },
  tabBtnOnOrange: { flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '9px 10px', borderRadius: '12px', border: '1.5px solid #f97316', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' },
  tabBtnOff: { flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '9px 10px', borderRadius: '12px', border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#64748b', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' },
  tiendasScroll: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '340px', overflowY: 'auto', paddingRight: '2px' },

  btnMiniChatHist: { backgroundColor: '#ffffff', color: '#15803d', border: '1px solid #86efac', padding: '4px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  histChipOn: { padding: '8px 12px', borderRadius: '11px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap', fontSize: '13px' },
  histChipOff: { padding: '8px 12px', borderRadius: '11px', border: '1.5px solid #fed7aa', backgroundColor: '#fff7ed', color: '#7c2d12', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap', fontSize: '13px' },

  deudaItem: { backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '12px', padding: '10px 11px' },

  limitBlockedBanner: { backgroundColor: '#fef2f2', border: '2px solid #ef4444', borderRadius: '16px', padding: '13px 14px', marginBottom: '12px', boxShadow: '0 6px 16px rgba(220, 38, 38, 0.14)' },
  btnUpgradeLimit: { background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)', color: '#111827', border: 'none', borderRadius: '10px', padding: '10px 14px', fontSize: '13.5px', fontWeight: '900', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 10px rgba(245, 158, 11, 0.35)' },

  gananciasBox: { background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 55%, #f0fdf4 100%)', border: '1px solid #86efac', borderRadius: '18px', padding: '13px 14px', marginBottom: '14px', boxShadow: '0 4px 14px rgba(22,163,74,0.08)' },
  periodosRow: { display: 'flex', gap: '6px', marginBottom: '10px' },
  periodoBtnOn: { flex: 1, padding: '7px 8px', borderRadius: '10px', border: '1.5px solid #16a34a', backgroundColor: '#16a34a', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  periodoBtnOff: { flex: 1, padding: '7px 8px', borderRadius: '10px', border: '1px solid #bbf7d0', backgroundColor: '#ffffff', color: '#166534', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },

  cobroDomiBox: { backgroundColor: '#fffaf5', border: '1.5px solid #fed7aa', borderRadius: '12px', padding: '10px 11px' },
  payMethodOn: { flex: 1, padding: '9px 6px', borderRadius: '9px', border: '1.5px solid #ea580c', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '13px', cursor: 'pointer' },
  payMethodOff: { flex: 1, padding: '9px 6px', borderRadius: '9px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '13px', cursor: 'pointer' },
  inputBilletera: { width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid #fdba74', fontSize: '14px', backgroundColor: '#ffffff', boxSizing: 'border-box', outline: 'none', color: '#0f172a' },

  bannerDomiTienda: { backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '12px', padding: '10px 12px', marginTop: '8px' },

  btnMiniReputacion: { backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', padding: '3px 8px', borderRadius: '8px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer' },
  btnCloseMini: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '32px', height: '32px', borderRadius: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  btnMapsMini: { flex: 1, padding: '10px 12px', borderRadius: '11px', border: '1px solid #fdba74', backgroundColor: '#ffffff', color: '#9a3412', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  rapidosWrap: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' },
  btnRapido: { padding: '7px 11px', borderRadius: '999px', border: '1px solid #fed7aa', backgroundColor: '#ffffff', color: '#7c2d12', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' },
  btnNovedad: { padding: '7px 11px', borderRadius: '999px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  errorCalifText: { marginTop: '8px', padding: '8px 11px', borderRadius: '10px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '13px', fontWeight: '800' },

  camUploadBox: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '13px', borderRadius: '14px', border: '2px dashed #f97316', backgroundColor: '#fff7ed', color: '#c2410c', fontWeight: '800', fontSize: '14px', cursor: 'pointer' },
  evidenciaPreview: { width: '100%', height: '165px', objectFit: 'cover', borderRadius: '12px', border: '1.5px solid #fdba74', marginTop: '10px' },
  notaInput: { width: '100%', marginTop: '10px', padding: '11px 13px', borderRadius: '12px', border: '1.5px solid #fdba74', fontSize: '14.5px', boxSizing: 'border-box', outline: 'none' },

  toastFloat: { position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 1200, backgroundColor: '#0f172a', color: '#ffffff', padding: '11px 17px', borderRadius: '999px', fontSize: '13.5px', fontWeight: '800', boxShadow: '0 10px 25px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', gap: '6px', maxWidth: '92vw', textAlign: 'center' },
  intrusiveOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.72)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px', backdropFilter: 'blur(4px)' },
  intrusiveBox: { width: '100%', maxWidth: '410px', backgroundColor: '#ffffff', borderRadius: '24px', padding: '20px', textAlign: 'center', border: '2.5px solid #f97316', boxShadow: '0 24px 50px rgba(0,0,0,0.35)' },
  intrusiveBadge: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '12px', fontWeight: '900', padding: '4px 12px', borderRadius: '999px', letterSpacing: '0.4px' },
  intrusivePrice: { fontSize: '36px', fontWeight: '900', color: '#16a34a', margin: '6px 0 8px', lineHeight: '1.1' },

  motivoBtnOn: { width: '100%', textAlign: 'left', padding: '11px 13px', borderRadius: '11px', border: '1.5px solid #dc2626', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '14px', fontWeight: '800', cursor: 'pointer' },
  motivoBtnOff: { width: '100%', textAlign: 'left', padding: '11px 13px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '14px', fontWeight: '600', cursor: 'pointer' },
  btnLiberarDomicilio: { width: '100%', padding: '11px', backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '11px', fontWeight: '800', fontSize: '13.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '10px' },

  btnApproveBig: { width: '100%', padding: '12px 15px', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '14.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(22,163,74,0.25)' },
  btnNegotiateBig: { flex: 1, padding: '11px 13px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' },
  btnRejectBig: { padding: '11px 13px', backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' },
  btnCancelMini: { padding: '11px 14px', backgroundColor: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '13.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' },
  manualInputWrap: { display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fff7ed', border: '2px solid #f97316', borderRadius: '12px', padding: '7px 12px' },
  manualInput: { width: '100%', border: 'none', background: 'transparent', fontSize: '19px', fontWeight: '900', color: '#0f172a', outline: 'none' },

  alertaLibre: { backgroundColor: '#fffbeb', border: '2px solid #f59e0b', padding: '14px', borderRadius: '18px', marginBottom: '14px', boxShadow: '0 6px 18px rgba(245,158,11,0.15)' },
  freeOrderCard: { backgroundColor: '#ffffff', padding: '13px', borderRadius: '13px', marginBottom: '8px', border: '1.5px solid #fde68a' },
  btnTomar: { width: '100%', padding: '12px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '14.5px' },
  chipOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '4px 9px', borderRadius: '8px', border: '1px solid #86efac', fontSize: '12px' },
  chipWait: { backgroundColor: '#fef3c7', color: '#b45309', padding: '4px 9px', borderRadius: '8px', border: '1px solid #fcd34d', fontSize: '12px' },
  pedidoCard: { backgroundColor: '#fff7ed', border: '2px solid #f97316', padding: '14px', borderRadius: '18px', marginBottom: '14px', boxShadow: '0 6px 18px rgba(249,115,22,0.12)' },
  esperaTiendaBox: { backgroundColor: '#fef3c7', border: '1.5px solid #f59e0b', color: '#78350f', padding: '12px', borderRadius: '12px', marginTop: '10px', display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13.5px' },
  estadoTag: { backgroundColor: '#0f172a', color: '#fbbf24', fontSize: '11.5px', padding: '4px 10px', borderRadius: '20px', fontWeight: '800' },
  btnAccion: { flex: 1, padding: '13px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '14.5px' },
  btnEntregado: { flex: 1, padding: '13px', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '14.5px' },
  infoBox: { backgroundColor: '#fff7ed', color: '#7c2d12', padding: '12px 13px', borderRadius: '14px', fontSize: '13.5px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #fed7aa' },
  infoBoxOn: { backgroundColor: '#f0fdf4', color: '#14532d', padding: '12px 13px', borderRadius: '14px', fontSize: '13.5px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #86efac' },
  tiendaCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '16px', backgroundColor: '#ffffff', boxShadow: '0 2px 8px rgba(15,23,42,0.03)' },
  tiendaImg: { width: '54px', height: '54px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #fed7aa', flexShrink: 0 },
  btnSolicitar: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', padding: '9px 14px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px' },
  tagPend: { backgroundColor: '#fef3c7', color: '#b45309', padding: '6px 11px', borderRadius: '10px', fontSize: '12.5px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' },
  tagOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '6px 11px', borderRadius: '10px', fontSize: '12.5px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }
}