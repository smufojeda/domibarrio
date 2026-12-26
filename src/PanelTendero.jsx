// src/PanelTendero.jsx
import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  Package, Users, Store, Plus, Trash2, CheckCircle, XCircle,
  Power, ShoppingBag, UserCheck, Star, BellRing, Edit3, Save, X,
  LayoutGrid, List, Search, Image as ImageIcon, BarChart3, Calendar,
  Download, TrendingUp, MapPin, Camera, Menu, LogOut, Lock, Zap, ArrowLeft,
  Timer, Eye, EyeOff, Wallet, AlertTriangle, History, Sparkles, ChevronRight,
  MessageCircle, Send, CreditCard, ShieldCheck, Ban, BellOff, Bell, Crown,
  Settings, Clock
} from 'lucide-react'
import ChatPedido, { registrarEventoChat } from './ChatPedido'
import MapaPedido from './MapaPedido'
import { sonarPedidoEntregado, sonarAlertaNueva } from './sonidos'
import { useGpsObligatorio, AvisoGpsObligatorio } from './useGpsObligatorio'
import ModalTuPlan, { BannerTuPlan } from './components/ModalTuPlan'
import TarjetaImpulsoBarrio from './components/TarjetaImpulsoBarrio'
import {
  obtenerConfigMoneda,
  formatearMoneda,
  detectarPaisPorDispositivo,
  detectarPaisPorGps
} from './utils/monedasLatam'

const CATEGORIAS_TIENDA = [
  'General',
  'Despensa',
  'Lácteos y Huevos',
  'Panadería',
  'Bebidas',
  'Frutas y Verduras',
  'Carnes y Embutidos',
  'Aseo y Hogar',
  'Mecato y Dulces'
]

const CATEGORIAS_NEGOCIO = [
  { id: 'Tienda y Supermercado', label: '🏪🛒 Tienda y Supermercado' },
  { id: 'Tienda', label: '🏪 Tienda' },
  { id: 'Supermercado', label: '🛒 Supermercado' },
  { id: 'Panadería', label: '🥖 Panadería' },
  { id: 'Paletería', label: '🍦 Paletería' },
  { id: 'Droguería', label: '💊 Droguería' },
  { id: 'Manualidades', label: '🎨 Manualidades' },
  { id: 'Otro', label: '✨ Otro (escribir)' }
]

const MOTIVOS_CANCELACION_TENDERO = [
  'Producto agotado / sin inventario',
  'Tienda cerrando o sin atención en este momento',
  'No hay repartidores disponibles en el sector',
  'El cliente pidió cancelar el pedido'
]

const OPCIONES_PREP_MIN = [5, 10, 15, 20]

const PRESETS_HORA_CIERRE = [
  { valor: '20:00', label: '8:00 PM' },
  { valor: '21:00', label: '9:00 PM' },
  { valor: '22:00', label: '10:00 PM' },
  { valor: '23:00', label: '11:00 PM' },
  { valor: '00:00', label: '12:00 AM' }
]

const CONSEJOS_TENDERO_GENERALES = [
  'Un saludo cordial en el chat hace que el vecino siempre vuelva a tu tienda 💛',
  'Trata a tus repartidores como aliados: un buen equipo hace crecer tus ventas 🛵',
  'Revisar dos veces la bolsa antes de entregar evita reclamos y gana 5 estrellas ⭐',
  'Avisa rápido en el chat si un producto se agotó y ofrece un reemplazo amable 🏪',
  '¡Miau! Tócame para ver otro consejo de atención al vecino y repartidores 🐱'
]

function limpiarNombreBilletera(label = '') {
  return String(label).replace(/^[^\p{L}\p{N}]+/u, '').trim() || label
}

function formatearHora12h(hora24 = '21:00') {
  if (!hora24 || typeof hora24 !== 'string' || !hora24.includes(':')) return hora24
  const [hStr, mStr] = hora24.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hora24
  const periodo = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${periodo}`
}

function calcularHoraAviso10MinAntes(hora24 = '21:00') {
  if (!hora24 || typeof hora24 !== 'string' || !hora24.includes(':')) return ''
  const [h, m] = hora24.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return ''
  let totalMin = h * 60 + m - 10
  if (totalMin < 0) totalMin += 24 * 60
  const hh = Math.floor(totalMin / 60) % 24
  const mm = totalMin % 60
  return formatearHora12h(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`)
}

function obtenerProgresoEnvio(ped) {
  const tratoCerrado = Boolean(ped.ok_tienda && ped.ok_repartidor && ped.ok_cliente)
  const esDigital = !ped.metodo_pago?.startsWith('efectivo_total')
  const faltaPago = esDigital && !ped.pago_confirmado

  // Paso 1: Sin repartidor
  if (!ped.repartidor_id) {
    return {
      paso: 1,
      totalPasos: 6,
      porcentaje: 16,
      etiqueta: '1. Asignar repartidor',
      color: '#ea580c',
      bgSuave: '#fff7ed',
      borde: '#fdba74'
    }
  }

  // Paso 2: Negociando o esperando confirmación de pago
  if (!tratoCerrado || faltaPago) {
    return {
      paso: 2,
      totalPasos: 6,
      porcentaje: 33,
      etiqueta: !tratoCerrado ? '2. Negociando envío' : '2. Confirmar pago',
      color: '#d97706',
      bgSuave: '#fffbeb',
      borde: '#fcd34d'
    }
  }

  // Paso 6: Entregado
  if (ped.estado === 'entregado' || ped.estado_logistica === 'entregado') {
    return {
      paso: 6,
      totalPasos: 6,
      porcentaje: 100,
      etiqueta: '✅ Pedido entregado',
      color: '#16a34a',
      bgSuave: '#f0fdf4',
      borde: '#86efac'
    }
  }

  // Paso 5: En camino al cliente
  if (ped.estado_logistica === 'camino_cliente' || ped.estado === 'en_camino') {
    return {
      paso: 5,
      totalPasos: 6,
      porcentaje: 83,
      etiqueta: '🛵 En camino al cliente',
      color: '#0d9488',
      bgSuave: '#f0fdfa',
      borde: '#5eead4'
    }
  }

  // Paso 4: Repartidor ya recogió productos
  if (ped.estado_logistica === 'tengo_productos') {
    return {
      paso: 4,
      totalPasos: 6,
      porcentaje: 66,
      etiqueta: '📦 Tengo los productos',
      color: '#0284c7',
      bgSuave: '#f0f9ff',
      borde: '#7dd3fc'
    }
  }

  // Paso 3: Repartidor yendo a la tienda
  if (ped.estado_logistica === 'camino_tienda') {
    return {
      paso: 3,
      totalPasos: 6,
      porcentaje: 50,
      etiqueta: '🏍️ En camino a la tienda',
      color: '#2563eb',
      bgSuave: '#eff6ff',
      borde: '#93c5fd'
    }
  }

  // Trato cerrado, preparando en tienda
  return {
    paso: 2,
    totalPasos: 6,
    porcentaje: 40,
    etiqueta: ped.tiempo_preparacion_min
      ? `⏱️ Preparando (${ped.tiempo_preparacion_min}m)`
      : '🕒 Esperando al repartidor',
    color: '#7c3aed',
    bgSuave: '#f5f3ff',
    borde: '#c4b5fd'
  }
}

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
          const nombreBase = (archivo.name || 'imagen').replace(/\.[^/.]+$/, '')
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

function MascotaTendero({ contexto, nombreTienda, pedidosCount, solicitudesCount, nombreBilletera1, nombreBilletera2 }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [animando, setAnimando] = useState(false)

  const mensajesContextuales = {
    cerrada: `¡Miau! 🔴 "${nombreTienda}" está cerrada. Ábrela cuando estés listo para atender a tus vecinos.`,
    limite_plan: `👑 Alcanzaste el cupo mensual de pedidos de tu plan. Amplía tu plan en "Tu Plan" para seguir despachando.`,
    pedidos_activos: `🛒 Tienes ${pedidosCount} pedido(s) activo(s). Toca uno para ver su chat, mapa y acciones.`,
    sin_pedidos: `🏪 Todo tranquilo en "${nombreTienda}". Mantén tu catálogo al día para recibir pedidos del barrio.`,
    consultas: '💬 Responde rápido a tus vecinos: puedes crearles productos, silenciar o bloquear chats si es necesario.',
    solicitudes_rep: `🛵 ¡Tienes ${solicitudesCount} repartidor(es) queriendo trabajar contigo! Revísalos con respeto y arma tu equipo.`,
    productos: '📦 Un catálogo con fotos claras y precios justos enamorará a tus clientes vecinos.',
    ventas: '📊 ¡Excelente trabajo! Cada venta bien atendida construye la reputación de tu negocio.',
    cuentas: '💸 Mantener al día los pagos de domicilios a tus repartidores fortalece tu equipo del barrio.',
    repartidores: '🤝 Cuidar y respetar a tus domiciliarios garantiza entregas rápidas y vecinos felices.',
    resenas: '⭐ Las opiniones de tus vecinos son oro: agradece las buenas y aprende de cada sugerencia.',
    ajustes: `⚙️ En Ajustes organizas tu perfil, ${nombreBilletera1}, ${nombreBilletera2} y tu horario de cierre.`
  }

  const totalTips = CONSEJOS_TENDERO_GENERALES.length + 1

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
      : CONSEJOS_TENDERO_GENERALES[(indiceTip - 1 + CONSEJOS_TENDERO_GENERALES.length) % CONSEJOS_TENDERO_GENERALES.length]

  return (
    <div style={stMascota.wrap}>
      <button
        type="button"
        onClick={tocarMascota}
        title="Toca a Don Bigotes para ver otro consejo"
        style={{
          ...stMascota.avatarBtn,
          transform: animando ? 'scale(1.1) rotate(5deg)' : 'scale(1) rotate(0deg)'
        }}
      >
        <svg width="46" height="46" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="tenderoPelajeGrad" cx="42%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="55%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#9a3412" />
            </radialGradient>
            <radialGradient id="tenderoHocicoGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fff7ed" />
              <stop offset="100%" stopColor="#fed7aa" />
            </radialGradient>
            <linearGradient id="tenderoOrejaInt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#fed7aa" />
            </linearGradient>
          </defs>

          <ellipse cx="40" cy="74" rx="22" ry="4" fill="rgba(124, 45, 18, 0.22)" />
          <path d="M18 32L13 10L33 20Z" fill="#c2410c" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 28L16.5 14.5L29 21Z" fill="url(#tenderoOrejaInt)" />
          <path d="M62 32L67 10L47 20Z" fill="#c2410c" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M60 28L63.5 14.5L51 21Z" fill="url(#tenderoOrejaInt)" />
          <ellipse cx="40" cy="41" rx="25" ry="21" fill="url(#tenderoPelajeGrad)" stroke="#7c2d12" strokeWidth="2.4" />
          <path d="M15 39L10.5 41L15 44L11 47L16.5 49" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65 39L69.5 41L65 44L69 47L63.5 49" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 25C26 18 54 18 61 25L57 29C50 24.5 30 24.5 23 29Z" fill="#18181b" stroke="#ea580c" strokeWidth="1.5" />
          <rect x="29" y="20" width="22" height="4.5" rx="2.2" fill="#f59e0b" />
          <ellipse cx="29.5" cy="39" rx="3.7" ry="4" fill="#0f172a" />
          <ellipse cx="50.5" cy="39" rx="3.7" ry="4" fill="#0f172a" />
          <circle cx="30.8" cy="37.5" r="1.4" fill="#ffffff" />
          <circle cx="51.8" cy="37.5" r="1.4" fill="#ffffff" />
          <ellipse cx="22" cy="45" rx="3.5" ry="1.9" fill="#fb7185" opacity="0.75" />
          <ellipse cx="58" cy="45" rx="3.5" ry="1.9" fill="#fb7185" opacity="0.75" />
          <ellipse cx="40" cy="49" rx="11" ry="7.2" fill="url(#tenderoHocicoGrad)" />
          <path d="M37.5 45H42.5L40 48Z" fill="#e11d48" />
          <path d="M34 50C36 52.5 38.8 52.5 40 49.5C41.2 52.5 44 52.5 46 50" stroke="#7c2d12" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M13 43H22M12 47.5H21.5M58 43H67M58.5 47.5H68" stroke="#7c2d12" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M29 61L40 65.5L29 70V61Z" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M51 61L40 65.5L51 70V61Z" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="40" cy="65.5" r="3" fill="#fbbf24" stroke="#7c2d12" strokeWidth="1.4" />
        </svg>
        <span style={stMascota.nombreTag}>Tendero</span>
      </button>

      {!minimizado ? (
        <div style={stMascota.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascota.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#ea580c" /> Don Bigotes
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={tocarMascota}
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
        <button type="button" onClick={tocarMascota} style={stMascota.pillExpand}>
          💬 Consejo de Don Bigotes ({totalTips})
        </button>
      )}
    </div>
  )
}

const stMascota = {
  wrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '14px',
    background: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
    padding: '10px 12px',
    borderRadius: '20px',
    border: '1.5px solid #fdba74',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.1)'
  },
  avatarBtn: {
    position: 'relative',
    width: '54px',
    height: '54px',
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
    boxShadow: '0 6px 14px rgba(234, 88, 12, 0.24)'
  },
  nombreTag: {
    position: 'absolute',
    bottom: '-6px',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px',
    letterSpacing: '0.3px',
    border: '1.5px solid #ffffff'
  },
  bubbleHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '12px',
    fontWeight: '800',
    color: '#c2410c',
    marginBottom: '4px'
  },
  bubbleText: {
    margin: 0,
    fontSize: '13px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.42'
  },
  nextTipBtn: {
    border: '1px solid #fed7aa',
    backgroundColor: '#fff7ed',
    color: '#ea580c',
    borderRadius: '7px',
    padding: '3px 8px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px'
  },
  minBtn: {
    border: 'none',
    backgroundColor: '#ffedd5',
    color: '#9a3412',
    borderRadius: '7px',
    width: '24px',
    height: '24px',
    fontSize: '13px',
    fontWeight: '900',
    cursor: 'pointer',
    lineHeight: '1',
    padding: 0
  },
  pillExpand: {
    border: '1.5px dashed #f97316',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    borderRadius: '12px',
    padding: '10px 14px',
    fontSize: '13px',
    fontWeight: '800',
    cursor: 'pointer',
    flex: 1,
    textAlign: 'left'
  }
}

function verificarBloqueoDireccion(fechaUltimoCambio, locale = 'es-CO') {
  if (!fechaUltimoCambio) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null }
  }

  const ultimo = new Date(fechaUltimoCambio).getTime()
  const ahora = Date.now()
  const ms30Dias = 30 * 24 * 60 * 60 * 1000
  const diferencia = ahora - ultimo

  if (diferencia >= ms30Dias) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null }
  }

  const diasRestantes = Math.ceil((ms30Dias - diferencia) / (24 * 60 * 60 * 1000))
  const fechaDisponible = new Date(ultimo + ms30Dias).toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })

  return { bloqueado: true, diasRestantes, fechaDisponible }
}

const CSS_RESPONSIVE_TENDERO = `
  @media (max-width: 440px) {
    .pt-header {
      flex-wrap: nowrap !important;
      gap: 8px !important;
      align-items: center !important;
    }
    .pt-header-actions {
      width: auto !important;
      flex-shrink: 0 !important;
      gap: 5px !important;
    }
    .pt-tabs {
      gap: 4px !important;
    }
    .pt-tab-btn {
      font-size: 12px !important;
      padding: 10px 4px !important;
      gap: 4px !important;
    }
    .pt-search-row {
      flex-wrap: wrap !important;
    }
    .pt-view-toggle {
      width: 100% !important;
      justify-content: center !important;
    }
    .pt-prep-bar {
      flex-direction: column !important;
      align-items: flex-start !important;
    }
    .pt-asignar-row {
      flex-wrap: wrap !important;
    }
    .pt-asignar-row > select {
      width: 100% !important;
      min-width: 100% !important;
    }
    .pt-asignar-row > button {
      width: 100% !important;
      justify-content: center !important;
    }
  }
`

export default function PanelTendero({ perfil, onActualizarPerfil, onCerrarSesion, onNotificar }) {
  const { estadoGps, coords: coordsGps, precision, errorDetalle, reintentarGps } = useGpsObligatorio({
    perfilId: perfil.id,
    activo: true
  })

  // ============================================================================
  // DETECCIÓN DE PAÍS Y MONEDA LATAM
  // ============================================================================
  const [paisDetectado, setPaisDetectado] = useState(
    () => perfil?.pais_codigo || detectarPaisPorDispositivo()
  )

  useEffect(() => {
    let activo = true
    const latRef = coordsGps?.lat ?? perfil?.latitud
    const lonRef = coordsGps?.lon ?? perfil?.longitud

    if (perfil?.pais_codigo) {
      setPaisDetectado(perfil.pais_codigo)
      return
    }

    if (Number.isFinite(Number(latRef)) && Number.isFinite(Number(lonRef))) {
      detectarPaisPorGps(Number(latRef), Number(lonRef)).then((iso) => {
        if (activo && iso) setPaisDetectado(iso)
      })
    }

    return () => {
      activo = false
    }
  }, [perfil?.pais_codigo, perfil?.latitud, perfil?.longitud, coordsGps?.lat, coordsGps?.lon])

  // ============================================================================
  // CONTROL DE PLANES Y CUPOS DE TIENDA (EN VIVO CON SUPABASE)
  // ============================================================================
  const [modalPlanAbierto, setModalPlanAbierto] = useState(false)
  const [configGlobalPlan, setConfigGlobalPlan] = useState({ modo_sistema: 'gratis_ilimitado' })
  const [planesTiendaConfig, setPlanesTiendaConfig] = useState([])
  const [perfilPlanVivo, setPerfilPlanVivo] = useState(perfil)

  useEffect(() => {
    setPerfilPlanVivo(perfil)
  }, [perfil])

  const cargarEstadoPlanTienda = async () => {
    const [{ data: cfg }, { data: pls }, { data: perfFresh }] = await Promise.all([
      supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
      supabase.from('planes_config').select('*').eq('rol', 'tienda').order('orden', { ascending: true }),
      supabase.from('perfiles').select('*').eq('id', perfil.id).maybeSingle()
    ])
    if (cfg) setConfigGlobalPlan(cfg)
    if (pls) setPlanesTiendaConfig(pls)
    if (perfFresh) setPerfilPlanVivo(perfFresh)
  }

  useEffect(() => {
    cargarEstadoPlanTienda()
    const canalPlan = supabase
      .channel(`plan_tendero_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_app' }, cargarEstadoPlanTienda)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planes_config' }, cargarEstadoPlanTienda)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${perfil.id}` }, cargarEstadoPlanTienda)
      .subscribe()

    return () => supabase.removeChannel(canalPlan)
  }, [perfil.id])

  const sistemaCobroActivo =
    configGlobalPlan?.modo_sistema === 'cobro_oficial' || Boolean(perfilPlanVivo?.modo_prueba_activo)

  const planActualObj =
    planesTiendaConfig.find((p) => p.codigo === (perfilPlanVivo?.plan_tienda || 'semilla')) || {
      codigo: 'semilla',
      nombre: 'Plan Semilla',
      limite_cantidad: 20
    }

  const bonoPedidosTienda = Number(perfilPlanVivo?.bono_pedidos_tienda || 0)
  const pedidosUsadosMes = Number(perfilPlanVivo?.pedidos_mes_actual || 0)
  const limitePedidosMes = Number(planActualObj?.limite_cantidad || 20) + bonoPedidosTienda
  const esPlanIlimitado = Number(planActualObj?.limite_cantidad || 20) >= 999999
  const bloqueadoPorLimitePlan =
    sistemaCobroActivo && !esPlanIlimitado && pedidosUsadosMes >= limitePedidosMes

  const registrarPedidoCompletadoEnCupo = async () => {
    await cargarEstadoPlanTienda()
    if (onActualizarPerfil) onActualizarPerfil()
  }

  // Gestión de múltiples tiendas del propietario
  const [misTiendas, setMisTiendas] = useState([])
  const [tiendaActiva, setTiendaActiva] = useState(null)

  // Configuración regional / moneda activa de la tienda
  const paisActivoCodigo = tiendaActiva?.pais_codigo || perfilPlanVivo?.pais_codigo || paisDetectado || 'CO'
  const cfgMoneda = obtenerConfigMoneda(paisActivoCodigo)
  const fmt = (valor) => formatearMoneda(valor, cfgMoneda.paisCodigo)
  const labelBilletera1 = cfgMoneda.billetera1?.label || '📱 Billetera 1'
  const labelBilletera2 = cfgMoneda.billetera2?.label || '🏦 Billetera 2'
  const nombreBilletera1 = limpiarNombreBilletera(labelBilletera1)
  const nombreBilletera2 = limpiarNombreBilletera(labelBilletera2)
  const pasoMinimoMoneda = cfgMoneda.step || (cfgMoneda.decimales > 0 ? 0.01 : 1)

  const [modalNuevaTienda, setModalNuevaTienda] = useState(false)
  const [nuevaNombre, setNuevaNombre] = useState('')
  const [nuevaCategoriaTienda, setNuevaCategoriaTienda] = useState('Tienda')
  const [nuevaCategoriaOtro, setNuevaCategoriaOtro] = useState('')
  const [nuevaDireccion, setNuevaDireccion] = useState('')
  const [nuevaNequi, setNuevaNequi] = useState('')
  const [nuevaTitularNequi, setNuevaTitularNequi] = useState('')
  const [nuevaDaviplata, setNuevaDaviplata] = useState('')
  const [nuevaTitularDaviplata, setNuevaTitularDaviplata] = useState('')
  const [nuevaRecibeTodo, setNuevaRecibeTodo] = useState(false)
  const [nuevaHoraCierre, setNuevaHoraCierre] = useState('21:00')
  const [nuevaGps, setNuevaGps] = useState({ lat: perfil.latitud, lon: perfil.longitud, capturado: false })
  const [nuevaFotoFile, setNuevaFotoFile] = useState(null)
  const [creandoTienda, setCreandoTienda] = useState(false)

  // Cierre preventivo automático si alcanza el límite del plan mientras está abierta
  useEffect(() => {
    if (bloqueadoPorLimitePlan && tiendaActiva?.id && tiendaActiva?.tienda_abierta) {
      supabase
        .from('tiendas')
        .update({ tienda_abierta: false })
        .eq('id', tiendaActiva.id)
        .then(() => {
          cargarMisTiendas()
          mostrarToast('👑 Cupo mensual alcanzado: tu tienda se cerró automáticamente.')
        })
    }
  }, [bloqueadoPorLimitePlan, tiendaActiva?.id, tiendaActiva?.tienda_abierta])

  // Eliminar tienda
  const [modalEliminarTienda, setModalEliminarTienda] = useState(false)
  const [confirmacionTextoEliminar, setConfirmacionTextoEliminar] = useState('')
  const [eliminandoTienda, setEliminandoTienda] = useState(false)

  // Menú, pestaña activa y sub-pestaña de Ajustes
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [pestana, setPestana] = useState('pedidos')
  const [subTabAjustes, setSubTabAjustes] = useState('perfil') // 'perfil' | 'pagos' | 'horario'
  const [cambiandoEstado, setCambiandoEstado] = useState(false)

  // === Configuración de cierre y "Recibir todo" ===
  const [editRecibeTodo, setEditRecibeTodo] = useState(false)
  const [guardandoRecibeTodo, setGuardandoRecibeTodo] = useState(false)
  const [editHoraCierre, setEditHoraCierre] = useState('21:00')
  const [modalAlertaCierre, setModalAlertaCierre] = useState(false)
  const alertaCierreMostradaParaRef = useRef(null)

  // === Cuentas por pagar a repartidores ===
  const [deudasRepartidores, setDeudasRepartidores] = useState([])
  const [marcandoPagoRepId, setMarcandoPagoRepId] = useState(null)

  // Notificación flotante en pantalla
  const [toastAviso, setToastAviso] = useState(null)
  const [ahoraTick, setAhoraTick] = useState(Date.now())

  // Cancelación de pedido por parte del tendero
  const [pedidoACancelar, setPedidoACancelar] = useState(null)
  const [motivoCancelacion, setMotivoCancelacion] = useState(MOTIVOS_CANCELACION_TENDERO[0])
  const [cancelandoPedido, setCancelandoPedido] = useState(false)

  // Historial de chats y evidencias fotográficas
  const [modalHistorialChats, setModalHistorialChats] = useState(false)
  const [historialChatsPedidos, setHistorialChatsPedidos] = useState([])
  const [pedidoChatHistorialSel, setPedidoChatHistorialSel] = useState(null)
  const [cargandoHistorialChats, setCargandoHistorialChats] = useState(false)

  // Edición de datos de la tienda activa
  const [editNombreTienda, setEditNombreTienda] = useState('')
  const [editCategoriaTienda, setEditCategoriaTienda] = useState('Tienda')
  const [editCategoriaOtro, setEditCategoriaOtro] = useState('')
  const [editDirTienda, setEditDirTienda] = useState('')
  const [editGpsTienda, setEditGpsTienda] = useState({ lat: null, lon: null })
  const [editFotoTiendaFile, setEditFotoTiendaFile] = useState(null)
  const [previewFachadaEdit, setPreviewFachadaEdit] = useState(null)
  const [nequi, setNequi] = useState('')
  const [titularNequi, setTitularNequi] = useState('')
  const [daviplata, setDaviplata] = useState('')
  const [titularDaviplata, setTitularDaviplata] = useState('')
  const [guardandoTienda, setGuardandoTienda] = useState(false)

  // Estados de catálogo, creación y edición
  const [productos, setProductos] = useState([])
  const [nombreProd, setNombreProd] = useState('')
  const [precioProd, setPrecioProd] = useState('')
  const [categoriaProd, setCategoriaProd] = useState('Despensa')
  const [fotoProd, setFotoProd] = useState(null)
  const [origenFotoCrear, setOrigenFotoCrear] = useState(null)
  const [previewCrear, setPreviewCrear] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  const [mostrarFormCrear, setMostrarFormCrear] = useState(false)

  // Filtros y vista de catálogo
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas')
  const [busquedaProd, setBusquedaProd] = useState('')
  const [vistaCuadricula, setVistaCuadricula] = useState(true)

  // Edición de producto existente
  const [editandoProd, setEditandoProd] = useState(null)
  const [editNombre, setEditNombre] = useState('')
  const [editPrecio, setEditPrecio] = useState('')
  const [editCategoria, setEditCategoria] = useState('General')
  const [editFotoFile, setEditFotoFile] = useState(null)
  const [origenFotoEditar, setOrigenFotoEditar] = useState(null)
  const [editPreview, setEditPreview] = useState(null)
  const [guardandoEdicion, setGuardandoEdicion] = useState(false)

  // Pedidos, ventas, equipo y reseñas 360°
  const [solicitudes, setSolicitudes] = useState([])
  const [repartidoresOcupadosIds, setRepartidoresOcupadosIds] = useState([])
  const [pedidosActivos, setPedidosActivos] = useState([])
  const [pedidoAbiertoId, setPedidoAbiertoId] = useState(null)
  const [noLeidosPorPedido, setNoLeidosPorPedido] = useState({})
  const vistosChatPedidoRef = useRef({})
  const [historialVentas, setHistorialVentas] = useState([])
  const [filtroPeriodoVentas, setFiltroPeriodoVentas] = useState('todo')
  const [busquedaVentas, setBusquedaVentas] = useState('')
  const [vistaReporteVentas, setVistaReporteVentas] = useState('pedidos')
  const [seleccionRep, setSeleccionRep] = useState({})
  const [resenasTienda, setResenasTienda] = useState([])
  const [todasResenas, setTodasResenas] = useState([])
  const [resenasVistasCount, setResenasVistasCount] = useState(0)

  // CHAT PRE-COMPRA + BLOQUEO / SILENCIO / ELIMINAR CHAT
  const [mensajesPrecompra, setMensajesPrecompra] = useState([])
  const [clientesRestringidos, setClientesRestringidos] = useState([])
  const [clientePrecompraSel, setClientePrecompraSel] = useState(null)
  const [textoPrecompra, setTextoPrecompra] = useState('')
  const [enviandoPrecompra, setEnviandoPrecompra] = useState(false)
  const [subiendoFotoPrecompra, setSubiendoFotoPrecompra] = useState(false)
  const [eliminandoChatClienteId, setEliminandoChatClienteId] = useState(null)
  const [procesandoRestriccion, setProcesandoRestriccion] = useState(false)
  const [modalCrearDesdeChat, setModalCrearDesdeChat] = useState(false)
  const [chatItemNombre, setChatItemNombre] = useState('')
  const [chatItemPrecio, setChatItemPrecio] = useState('')
  const [chatItemCantidad, setChatItemCantidad] = useState(1)
  const [chatGuardarEnCatalogo, setChatGuardarEnCatalogo] = useState(true)
  const [chatItemCategoria, setChatItemCategoria] = useState('General')
  const [creandoItemChat, setCreandoItemChat] = useState(false)
  const finChatPreRef = useRef(null)

  // Modales de reseñas y calificación obligatoria al entregar/cerrar pedido
  const [modalVerResenas, setModalVerResenas] = useState(null)
  const [pedidoPorCalificar, setPedidoPorCalificar] = useState(null)
  const [fotoEvidenciaCalificar, setFotoEvidenciaCalificar] = useState(null)
  const [pasoCalif, setPasoCalif] = useState('cliente')
  const [estrellasCliente, setEstrellasCliente] = useState(0)
  const [estrellasDomicilio, setEstrellasDomicilio] = useState(0)
  const [comentarioCalif, setComentarioCalif] = useState('')
  const [errorCalif, setErrorCalif] = useState('')
  const [enviandoCalif, setEnviandoCalif] = useState(false)

  // Refs para detectar cambios en tiempo real sin falsos positivos al cargar
  const firmaPedidosRef = useRef(null)
  const pedidosActivosRef = useRef([])
  const pedidosContadosCupoRef = useRef(new Set())
  const solicitudesPendientesIdsRef = useRef(null)
  const resenasCountRef = useRef(null)
  const precompraCountRef = useRef(null)
  const clientesRestringidosRef = useRef([])
  const pedidoAbiertoIdRef = useRef(null)

  pedidosActivosRef.current = pedidosActivos
  clientesRestringidosRef.current = clientesRestringidos
  pedidoAbiertoIdRef.current = pedidoAbiertoId

  useEffect(() => {
    return () => {
      if (previewCrear && previewCrear.startsWith('blob:')) URL.revokeObjectURL(previewCrear)
    }
  }, [previewCrear])

  useEffect(() => {
    return () => {
      if (editPreview && editPreview.startsWith('blob:')) URL.revokeObjectURL(editPreview)
    }
  }, [editPreview])

  useEffect(() => {
    return () => {
      if (previewFachadaEdit && previewFachadaEdit.startsWith('blob:')) URL.revokeObjectURL(previewFachadaEdit)
    }
  }, [previewFachadaEdit])

  const pestanaRef = useRef('pedidos')
  const menuAbiertoRef = useRef(false)
  const modalesRef = useRef({})
  pestanaRef.current = pestana
  menuAbiertoRef.current = menuAbierto
  modalesRef.current = {
    pedidoACancelar,
    modalNuevaTienda,
    modalEliminarTienda,
    modalVerResenas,
    editandoProd,
    mostrarFormCrear,
    modalHistorialChats,
    modalCrearDesdeChat,
    modalPlanAbierto,
    modalAlertaCierre
  }

  useEffect(() => {
    const manejarAtrasCelular = () => {
      const m = modalesRef.current
      if (m.modalAlertaCierre) { setModalAlertaCierre(false); return }
      if (m.modalPlanAbierto) { setModalPlanAbierto(false); return }
      if (m.modalCrearDesdeChat) { setModalCrearDesdeChat(false); return }
      if (m.pedidoACancelar) { setPedidoACancelar(null); return }
      if (m.modalHistorialChats) { setModalHistorialChats(false); setPedidoChatHistorialSel(null); return }
      if (m.modalNuevaTienda) { setModalNuevaTienda(false); return }
      if (m.modalEliminarTienda) { setModalEliminarTienda(false); setConfirmacionTextoEliminar(''); return }
      if (m.modalVerResenas) { setModalVerResenas(null); return }
      if (m.editandoProd) { setEditandoProd(null); return }
      if (m.mostrarFormCrear) { setMostrarFormCrear(false); return }
      if (menuAbiertoRef.current) { setMenuAbierto(false); return }
      if (pedidoAbiertoIdRef.current) { setPedidoAbiertoId(null); return }
      if (pestanaRef.current !== 'pedidos') { setPestana('pedidos'); return }
    }

    window.addEventListener('popstate', manejarAtrasCelular)
    return () => window.removeEventListener('popstate', manejarAtrasCelular)
  }, [])

  const empujarHistorial = (vista) => {
    try {
      window.history.pushState({ panel: 'tendero', vista }, '')
    } catch (e) {}
  }

  const regresarConFlecha = () => {
    if (window.history.state?.panel === 'tendero') {
      window.history.back()
    } else {
      setModalAlertaCierre(false)
      setModalPlanAbierto(false)
      setModalCrearDesdeChat(false)
      setPedidoACancelar(null)
      setModalHistorialChats(false)
      setPedidoChatHistorialSel(null)
      setModalNuevaTienda(false)
      setModalEliminarTienda(false)
      setConfirmacionTextoEliminar('')
      setModalVerResenas(null)
      setEditandoProd(null)
      setMostrarFormCrear(false)
      setMenuAbierto(false)
      setPedidoAbiertoId(null)
      setPestana('pedidos')
    }
  }

  function mostrarToast(texto) {
    setToastAviso(texto)
    setTimeout(() => setToastAviso(null), 4200)
  }

  const notificar = (titulo, cuerpo, tipo = 'alerta', tag = null) => {
    const tagFinal = tag || `domibarrio-ten-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    if (typeof onNotificar === 'function') {
      onNotificar({ titulo, cuerpo, tipo, tag: tagFinal })
      return
    }
    if (tipo === 'entregado') sonarPedidoEntregado()
    else sonarAlertaNueva()
  }

  // Contador de mensajes sin leer por cada pedido activo
  const actualizarNoLeidosPedidos = async (listaPedidos) => {
    const ids = (listaPedidos || []).map((p) => p.id)
    if (ids.length === 0) {
      setNoLeidosPorPedido({})
      return
    }

    const { data: msgs } = await supabase
      .from('mensajes')
      .select('id, pedido_id, emisor_id, creado_en')
      .in('pedido_id', ids)
      .order('creado_en', { ascending: true })

    if (!msgs) return

    const conteo = {}
    ids.forEach((id) => {
      const msgsDelPedido = msgs.filter((m) => m.pedido_id === id && m.emisor_id !== perfil.id)
      if (pedidoAbiertoIdRef.current === id) {
        vistosChatPedidoRef.current[id] = msgsDelPedido.length
        conteo[id] = 0
      } else {
        if (vistosChatPedidoRef.current[id] === undefined) {
          vistosChatPedidoRef.current[id] = Math.max(0, msgsDelPedido.length - 1)
        }
        conteo[id] = Math.max(0, msgsDelPedido.length - vistosChatPedidoRef.current[id])
      }
    })
    setNoLeidosPorPedido(conteo)
  }

  useEffect(() => {
    if (!tiendaActiva?.id || pedidosActivos.length === 0) {
      setNoLeidosPorPedido({})
      return
    }

    actualizarNoLeidosPedidos(pedidosActivos)

    const canalMsgsPedidos = supabase
      .channel(`mensajes_pedidos_tienda_${tiendaActiva.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes' }, (payload) => {
        const pedId = payload.new?.pedido_id
        if (!pedId || !pedidosActivosRef.current.some((p) => p.id === pedId)) return
        if (payload.new?.emisor_id !== perfil.id && pedidoAbiertoIdRef.current !== pedId) {
          sonarAlertaNueva()
          const pedObj = pedidosActivosRef.current.find((p) => p.id === pedId)
          mostrarToast(`💬 Nuevo mensaje en pedido de ${pedObj?.cliente?.nombres || 'un vecino'}`)
        }
        actualizarNoLeidosPedidos(pedidosActivosRef.current)
      })
      .subscribe()

    return () => supabase.removeChannel(canalMsgsPedidos)
  }, [tiendaActiva?.id, pedidosActivos.length, pedidoAbiertoId])

  const abrirDetallePedido = (pedId) => {
    empujarHistorial('detalle_pedido')
    setPedidoAbiertoId(pedId)
    setNoLeidosPorPedido((prev) => {
      const actuales = prev[pedId] || 0
      vistosChatPedidoRef.current[pedId] = (vistosChatPedidoRef.current[pedId] || 0) + actuales
      return { ...prev, [pedId]: 0 }
    })
  }

  // Sincronización inmediata en Supabase del interruptor Productos + Domicilio
  const toggleRecibeTodoBD = async () => {
    if (!tiendaActiva?.id || guardandoRecibeTodo) return
    const nuevoValor = !editRecibeTodo
    setEditRecibeTodo(nuevoValor)
    setGuardandoRecibeTodo(true)
    try {
      const { error } = await supabase
        .from('tiendas')
        .update({ recibe_todo_en_tienda: nuevoValor })
        .eq('id', tiendaActiva.id)

      if (error) throw error

      setTiendaActiva((prev) => (prev ? { ...prev, recibe_todo_en_tienda: nuevoValor } : prev))
      setMisTiendas((prev) =>
        prev.map((t) => (t.id === tiendaActiva.id ? { ...t, recibe_todo_en_tienda: nuevoValor } : t))
      )
      mostrarToast(
        nuevoValor
          ? '✅ Productos + domicilio habilitado y sincronizado'
          : '🔄 Productos + domicilio deshabilitado'
      )
    } catch (err) {
      setEditRecibeTodo(!nuevoValor)
      alert('No se pudo sincronizar con la base de datos: ' + err.message)
    } finally {
      setGuardandoRecibeTodo(false)
    }
  }

  // === Compatibilidad y puntos de color por método de pago ===
  const obtenerCompatibilidadRep = (rep, metodoDomiPedido = '') => {
    const tieneB1 = Boolean(rep?.nequi || rep?.billetera_1)
    const tieneB2 = Boolean(rep?.daviplata || rep?.billetera_2)
    const met = String(metodoDomiPedido || '').toLowerCase()

    let compatible = true
    if (met.includes('nequi') || met.includes('billetera1')) compatible = tieneB1
    else if (met.includes('daviplata') || met.includes('billetera2')) compatible = tieneB2

    return { compatible, tieneB1, tieneB2 }
  }

  // === Cargar "Cuentas por pagar a repartidores" ===
  async function cargarDeudasRepartidores(tId) {
    const { data } = await supabase
      .from('pedidos')
      .select(`
        id, creado_en, costo_domicilio, estado, estado_liquidacion_domi,
        repartidor_id,
        repartidor:repartidor_id(id, nombres, apellidos, nequi, daviplata),
        cliente:cliente_id(nombres, apellidos)
      `)
      .eq('tienda_id', tId)
      .eq('domicilio_pagado_a_tienda', true)
      .in('estado', ['entregado', 'en_camino', 'preparando', 'negociando_domicilio'])
      .neq('estado_liquidacion_domi', 'pagado_confirmado')
      .not('repartidor_id', 'is', null)
      .order('creado_en', { ascending: false })

    if (!data) return

    const agrupado = Object.values(
      data.reduce((acc, p) => {
        const rid = p.repartidor_id
        if (!acc[rid]) {
          acc[rid] = {
            repartidor: p.repartidor || { id: rid, nombres: 'Repartidor', apellidos: '' },
            totalDeuda: 0,
            pedidos: [],
            tienePendienteConfirmar: false
          }
        }
        acc[rid].totalDeuda += Number(p.costo_domicilio || 0)
        acc[rid].pedidos.push(p)
        if (p.estado_liquidacion_domi === 'pendiente_confirmacion') {
          acc[rid].tienePendienteConfirmar = true
        }
        return acc
      }, {})
    )

    setDeudasRepartidores(agrupado)
  }

  const marcarDeudaComoPagada = async (grupo) => {
    if (!grupo?.repartidor?.id || !tiendaActiva?.id || marcandoPagoRepId) return
    const ok = window.confirm(
      `¿Confirmas que ya le transferiste o entregaste ${fmt(grupo.totalDeuda)} a ${grupo.repartidor.nombres}? Se le enviará una solicitud para que pulse "Aceptar (Recibido)".`
    )
    if (!ok) return

    setMarcandoPagoRepId(grupo.repartidor.id)
    try {
      const ids = grupo.pedidos.map((p) => p.id)
      const { error } = await supabase
        .from('pedidos')
        .update({ estado_liquidacion_domi: 'pendiente_confirmacion' })
        .in('id', ids)

      if (error) throw error

      notificar(
        '💸 Liquidación enviada',
        `Solicitud de confirmación enviada a ${grupo.repartidor.nombres} por ${fmt(grupo.totalDeuda)}`,
        'liquidacion',
        `domibarrio-${Date.now()}-liq-${grupo.repartidor.id}`
      )
      mostrarToast(`💸 Solicitud de confirmación enviada a ${grupo.repartidor.nombres}`)
      await cargarDeudasRepartidores(tiendaActiva.id)
    } catch (err) {
      alert('No se pudo marcar como pagado: ' + err.message)
    } finally {
      setMarcandoPagoRepId(null)
    }
  }

  const extenderHorarioUnaHora = async () => {
    if (!tiendaActiva?.id) return
    const [hh, mm] = (tiendaActiva.hora_cierre || '21:00').split(':').map(Number)
    const nuevaH = String(((hh || 21) + 1) % 24).padStart(2, '0')
    const nuevaHoraStr = `${nuevaH}:${String(mm || 0).padStart(2, '0')}`

    await supabase.from('tiendas').update({ hora_cierre: nuevaHoraStr }).eq('id', tiendaActiva.id)
    setEditHoraCierre(nuevaHoraStr)
    setModalAlertaCierre(false)
    alertaCierreMostradaParaRef.current = null
    await cargarMisTiendas()
    mostrarToast(`🕒 Horario extendido hasta las ${formatearHora12h(nuevaHoraStr)}`)
  }

  const cerrarTiendaPorHorario = async () => {
    if (!tiendaActiva?.id) return
    await supabase.from('tiendas').update({ tienda_abierta: false }).eq('id', tiendaActiva.id)
    setModalAlertaCierre(false)
    await cargarMisTiendas()
    mostrarToast('🔴 Tienda cerrada según tu horario')
  }

  const iniciarCalificacionObligatoria = async (ped) => {
    if (!ped) return
    setPedidoPorCalificar(ped)
    setPasoCalif('cliente')
    setEstrellasCliente(0)
    setEstrellasDomicilio(0)
    setComentarioCalif('')
    setErrorCalif('')
    setFotoEvidenciaCalificar(null)

    if (ped?.id) {
      const { data: msgsFoto } = await supabase
        .from('mensajes')
        .select('imagen_url')
        .eq('pedido_id', ped.id)
        .not('imagen_url', 'is', null)
        .order('creado_en', { ascending: false })
        .limit(1)
      if (msgsFoto?.[0]?.imagen_url) {
        setFotoEvidenciaCalificar(msgsFoto[0].imagen_url)
      }
    }
  }

  const abrirHistorialChatsTienda = async (pedidoEspecifico = null) => {
    if (!tiendaActiva?.id) return
    setMenuAbierto(false)
    empujarHistorial('historial_chats')
    setModalHistorialChats(true)
    setCargandoHistorialChats(true)

    const { data } = await supabase
      .from('pedidos')
      .select(`*, cliente:cliente_id(nombres, apellidos), repartidor:repartidor_id(nombres, apellidos)`)
      .eq('tienda_id', tiendaActiva.id)
      .in('estado', ['entregado', 'cancelado'])
      .order('creado_en', { ascending: false })
      .limit(25)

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

  useEffect(() => {
    cargarMisTiendas()

    const canalTiendas = supabase
      .channel(`mis_tiendas_${perfil.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tiendas', filter: `propietario_id=eq.${perfil.id}` },
        () => cargarMisTiendas()
      )
      .subscribe()

    return () => supabase.removeChannel(canalTiendas)
  }, [perfil.id])

  useEffect(() => {
    if (!tiendaActiva) return
    setEditNombreTienda(tiendaActiva.nombre_tienda || '')
    const catGuardada = tiendaActiva.categoria_tienda || 'Tienda'
    const existeEnLista = CATEGORIAS_NEGOCIO.some((c) => c.id !== 'Otro' && c.id === catGuardada)
    if (existeEnLista) {
      setEditCategoriaTienda(catGuardada)
      setEditCategoriaOtro('')
    } else {
      setEditCategoriaTienda('Otro')
      setEditCategoriaOtro(catGuardada)
    }
    setEditDirTienda(tiendaActiva.direccion_texto || '')
    setEditGpsTienda({ lat: tiendaActiva.latitud, lon: tiendaActiva.longitud })
    setEditFotoTiendaFile(null)
    setPreviewFachadaEdit(null)
    setNequi(tiendaActiva.nequi || '')
    setTitularNequi(tiendaActiva.titular_nequi || '')
    setDaviplata(tiendaActiva.daviplata || '')
    setTitularDaviplata(tiendaActiva.titular_daviplata || '')
    setEditRecibeTodo(Boolean(tiendaActiva.recibe_todo_en_tienda))
    setEditHoraCierre(tiendaActiva.hora_cierre || '21:00')

    if (tiendaActiva.pais_codigo) {
      setPaisDetectado(tiendaActiva.pais_codigo)
    } else if (Number.isFinite(Number(tiendaActiva.latitud)) && Number.isFinite(Number(tiendaActiva.longitud))) {
      detectarPaisPorGps(Number(tiendaActiva.latitud), Number(tiendaActiva.longitud)).then((iso) => {
        if (iso) setPaisDetectado(iso)
      })
    }

    firmaPedidosRef.current = null
    solicitudesPendientesIdsRef.current = null
    resenasCountRef.current = null
    precompraCountRef.current = null
    setClientePrecompraSel(null)
    setPedidoAbiertoId(null)
  }, [tiendaActiva?.id])

  // Monitor automático de cierre (10 minutos antes)
  useEffect(() => {
    if (!tiendaActiva?.id || !tiendaActiva?.tienda_abierta || !tiendaActiva?.hora_cierre) return

    const [hh, mm] = String(tiendaActiva.hora_cierre).split(':').map(Number)
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return

    const ahora = new Date(ahoraTick)
    const cierreHoy = new Date(ahora)
    cierreHoy.setHours(hh, mm, 0, 0)

    const diffMin = Math.round((cierreHoy.getTime() - ahora.getTime()) / 60000)
    const claveHoy = `${tiendaActiva.id}_${ahora.toDateString()}_${tiendaActiva.hora_cierre}`

    if (diffMin > 0 && diffMin <= 10 && alertaCierreMostradaParaRef.current !== claveHoy) {
      alertaCierreMostradaParaRef.current = claveHoy
      notificar(
        '🕒 Hora de cierre próxima',
        `Tu hora de cierre en "${tiendaActiva?.nombre_tienda || 'tu tienda'}" es a las ${formatearHora12h(tiendaActiva.hora_cierre)}`,
        'cierre',
        `domibarrio-${Date.now()}-cierre-${tiendaActiva.id}`
      )
      setModalAlertaCierre(true)
    } else if (diffMin <= 0 && diffMin >= -5 && alertaCierreMostradaParaRef.current === claveHoy) {
      cerrarTiendaPorHorario()
    }
  }, [ahoraTick, tiendaActiva?.id, tiendaActiva?.tienda_abierta, tiendaActiva?.hora_cierre])

  useEffect(() => {
    if (!tiendaActiva?.id) return
    const tId = tiendaActiva.id

    cargarProductos(tId)
    cargarSolicitudes(tId)
    cargarRepartidoresOcupados()
    cargarPedidos(tId)
    cargarHistorialVentas(tId)
    cargarDeudasRepartidores(tId)
    cargarResenas(tId)
    cargarClientesRestringidos(tId)
    cargarMensajesPrecompra(tId)

    const canal = supabase
      .channel(`panel_tendero_${tId}`)
     .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, (payload) => {
  const tid = payload.new?.tienda_id ?? payload.old?.tienda_id
  if (tid && tid !== tId) return

  // ✅ ALERTA INMEDIATA AL CELULAR CUANDO ENTRA UN PEDIDO NUEVO
  if (payload.eventType === 'INSERT' && payload.new?.tienda_id === tId) {
    const idNuevo = payload.new.id
    if (!firmaPedidosRef.current || !firmaPedidosRef.current[idNuevo]) {
      notificar(
        '🛒 Nuevo pedido',
        `¡Llegó un nuevo pedido a ${tiendaActiva?.nombre_tienda || 'tu tienda'}!`,
        'pedido_nuevo',
        `domibarrio-${Date.now()}-ped-${idNuevo}`
      )
      mostrarToast('🛒 ¡Nuevo pedido recibido en tu tienda!')
    }
  }

  if (payload.new?.tienda_id === tId && payload.new?.estado === 'entregado') {
    const previo = pedidosActivosRef.current.find((p) => p.id === payload.new.id)
    if (previo) {
      if (!pedidosContadosCupoRef.current.has(payload.new.id)) {
        pedidosContadosCupoRef.current.add(payload.new.id)
        registrarPedidoCompletadoEnCupo()
      }
      notificar(
        '✅ Pedido entregado',
        `Un pedido de ${tiendaActiva?.nombre_tienda || 'tu tienda'} fue marcado como entregado`,
        'entregado',
        `domibarrio-${Date.now()}-ent-${payload.new.id}`
      )
      iniciarCalificacionObligatoria({ ...previo, ...payload.new })
    }
  }
  cargarPedidos(tId)
  cargarHistorialVentas(tId)
  cargarDeudasRepartidores(tId)
  cargarRepartidoresOcupados()
})
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos', filter: `tienda_id=eq.${tId}` }, () => {
        cargarProductos(tId)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'repartidores_autorizados', filter: `tienda_id=eq.${tId}` }, () => {
        cargarSolicitudes(tId)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfiles' }, () => {
        cargarSolicitudes(tId)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resenas' }, () => {
        cargarResenas(tId)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clientes_bloqueados_tienda', filter: `tienda_id=eq.${tId}` }, () => {
        cargarClientesRestringidos(tId)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mensajes_precompra', filter: `tienda_id=eq.${tId}` }, () => {
        cargarMensajesPrecompra(tId)
      })
      .subscribe()

    const intervalo = setInterval(() => {
      setAhoraTick(Date.now())
      cargarPedidos(tId)
      cargarDeudasRepartidores(tId)
      cargarRepartidoresOcupados()
      cargarSolicitudes(tId)
      cargarResenas(tId)
      cargarClientesRestringidos(tId)
      cargarMensajesPrecompra(tId)
    }, 15000)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(intervalo)
    }
  }, [tiendaActiva?.id])

  async function cargarClientesRestringidos(tId) {
    const { data } = await supabase
      .from('clientes_bloqueados_tienda')
      .select(`*, cliente:cliente_id(id, nombres, apellidos)`)
      .eq('tienda_id', tId)

    if (data) {
      setClientesRestringidos(data)
    }
  }

  async function cargarMensajesPrecompra(tId) {
    const { data } = await supabase
      .from('mensajes_precompra')
      .select(`*, cliente:cliente_id(id, nombres, apellidos, direccion_texto, latitud, longitud)`)
      .eq('tienda_id', tId)
      .order('creado_en', { ascending: true })
      .limit(200)

    if (data) {
      if (precompraCountRef.current !== null && data.length > precompraCountRef.current) {
        const ultimo = data[data.length - 1]
        if (ultimo && ultimo.emisor_id !== perfil.id) {
          const rest = clientesRestringidosRef.current.find((r) => r.cliente_id === ultimo.cliente_id)
          if (!rest?.bloqueado && !rest?.silenciado) {
            const nomCli = ultimo.cliente?.nombres || 'un vecino'
            notificar(
              '💬 Nueva consulta',
              `${nomCli} escribió a ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
              'consulta',
              `domibarrio-${Date.now()}-pre-${ultimo.cliente_id}`
            )
            mostrarToast(`💬 Nueva consulta de ${nomCli}`)
          }
        }
      }
      precompraCountRef.current = data.length
      setMensajesPrecompra(data)
    }
  }

  async function cargarMisTiendas() {
    const { data } = await supabase
      .from('tiendas')
      .select('*')
      .eq('propietario_id', perfil.id)
      .order('creada_en', { ascending: true })

    if (data && data.length > 0) {
      setMisTiendas(data)
      setTiendaActiva((prev) => {
        if (!prev) return data[0]
        const actualizada = data.find((t) => t.id === prev.id)
        return actualizada || data[0]
      })
    } else {
      setMisTiendas([])
      setTiendaActiva(null)
    }
  }

  async function cargarRepartidoresOcupados() {
    const { data } = await supabase
      .from('pedidos')
      .select('repartidor_id')
      .not('repartidor_id', 'is', null)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')

    if (data) {
      setRepartidoresOcupadosIds(data.map((p) => p.repartidor_id))
    }
  }

  async function cargarResenas(tId) {
    const { data } = await supabase
      .from('resenas')
      .select(`
        *,
        cliente:cliente_id(id, nombres, apellidos),
        repartidor:repartidor_id(id, nombres, apellidos),
        tienda:tienda_id(id, nombre_tienda)
      `)
      .order('creado_en', { ascending: false })

    if (data) {
      setTodasResenas(data)
      const deEstaTienda = data.filter((r) => r.tienda_id === tId)
      setResenasTienda(deEstaTienda)

      const conEstrellas = deEstaTienda.filter((r) => r.estrellas_tienda)
      if (resenasCountRef.current === null) {
        resenasCountRef.current = conEstrellas.length
        setResenasVistasCount(conEstrellas.length)
      } else if (conEstrellas.length > resenasCountRef.current) {
        notificar(
          '⭐ Nueva reseña',
          `Un vecino dejó una nueva calificación en ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
          'resena',
          `domibarrio-${Date.now()}-res-${conEstrellas.length}`
        )
        mostrarToast('⭐ ¡Un vecino dejó una nueva reseña en tu tienda!')
        resenasCountRef.current = conEstrellas.length
      }
    }
  }

  async function cargarPedidos(tId) {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, cliente:cliente_id(id, nombres, apellidos, direccion_texto, latitud, longitud), repartidor:repartidor_id(id, nombres, apellidos, cedula)`)
      .eq('tienda_id', tId)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })

    if (data) {
      const mapaActual = {}
      data.forEach((p) => {
        mapaActual[p.id] = `${p.estado}_${p.repartidor_id || 'sin'}_${p.estado_repartidor_tienda}_${p.costo_domicilio}_${p.ok_cliente}_${p.tiempo_preparacion_min || 0}_${p.pago_confirmado}_${p.domicilio_pagado_a_tienda}`
      })

      if (firmaPedidosRef.current !== null) {
        const prevMapa = firmaPedidosRef.current
        const idsPrevios = Object.keys(prevMapa)
        const idsNuevos = Object.keys(mapaActual)

        const hayPedidoNuevo = idsNuevos.some((id) => !idsPrevios.includes(id))
        const salioPedido = idsPrevios.some((id) => !idsNuevos.includes(id))
        const huboCambioEnPedido = idsNuevos.some(
          (id) => prevMapa[id] && prevMapa[id] !== mapaActual[id]
        )

        if (hayPedidoNuevo) {
          const primero = data.find((p) => idsPrevios.indexOf(p.id) === -1) || data[0]
          notificar(
            '🛒 Nuevo pedido',
            `Nuevo pedido de ${primero?.cliente?.nombres || 'un vecino'} en ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
            'pedido_nuevo',
            `domibarrio-${Date.now()}-ped-${primero?.id || 'nuevo'}`
          )
          mostrarToast('🛒 ¡Nuevo pedido recibido en tu tienda!')
        } else if (huboCambioEnPedido) {
          const postulado = data.find(
            (p) =>
              p.estado_repartidor_tienda === 'pendiente_tienda' &&
              prevMapa[p.id] &&
              !prevMapa[p.id].includes('pendiente_tienda')
          )
          if (postulado?.repartidor) {
            notificar(
              '🛵 Repartidor postulado',
              `${postulado.repartidor.nombres} quiere llevar un pedido`,
              'postulacion',
              `domibarrio-${Date.now()}-post-${postulado.id}`
            )
            mostrarToast(`🛵 ${postulado.repartidor.nombres} quiere llevar un pedido`)
          } else {
            notificar(
              '🔔 Pedido actualizado',
              `Hubo un cambio en un pedido activo de ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
              'pedido_update',
              `domibarrio-${Date.now()}-upd`
            )
            mostrarToast('🔔 Actualización en un pedido activo')
          }
        } else if (salioPedido) {
          const pedidoCerrado = pedidosActivosRef.current.find((p) => !idsNuevos.includes(p.id))
          if (pedidoCerrado) {
            if (pedidoAbiertoIdRef.current === pedidoCerrado.id) {
              setPedidoAbiertoId(null)
            }
            const { data: infoCerrado } = await supabase
              .from('pedidos')
              .select('id, estado')
              .eq('id', pedidoCerrado.id)
              .maybeSingle()
            if (infoCerrado?.estado === 'entregado') {
              if (!pedidosContadosCupoRef.current.has(pedidoCerrado.id)) {
                pedidosContadosCupoRef.current.add(pedidoCerrado.id)
                registrarPedidoCompletadoEnCupo()
              }
              notificar(
                '✅ Pedido entregado',
                `Pedido finalizado en ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
                'entregado',
                `domibarrio-${Date.now()}-fin-${pedidoCerrado.id}`
              )
              iniciarCalificacionObligatoria(pedidoCerrado)
            }
          }
          mostrarToast('✅ Pedido finalizado')
        }
      }

      firmaPedidosRef.current = mapaActual
      setPedidosActivos(data)
    }
  }

  async function cargarHistorialVentas(tId) {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, cliente:cliente_id(id, nombres, apellidos), repartidor:repartidor_id(id, nombres, apellidos)`)
      .eq('tienda_id', tId)
      .eq('estado', 'entregado')
      .order('creado_en', { ascending: false })
    if (data) setHistorialVentas(data)
  }

  async function cargarProductos(tId) {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('tienda_id', tId)
      .order('creado_en', { ascending: false })
    if (data) setProductos(data)
  }

  async function cargarSolicitudes(tId) {
    const { data } = await supabase
      .from('repartidores_autorizados')
      .select(`
        id, estado, permite_fiado,
        repartidor:repartidor_id (id, nombres, apellidos, usuario, cedula, direccion_texto, foto_fachada_url, disponible, nequi, daviplata)
      `)
      .eq('tienda_id', tId)

    if (data) {
      const pendientes = data.filter((s) => s.estado === 'pendiente')
      const idsPendientes = pendientes.map((s) => s.id)

      if (solicitudesPendientesIdsRef.current !== null) {
        const nuevaSolicitud = pendientes.find(
          (s) => !solicitudesPendientesIdsRef.current.includes(s.id)
        )
        if (nuevaSolicitud) {
          const nom = nuevaSolicitud.repartidor?.nombres || 'Un repartidor'
          notificar(
            '🛵 Nueva solicitud de equipo',
            `${nom} solicita trabajar con ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
            'solicitud_rep',
            `domibarrio-${Date.now()}-sol-${nuevaSolicitud.id}`
          )
          mostrarToast(`🛵 ¡${nom} solicita trabajar con tu tienda!`)
        }
      }

      solicitudesPendientesIdsRef.current = idsPendientes
      setSolicitudes(data)
    }
  }

  const seleccionarSeccion = (sec) => {
    if (sec !== 'pedidos' && pestana === 'pedidos') {
      empujarHistorial(sec)
    }
    setPestana(sec)
    setMenuAbierto(false)
    if (sec === 'resenas') {
      const totalActual = resenasTienda.filter((r) => r.estrellas_tienda).length
      setResenasVistasCount(totalActual)
    }
    if (sec === 'cuentas' && tiendaActiva?.id) {
      cargarDeudasRepartidores(tiendaActiva.id)
    }
    if (sec === 'ajustes') {
      setSubTabAjustes('perfil')
    }
  }

  const confirmarPagoDigitalPedido = async (pedido) => {
    if (!pedido) return
    const metodoLabel = pedido.metodo_pago === 'daviplata' ? nombreBilletera2 : nombreBilletera1
    const incluyeEnvio = Boolean(pedido.domicilio_pagado_a_tienda)
    const montoTotal = Number(pedido.total_productos || 0) + (incluyeEnvio ? Number(pedido.costo_domicilio || 0) : 0)

    setPedidosActivos((prev) =>
      prev.map((p) => (p.id === pedido.id ? { ...p, pago_confirmado: true } : p))
    )

    const { error } = await supabase
      .from('pedidos')
      .update({ pago_confirmado: true })
      .eq('id', pedido.id)

    if (error) {
      alert('No se pudo confirmar el pago: ' + error.message)
      cargarPedidos(tiendaActiva.id)
      return
    }

    await registrarEventoChat({
      pedidoId: pedido.id,
      perfil,
      texto: incluyeEnvio
        ? `✅ La tienda confirmó el pago por ${metodoLabel} (${fmt(montoTotal)}, incluye ${fmt(pedido.costo_domicilio)} del domicilio que se liquida al repartidor).`
        : `✅ La tienda confirmó la recepción del pago de productos por ${metodoLabel} (${fmt(montoTotal)}).`
    })

    notificar(
      '✅ Pago confirmado',
      `Pago por ${metodoLabel} (${fmt(montoTotal)}) registrado en ${tiendaActiva?.nombre_tienda || 'tu tienda'}`,
      'pago',
      `domibarrio-${Date.now()}-pago-${pedido.id}`
    )
    mostrarToast(`✅ Pago por ${metodoLabel} confirmado`)
    cargarPedidos(tiendaActiva.id)
    cargarDeudasRepartidores(tiendaActiva.id)
  }

  const establecerTiempoPreparacion = async (pedido, minutos) => {
    if (!pedido) return
    setPedidosActivos((prev) =>
      prev.map((p) => (p.id === pedido.id ? { ...p, tiempo_preparacion_min: minutos } : p))
    )
    await supabase
      .from('pedidos')
      .update({ tiempo_preparacion_min: minutos })
      .eq('id', pedido.id)

    await registrarEventoChat({
      pedidoId: pedido.id,
      perfil,
      texto: `⏱️ La tienda estima ${minutos} minutos de preparación para este pedido.`
    })
    mostrarToast(`⏱️ Preparación estimada: ${minutos} min`)
  }

  const toggleDisponibilidadProducto = async (prod) => {
    const estaDisponible = prod.disponible !== false
    const nuevoEstado = !estaDisponible

    setProductos((prev) =>
      prev.map((item) => (item.id === prod.id ? { ...item, disponible: nuevoEstado } : item))
    )

    const { error } = await supabase
      .from('productos')
      .update({ disponible: nuevoEstado })
      .eq('id', prod.id)

    if (error) {
      alert('No se pudo actualizar la disponibilidad: ' + error.message)
      cargarProductos(tiendaActiva.id)
      return
    }

    mostrarToast(nuevoEstado ? `🟢 "${prod.nombre}" marcado disponible` : `🔴 "${prod.nombre}" marcado agotado`)
  }

  const cancelarPedidoTendero = async (e) => {
    e.preventDefault()
    if (!pedidoACancelar || cancelandoPedido) return
    setCancelandoPedido(true)

    try {
      await registrarEventoChat({
        pedidoId: pedidoACancelar.id,
        perfil,
        texto: `❌ La tienda (${tiendaActiva?.nombre_tienda || 'tu tienda'}) canceló el pedido. Motivo: ${motivoCancelacion}`
      })

      const { error } = await supabase
        .from('pedidos')
        .update({ estado: 'cancelado' })
        .eq('id', pedidoACancelar.id)

      if (error) throw error

      const idCancelado = pedidoACancelar.id
      setPedidosActivos((prev) => prev.filter((p) => p.id !== idCancelado))
      if (pedidoAbiertoId === idCancelado) setPedidoAbiertoId(null)
      setPedidoACancelar(null)
      mostrarToast('❌ Pedido cancelado')
      cargarPedidos(tiendaActiva.id)
      cargarRepartidoresOcupados()
    } catch (err) {
      alert('Error al cancelar pedido: ' + err.message)
    } finally {
      setCancelandoPedido(false)
    }
  }

  const abrirReputacionUsuario = (usuarioId, nombreCompleto, rol) => {
    if (!usuarioId) return
    empujarHistorial('modal_resenas')
    if (rol === 'repartidor') {
      const filtradas = todasResenas.filter((r) => r.repartidor_id === usuarioId && r.estrellas_repartidor)
      const prom = filtradas.length > 0
        ? (filtradas.reduce((a, b) => a + Number(b.estrellas_repartidor), 0) / filtradas.length).toFixed(1)
        : null
      setModalVerResenas({
        titulo: nombreCompleto,
        rol: 'Repartidor',
        promedio: prom,
        lista: filtradas.map((r) => ({
          id: r.id,
          autor: r.cliente?.nombres || 'Vecino',
          estrellas: r.estrellas_repartidor,
          comentario: r.comentario,
          fecha: r.creado_en
        }))
      })
    } else {
      const filtradas = todasResenas.filter((r) => r.cliente_id === usuarioId && r.estrellas_cliente)
      const prom = filtradas.length > 0
        ? (filtradas.reduce((a, b) => a + Number(b.estrellas_cliente), 0) / filtradas.length).toFixed(1)
        : null
      setModalVerResenas({
        titulo: nombreCompleto,
        rol: 'Cliente / Vecino',
        promedio: prom,
        lista: filtradas.map((r) => ({
          id: r.id,
          autor: r.tienda?.nombre_tienda || 'Tienda / Repartidor',
          estrellas: r.estrellas_cliente,
          comentario: r.comentario_cliente,
          fecha: r.creado_en
        }))
      })
    }
  }

  const guardarResenaPedido = async (pedidoObj, camposActualizar) => {
    const { data: existente, error: errBusca } = await supabase
      .from('resenas')
      .select('id, estrellas_cliente, estrellas_repartidor, comentario_cliente')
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
          tienda_id: tiendaActiva.id,
          cliente_id: pedidoObj.cliente_id,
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

  const avanzarCalifClienteObligatoria = async (e) => {
    e.preventDefault()
    if (!pedidoPorCalificar || enviandoCalif) return
    if (!estrellasCliente || estrellasCliente < 1) {
      setErrorCalif('Debes elegir de 1 a 5 estrellas para calificar al vecino.')
      return
    }
    setErrorCalif('')
    setEnviandoCalif(true)

    try {
      await guardarResenaPedido(pedidoPorCalificar, {
        estrellas_cliente: estrellasCliente,
        comentario_cliente: comentarioCalif.trim() || null
      })

      if (pedidoPorCalificar.repartidor_id) {
        setPasoCalif('domicilio')
      } else {
        setPedidoPorCalificar(null)
        setFotoEvidenciaCalificar(null)
        setComentarioCalif('')
        await cargarResenas(tiendaActiva.id)
        mostrarToast('⭐ Calificación del vecino guardada')
      }
    } catch (err) {
      setErrorCalif('Error al guardar calificación: ' + (err.message || 'Intenta de nuevo'))
    } finally {
      setEnviandoCalif(false)
    }
  }

  const finalizarCalifDomicilioObligatoria = async (e) => {
    e.preventDefault()
    if (!pedidoPorCalificar || enviandoCalif) return
    if (!estrellasDomicilio || estrellasDomicilio < 1) {
      setErrorCalif('Debes elegir de 1 a 5 estrellas para calificar el domicilio.')
      return
    }
    setErrorCalif('')
    setEnviandoCalif(true)

    try {
      const payloadPaso2 = {
        estrellas_repartidor: estrellasDomicilio
      }
      if (estrellasCliente > 0) {
        payloadPaso2.estrellas_cliente = estrellasCliente
      }
      if (comentarioCalif.trim()) {
        payloadPaso2.comentario_cliente = comentarioCalif.trim()
      }

      await guardarResenaPedido(pedidoPorCalificar, payloadPaso2)

      setPedidoPorCalificar(null)
      setFotoEvidenciaCalificar(null)
      setComentarioCalif('')
      await cargarResenas(tiendaActiva.id)
      mostrarToast('⭐ Calificaciones de vecino y domicilio guardadas')
    } catch (err) {
      setErrorCalif('Error al guardar calificación del domicilio: ' + (err.message || 'Intenta de nuevo'))
    } finally {
      setEnviandoCalif(false)
    }
  }

  const subirFachadaTienda = async (archivo) => {
    const archivoOptimizado = await comprimirImagen(archivo, 900, 0.8)
    const nombreArchivo = `tienda_${perfil.id}_${Date.now()}.jpg`
    const { error: upErr } = await supabase.storage.from('fachadas').upload(nombreArchivo, archivoOptimizado)
    if (upErr) throw upErr
    const { data: urlData } = supabase.storage.from('fachadas').getPublicUrl(nombreArchivo)
    return urlData.publicUrl
  }

  const crearNuevaTienda = async (e) => {
    e.preventDefault()
   if (!nuevaNombre.trim() || !nuevaDireccion.trim()) return
    const categoriaFinalNueva =
      nuevaCategoriaTienda === 'Otro' ? nuevaCategoriaOtro.trim() : nuevaCategoriaTienda
    if (nuevaCategoriaTienda === 'Otro' && !categoriaFinalNueva) {
      return alert('Por favor escribe la categoría de tu negocio.')
    }
    setCreandoTienda(true)
    try {
      let fotoUrl = perfil.foto_fachada_url || ''
      if (nuevaFotoFile) fotoUrl = await subirFachadaTienda(nuevaFotoFile)

      const latFinal = nuevaGps.capturado ? nuevaGps.lat : (coordsGps?.lat ?? perfil.latitud)
      const lonFinal = nuevaGps.capturado ? nuevaGps.lon : (coordsGps?.lon ?? perfil.longitud)
      const paisNuevaTienda = await detectarPaisPorGps(Number(latFinal), Number(lonFinal))

      const { data, error } = await supabase
        .from('tiendas')
        .insert([{
          propietario_id: perfil.id,
          nombre_tienda: nuevaNombre.trim(),
          categoria_tienda: categoriaFinalNueva || 'Tienda',
          direccion_texto: nuevaDireccion.trim(),
          pais_codigo: paisNuevaTienda || cfgMoneda.paisCodigo,
          nequi: nuevaNequi.trim() || null,
          titular_nequi: nuevaTitularNequi.trim() || null,
          daviplata: nuevaDaviplata.trim() || null,
          titular_daviplata: nuevaTitularDaviplata.trim() || null,
          recibe_todo_en_tienda: Boolean(nuevaRecibeTodo),
          hora_cierre: nuevaHoraCierre || null,
          latitud: latFinal,
          longitud: lonFinal,
          foto_fachada_url: fotoUrl,
          tienda_abierta: !bloqueadoPorLimitePlan,
          creada_en: new Date().toISOString(),
          ultima_actualizacion_dir: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error

      setNuevaNombre('')
      setNuevaCategoriaTienda('Tienda')
      setNuevaCategoriaOtro('')
      setNuevaDireccion('')
      setNuevaNequi('')
      setNuevaTitularNequi('')
      setNuevaDaviplata('')
      setNuevaTitularDaviplata('')
      setNuevaRecibeTodo(false)
      setNuevaHoraCierre('21:00')
      setNuevaFotoFile(null)
      setNuevaGps({ lat: perfil.latitud, lon: perfil.longitud, capturado: false })
      setModalNuevaTienda(false)
      await cargarMisTiendas()
      if (data) setTiendaActiva(data)
      mostrarToast(`🏪 Tienda "${data.nombre_tienda}" creada`)
    } catch (err) {
      alert('Error al crear tienda: ' + err.message)
    } finally {
      setCreandoTienda(false)
    }
  }

  const manejarSeleccionFachadaEditar = (e) => {
    const file = e.target.files?.[0] || null
    setEditFotoTiendaFile(file)
    setPreviewFachadaEdit(file ? URL.createObjectURL(file) : null)
  }

  const guardarDatosTiendaActiva = async (e) => {
    e.preventDefault()
    if (!tiendaActiva || guardandoTienda) return

    const cambioDireccion =
      editDirTienda.trim() !== (tiendaActiva.direccion_texto || '').trim() ||
      Number(editGpsTienda.lat) !== Number(tiendaActiva.latitud) ||
      Number(editGpsTienda.lon) !== Number(tiendaActiva.longitud)

    const estadoBloqueo = verificarBloqueoDireccion(tiendaActiva.ultima_actualizacion_dir, cfgMoneda.locale)

    if (cambioDireccion && estadoBloqueo.bloqueado) {
      return alert(
        `Por seguridad, solo puedes cambiar la dirección o GPS de la tienda cada 30 días. Podrás modificarla nuevamente el ${estadoBloqueo.fechaDisponible} (faltan ${estadoBloqueo.diasRestantes} días).`
      )
    }

   const categoriaFinalEdit =
      editCategoriaTienda === 'Otro' ? editCategoriaOtro.trim() : editCategoriaTienda
    if (editCategoriaTienda === 'Otro' && !categoriaFinalEdit) {
      return alert('Por favor escribe la categoría de tu negocio.')
    }

    setGuardandoTienda(true)
    try {
      let fotoUrl = tiendaActiva.foto_fachada_url || ''
      if (editFotoTiendaFile) fotoUrl = await subirFachadaTienda(editFotoTiendaFile)

      const payloadUpdate = {
        nombre_tienda: editNombreTienda.trim(),
        categoria_tienda: categoriaFinalEdit || 'Tienda',
        foto_fachada_url: fotoUrl,
        nequi: nequi.trim() || null,
        titular_nequi: titularNequi.trim() || null,
        daviplata: daviplata.trim() || null,
        titular_daviplata: titularDaviplata.trim() || null,
        recibe_todo_en_tienda: Boolean(editRecibeTodo),
        hora_cierre: editHoraCierre || null
      }

      if (cambioDireccion) {
        const paisActualizado = await detectarPaisPorGps(Number(editGpsTienda.lat), Number(editGpsTienda.lon))
        payloadUpdate.direccion_texto = editDirTienda.trim()
        payloadUpdate.latitud = editGpsTienda.lat
        payloadUpdate.longitud = editGpsTienda.lon
        payloadUpdate.pais_codigo = paisActualizado || cfgMoneda.paisCodigo
        payloadUpdate.ultima_actualizacion_dir = new Date().toISOString()
      }

      const { error } = await supabase
        .from('tiendas')
        .update(payloadUpdate)
        .eq('id', tiendaActiva.id)

      if (error) throw error

      setEditFotoTiendaFile(null)
      setPreviewFachadaEdit(null)
      await cargarMisTiendas()
      if (onActualizarPerfil) await onActualizarPerfil()
      mostrarToast(
        cambioDireccion
          ? '📍 Dirección y GPS actualizados y sincronizados'
          : '✅ Ajustes guardados y sincronizados'
      )
    } catch (err) {
      alert('Error al guardar cambios: ' + err.message)
    } finally {
      setGuardandoTienda(false)
    }
  }

  const abrirModalEliminarTienda = () => {
    if (pedidosActivos.length > 0) {
      return alert('No puedes eliminar esta tienda mientras tenga pedidos activos en curso. Finalízalos o cancélalos primero.')
    }
    setConfirmacionTextoEliminar('')
    empujarHistorial('eliminar_tienda')
    setModalEliminarTienda(true)
  }

  const eliminarTiendaActiva = async (e) => {
    e.preventDefault()
    if (!tiendaActiva || eliminandoTienda) return
    if (confirmacionTextoEliminar.trim().toUpperCase() !== 'ELIMINAR') {
      return alert('Escribe la palabra ELIMINAR para confirmar.')
    }

    setEliminandoTienda(true)
    try {
      const idEliminar = tiendaActiva.id
      const nombreEliminada = tiendaActiva.nombre_tienda

      const { data: activosCheck } = await supabase
        .from('pedidos')
        .select('id')
        .eq('tienda_id', idEliminar)
        .neq('estado', 'entregado')
        .neq('estado', 'cancelado')
        .limit(1)

      if (activosCheck && activosCheck.length > 0) {
        throw new Error('Esta tienda tiene pedidos activos en curso.')
      }

      await supabase.from('productos').delete().eq('tienda_id', idEliminar)
      await supabase.from('repartidores_autorizados').delete().eq('tienda_id', idEliminar)

      const { error } = await supabase
        .from('tiendas')
        .delete()
        .eq('id', idEliminar)
        .eq('propietario_id', perfil.id)

      if (error) throw error

      setModalEliminarTienda(false)
      setConfirmacionTextoEliminar('')
      setPestana('pedidos')
      await cargarMisTiendas()
      if (onActualizarPerfil) await onActualizarPerfil()
      mostrarToast(`🗑️ Tienda "${nombreEliminada}" eliminada`)
    } catch (err) {
      alert('No se pudo eliminar la tienda: ' + (err.message || 'Verifica si tiene historial asociado en la base de datos.'))
    } finally {
      setEliminandoTienda(false)
    }
  }

  const responderRepartidorPedido = async (pedido, autorizar) => {
    if (autorizar && bloqueadoPorLimitePlan) {
      empujarHistorial('modal_plan')
      setModalPlanAbierto(true)
      return
    }

    if (autorizar) {
      const ocupadoEnOtro = pedidosActivos.some((p) => p.id !== pedido.id && p.repartidor_id === pedido.repartidor_id)
      if (ocupadoEnOtro) {
        return alert('Este repartidor ya tiene un domicilio activo en curso.')
      }
    }

    setPedidosActivos((prev) =>
      prev.map((p) =>
        p.id === pedido.id
          ? autorizar
            ? { ...p, ok_tienda: true, ok_repartidor: false, ok_cliente: false, estado: 'negociando_domicilio', estado_repartidor_tienda: 'autorizado_tienda' }
            : { ...p, repartidor_id: null, repartidor: null, ok_tienda: false, ok_repartidor: false, ok_cliente: false, estado: 'buscando_repartidor', estado_repartidor_tienda: 'sin_postular' }
          : p
      )
    )

    if (autorizar) {
      await supabase
        .from('pedidos')
        .update({
          ok_tienda: true,
          ok_repartidor: false,
          ok_cliente: false,
          estado: 'negociando_domicilio',
          estado_repartidor_tienda: 'autorizado_tienda'
        })
        .eq('id', pedido.id)

      await supabase
        .from('repartidores_autorizados')
        .update({ ultimo_pedido_en: new Date().toISOString() })
        .eq('tienda_id', tiendaActiva.id)
        .eq('repartidor_id', pedido.repartidor_id)

      await registrarEventoChat({
        pedidoId: pedido.id,
        perfil,
        texto: `🏪 La tienda autorizó a ${pedido.repartidor?.nombres || 'el repartidor'} para negociar el valor del domicilio.`
      })
      mostrarToast('✅ Repartidor autorizado para negociar el envío')
    } else {
      await supabase
        .from('pedidos')
        .update({
          repartidor_id: null,
          ok_tienda: false,
          ok_repartidor: false,
          ok_cliente: false,
          estado: 'buscando_repartidor',
          estado_repartidor_tienda: 'sin_postular'
        })
        .eq('id', pedido.id)
      mostrarToast('🔄 Postulación rechazada')
    }
    cargarPedidos(tiendaActiva.id)
    cargarRepartidoresOcupados()
  }

  const asignarRepartidorManual = async (pedido) => {
    if (bloqueadoPorLimitePlan) {
      empujarHistorial('modal_plan')
      setModalPlanAbierto(true)
      return
    }

    const pedidoId = pedido.id
    const repId = seleccionRep[pedidoId]
    if (!repId) return alert('Selecciona un repartidor primero')
    if (repartidoresOcupadosIds.includes(repId)) {
      return alert('Este repartidor está ocupado entregando otro domicilio en este momento.')
    }

    const repObj = solicitudes.find((s) => s.repartidor.id === repId)?.repartidor

    setPedidosActivos((prev) =>
      prev.map((p) =>
        p.id === pedidoId
          ? {
              ...p,
              repartidor_id: repId,
              repartidor: repObj,
              costo_domicilio: Number(p.costo_domicilio || cfgMoneda.domiBase),
              ok_tienda: true,
              ok_repartidor: false,
              ok_cliente: false,
              estado: 'negociando_domicilio',
              estado_repartidor_tienda: 'autorizado_tienda'
            }
          : p
      )
    )
    setRepartidoresOcupadosIds((prev) => [...prev, repId])

    const { error } = await supabase
      .from('pedidos')
      .update({
        repartidor_id: repId,
        ok_tienda: true,
        ok_repartidor: false,
        ok_cliente: false,
        estado: 'negociando_domicilio',
        estado_repartidor_tienda: 'autorizado_tienda'
      })
      .eq('id', pedidoId)

    if (!error) {
      await supabase
        .from('repartidores_autorizados')
        .update({ ultimo_pedido_en: new Date().toISOString() })
        .eq('tienda_id', tiendaActiva.id)
        .eq('repartidor_id', repId)

      await registrarEventoChat({
        pedidoId,
        perfil,
        texto: `🏪 La tienda asignó a ${repObj?.nombres || 'un repartidor'} para negociar el domicilio.`
      })
      mostrarToast(`🛵 Pedido asignado a ${repObj?.nombres || 'repartidor'}`)
      cargarPedidos(tiendaActiva.id)
      cargarRepartidoresOcupados()
    }
  }

  const toggleTiendaAbierta = async () => {
    if (!tiendaActiva || cambiandoEstado) return
    const nuevoEstado = !tiendaActiva.tienda_abierta

    if (nuevoEstado && bloqueadoPorLimitePlan) {
      empujarHistorial('modal_plan')
      setModalPlanAbierto(true)
      return
    }

    setCambiandoEstado(true)
    setTiendaActiva((prev) => ({ ...prev, tienda_abierta: nuevoEstado }))

    const { error } = await supabase
      .from('tiendas')
      .update({ tienda_abierta: nuevoEstado })
      .eq('id', tiendaActiva.id)

    if (error) {
      alert('No se pudo cambiar el estado: ' + error.message)
    } else {
      mostrarToast(nuevoEstado ? '🟢 Tienda abierta para vecinos' : '🔴 Tienda cerrada')
    }
    await cargarMisTiendas()
    setCambiandoEstado(false)
  }

  const subirImagenProducto = async (archivo) => {
    const archivoOptimizado = await comprimirImagen(archivo, 720, 0.8)
    const nombreArchivo = `${tiendaActiva.id}_${Date.now()}.jpg`
    const { error: upErr } = await supabase.storage.from('productos').upload(nombreArchivo, archivoOptimizado)
    if (upErr) throw upErr
    const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombreArchivo)
    return urlData.publicUrl
  }

  const manejarSeleccionFotoCrear = (e, origen = 'galeria') => {
    const file = e.target.files?.[0]
    if (!file) return
    setFotoProd(file)
    setOrigenFotoCrear(origen)
    setPreviewCrear(URL.createObjectURL(file))
    e.target.value = ''
  }

  const agregarProducto = async (e) => {
    e.preventDefault()
    if (!tiendaActiva) return
    setSubiendo(true)
    try {
      let fotoUrl = null
      if (fotoProd) fotoUrl = await subirImagenProducto(fotoProd)

      const { error } = await supabase.from('productos').insert([{
        tienda_id: tiendaActiva.id,
        nombre: nombreProd.trim(),
        precio: Number(precioProd),
        categoria: categoriaProd,
        foto_url: fotoUrl,
        disponible: true
      }])
      if (error) throw error

      setNombreProd('')
      setPrecioProd('')
      setFotoProd(null)
      setOrigenFotoCrear(null)
      setPreviewCrear(null)
      setMostrarFormCrear(false)
      cargarProductos(tiendaActiva.id)
      mostrarToast('📦 Producto publicado en tu catálogo')
    } catch (err) {
      alert('Error subiendo producto: ' + err.message)
    } finally {
      setSubiendo(false)
    }
  }

  const abrirEdicion = (producto) => {
    empujarHistorial('editar_producto')
    setEditandoProd(producto)
    setEditNombre(producto.nombre)
    setEditPrecio(String(producto.precio))
    setEditCategoria(producto.categoria || 'General')
    setEditFotoFile(null)
    setOrigenFotoEditar(null)
    setEditPreview(producto.foto_url || null)
  }

  const manejarSeleccionFotoEditar = (e, origen = 'galeria') => {
    const file = e.target.files?.[0]
    if (!file) return
    setEditFotoFile(file)
    setOrigenFotoEditar(origen)
    setEditPreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  const guardarEdicionProducto = async (e) => {
    e.preventDefault()
    if (!editandoProd || guardandoEdicion) return
    setGuardandoEdicion(true)
    try {
      let nuevaFotoUrl = editandoProd.foto_url
      if (editFotoFile) nuevaFotoUrl = await subirImagenProducto(editFotoFile)

      const { error } = await supabase
        .from('productos')
        .update({
          nombre: editNombre.trim(),
          precio: Number(editPrecio),
          categoria: editCategoria,
          foto_url: nuevaFotoUrl
        })
        .eq('id', editandoProd.id)

      if (error) throw error

      setEditandoProd(null)
      setEditFotoFile(null)
      setOrigenFotoEditar(null)
      setEditPreview(null)
      cargarProductos(tiendaActiva.id)
      mostrarToast('✅ Producto actualizado')
    } catch (err) {
      alert('Error al actualizar producto: ' + err.message)
    } finally {
      setGuardandoEdicion(false)
    }
  }

  const eliminarProducto = async (id) => {
    if (!window.confirm('¿Eliminar este producto del catálogo?')) return
    setProductos((prev) => prev.filter((p) => p.id !== id))
    await supabase.from('productos').delete().eq('id', id)
    cargarProductos(tiendaActiva.id)
  }

  const gestionarRepartidor = async (solicitudId, nuevoEstado, permiteFiado = false) => {
    setSolicitudes((prev) =>
      prev.map((s) => (s.id === solicitudId ? { ...s, estado: nuevoEstado, permite_fiado: permiteFiado } : s))
    )
    await supabase
      .from('repartidores_autorizados')
      .update({ estado: nuevoEstado, permite_fiado: permiteFiado })
      .eq('id', solicitudId)
    cargarSolicitudes(tiendaActiva.id)
    mostrarToast(nuevoEstado === 'aprobado' ? '✅ Repartidor verificado en tu equipo' : '🚫 Repartidor bloqueado')
  }

  // FUNCIONES DE GESTIÓN DEL CHAT PRE-COMPRA (ELIMINAR, SILENCIAR, BLOQUEAR)
  const eliminarChatConCliente = async (clienteObj, e) => {
    if (e) e.stopPropagation()
    if (!clienteObj?.id || !tiendaActiva?.id) return
    const ok = window.confirm(
      `¿Eliminar todo el historial de chat con ${clienteObj.nombres} ${clienteObj.apellidos || ''}? Esta acción no se puede deshacer.`
    )
    if (!ok) return

    setEliminandoChatClienteId(clienteObj.id)
    try {
      const { error } = await supabase
        .from('mensajes_precompra')
        .delete()
        .eq('tienda_id', tiendaActiva.id)
        .eq('cliente_id', clienteObj.id)

      if (error) throw error

      setMensajesPrecompra((prev) => prev.filter((m) => m.cliente_id !== clienteObj.id))
      if (clientePrecompraSel?.id === clienteObj.id) {
        setClientePrecompraSel(null)
      }
      mostrarToast('🗑️ Conversación eliminada')
    } catch (err) {
      alert('No se pudo eliminar el chat: ' + err.message)
    } finally {
      setEliminandoChatClienteId(null)
    }
  }

  const alternarSilenciarCliente = async (clienteObj, e) => {
    if (e) e.stopPropagation()
    if (!clienteObj?.id || !tiendaActiva?.id || procesandoRestriccion) return

    const actual = clientesRestringidos.find((r) => r.cliente_id === clienteObj.id)
    const nuevoSilenciado = !actual?.silenciado
    setProcesandoRestriccion(true)

    try {
      const { error } = await supabase
        .from('clientes_bloqueados_tienda')
        .upsert(
          {
            tienda_id: tiendaActiva.id,
            cliente_id: clienteObj.id,
            silenciado: nuevoSilenciado,
            bloqueado: Boolean(actual?.bloqueado)
          },
          { onConflict: 'tienda_id,cliente_id' }
        )

      if (error) throw error
      await cargarClientesRestringidos(tiendaActiva.id)
      mostrarToast(
        nuevoSilenciado
          ? `🔕 Mensajes de ${clienteObj.nombres} silenciados`
          : `🔔 Notificaciones de ${clienteObj.nombres} activadas`
      )
    } catch (err) {
      alert('No se pudo actualizar el silencio: ' + err.message)
    } finally {
      setProcesandoRestriccion(false)
    }
  }

  const alternarBloquearCliente = async (clienteObj, e) => {
    if (e) e.stopPropagation()
    if (!clienteObj?.id || !tiendaActiva?.id || procesandoRestriccion) return

    const actual = clientesRestringidos.find((r) => r.cliente_id === clienteObj.id)
    const nuevoBloqueado = !actual?.bloqueado

    if (nuevoBloqueado) {
      const confirmar = window.confirm(
        `¿Bloquear a ${clienteObj.nombres} ${clienteObj.apellidos || ''}?\n\nNo podrá enviarte más mensajes a "${tiendaActiva?.nombre_tienda || 'tu tienda'}" hasta que lo desbloquees.`
      )
      if (!confirmar) return
    }

    setProcesandoRestriccion(true)
    try {
      const { error } = await supabase
        .from('clientes_bloqueados_tienda')
        .upsert(
          {
            tienda_id: tiendaActiva.id,
            cliente_id: clienteObj.id,
            bloqueado: nuevoBloqueado,
            silenciado: nuevoBloqueado ? true : Boolean(actual?.silenciado)
          },
          { onConflict: 'tienda_id,cliente_id' }
        )

      if (error) throw error
      await cargarClientesRestringidos(tiendaActiva.id)
      mostrarToast(
        nuevoBloqueado
          ? `🚫 ${clienteObj.nombres} ha sido bloqueado`
          : `✅ ${clienteObj.nombres} desbloqueado`
      )
    } catch (err) {
      alert('No se pudo actualizar el bloqueo: ' + err.message)
    } finally {
      setProcesandoRestriccion(false)
    }
  }

  const enviarMensajePrecompra = async (e) => {
    e.preventDefault()
    if (!clientePrecompraSel || !textoPrecompra.trim() || enviandoPrecompra) return

    const restActual = clientesRestringidos.find((r) => r.cliente_id === clientePrecompraSel.id)
    if (restActual?.bloqueado) {
      return alert('Este vecino está bloqueado. Desbloquéalo primero si deseas responderle.')
    }

    setEnviandoPrecompra(true)
    try {
      const { error } = await supabase.from('mensajes_precompra').insert([{
        tienda_id: tiendaActiva.id,
        cliente_id: clientePrecompraSel.id,
        emisor_id: perfil.id,
        emisor_rol: 'tendero',
        texto: textoPrecompra.trim()
      }])
      if (error) throw error
      setTextoPrecompra('')
      await cargarMensajesPrecompra(tiendaActiva.id)
      setTimeout(() => finChatPreRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    } catch (err) {
      alert('Error enviando mensaje: ' + err.message)
    } finally {
      setEnviandoPrecompra(false)
    }
  }

  const subirFotoChatPrecompra = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !clientePrecompraSel) return
    setSubiendoFotoPrecompra(true)
    try {
      const opt = await comprimirImagen(file, 800, 0.8)
      const nombre = `precompra_${tiendaActiva.id}_${Date.now()}.jpg`
      const { error: upErr } = await supabase.storage.from('productos').upload(nombre, opt)
      if (upErr) throw upErr
      const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombre)

      await supabase.from('mensajes_precompra').insert([{
        tienda_id: tiendaActiva.id,
        cliente_id: clientePrecompraSel.id,
        emisor_id: perfil.id,
        emisor_rol: 'tendero',
        texto: '📸 Foto enviada por la tienda',
        imagen_url: urlData.publicUrl
      }])
      await cargarMensajesPrecompra(tiendaActiva.id)
      setTimeout(() => finChatPreRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    } catch (err) {
      alert('No se pudo subir la imagen: ' + err.message)
    } finally {
      setSubiendoFotoPrecompra(false)
    }
  }

  const crearProductoYPedidoDesdeChat = async (e) => {
    e.preventDefault()
    if (bloqueadoPorLimitePlan) {
      setModalCrearDesdeChat(false)
      empujarHistorial('modal_plan')
      setModalPlanAbierto(true)
      return
    }
    if (!clientePrecompraSel || !chatItemNombre.trim() || !chatItemPrecio || creandoItemChat) return
    setCreandoItemChat(true)
    try {
      const precioNum = Number(chatItemPrecio)
      const cantNum = Math.max(1, Number(chatItemCantidad || 1))
      let productoCreadoId = null

      if (chatGuardarEnCatalogo) {
        const { data: prodIns, error: errProd } = await supabase
          .from('productos')
          .insert([{
            tienda_id: tiendaActiva.id,
            nombre: chatItemNombre.trim(),
            precio: precioNum,
            categoria: chatItemCategoria,
            disponible: true
          }])
          .select()
          .single()
        if (errProd) throw errProd
        productoCreadoId = prodIns?.id || null
        await cargarProductos(tiendaActiva.id)
      }

      const propuesta = {
        producto_id: productoCreadoId,
        nombre: chatItemNombre.trim(),
        precio: precioNum,
        cantidad: cantNum,
        guardado_catalogo: chatGuardarEnCatalogo
      }

      const { error: errMsg } = await supabase.from('mensajes_precompra').insert([{
        tienda_id: tiendaActiva.id,
        cliente_id: clientePrecompraSel.id,
        emisor_id: perfil.id,
        emisor_rol: 'tendero',
        texto: `🛍️ Producto/Pedido listo para ordenar: ${cantNum}x ${chatItemNombre.trim()} (${fmt(precioNum * cantNum)})`,
        propuesta_pedido: propuesta
      }])
      if (errMsg) throw errMsg

      setModalCrearDesdeChat(false)
      setChatItemNombre('')
      setChatItemPrecio('')
      setChatItemCantidad(1)
      await cargarMensajesPrecompra(tiendaActiva.id)
      mostrarToast('✅ Producto enviado al chat del vecino para pagar')
      setTimeout(() => finChatPreRef.current?.scrollIntoView({ behavior: 'smooth' }), 120)
    } catch (err) {
      alert('Error al crear producto/pedido: ' + err.message)
    } finally {
      setCreandoItemChat(false)
    }
  }

  const ventasFiltradas = historialVentas.filter((v) => {
    const fechaVenta = new Date(v.creado_en)
    const ahora = new Date()

    if (filtroPeriodoVentas === 'hoy') {
      const esHoy =
        fechaVenta.getDate() === ahora.getDate() &&
        fechaVenta.getMonth() === ahora.getMonth() &&
        fechaVenta.getFullYear() === ahora.getFullYear()
      if (!esHoy) return false
    } else if (filtroPeriodoVentas === 'semana') {
      const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)
      if (fechaVenta < hace7Dias) return false
    } else if (filtroPeriodoVentas === 'mes') {
      const mismoMes =
        fechaVenta.getMonth() === ahora.getMonth() &&
        fechaVenta.getFullYear() === ahora.getFullYear()
      if (!mismoMes) return false
    }

    if (busquedaVentas.trim()) {
      const q = busquedaVentas.toLowerCase().trim()
      const nombreCliente = `${v.cliente?.nombres || ''} ${v.cliente?.apellidos || ''}`.toLowerCase()
      const productosTexto = (v.items || []).map((i) => i.nombre.toLowerCase()).join(' ')
      if (!nombreCliente.includes(q) && !productosTexto.includes(q)) return false
    }

    return true
  })

  const totalIngresosTienda = ventasFiltradas.reduce((acc, v) => acc + Number(v.total_productos || 0), 0)
  const totalDomiciliosGenerados = ventasFiltradas.reduce((acc, v) => acc + Number(v.costo_domicilio || 0), 0)
  const totalCajaEfectivo = ventasFiltradas
    .filter((v) => v.metodo_pago?.startsWith('efectivo_total'))
    .reduce((acc, v) => acc + Number(v.total_productos || 0), 0)
  const totalCajaDigital = ventasFiltradas
    .filter((v) => !v.metodo_pago?.startsWith('efectivo_total'))
    .reduce((acc, v) => acc + Number(v.total_productos || 0), 0)
  const ticketPromedio = ventasFiltradas.length > 0 ? totalIngresosTienda / ventasFiltradas.length : 0

  const resumenPorProducto = Object.values(
    ventasFiltradas.reduce((acc, v) => {
      ;(v.items || []).forEach((it) => {
        const clave = it.nombre.trim()
        if (!acc[clave]) {
          acc[clave] = { nombre: clave, cantidadTotal: 0, dineroTotal: 0, pedidosEnQueSale: 0 }
        }
        acc[clave].cantidadTotal += Number(it.cantidad || 1)
        acc[clave].dineroTotal += Number(it.precio || 0) * Number(it.cantidad || 1)
        acc[clave].pedidosEnQueSale += 1
      })
      return acc
    }, {})
  ).sort((a, b) => b.dineroTotal - a.dineroTotal)

  const escaparCeldaCSV = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`

  const exportarVentasCSV = () => {
    if (ventasFiltradas.length === 0) return alert('No hay ventas para exportar en este filtro.')
    const filas = [
      ['Fecha y Hora', 'Cliente', 'Direccion', 'Repartidor', 'Metodo Pago', `Detalle Productos (${cfgMoneda.moneda})`, 'Valor Productos', 'Costo Domicilio', 'Total General']
    ]
    ventasFiltradas.forEach((v) => {
      const fechaFmt = new Date(v.creado_en).toLocaleString(cfgMoneda.locale)
      const clienteFmt = `${v.cliente?.nombres || ''} ${v.cliente?.apellidos || ''}`.trim()
      const repFmt = v.repartidor ? `${v.repartidor.nombres} ${v.repartidor.apellidos}` : 'Sin repartidor'
      const metodoFmt = v.metodo_pago?.startsWith('efectivo_total')
        ? 'Efectivo'
        : v.metodo_pago === 'daviplata'
          ? nombreBilletera2
          : nombreBilletera1
      const detalleFmt = (v.items || []).map((i) => `${i.cantidad}x ${i.nombre} (${fmt(i.precio)})`).join(' | ')
      const valProd = Number(v.total_productos || 0)
      const valDomi = Number(v.costo_domicilio || 0)
      filas.push([
        fechaFmt,
        clienteFmt,
        v.direccion_entrega || '',
        repFmt,
        metodoFmt,
        detalleFmt,
        valProd,
        valDomi,
        valProd + valDomi
      ])
    })

    const csvTexto = '\uFEFF' + filas.map((fila) => fila.map(escaparCeldaCSV).join(',')).join('\n')
    const blob = new Blob([csvTexto], { type: 'text/csv;charset=utf-8;' })
    const urlDescarga = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = urlDescarga
    link.setAttribute('download', `ventas_${tiendaActiva.nombre_tienda.replace(/\s+/g, '_')}_${cfgMoneda.moneda}_${filtroPeriodoVentas}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(urlDescarga)
  }

  const categoriasDisponibles = ['Todas', ...new Set(productos.map((p) => p.categoria || 'General'))]
  const productosFiltrados = productos
    .filter((p) => {
      const catActual = p.categoria || 'General'
      const coincideCat = categoriaFiltro === 'Todas' || catActual === categoriaFiltro
      const coincideTexto = p.nombre.toLowerCase().includes(busquedaProd.toLowerCase().trim())
      return coincideCat && coincideTexto
    })

  // Agrupar conversaciones pre-compra por cliente
  const conversacionesPrecompra = Object.values(
    mensajesPrecompra.reduce((acc, m) => {
      if (!m.cliente_id) return acc
      if (!acc[m.cliente_id]) {
        acc[m.cliente_id] = {
          cliente: m.cliente || { id: m.cliente_id, nombres: 'Vecino', apellidos: '' },
          mensajes: [],
          ultimo: m
        }
      }
      acc[m.cliente_id].mensajes.push(m)
      acc[m.cliente_id].ultimo = m
      return acc
    }, {})
  ).sort((a, b) => new Date(b.ultimo.creado_en) - new Date(a.ultimo.creado_en))

  // Solo contar como "Nuevo" los mensajes de vecinos que NO estén bloqueados ni silenciados
  const consultasSinResponder = conversacionesPrecompra.filter((c) => {
    const rest = clientesRestringidos.find((r) => r.cliente_id === c.cliente.id)
    if (rest?.bloqueado || rest?.silenciado) return false
    return c.ultimo?.emisor_rol === 'cliente'
  }).length

  const clientesSoloBloqueadosSinMensajes = clientesRestringidos.filter(
    (r) => r.bloqueado && !conversacionesPrecompra.some((c) => c.cliente.id === r.cliente_id)
  )

  const chatActivoObj = clientePrecompraSel
    ? conversacionesPrecompra.find((c) => c.cliente.id === clientePrecompraSel.id) || {
        cliente: clientePrecompraSel,
        mensajes: []
      }
    : null

  const restriccionChatActivo = chatActivoObj
    ? clientesRestringidos.find((r) => r.cliente_id === chatActivoObj.cliente.id)
    : null

  const solicitudesPendientes = solicitudes.filter((s) => s.estado === 'pendiente')
  const repartidoresAprobados = solicitudes.filter((s) => s.estado === 'aprobado')
  const repartidoresDisponiblesLibres = repartidoresAprobados.filter(
    (s) => s.repartidor?.disponible && !repartidoresOcupadosIds.includes(s.repartidor.id)
  )

  const resenasConEstrellasTienda = resenasTienda.filter((r) => r.estrellas_tienda)
  const nuevasResenasSinLeer = Math.max(0, resenasConEstrellasTienda.length - resenasVistasCount)
  const totalNotificacionesMenu = solicitudesPendientes.length + nuevasResenasSinLeer + deudasRepartidores.length

  const promedioEstrellas = resenasConEstrellasTienda.length > 0
    ? (resenasConEstrellasTienda.reduce((acc, r) => acc + Number(r.estrellas_tienda), 0) / resenasConEstrellasTienda.length).toFixed(1)
    : null

  if (!tiendaActiva) {
    return (
      <div style={st.container}>
        <div className="anim-card" style={st.card}>
          <div style={{ padding: '28px 18px', textAlign: 'center' }}>
            <div style={{ ...st.emptyIconCircle, margin: '0 auto 12px' }}>
              <Store size={26} color="#ea580c" />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
              No tienes tiendas activas
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '12.5px', color: '#64748b' }}>
              Crea tu primera tienda para empezar a recibir pedidos de tus vecinos.
            </p>
            <button
              type="button"
              onClick={() => setModalNuevaTienda(true)}
              style={{ ...st.btnPrimary, width: '100%' }}
            >
              <Plus size={16} /> Crear nueva tienda
            </button>
            <button
              type="button"
              onClick={onCerrarSesion}
              style={{ ...st.btnCancelarModal, width: '100%', marginTop: '8px' }}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    )
  }

  const abierta = Boolean(tiendaActiva.tienda_abierta)
  const bloqueoDir = verificarBloqueoDireccion(tiendaActiva.ultima_actualizacion_dir, cfgMoneda.locale)

  const titulosSeccion = {
    ventas: `Reporte de Ventas (${cfgMoneda.moneda})`,
    cuentas: 'Cuentas por pagar a repartidores',
    repartidores: 'Equipo de Repartidores',
    resenas: 'Reseñas y Calificaciones',
    ajustes: 'Ajustes de la Tienda'
  }

  const contextoMascota = bloqueadoPorLimitePlan
    ? 'limite_plan'
    : !abierta
      ? 'cerrada'
      : solicitudesPendientes.length > 0 && pestana === 'pedidos'
        ? 'solicitudes_rep'
        : pestana === 'consultas'
          ? 'consultas'
          : pestana === 'pedidos'
            ? (pedidosActivos.length > 0 ? 'pedidos_activos' : 'sin_pedidos')
            : pestana

  const mostrarAvisoGpsSoloError =
    estadoGps === 'denegado' || estadoGps === 'error' || estadoGps === 'no_soportado'

  return (
    <div style={st.container}>
      <style>{CSS_RESPONSIVE_TENDERO}</style>
      {toastAviso && (
        <div className="anim-card" style={st.toastFloat}>
          <Zap size={15} color="#fde047" /> {toastAviso}
        </div>
      )}

      {/* MODAL DE PLANES Y CUPOS DE TIENDA */}
      <ModalTuPlan
        abierto={modalPlanAbierto}
        onCerrar={() => {
          setModalPlanAbierto(false)
          cargarEstadoPlanTienda()
        }}
        perfil={perfilPlanVivo}
        rolActual="tienda"
      />

      {/* MODAL ALERTA 10 MINUTOS ANTES DE CERRAR */}
      {modalAlertaCierre && (
        <div style={st.modalOverlay}>
          <div className="anim-card" style={st.califModalBox}>
            <span style={st.obligatorioTag}>🕒 HORA DE CIERRE</span>
            <h3 style={{ margin: '8px 0 6px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
              Cierras a las {formatearHora12h(tiendaActiva.hora_cierre)}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#475569', lineHeight: '1.4' }}>
              ¿Quieres mantener "{tiendaActiva.nombre_tienda}" abierta más tiempo o cerrarla ahora? Si no respondes, se cerrará automáticamente al cumplir la hora.
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={cerrarTiendaPorHorario} style={{ ...st.btnConfirmCancel, backgroundColor: '#dc2626' }}>
                Cerrar ahora
              </button>
              <button type="button" onClick={extenderHorarioUnaHora} style={{ ...st.btnPrimary, flex: 1 }}>
                +1 hora abierta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BLOQUEANTE OBLIGATORIO AL ENTREGAR / FINALIZAR PEDIDO */}
      {pedidoPorCalificar && (
        <div style={st.modalOverlay}>
          {pasoCalif === 'cliente' ? (
            <form onSubmit={avanzarCalifClienteObligatoria} className="anim-card" style={st.califModalBox}>
              <span style={st.obligatorioTag}>
                {pedidoPorCalificar.repartidor_id
                  ? '⚠️ OBLIGATORIO • PASO 1 DE 2 (VECINO)'
                  : '⚠️ OBLIGATORIO • CALIFICAR VECINO'}
              </span>
              <h3 style={{ margin: '8px 0 4px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
                Califica a {pedidoPorCalificar.cliente?.nombres || 'el vecino'}
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
                Elige de 1 a 5 estrellas obligatorias (el comentario es opcional).
              </p>

              {fotoEvidenciaCalificar && (
                <div style={{ marginBottom: '10px', backgroundColor: '#ffffff', padding: '8px', borderRadius: '12px', border: '1px solid #fdba74', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', fontWeight: '800', color: '#c2410c', marginBottom: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    <Camera size={12} /> Evidencia fotográfica de entrega:
                  </div>
                  <img src={fotoEvidenciaCalificar} alt="Evidencia entrega" style={{ width: '100%', maxHeight: '130px', objectFit: 'cover', borderRadius: '9px' }} />
                </div>
              )}

              <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { setEstrellasCliente(n); setErrorCalif('') }}
                    style={estrellasCliente === n ? st.starBtnSelected : estrellasCliente >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Comentario opcional sobre la atención o pago del vecino..."
                value={comentarioCalif}
                onChange={(e) => setComentarioCalif(e.target.value)}
                style={st.input}
              />

              {errorCalif && <div style={st.errorResenaBox}>{errorCalif}</div>}

              <button type="submit" disabled={enviandoCalif} style={{ ...st.btnPrimary, width: '100%', marginTop: '12px' }}>
                {enviandoCalif
                  ? 'Guardando...'
                  : pedidoPorCalificar.repartidor_id
                    ? 'Siguiente: Calificar Domicilio →'
                    : 'Completar Calificación'}
              </button>
            </form>
          ) : (
            <form onSubmit={finalizarCalifDomicilioObligatoria} className="anim-card" style={st.califModalBox}>
              <span style={st.obligatorioTag}>⚠️ OBLIGATORIO • PASO 2 DE 2 (DOMICILIO)</span>
              <h3 style={{ margin: '8px 0 4px', fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
                Califica el domicilio ({pedidoPorCalificar.repartidor?.nombres || 'Repartidor'})
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#64748b' }}>
                Elige de 1 a 5 estrellas obligatorias para cerrar el registro.
              </p>

              <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { setEstrellasDomicilio(n); setErrorCalif('') }}
                    style={estrellasDomicilio === n ? st.starBtnSelected : estrellasDomicilio >= n ? st.starBtnOn : st.starBtnOff}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>

              {errorCalif && <div style={st.errorResenaBox}>{errorCalif}</div>}

              <button type="submit" disabled={enviandoCalif} style={{ ...st.btnPrimary, width: '100%', marginTop: '12px' }}>
                {enviandoCalif ? 'Guardando...' : 'Completar Calificación'}
              </button>
            </form>
          )}
        </div>
      )}

      <div className="anim-card" style={st.card}>
        {/* CABECERA NARANJA VIBRANTE TIPO APP */}
        <div style={st.heroHeader}>
          {misTiendas.length > 1 && (
            <div style={st.storeChipsScroll}>
              {misTiendas.map((t) => {
                const sel = t.id === tiendaActiva.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTiendaActiva(t)}
                    style={sel ? st.storeChipActive : st.storeChip}
                  >
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: t.tienda_abierta ? '#22c55e' : '#ef4444' }} />
                    {t.nombre_tienda}
                  </button>
                )
              })}
            </div>
          )}

          <div className="pt-header" style={st.header}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <div style={st.storeLogoBadge}>
                  <Store size={18} color="#ffffff" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {tiendaActiva.nombre_tienda}
                    </h2>
                    <button
                      type="button"
                      onClick={() => seleccionarSeccion('resenas')}
                      style={st.starPillBtn}
                      title="Ver reseñas"
                    >
                      <Star size={11} fill="#f59e0b" color="#f59e0b" /> {promedioEstrellas || 'Nueva'}
                    </button>
                  </div>
                  <small style={{ color: '#ffedd5', fontWeight: '600', display: 'block', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {tiendaActiva.categoria_tienda || 'Tienda'} • {cfgMoneda.bandera} {cfgMoneda.moneda} • 📍 {tiendaActiva.direccion_texto}
                  </small>
                </div>
              </div>
            </div>

            <div className="pt-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '7px', position: 'relative' }}>
              <button onClick={toggleTiendaAbierta} disabled={cambiandoEstado} style={abierta ? st.btnAbierta : st.btnCerrada}>
                <Power size={13} /> {abierta ? 'Abierta' : 'Cerrada'}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!menuAbierto) empujarHistorial('menu')
                  setMenuAbierto((v) => !v)
                }}
                style={menuAbierto ? st.btnMenuActive : st.btnMenu}
                title="Más opciones de la tienda"
              >
                {menuAbierto ? <X size={18} /> : <Menu size={18} />}
                {totalNotificacionesMenu > 0 && (
                  <span style={st.badgeNotifMenu}>{totalNotificacionesMenu}</span>
                )}
              </button>

              {menuAbierto && (
                <>
                  <div onClick={() => setMenuAbierto(false)} style={st.menuBackdrop} />
                  <div className="anim-card" style={st.menuDropdown}>
                    <div style={st.menuHeader}>Administración • {tiendaActiva.nombre_tienda}</div>
                    {sistemaCobroActivo && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuAbierto(false)
                          empujarHistorial('modal_plan')
                          setModalPlanAbierto(true)
                        }}
                        style={st.menuItem}
                      >
                        <div style={{ ...st.menuIconBox, backgroundColor: '#fef3c7' }}><Crown size={15} color="#d97706" /></div>
                        <span style={{ flex: 1 }}>Tu Plan ({planActualObj.nombre})</span>
                      </button>
                    )}

                    <button type="button" onClick={() => seleccionarSeccion('ventas')} style={pestana === 'ventas' ? st.menuItemActive : st.menuItem}>
                      <div style={st.menuIconBox}><BarChart3 size={15} color="#ea580c" /></div>
                      <span style={{ flex: 1 }}>Reporte de Ventas</span>
                    </button>

                    <button type="button" onClick={() => seleccionarSeccion('cuentas')} style={pestana === 'cuentas' ? st.menuItemActive : st.menuItem}>
                      <div style={{ ...st.menuIconBox, backgroundColor: '#ede9fe' }}><Wallet size={15} color="#7c3aed" /></div>
                      <span style={{ flex: 1 }}>Debo a repartidores</span>
                      {deudasRepartidores.length > 0 && (
                        <span style={st.badgeNotifItem}>{deudasRepartidores.length}</span>
                      )}
                    </button>

                    <button type="button" onClick={() => abrirHistorialChatsTienda()} style={st.menuItem}>
                      <div style={st.menuIconBox}><History size={15} color="#ea580c" /></div>
                      <span style={{ flex: 1 }}>Historial de Chats y Fotos</span>
                    </button>

                    <button type="button" onClick={() => seleccionarSeccion('repartidores')} style={pestana === 'repartidores' ? st.menuItemActive : st.menuItem}>
                      <div style={{ ...st.menuIconBox, backgroundColor: '#dcfce7' }}><Users size={15} color="#16a34a" /></div>
                      <span style={{ flex: 1 }}>
                        Repartidores ({repartidoresDisponiblesLibres.length} libres)
                      </span>
                      {solicitudesPendientes.length > 0 && (
                        <span style={st.badgeNotifItem}>{solicitudesPendientes.length}</span>
                      )}
                    </button>

                    <button type="button" onClick={() => seleccionarSeccion('resenas')} style={pestana === 'resenas' ? st.menuItemActive : st.menuItem}>
                      <div style={{ ...st.menuIconBox, backgroundColor: '#fef3c7' }}><Star size={15} color="#d97706" /></div>
                      <span style={{ flex: 1 }}>Reseñas ({resenasConEstrellasTienda.length})</span>
                      {nuevasResenasSinLeer > 0 && (
                        <span style={st.badgeNotifItem}>{nuevasResenasSinLeer}</span>
                      )}
                    </button>

                    <button type="button" onClick={() => seleccionarSeccion('ajustes')} style={pestana === 'ajustes' ? st.menuItemActive : st.menuItem}>
                      <div style={st.menuIconBox}><Settings size={15} color="#ea580c" /></div>
                      <span style={{ flex: 1 }}>Ajustes</span>
                    </button>

                    <div style={st.menuDivider} />

                    <button
                      type="button"
                      onClick={() => {
                        setMenuAbierto(false)
                        empujarHistorial('nueva_tienda')
                        setModalNuevaTienda(true)
                      }}
                      style={st.menuItem}
                    >
                      <div style={st.menuIconBox}><Plus size={15} color="#ea580c" /></div>
                      <span>Agregar otra tienda</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuAbierto(false)
                        onCerrarSesion()
                      }}
                      style={{ ...st.menuItem, color: '#dc2626' }}
                    >
                      <div style={{ ...st.menuIconBox, backgroundColor: '#fee2e2' }}><LogOut size={15} color="#dc2626" /></div>
                      <span>Cerrar sesión</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* MENÚ DE NAVEGACIÓN PRINCIPAL EN PÍLDORAS */}
          <div className="pt-tabs" style={st.tabs}>
            <button className="pt-tab-btn" onClick={() => seleccionarSeccion('pedidos')} style={pestana === 'pedidos' ? st.tabActive : st.tab}>
              <ShoppingBag size={15} />
              <span>Pedidos</span>
              <span style={pestana === 'pedidos' ? st.tabCounterActive : st.tabCounter}>
                {pedidosActivos.length}
              </span>
            </button>

            <button className="pt-tab-btn" onClick={() => seleccionarSeccion('consultas')} style={pestana === 'consultas' ? st.tabActive : st.tab}>
              <MessageCircle size={15} />
              <span>Consultas</span>
              {consultasSinResponder > 0 && (
                <span style={st.pillCountAlert}>{consultasSinResponder}</span>
              )}
            </button>

            <button className="pt-tab-btn" onClick={() => seleccionarSeccion('productos')} style={pestana === 'productos' ? st.tabActive : st.tab}>
              <Package size={15} />
              <span>Catálogo</span>
              <span style={pestana === 'productos' ? st.tabCounterActive : st.tabCounter}>
                {productos.length}
              </span>
            </button>
          </div>
        </div>

        {/* CUERPO PRINCIPAL DE LA APP */}
        <div style={st.bodyContainer}>
          {mostrarAvisoGpsSoloError && (
            <AvisoGpsObligatorio
              estadoGps={estadoGps}
              precision={precision}
              errorDetalle={errorDetalle}
              onReintentar={reintentarGps}
              rolTexto="tienda / propietario"
            />
          )}

          {/* BANNER DE ESTADO DEL PLAN Y CUPO DE PEDIDOS */}
          {sistemaCobroActivo && (
            <BannerTuPlan
              perfil={perfilPlanVivo}
              rolActual="tienda"
              onAbrirPlanes={() => {
                empujarHistorial('modal_plan')
                setModalPlanAbierto(true)
              }}
            />
          )}

          {/* ALERTA DE BLOQUEO SI ALCANZÓ EL LÍMITE DE PEDIDOS DEL PLAN */}
          {bloqueadoPorLimitePlan && (
            <div className="anim-card" style={st.limitBlockedBanner}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '9px' }}>
                <Crown size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: '900', color: '#991b1b' }}>
                    Cupo mensual alcanzado ({pedidosUsadosMes}/{limitePedidosMes} pedidos)
                  </div>
                  <p style={{ margin: '3px 0 8px', fontSize: '11.5px', color: '#7f1d1d', lineHeight: '1.38' }}>
                    Tu <strong>{planActualObj.nombre}</strong> llegó al límite de pedidos del mes. Mejora tu plan para desbloquear más pedidos o pedidos ilimitados.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      empujarHistorial('modal_plan')
                      setModalPlanAbierto(true)
                    }}
                    style={st.btnUpgradeLimit}
                  >
                    <Crown size={14} /> Mejorar Plan Ahora
                  </button>
                </div>
              </div>
            </div>
          )}

          {!pedidoAbiertoId && (
            <MascotaTendero
              contexto={contextoMascota}
              nombreTienda={tiendaActiva.nombre_tienda}
              pedidosCount={pedidosActivos.length}
              solicitudesCount={solicitudesPendientes.length}
              nombreBilletera1={nombreBilletera1}
              nombreBilletera2={nombreBilletera2}
            />
          )}

          {deudasRepartidores.length > 0 && pestana === 'pedidos' && (
            <div
              onClick={() => seleccionarSeccion('cuentas')}
              className="anim-card"
              style={{ ...st.bannerSolicitudRep, backgroundColor: '#f5f3ff', borderColor: '#c4b5fd' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={16} color="#7c3aed" />
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#5b21b6' }}>
                  Tienes {deudasRepartidores.length} repartidor(es) con domicilios por liquidar
                </span>
              </div>
              <span style={{ ...st.badgeNotifInline, backgroundColor: '#7c3aed' }}>Ver →</span>
            </div>
          )}

          {solicitudesPendientes.length > 0 && pestana !== 'repartidores' && (
            <div
              onClick={() => seleccionarSeccion('repartidores')}
              className="anim-card"
              style={st.bannerSolicitudRep}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BellRing size={16} color="#ea580c" />
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12' }}>
                  {solicitudesPendientes.length === 1
                    ? '1 repartidor nuevo quiere trabajar con tu tienda'
                    : `${solicitudesPendientes.length} repartidores nuevos quieren trabajar contigo`}
                </span>
              </div>
              <span style={st.badgeNotifInline}>Revisar →</span>
            </div>
          )}

          {titulosSeccion[pestana] && (
            <div style={st.subSectionBar}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: '900', color: '#9a3412' }}>{titulosSeccion[pestana]}</span>
                {pestana === 'repartidores' && solicitudesPendientes.length > 0 && (
                  <span style={st.badgeNotifItem}>{solicitudesPendientes.length} nueva(s)</span>
                )}
              </div>
              <button type="button" onClick={regresarConFlecha} style={st.btnVolverPedidos}>
                <ArrowLeft size={13} /> Volver a Pedidos
              </button>
            </div>
          )}

          {/* MODAL CREAR PRODUCTO / PEDIDO DESDE CHAT PRE-COMPRA */}
          {modalCrearDesdeChat && clientePrecompraSel && (
            <div style={st.modalOverlay}>
              <form onSubmit={crearProductoYPedidoDesdeChat} className="anim-card" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={st.badge}>CREAR DESDE EL CHAT • {cfgMoneda.moneda}</span>
                    <h3 style={{ margin: '5px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      Cotizar / Armar pedido para {clientePrecompraSel.nombres}
                    </h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}>
                    <X size={16} />
                  </button>
                </div>

                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 10px', lineHeight: '1.4' }}>
                  Al enviarlo, al vecino le saldrá en el chat listo para elegir su método de pago (Efectivo, {nombreBilletera1} o {nombreBilletera2}) y pedir domicilio.
                </p>

                <label style={st.fieldLabel}>Nombre del producto o encargo *</label>
                <input
                  type="text"
                  placeholder="Ej: Cilantro fresco, Cable tipo C, Combo almuerzo..."
                  value={chatItemNombre}
                  onChange={(e) => setChatItemNombre(e.target.value)}
                  required
                  style={st.input}
                />

                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <div style={{ flex: 1.3 }}>
                    <label style={st.fieldLabel}>Precio unitario ({cfgMoneda.simbolo}) *</label>
                    <input
                      type="number"
                      step={pasoMinimoMoneda}
                      min={pasoMinimoMoneda}
                      placeholder={`Ej: ${cfgMoneda.billetes?.[0] || 10}`}
                      value={chatItemPrecio}
                      onChange={(e) => setChatItemPrecio(e.target.value)}
                      required
                      style={st.input}
                    />
                  </div>
                  <div style={{ flex: 0.7 }}>
                    <label style={st.fieldLabel}>Cantidad</label>
                    <input
                      type="number"
                      min="1"
                      value={chatItemCantidad}
                      onChange={(e) => setChatItemCantidad(e.target.value)}
                      required
                      style={st.input}
                    />
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '12.5px', fontWeight: '700', color: '#1e293b', cursor: 'pointer', backgroundColor: '#fff7ed', padding: '9px 10px', borderRadius: '11px', border: '1px solid #fed7aa' }}>
                  <input
                    type="checkbox"
                    checked={chatGuardarEnCatalogo}
                    onChange={(e) => setChatGuardarEnCatalogo(e.target.checked)}
                  />
                  <span>Guardar también este producto en mi catálogo</span>
                </label>

                {chatGuardarEnCatalogo && (
                  <div style={{ marginTop: '8px' }}>
                    <label style={st.fieldLabel}>Categoría en catálogo</label>
                    <select
                      value={chatItemCategoria}
                      onChange={(e) => setChatItemCategoria(e.target.value)}
                      style={{ ...st.input, fontWeight: '600' }}
                    >
                      {CATEGORIAS_TIENDA.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                )}

                {Number(chatItemPrecio) > 0 && (
                  <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: '12.5px', fontWeight: '800', color: '#15803d', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total productos para el cliente:</span>
                    <span>{fmt(Number(chatItemPrecio) * Math.max(1, Number(chatItemCantidad || 1)))}</span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCancelarModal}>Cancelar</button>
                  <button type="submit" disabled={creandoItemChat} style={{ ...st.btnPrimary, flex: 1 }}>
                    <Send size={15} /> {creandoItemChat ? 'Enviando...' : 'Enviar cobro al chat'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL HISTORIAL DE CHATS Y EVIDENCIAS FOTOGRÁFICAS DE ENTREGA */}
          {modalHistorialChats && (
            <div style={st.modalOverlay}>
              <div className="anim-card" style={{ ...st.modalBox, maxWidth: '450px', maxHeight: '88vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={st.badge}>HISTORIAL • CHATS Y EVIDENCIAS</span>
                    <h3 style={{ margin: '5px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      {tiendaActiva.nombre_tienda}
                    </h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}><X size={16} /></button>
                </div>

                {cargandoHistorialChats ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>Cargando historial...</p>
                ) : historialChatsPedidos.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
                    Aún no hay pedidos entregados o cancelados en esta tienda.
                  </p>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '8px' }}>
                      {historialChatsPedidos.map((h) => {
                        const sel = pedidoChatHistorialSel?.id === h.id
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => setPedidoChatHistorialSel(h)}
                            style={sel ? st.histChipOn : st.histChipOff}
                          >
                            <div style={{ fontWeight: '800', fontSize: '11.5px' }}>
                              {h.cliente?.nombres || 'Vecino'}
                            </div>
                            <div style={{ fontSize: '10px', opacity: 0.85 }}>
                              {new Date(h.creado_en).toLocaleDateString(cfgMoneda.locale, { day: '2-digit', month: 'short' })} • {h.estado === 'entregado' ? '✅' : '❌'}
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {pedidoChatHistorialSel && (
                      <div style={{ marginTop: '8px' }}>
                        <div style={{ backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '12px', padding: '10px', fontSize: '12px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', color: '#0f172a' }}>
                            <span>👤 {pedidoChatHistorialSel.cliente?.nombres} {pedidoChatHistorialSel.cliente?.apellidos}</span>
                            <span style={{ color: pedidoChatHistorialSel.estado === 'entregado' ? '#16a34a' : '#dc2626' }}>
                              {pedidoChatHistorialSel.estado.toUpperCase()}
                            </span>
                          </div>
                          <div style={{ color: '#475569', marginTop: '3px' }}>
                            🛵 Repartidor: <strong>{pedidoChatHistorialSel.repartidor ? `${pedidoChatHistorialSel.repartidor.nombres} ${pedidoChatHistorialSel.repartidor.apellidos}` : 'Sin asignar'}</strong>
                          </div>
                          <div style={{ color: '#ea580c', fontWeight: '800', marginTop: '3px' }}>
                            Venta tienda: {fmt(pedidoChatHistorialSel.total_productos || 0)}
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

          {/* MODAL CANCELAR PEDIDO (TENDERO) */}
          {pedidoACancelar && (
            <div style={st.modalOverlay}>
              <form onSubmit={cancelarPedidoTendero} className="anim-card" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={{ ...st.badge, backgroundColor: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}>CANCELAR PEDIDO</span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      Pedido de {pedidoACancelar.cliente?.nombres}
                    </h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}><X size={16} /></button>
                </div>

                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 10px' }}>
                  Selecciona el motivo de cancelación para notificar al vecino y al repartidor:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                  {MOTIVOS_CANCELACION_TENDERO.map((m) => (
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
                  <button type="button" onClick={regresarConFlecha} style={st.btnCancelarModal}>Volver</button>
                  <button type="submit" disabled={cancelandoPedido} style={st.btnConfirmCancel}>
                    <XCircle size={15} /> {cancelandoPedido ? 'Cancelando...' : 'Sí, cancelar pedido'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL PARA AGREGAR UNA NUEVA TIENDA INDEPENDIENTE */}
          {modalNuevaTienda && (
            <div style={st.modalOverlay}>
              <form onSubmit={crearNuevaTienda} className="anim-card" style={{ ...st.modalBox, maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                    Nueva tienda ({cfgMoneda.bandera} {cfgMoneda.moneda})
                  </h3>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}>
                    <X size={16} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* 1. PERFIL */}
                  <div style={st.pagosConfigBox}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Store size={14} color="#ea580c" /> 1. Perfil de la tienda
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Nombre de la nueva tienda *"
                        value={nuevaNombre}
                        onChange={(e) => setNuevaNombre(e.target.value)}
                        required
                        style={st.input}
                      />
                     <select
                        value={nuevaCategoriaTienda}
                        onChange={(e) => setNuevaCategoriaTienda(e.target.value)}
                        style={{ ...st.input, fontWeight: '700' }}
                      >
                        {CATEGORIAS_NEGOCIO.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.label}</option>
                        ))}
                      </select>
                      {nuevaCategoriaTienda === 'Otro' && (
                        <input
                          type="text"
                          placeholder="Escribe tu categoría (Ej: Papelería, Ferretería, Floristería...)"
                          value={nuevaCategoriaOtro}
                          onChange={(e) => setNuevaCategoriaOtro(e.target.value)}
                          required
                          style={st.input}
                        />
                      )}
                      <input
                        type="text"
                        placeholder="Dirección y barrio de esta tienda *"
                        value={nuevaDireccion}
                        onChange={(e) => setNuevaDireccion(e.target.value)}
                        required
                        style={st.input}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (coordsGps?.lat && coordsGps?.lon) {
                            setNuevaGps({ lat: coordsGps.lat, lon: coordsGps.lon, capturado: true })
                          } else {
                            navigator.geolocation?.getCurrentPosition((pos) =>
                              setNuevaGps({ lat: pos.coords.latitude, lon: pos.coords.longitude, capturado: true })
                            )
                          }
                        }}
                        style={nuevaGps.capturado || coordsGps ? st.btnGpsOkMini : st.btnGpsMini}
                      >
                        <MapPin size={15} />{' '}
                        {nuevaGps.capturado
                          ? `GPS capturado (${nuevaGps.lat?.toFixed(4)}, ${nuevaGps.lon?.toFixed(4)})`
                          : coordsGps
                            ? `Usar GPS actual (${coordsGps.lat?.toFixed(4)}, ${coordsGps.lon?.toFixed(4)})`
                            : 'Capturar GPS de esta tienda'}
                      </button>
                      <label style={st.uploadLabel}>
                        <Camera size={16} color="#ea580c" />
                        <span>{nuevaFotoFile ? nuevaFotoFile.name : 'Foto de la tienda (fachada)'}</span>
                        <input type="file" accept="image/*" onChange={(e) => setNuevaFotoFile(e.target.files?.[0] || null)} style={{ display: 'none' }} />
                      </label>
                    </div>
                  </div>

                  {/* 2. MÉTODOS DE PAGO */}
                  <div style={st.pagosConfigBox}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <CreditCard size={14} color="#ea580c" /> 2. Métodos de pago
                    </div>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', marginBottom: '10px', backgroundColor: '#fff7ed', padding: '9px', borderRadius: '10px', border: '1px solid #fed7aa' }}>
                      <input
                        type="checkbox"
                        checked={nuevaRecibeTodo}
                        onChange={(e) => setNuevaRecibeTodo(e.target.checked)}
                        style={{ marginTop: '3px', accentColor: '#ea580c', width: '16px', height: '16px' }}
                      />
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12' }}>Productos + domicilio en mi cuenta</div>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>El cliente paga todo junto y luego liquidas el envío al repartidor.</div>
                      </div>
                    </label>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                      <input
                        type="text"
                        placeholder={`${labelBilletera1} - Número / Alias (Opcional)`}
                        value={nuevaNequi}
                        onChange={(e) => setNuevaNequi(e.target.value)}
                        style={st.input}
                      />
                      <input
                        type="text"
                        placeholder={`Nombre del titular (${nombreBilletera1})`}
                        value={nuevaTitularNequi}
                        onChange={(e) => setNuevaTitularNequi(e.target.value)}
                        style={st.input}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <input
                        type="text"
                        placeholder={`${labelBilletera2} - Número / Alias (Opcional)`}
                        value={nuevaDaviplata}
                        onChange={(e) => setNuevaDaviplata(e.target.value)}
                        style={st.input}
                      />
                      <input
                        type="text"
                        placeholder={`Nombre del titular (${nombreBilletera2})`}
                        value={nuevaTitularDaviplata}
                        onChange={(e) => setNuevaTitularDaviplata(e.target.value)}
                        style={st.input}
                      />
                    </div>
                  </div>

                  {/* 3. HORARIO CLARO EN FORMATO 12H */}
                  <div style={st.pagosConfigBox}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={14} color="#ea580c" /> 3. Hora de cierre diario
                    </div>
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      {PRESETS_HORA_CIERRE.map((p) => (
                        <button
                          key={p.valor}
                          type="button"
                          onClick={() => setNuevaHoraCierre(p.valor)}
                          style={nuevaHoraCierre === p.valor ? st.presetHoraOn : st.presetHoraOff}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="time"
                      value={nuevaHoraCierre}
                      onChange={(e) => setNuevaHoraCierre(e.target.value)}
                      style={st.input}
                    />
                    <div style={st.horarioResumenPill}>
                      🔔 Cierras a las <strong>{formatearHora12h(nuevaHoraCierre)}</strong> — te avisaremos a las{' '}
                      <strong>{calcularHoraAviso10MinAntes(nuevaHoraCierre)}</strong>
                    </div>
                  </div>

                  <button type="submit" disabled={creandoTienda} style={st.btnPrimary}>
                    <Plus size={16} /> {creandoTienda ? 'Creando tienda...' : 'Crear y administrar tienda'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL CONFIRMAR ELIMINACIÓN DE TIENDA */}
          {modalEliminarTienda && (
            <div style={st.modalOverlay}>
              <form onSubmit={eliminarTiendaActiva} className="anim-card" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={{ ...st.badge, backgroundColor: '#fee2e2', color: '#b91c1c', borderColor: '#fecaca' }}>
                      ZONA DE PELIGRO
                    </span>
                    <h3 style={{ margin: '6px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                      Eliminar "{tiendaActiva.nombre_tienda}"
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalEliminarTienda(false)
                      setConfirmacionTextoEliminar('')
                    }}
                    style={st.btnCerrarMini}
                  >
                    <X size={16} />
                  </button>
                </div>

                <p style={{ fontSize: '12.5px', color: '#475569', margin: '0 0 10px', lineHeight: '1.45' }}>
                  Esta acción borrará permanentemente la tienda, su catálogo de productos y los repartidores vinculados. <strong>No se puede deshacer.</strong>
                </p>

                <label style={st.fieldLabel}>
                  Escribe <strong>ELIMINAR</strong> para confirmar:
                </label>
                <input
                  type="text"
                  placeholder="ELIMINAR"
                  value={confirmacionTextoEliminar}
                  onChange={(e) => setConfirmacionTextoEliminar(e.target.value)}
                  required
                  style={{ ...st.input, borderColor: '#fca5a5', textTransform: 'uppercase', fontWeight: '800' }}
                />

                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setModalEliminarTienda(false)
                      setConfirmacionTextoEliminar('')
                    }}
                    style={st.btnCancelarModal}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={eliminandoTienda || confirmacionTextoEliminar.trim().toUpperCase() !== 'ELIMINAR'}
                    style={{
                      ...st.btnConfirmCancel,
                      opacity: confirmacionTextoEliminar.trim().toUpperCase() === 'ELIMINAR' ? 1 : 0.5
                    }}
                  >
                    <Trash2 size={15} /> {eliminandoTienda ? 'Eliminando...' : 'Eliminar tienda'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MODAL VER RESEÑAS DE REPARTIDOR O CLIENTE */}
          {modalVerResenas && (
            <div style={st.modalOverlay}>
              <div className="anim-card" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div>
                    <span style={st.badge}>{modalVerResenas.rol.toUpperCase()}</span>
                    <h3 style={{ margin: '4px 0 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>{modalVerResenas.titulo}</h3>
                  </div>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}>
                    <X size={16} />
                  </button>
                </div>

                <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', padding: '10px', borderRadius: '12px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#9a3412' }}>Calificación promedio:</span>
                  <strong style={{ fontSize: '15px', color: '#ea580c' }}>
                    {modalVerResenas.promedio ? `⭐ ${modalVerResenas.promedio} / 5 (${modalVerResenas.lista.length})` : 'Sin reseñas aún'}
                  </strong>
                </div>

                <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {modalVerResenas.lista.length === 0 ? (
                    <p style={{ textAlign: 'center', fontSize: '12px', color: '#64748b', padding: '14px' }}>
                      Todavía no hay comentarios registrados para este usuario.
                    </p>
                  ) : (
                    modalVerResenas.lista.map((item) => (
                      <div key={item.id} style={{ padding: '9px 11px', borderRadius: '11px', border: '1px solid #fed7aa', backgroundColor: '#fffaf5', fontSize: '12px' }}>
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

          {/* SECCIÓN: CUENTAS POR PAGAR A REPARTIDORES */}
          {pestana === 'cuentas' && (
            <div key="cuentas" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ backgroundColor: '#f5f3ff', border: '1.5px solid #c4b5fd', padding: '12px', borderRadius: '14px', fontSize: '12px', color: '#5b21b6', lineHeight: '1.4' }}>
                💸 Aquí ves el dinero de domicilios que los clientes pagaron a tu cuenta y que te corresponde liquidar a tus repartidores aliados.
              </div>

              {deudasRepartidores.length === 0 ? (
                <div style={st.emptyStateBox}>
                  <div style={{ ...st.emptyIconCircle, backgroundColor: '#dcfce7' }}><Wallet size={24} color="#16a34a" /></div>
                  <div style={{ fontWeight: '800', color: '#15803d', fontSize: '14px' }}>¡Estás al día!</div>
                  <div style={{ color: '#64748b', fontSize: '12px', marginTop: '3px' }}>
                    No tienes saldos pendientes por pagar a repartidores.
                  </div>
                </div>
              ) : (
                deudasRepartidores.map((g) => (
                  <div key={g.repartidor.id} style={st.pedidoCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <div>
                        <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                          {g.repartidor.nombres} {g.repartidor.apellidos}
                        </strong>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {g.pedidos.length} {g.pedidos.length === 1 ? 'pedido acumulado' : 'pedidos acumulados'}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', fontWeight: '800', color: '#7c2d12' }}>TOTAL A PAGAR</div>
                        <div style={{ fontSize: '18px', fontWeight: '900', color: '#ea580c' }}>{fmt(g.totalDeuda)}</div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '10px', padding: '8px', marginBottom: '10px', fontSize: '12px' }}>
                      {g.pedidos.map((p) => (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px', color: '#334155' }}>
                          <span>• {p.cliente?.nombres || 'Vecino'} ({new Date(p.creado_en).toLocaleDateString(cfgMoneda.locale, { day: '2-digit', month: 'short' })})</span>
                          <strong>{fmt(p.costo_domicilio || 0)}</strong>
                        </div>
                      ))}
                    </div>

                    {g.tienePendienteConfirmar ? (
                      <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', fontSize: '12px', fontWeight: '800', textAlign: 'center' }}>
                        ⏳ Esperando que {g.repartidor.nombres} confirme de recibido...
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={marcandoPagoRepId === g.repartidor.id}
                        onClick={() => marcarDeudaComoPagada(g)}
                        style={{ ...st.btnConfirmarPago, backgroundColor: '#7c3aed' }}
                      >
                        <CheckCircle size={16} /> {marcandoPagoRepId === g.repartidor.id ? 'Enviando...' : `Marcar como pagado (${fmt(g.totalDeuda)})`}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* SECCIÓN: PEDIDOS ACTIVOS (VISTA COMPACTA + DETALLE CON CHAT Y MAPA PROPIOS) */}
          {pestana === 'pedidos' && (() => {
            const pedidoSeleccionado = pedidosActivos.find((p) => p.id === pedidoAbiertoId) || null

            return (
              <div key="pedidos" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {pedidosActivos.length === 0 ? (
                  <>
                    <div style={st.emptyStateBox}>
                      <div style={st.emptyIconCircle}>
                        <ShoppingBag size={26} color="#ea580c" />
                      </div>
                      <div style={{ fontWeight: '800', color: '#7c2d12', fontSize: '14px' }}>
                        Sin pedidos pendientes
                      </div>
                      <div style={{ color: '#9a3412', fontSize: '12px', marginTop: '3px' }}>
                        No hay pedidos activos en {tiendaActiva.nombre_tienda}.
                      </div>
                    </div>

                    <TarjetaImpulsoBarrio
                      cantidadActual={pedidosActivos.length}
                      rol="tendero"
                    />
                  </>
                ) : !pedidoSeleccionado ? (
                  /* ============================================================
                     VISTA 1: LISTA COMPACTA DE PEDIDOS (COLORES VIVOS + PASO X/6)
                     ============================================================ */
                  <>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#7c2d12', padding: '0 2px' }}>
                      Toca un pedido para ver su chat, mapa y acciones:
                    </div>

                    {pedidosActivos.map((ped) => {
                      const progreso = obtenerProgresoEnvio(ped)
                      const msgsSinLeer = noLeidosPorPedido[ped.id] || 0
                      const esDigital = !ped.metodo_pago?.startsWith('efectivo_total')
                      const faltaConfirmarPago = esDigital && ped.repartidor_id && !ped.pago_confirmado
                      const postuladoPendiente = ped.repartidor && ped.estado_repartidor_tienda === 'pendiente_tienda'
                      const sinRepartidor = !ped.repartidor_id
                      const totalItems = (ped.items || []).reduce((acc, it) => acc + Number(it.cantidad || 1), 0)

                      const alertasPedido = []
                      if (msgsSinLeer > 0) alertasPedido.push(`💬 ${msgsSinLeer} msg`)
                      if (postuladoPendiente) alertasPedido.push('🛵 Repartidor postulado')
                      else if (sinRepartidor) alertasPedido.push('⚠️ Falta repartidor')
                      if (faltaConfirmarPago) alertasPedido.push('💳 Verificar pago')

                      const tienePendienteUrgente = alertasPedido.length > 0

                      return (
                        <div
                          key={ped.id}
                          onClick={() => abrirDetallePedido(ped.id)}
                          className="anim-card"
                          style={{
                            ...(tienePendienteUrgente ? st.pedidoCompactCardAlert : st.pedidoCompactCard),
                            borderColor: tienePendienteUrgente ? '#f97316' : progreso.borde,
                            backgroundColor: tienePendienteUrgente ? '#fff7ed' : progreso.bgSuave
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <strong style={{ fontSize: '14.5px', color: '#0f172a', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {ped.cliente?.nombres} {ped.cliente?.apellidos}
                              </strong>
                              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                                {totalItems} {totalItems === 1 ? 'prod.' : 'prods.'} •{' '}
                                <strong style={{ color: '#ea580c' }}>{fmt(ped.total_productos)}</strong>
                                {ped.repartidor ? ` • 🛵 ${ped.repartidor.nombres}` : ''}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                              {msgsSinLeer > 0 && (
                                <span style={st.badgeChatCompact}>
                                  <MessageCircle size={11} /> {msgsSinLeer}
                                </span>
                              )}
                              <div style={{ ...st.btnEntrarPedido, backgroundColor: progreso.color, color: '#ffffff' }}>
                                <span>Abrir</span>
                                <ChevronRight size={15} />
                              </div>
                            </div>
                          </div>

                          <div style={{ marginTop: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: '800', marginBottom: '4px' }}>
                              <span style={{ color: progreso.color }}>{progreso.etiqueta}</span>
                              <span style={{ color: '#64748b' }}>Paso {progreso.paso}/{progreso.totalPasos}</span>
                            </div>
                            <div style={st.progressTrack}>
                              <div
                                style={{
                                  ...st.progressFill,
                                  width: `${progreso.porcentaje}%`,
                                  backgroundColor: progreso.color
                                }}
                              />
                            </div>
                          </div>

                          {alertasPedido.length > 0 && (
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '8px' }}>
                              {alertasPedido.map((alerta, idx) => (
                                <span key={idx} style={st.miniAlertPill}>
                                  {alerta}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </>
                ) : (
                  /* ============================================================
                     VISTA 2: PEDIDO ABIERTO (DETALLE + SU PROPIO MAPA + SU PROPIO CHAT)
                     ============================================================ */
                  (() => {
                    const ped = pedidoSeleccionado
                    const progreso = obtenerProgresoEnvio(ped)
                    const tratoCerrado = Boolean(ped.ok_tienda && ped.ok_repartidor && ped.ok_cliente)
                    const minutosEsperando = ped.creado_en
                      ? Math.floor((ahoraTick - new Date(ped.creado_en).getTime()) / 60000)
                      : 0
                    const esEfectivo = ped.metodo_pago?.startsWith('efectivo_total')
                    const esDigital = !esEfectivo
                    const metodoDigitalLabel = ped.metodo_pago === 'daviplata' ? nombreBilletera2 : nombreBilletera1
                    const pagoPendienteConfirmar = esDigital && !ped.pago_confirmado
                    const alertaEsperaRep = !ped.repartidor_id && ped.estado === 'buscando_repartidor' && minutosEsperando >= 3
                    const billeteEfectivo = esEfectivo ? ped.metodo_pago.split(':')[1] : null
                    const incluyeEnvioEnTienda = Boolean(ped.domicilio_pagado_a_tienda)
                    const totalTransferenciaEsperada = Number(ped.total_productos || 0) + (incluyeEnvioEnTienda ? Number(ped.costo_domicilio || 0) : 0)

                    const clienteMapa = ped.cliente || {
                      id: ped.cliente_id,
                      nombres: 'Vecino',
                      direccion_texto: ped.direccion_entrega,
                      latitud: ped.latitud_entrega,
                      longitud: ped.longitud_entrega
                    }

                    return (
                      <>
                        <div style={st.subSectionBar}>
                          <button
                            type="button"
                            onClick={() => setPedidoAbiertoId(null)}
                            style={st.btnVolverPedidos}
                          >
                            <ArrowLeft size={14} /> Todos los pedidos ({pedidosActivos.length})
                          </button>
                          <span style={{ fontSize: '11.5px', fontWeight: '800', color: progreso.color }}>
                            {progreso.etiqueta}
                          </span>
                        </div>

                        <div className="anim-card" style={st.pedidoCard}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '15.5px', color: '#0f172a' }}>{ped.cliente?.nombres} {ped.cliente?.apellidos}</strong>
                              <button
                                type="button"
                                onClick={() => abrirReputacionUsuario(ped.cliente_id, `${ped.cliente?.nombres || ''} ${ped.cliente?.apellidos || ''}`, 'cliente')}
                                style={st.btnMiniReputacion}
                              >
                                ⭐ Reseñas
                              </button>
                            </div>
                            <span style={ped.repartidor_id ? st.tagOk : st.tagPend}>
                              {!ped.repartidor_id ? 'ASIGNAR REPARTIDOR' : ped.estado.replace('_', ' ').toUpperCase()}
                            </span>
                          </div>

                          <div style={{ ...st.progressTrack, marginTop: '8px' }}>
                            <div
                              style={{
                                ...st.progressFill,
                                width: `${progreso.porcentaje}%`,
                                backgroundColor: progreso.color
                              }}
                            />
                          </div>

                          {alertaEsperaRep && (
                            <div style={st.alertaEsperaBox}>
                              <AlertTriangle size={15} color="#b45309" />
                              <span>
                                Lleva <strong>{minutosEsperando} min</strong> buscando repartidor. Asígnalo manualmente abajo para desbloquear el pago al cliente.
                              </span>
                            </div>
                          )}

                          {/* ASIGNACIÓN DE REPARTIDOR */}
                          {ped.repartidor && ped.estado_repartidor_tienda === 'pendiente_tienda' ? (
                            <div style={st.alertaConfirmarRep}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                <BellRing size={18} color="#ea580c" />
                                <div style={{ fontSize: '13px', color: '#7c2d12' }}>
                                  <strong>{ped.repartidor.nombres} {ped.repartidor.apellidos}</strong> (ID {ped.repartidor.cedula}) solicita entregar este pedido.{' '}
                                  <button
                                    type="button"
                                    onClick={() => abrirReputacionUsuario(ped.repartidor.id, `${ped.repartidor.nombres} ${ped.repartidor.apellidos}`, 'repartidor')}
                                    style={st.btnMiniReputacion}
                                  >
                                    ⭐ Reseñas
                                  </button>
                                </div>
                              </div>

                              <div style={{ backgroundColor: '#ffffff', border: '1px solid #fdba74', borderRadius: '8px', padding: '7px 9px', marginBottom: '8px', fontSize: '12px', color: '#7c2d12' }}>
                                <strong>Base mínima inicial:</strong> {fmt(ped.costo_domicilio || cfgMoneda.domiBase)} (Al aprobarlo, negociará el envío con el vecino)
                              </div>

                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button onClick={() => responderRepartidorPedido(ped, true)} style={st.btnApprove}>
                                  <CheckCircle size={15} /> Sí, escoger
                                </button>
                                <button onClick={() => responderRepartidorPedido(ped, false)} style={st.btnReject}>
                                  <XCircle size={15} /> Rechazar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={st.asignarBox}>
                              <div style={{ fontSize: '12px', marginBottom: '6px', color: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                                <div>
                                  <strong>Repartidor:</strong>{' '}
                                  {ped.repartidor ? (
                                    <span style={{ color: '#15803d', fontWeight: '800' }}>
                                      {ped.repartidor.nombres} {ped.repartidor.apellidos}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#c2410c', fontWeight: '800' }}>Escoge repartidor para continuar...</span>
                                  )}
                                </div>
                                {ped.repartidor && (
                                  <button
                                    type="button"
                                    onClick={() => abrirReputacionUsuario(ped.repartidor.id, `${ped.repartidor.nombres} ${ped.repartidor.apellidos}`, 'repartidor')}
                                    style={st.btnMiniReputacion}
                                  >
                                    ⭐ Reseñas
                                  </button>
                                )}
                              </div>

                              {ped.repartidor && ped.ok_tienda && (
                                <div style={{ fontSize: '11px', marginBottom: '6px', padding: '6px 8px', borderRadius: '8px', backgroundColor: tratoCerrado ? '#dcfce7' : '#ffedd5', color: tratoCerrado ? '#14532d' : '#9a3412', fontWeight: '700' }}>
                                  {tratoCerrado
                                    ? `✅ Domicilio acordado: ${fmt(ped.costo_domicilio)}`
                                    : `💬 Negociando domicilio (Oferta actual: ${fmt(ped.costo_domicilio)})`}
                                </div>
                              )}

                              {!ped.repartidor_id && repartidoresAprobados.length > 0 && (
                                <div className="pt-asignar-row" style={{ display: 'flex', gap: '6px' }}>
                                  <select
                                    value={seleccionRep[ped.id] || ''}
                                    onChange={(e) => setSeleccionRep({ ...seleccionRep, [ped.id]: e.target.value })}
                                    style={st.selectRep}
                                  >
                                    <option value="">-- Escoger repartidor ({repartidoresDisponiblesLibres.length} libres) --</option>
                                    {(() => {
                                      const metodoDomiPed = ped.metodo_domicilio || ped.metodo_pago || ''
                                      const ordenados = [...repartidoresAprobados].sort((a, b) => {
                                        const compA = obtenerCompatibilidadRep(a.repartidor, metodoDomiPed).compatible ? 1 : 0
                                        const compB = obtenerCompatibilidadRep(b.repartidor, metodoDomiPed).compatible ? 1 : 0
                                        if (compB !== compA) return compB - compA
                                        return Number(Boolean(b.repartidor?.disponible)) - Number(Boolean(a.repartidor?.disponible))
                                      })

                                      return ordenados.map((s) => {
                                        const estaOcupado = repartidoresOcupadosIds.includes(s.repartidor.id)
                                        const { compatible, tieneB1, tieneB2 } = obtenerCompatibilidadRep(s.repartidor, metodoDomiPed)
                                        const iconoEstado = estaOcupado ? '🟠' : s.repartidor.disponible ? '🟢' : '⚪'
                                        const puntosTxt = `${tieneB1 ? '🟣' : ''}${tieneB2 ? '🔴' : ''}🟢`
                                        return (
                                          <option key={s.repartidor.id} value={s.repartidor.id} disabled={estaOcupado}>
                                            {iconoEstado} {s.repartidor.nombres} {s.repartidor.apellidos} {puntosTxt} {!compatible ? '(Sin digital)' : ''}
                                          </option>
                                        )
                                      })
                                    })()}
                                  </select>
                                  <button onClick={() => asignarRepartidorManual(ped)} style={st.btnAsignar}>
                                    <UserCheck size={14} /> Dar
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* BLOQUE VERIFICACIÓN DE TRANSFERENCIA DIGITAL LOCAL */}
                          {esDigital && ped.repartidor_id && (
                            <div style={pagoPendienteConfirmar ? st.alertaPagoBox : st.pagoOkBox}>
                              {pagoPendienteConfirmar ? (
                                <>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: '800', color: '#92400e' }}>
                                    <CreditCard size={16} color="#d97706" />
                                    <span>
                                      Transferencia {metodoDigitalLabel} esperada: {fmt(totalTransferenciaEsperada)}
                                    </span>
                                  </div>
                                  {incluyeEnvioEnTienda && (
                                    <p style={{ margin: '4px 0', fontSize: '11.5px', color: '#14532d', fontWeight: '800', backgroundColor: '#dcfce7', padding: '5px 8px', borderRadius: '8px' }}>
                                      🛵 Incluye {fmt(ped.costo_domicilio)} del domicilio (se suma en "Debo a repartidores").
                                    </p>
                                  )}
                                  <p style={{ margin: '4px 0 8px', fontSize: '11.5px', color: '#78350f', lineHeight: '1.35' }}>
                                    El vecino ya tiene habilitados tus datos de pago. Cuando veas el comprobante en el chat y el dinero en tu cuenta, confirma aquí:
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => confirmarPagoDigitalPedido(ped)}
                                    style={st.btnConfirmarPago}
                                  >
                                    <ShieldCheck size={16} /> Confirmar pago recibido ({fmt(totalTransferenciaEsperada)})
                                  </button>
                                </>
                              ) : (
                                <div style={{ fontSize: '12px', fontWeight: '800', color: '#15803d' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <ShieldCheck size={15} color="#16a34a" />
                                    <span>
                                      Transferencia {metodoDigitalLabel} verificada ({fmt(totalTransferenciaEsperada)})
                                    </span>
                                  </div>
                                  {incluyeEnvioEnTienda && (
                                    <div style={{ marginTop: '4px', fontSize: '11px', color: '#166534' }}>
                                      💸 {fmt(ped.costo_domicilio)} del domicilio registrado en "Debo a repartidores".
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* TIEMPO ESTIMADO DE PREPARACIÓN RÁPIDO */}
                          <div className="pt-prep-bar" style={st.prepBar}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '800', color: '#7c2d12' }}>
                              <Timer size={14} color="#ea580c" />
                              <span>
                                Preparación: {ped.tiempo_preparacion_min ? `${ped.tiempo_preparacion_min} min` : 'Sin definir'}
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              {OPCIONES_PREP_MIN.map((min) => (
                                <button
                                  key={min}
                                  type="button"
                                  onClick={() => establecerTiempoPreparacion(ped, min)}
                                  style={Number(ped.tiempo_preparacion_min) === min ? st.prepBtnOn : st.prepBtnOff}
                                >
                                  {min}m
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* MAPA EN TIEMPO REAL EXCLUSIVO DE ESTE PEDIDO */}
                          <div style={{ marginTop: '8px' }}>
                            <MapaPedido
                              key={`mapa_${ped.id}`}
                              tienda={tiendaActiva}
                              cliente={clienteMapa}
                              repartidorId={ped.repartidor_id}
                              latCliente={ped.latitud_entrega}
                              lngCliente={ped.longitud_entrega}
                            />
                          </div>

                          {/* LISTA DE PRODUCTOS DEL PEDIDO (RESUMEN DESTACADO EN AMARILLO) */}
                          <div style={st.resumenPedidoAmarillo}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <span style={{ fontSize: '11px', fontWeight: '900', color: '#854d0e', letterSpacing: '0.4px' }}>
                                🧾 RESUMEN DEL PEDIDO
                              </span>
                              <span style={esEfectivo ? st.badgeEfectivo : st.badgeNequi}>
                                {esEfectivo
                                  ? (billeteEfectivo && billeteEfectivo !== 'exacto' && Number(billeteEfectivo) > 0
                                      ? `💵 Paga con ${fmt(billeteEfectivo)}`
                                      : '💵 Efectivo • Exacto')
                                  : `📱 ${metodoDigitalLabel}`}
                              </span>
                            </div>

                            {(ped.items || []).map((it, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#1e293b', marginBottom: '4px', fontSize: '13.5px' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={st.qtyBadgeAmarillo}>{it.cantidad}x</span>
                                  <strong style={{ fontWeight: '700' }}>{it.nombre}</strong>
                                </span>
                                <span style={{ fontWeight: '700', color: '#0f172a' }}>
                                  {fmt(Number(it.precio) * Number(it.cantidad))}
                                </span>
                              </div>
                            ))}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '900', marginTop: '7px', borderTop: '1.5px dashed #eab308', paddingTop: '7px', color: '#854d0e' }}>
                              <span style={{ fontSize: '12.5px' }}>Total tienda:</span>
                              <span style={{ fontSize: '16px', color: '#0f172a' }}>{fmt(ped.total_productos)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              empujarHistorial('cancelar_pedido')
                              setPedidoACancelar(ped)
                            }}
                            style={st.btnCancelarPedidoMini}
                          >
                            <XCircle size={14} /> Cancelar pedido
                          </button>
                        </div>

                        {/* CHAT EXCLUSIVO DE ESTE PEDIDO */}
                        <ChatPedido
                          key={`chat_${ped.id}`}
                          pedidoId={ped.id}
                          perfil={perfil}
                          modoFlotante={true}
                        />
                      </>
                    )
                  })()
                )}
              </div>
            )
          })()}

          {/* SECCIÓN: CONSULTAS PRE-COMPRA */}
          {pestana === 'consultas' && (
            <div key="consultas" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {!chatActivoObj ? (
                <>
                  <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', padding: '10px 12px', borderRadius: '14px', fontSize: '12px', color: '#7c2d12', lineHeight: '1.4' }}>
                    💬 Aquí llegan las consultas de los vecinos. Puedes responder, crearles pedidos, <strong>silenciar</strong> notificaciones, <strong>bloquear</strong> usuarios o <strong>eliminar</strong> chats.
                  </div>

                  {conversacionesPrecompra.length === 0 ? (
                    <div style={st.emptyStateBox}>
                      <div style={st.emptyIconCircle}>
                        <MessageCircle size={24} color="#ea580c" />
                      </div>
                      <div style={{ fontWeight: '800', color: '#7c2d12', fontSize: '14px' }}>
                        Bandeja de consultas vacía
                      </div>
                      <div style={{ color: '#9a3412', fontSize: '12px', marginTop: '3px' }}>
                        Aún no tienes consultas previas de clientes en {tiendaActiva.nombre_tienda}.
                      </div>
                    </div>
                  ) : (
                    conversacionesPrecompra.map((conv) => {
                      const rest = clientesRestringidos.find((r) => r.cliente_id === conv.cliente.id)
                      const estaBloqueado = Boolean(rest?.bloqueado)
                      const estaSilenciado = Boolean(rest?.silenciado)
                      const sinResponder = !estaBloqueado && !estaSilenciado && conv.ultimo?.emisor_rol === 'cliente'

                      return (
                        <div
                          key={conv.cliente.id}
                          onClick={() => {
                            setClientePrecompraSel(conv.cliente)
                            setTimeout(() => finChatPreRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
                          }}
                          style={
                            estaBloqueado
                              ? st.convCardBlocked
                              : sinResponder
                                ? st.convCardUnread
                                : st.convCard
                          }
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '14px', color: '#0f172a' }}>
                                👤 {conv.cliente.nombres} {conv.cliente.apellidos}
                              </strong>
                              {sinResponder && <span style={st.badgeNotifItem}>Nuevo</span>}
                              {estaBloqueado && <span style={st.badgeBlocked}>🚫 Bloqueado</span>}
                              {!estaBloqueado && estaSilenciado && <span style={st.badgeMuted}>🔕 Silenciado</span>}
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {conv.ultimo?.emisor_rol === 'tendero' ? 'Tú: ' : ''}
                              {conv.ultimo?.texto || '📷 Imagen'}
                            </p>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={(e) => alternarSilenciarCliente(conv.cliente, e)}
                              title={estaSilenciado ? 'Activar notificaciones' : 'Silenciar mensajes de este vecino'}
                              style={estaSilenciado ? st.btnMiniChatMuted : st.btnMiniChatAction}
                            >
                              {estaSilenciado ? <BellOff size={13} /> : <Bell size={13} />}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => alternarBloquearCliente(conv.cliente, e)}
                              title={estaBloqueado ? 'Desbloquear cliente' : 'Bloquear cliente para que no escriba más'}
                              style={estaBloqueado ? st.btnMiniChatBlockedActive : st.btnMiniChatAction}
                            >
                              <Ban size={13} />
                            </button>

                            <button
                              type="button"
                              disabled={eliminandoChatClienteId === conv.cliente.id}
                              onClick={(e) => eliminarChatConCliente(conv.cliente, e)}
                              title="Eliminar esta conversación"
                              style={st.btnMiniChatDelete}
                            >
                              <Trash2 size={13} />
                            </button>

                            <ChevronRight size={17} color="#ea580c" />
                          </div>
                        </div>
                      )
                    })
                  )}

                  {clientesSoloBloqueadosSinMensajes.length > 0 && (
                    <div style={st.blockedListBox}>
                      <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#991b1b', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Ban size={13} /> Clientes bloqueados ({clientesSoloBloqueadosSinMensajes.length})
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {clientesSoloBloqueadosSinMensajes.map((item) => {
                          const cli = item.cliente || { id: item.cliente_id, nombres: 'Vecino', apellidos: '' }
                          return (
                            <div key={item.id} style={st.blockedRowItem}>
                              <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#1e293b' }}>
                                👤 {cli.nombres} {cli.apellidos}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => alternarBloquearCliente(cli, e)}
                                style={st.btnUnblockMini}
                              >
                                Desbloquear
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div style={st.chatPreContainer}>
                  <div style={st.chatPreHeader}>
                    <button
                      type="button"
                      onClick={() => setClientePrecompraSel(null)}
                      style={st.btnVolverPedidos}
                    >
                      <ArrowLeft size={13} /> Chats
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ fontSize: '13.5px', color: '#0f172a', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {chatActivoObj.cliente.nombres} {chatActivoObj.cliente.apellidos}
                      </strong>
                      <span style={{ fontSize: '10.5px', color: restriccionChatActivo?.bloqueado ? '#dc2626' : '#64748b', fontWeight: restriccionChatActivo?.bloqueado ? '800' : '500' }}>
                        {restriccionChatActivo?.bloqueado
                          ? '🚫 Cliente bloqueado'
                          : restriccionChatActivo?.silenciado
                            ? '🔕 Notificaciones silenciadas'
                            : 'Consulta previa a compra'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (bloqueadoPorLimitePlan) {
                          empujarHistorial('modal_plan')
                          setModalPlanAbierto(true)
                          return
                        }
                        empujarHistorial('crear_desde_chat')
                        setModalCrearDesdeChat(true)
                      }}
                      style={st.btnCrearPedidoChat}
                    >
                      <Plus size={13} /> Crear producto / pedido
                    </button>
                  </div>

                  <div style={st.chatModerationBar}>
                    <button
                      type="button"
                      onClick={(e) => alternarSilenciarCliente(chatActivoObj.cliente, e)}
                      style={restriccionChatActivo?.silenciado ? st.btnModMutedOn : st.btnModNeutral}
                    >
                      {restriccionChatActivo?.silenciado ? <BellOff size={12} /> : <Bell size={12} />}
                      <span>{restriccionChatActivo?.silenciado ? 'Silenciado' : 'Silenciar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => alternarBloquearCliente(chatActivoObj.cliente, e)}
                      style={restriccionChatActivo?.bloqueado ? st.btnModBlockedOn : st.btnModWarn}
                    >
                      <Ban size={12} />
                      <span>{restriccionChatActivo?.bloqueado ? 'Desbloquear' : 'Bloquear cliente'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={eliminandoChatClienteId === chatActivoObj.cliente.id}
                      onClick={(e) => eliminarChatConCliente(chatActivoObj.cliente, e)}
                      style={st.btnModDelete}
                    >
                      <Trash2 size={12} />
                      <span>Eliminar chat</span>
                    </button>
                  </div>

                  <div style={st.chatPreMessages}>
                    {chatActivoObj.mensajes.map((m) => {
                      const esMio = m.emisor_rol === 'tendero'
                      return (
                        <div key={m.id} style={esMio ? st.msgBubbleMine : st.msgBubbleOther}>
                          {m.imagen_url && (
                            <img
                              src={m.imagen_url}
                              alt="Adjunto"
                              style={{ width: '100%', maxHeight: '170px', objectFit: 'cover', borderRadius: '10px', marginBottom: '5px' }}
                            />
                          )}
                          {m.texto && <div style={{ fontSize: '13px', lineHeight: '1.35' }}>{m.texto}</div>}
                          {m.propuesta_pedido && (
                            <div style={st.propuestaCardMini}>
                              <div style={{ fontWeight: '800', color: '#15803d', fontSize: '12px' }}>
                                🧾 Orden enviada al vecino
                              </div>
                              <div style={{ fontSize: '12px', color: '#0f172a', marginTop: '2px' }}>
                                {m.propuesta_pedido.cantidad}x <strong>{m.propuesta_pedido.nombre}</strong> — {fmt(Number(m.propuesta_pedido.precio) * Number(m.propuesta_pedido.cantidad))}
                              </div>
                            </div>
                          )}
                          <div style={{ fontSize: '9.5px', opacity: 0.7, marginTop: '3px', textAlign: 'right' }}>
                            {new Date(m.creado_en).toLocaleTimeString(cfgMoneda.locale, { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      )
                    })}
                    <div ref={finChatPreRef} />
                  </div>

                  {restriccionChatActivo?.bloqueado ? (
                    <div style={st.blockedFooterNotice}>
                      <span>🚫 Bloqueaste a este cliente. No puede enviarte mensajes.</span>
                      <button
                        type="button"
                        onClick={(e) => alternarBloquearCliente(chatActivoObj.cliente, e)}
                        style={st.btnUnblockMini}
                      >
                        Desbloquear
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={enviarMensajePrecompra} style={st.chatPreForm}>
                      <label style={st.btnAttachChat} title="Enviar foto del producto">
                        <Camera size={16} color="#ea580c" />
                        <input type="file" accept="image/*" onChange={subirFotoChatPrecompra} disabled={subiendoFotoPrecompra} style={{ display: 'none' }} />
                      </label>
                      <input
                        type="text"
                        placeholder="Responde al vecino..."
                        value={textoPrecompra}
                        onChange={(e) => setTextoPrecompra(e.target.value)}
                        style={{ ...st.input, flex: 1, padding: '9px 11px' }}
                      />
                      <button type="submit" disabled={enviandoPrecompra || !textoPrecompra.trim()} style={st.btnSendChat}>
                        <Send size={15} />
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SECCIÓN: REPORTE DE VENTAS + CUADRE DE CAJA */}
          {pestana === 'ventas' && (
            <div key="ventas" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={st.kpiBanner}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.5px', color: '#ffedd5', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <TrendingUp size={14} /> INGRESOS NETOS ({cfgMoneda.moneda})
                  </span>
                  <button onClick={exportarVentasCSV} style={st.btnExportCsv} title="Descargar en Excel/CSV">
                    <Download size={13} /> Excel
                  </button>
                </div>

                <div style={{ fontSize: '28px', fontWeight: '900', color: '#ffffff', lineHeight: '1.1' }}>
                  {fmt(totalIngresosTienda)}
                </div>
                <div style={{ fontSize: '12px', color: '#ffedd5', marginTop: '3px', fontWeight: '600' }}>
                  {ventasFiltradas.length} {ventasFiltradas.length === 1 ? 'venta entregada' : 'ventas entregadas'}
                </div>

                <div style={st.kpiGrid}>
                  <div style={st.kpiMiniBox}>
                    <span style={st.kpiMiniLabel}>Ticket promedio</span>
                    <strong style={st.kpiMiniVal}>{fmt(ticketPromedio)}</strong>
                  </div>
                  <div style={st.kpiMiniBox}>
                    <span style={st.kpiMiniLabel}>Producto estrella</span>
                    <strong style={{ ...st.kpiMiniVal, fontSize: '12px' }}>
                      {resumenPorProducto[0] ? `${resumenPorProducto[0].nombre} (${resumenPorProducto[0].cantidadTotal})` : '—'}
                    </strong>
                  </div>
                </div>
              </div>

              <div style={st.cajaBox}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: '900', color: '#7c2d12', marginBottom: '6px' }}>
                  <Wallet size={13} color="#ea580c" /> CUADRE DE CAJA POR MÉTODO
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div style={st.cajaCard}>
                    <span style={{ fontSize: '11px', color: '#15803d', fontWeight: '800' }}>💵 Efectivo</span>
                    <strong style={{ fontSize: '14px', color: '#0f172a' }}>{fmt(totalCajaEfectivo)}</strong>
                  </div>
                  <div style={st.cajaCard}>
                    <span style={{ fontSize: '11px', color: '#c2410c', fontWeight: '800' }}>📱 {nombreBilletera1} / {nombreBilletera2}</span>
                    <strong style={{ fontSize: '14px', color: '#0f172a' }}>{fmt(totalCajaDigital)}</strong>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                {[
                  { id: 'hoy', label: 'Hoy' },
                  { id: 'semana', label: '7 días' },
                  { id: 'mes', label: 'Este mes' },
                  { id: 'todo', label: 'Todo' }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFiltroPeriodoVentas(f.id)}
                    style={filtroPeriodoVentas === f.id ? st.catChipActive : st.catChip}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="pt-search-row" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <div style={st.searchWrapper}>
                  <Search size={14} color="#ea580c" />
                  <input
                    type="text"
                    placeholder="Buscar vecino o producto..."
                    value={busquedaVentas}
                    onChange={(e) => setBusquedaVentas(e.target.value)}
                    style={st.searchInput}
                  />
                </div>
                <div className="pt-view-toggle" style={st.viewToggle}>
                  <button onClick={() => setVistaReporteVentas('pedidos')} style={vistaReporteVentas === 'pedidos' ? st.subTabBtnOn : st.subTabBtnOff}>
                    Pedidos
                  </button>
                  <button onClick={() => setVistaReporteVentas('productos')} style={vistaReporteVentas === 'productos' ? st.subTabBtnOn : st.subTabBtnOff}>
                    Productos
                  </button>
                </div>
              </div>

              {ventasFiltradas.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#78716c', padding: '26px 14px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1px dashed #fed7aa' }}>
                  Aún no hay ventas entregadas en este período.
                </p>
              ) : vistaReporteVentas === 'productos' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
                    Total de unidades vendidas: {resumenPorProducto.reduce((a, b) => a + b.cantidadTotal, 0)} uds
                  </div>
                  {resumenPorProducto.map((prod, idx) => (
                    <div key={prod.nombre} style={st.rankProdCard}>
                      <div style={st.rankNumber}>#{idx + 1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{prod.nombre}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          <strong>{prod.cantidadTotal}</strong> {prod.cantidadTotal === 1 ? 'unidad' : 'unidades'} • {prod.pedidosEnQueSale} {prod.pedidosEnQueSale === 1 ? 'pedido' : 'pedidos'}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '15px', fontWeight: '900', color: '#ea580c' }}>
                          {fmt(prod.dineroTotal)}
                        </div>
                        <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '700' }}>
                          {totalIngresosTienda > 0 ? Math.round((prod.dineroTotal / totalIngresosTienda) * 100) : 0}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {ventasFiltradas.map((v) => {
                    const fechaObj = new Date(v.creado_en)
                    const fechaTexto = fechaObj.toLocaleDateString(cfgMoneda.locale, { day: '2-digit', month: 'short', year: 'numeric' })
                    const horaTexto = fechaObj.toLocaleTimeString(cfgMoneda.locale, { hour: '2-digit', minute: '2-digit' })
                    const totalPagadoCliente = Number(v.total_productos || 0) + Number(v.costo_domicilio || 0)
                    const resenaPedido = todasResenas.find((r) => r.pedido_id === v.id)
                    const esEfectivoVenta = v.metodo_pago?.startsWith('efectivo_total')

                    return (
                      <div key={v.id} style={st.ventaDetailCard}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #fed7aa', paddingBottom: '7px', marginBottom: '7px' }}>
                          <span style={{ fontSize: '11px', fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Calendar size={12} color="#ea580c" /> {fechaTexto} • {horaTexto}
                          </span>
                          <span style={esEfectivoVenta ? st.badgeEfectivo : st.badgeNequi}>
                            {esEfectivoVenta ? '💵 Efectivo' : v.metodo_pago === 'daviplata' ? labelBilletera2 : labelBilletera1}
                          </span>
                        </div>

                        <div style={{ fontSize: '13px', color: '#0f172a', marginBottom: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span><strong>Cliente:</strong> {v.cliente?.nombres} {v.cliente?.apellidos}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <button
                                type="button"
                                onClick={() => abrirHistorialChatsTienda(v)}
                                style={st.btnMiniChatHist}
                              >
                                <History size={11} /> Ver chat y foto
                              </button>
                              {resenaPedido?.estrellas_cliente ? (
                                <span style={st.tagOk}>{'⭐'.repeat(resenaPedido.estrellas_cliente)}</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => iniciarCalificacionObligatoria(v)}
                                  style={st.btnMiniCalificar}
                                >
                                  ⭐ Calificar
                                </button>
                              )}
                            </div>
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            📍 {v.direccion_entrega}
                            {v.repartidor && ` • 🛵 ${v.repartidor.nombres}`}
                          </div>
                        </div>

                        <div style={{ backgroundColor: '#fffaf5', borderRadius: '10px', padding: '8px 10px', border: '1px solid #ffedd5', fontSize: '12px' }}>
                          {(v.items || []).map((it, idx) => (
                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', marginBottom: '3px' }}>
                              <span><strong>{it.cantidad}x</strong> {it.nombre}</span>
                              <span style={{ fontWeight: '700', color: '#0f172a' }}>
                                {fmt(Number(it.precio) * Number(it.cantidad))}
                              </span>
                            </div>
                          ))}

                          <div style={{ borderTop: '1px dashed #fdba74', marginTop: '6px', paddingTop: '6px', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#ea580c', fontWeight: '800' }}>
                            <span>Recibido tienda (Total cliente: {fmt(totalPagadoCliente)}):</span>
                            <span>{fmt(v.total_productos)}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {totalDomiciliosGenerados > 0 && (
                <div style={{ fontSize: '11px', color: '#7c2d12', textAlign: 'center', backgroundColor: '#fff7ed', padding: '8px', borderRadius: '10px', border: '1px solid #fed7aa' }}>
                  Domicilios generados para repartidores: <strong>{fmt(totalDomiciliosGenerados)}</strong>
                </div>
              )}
            </div>
          )}

          {/* SECCIÓN: CATÁLOGO + CONTROL RÁPIDO DE STOCK */}
          {pestana === 'productos' && (
            <div key="productos" className="anim-card">
              {!mostrarFormCrear ? (
                <button
                  onClick={() => {
                    empujarHistorial('crear_producto')
                    setMostrarFormCrear(true)
                  }}
                  style={st.btnNuevoProd}
                >
                  <Plus size={18} /> Agregar producto ({cfgMoneda.moneda})
                </button>
              ) : (
                <form onSubmit={agregarProducto} className="anim-card" style={st.formBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>Nuevo producto</h4>
                    <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}>
                      <X size={15} />
                    </button>
                  </div>

                  <input
                    type="text"
                    placeholder="Nombre (Ej: Cubeta huevos AA, Pan)"
                    value={nombreProd}
                    onChange={(e) => setNombreProd(e.target.value)}
                    required
                    style={st.input}
                  />

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="number"
                      step={pasoMinimoMoneda}
                      min={pasoMinimoMoneda}
                      placeholder={`Precio (${cfgMoneda.simbolo})`}
                      value={precioProd}
                      onChange={(e) => setPrecioProd(e.target.value)}
                      required
                      style={{ ...st.input, flex: 1 }}
                    />
                    <select
                      value={categoriaProd}
                      onChange={(e) => setCategoriaProd(e.target.value)}
                      style={{ ...st.input, flex: 1.2, fontWeight: '600' }}
                    >
                      {CATEGORIAS_TIENDA.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div style={st.photoActionsRow}>
                    <label style={st.btnCameraPick}>
                      <Camera size={16} color="#ffffff" />
                      <span>Tomar foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => manejarSeleccionFotoCrear(e, 'camara')}
                        style={{ display: 'none' }}
                      />
                    </label>

                    <label style={st.btnGalleryPick}>
                      <ImageIcon size={16} color="#ea580c" />
                      <span>Galería</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => manejarSeleccionFotoCrear(e, 'galeria')}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>

                  {fotoProd && (
                    <div style={{ fontSize: '11px', color: '#7c2d12', fontWeight: '700' }}>
                      {origenFotoCrear === 'camara' ? '📸 Foto tomada con cámara' : '🖼️ Imagen de galería'}: {fotoProd.name || 'foto_producto.jpg'}
                    </div>
                  )}

                  {previewCrear && <img src={previewCrear} alt="Vista previa" style={st.previewImg} />}

                  <button type="submit" disabled={subiendo} style={st.btnPrimary}>
                    <Plus size={16} /> {subiendo ? 'Publicando...' : 'Publicar Producto'}
                  </button>
                </form>
              )}

              <div className="pt-search-row" style={{ display: 'flex', gap: '8px', marginTop: '14px', alignItems: 'center' }}>
                <div style={st.searchWrapper}>
                  <Search size={15} color="#ea580c" />
                  <input
                    type="text"
                    placeholder="Buscar producto..."
                    value={busquedaProd}
                    onChange={(e) => setBusquedaProd(e.target.value)}
                    style={st.searchInput}
                  />
                </div>
                <div className="pt-view-toggle" style={st.viewToggle}>
                  <button type="button" onClick={() => setVistaCuadricula(true)} style={vistaCuadricula ? st.viewBtnActive : st.viewBtn} title="Vista en cuadrícula">
                    <LayoutGrid size={15} />
                  </button>
                  <button type="button" onClick={() => setVistaCuadricula(false)} style={!vistaCuadricula ? st.viewBtnActive : st.viewBtn} title="Vista en lista">
                    <List size={15} />
                  </button>
                </div>
              </div>

              <div style={st.catScroll}>
                {categoriasDisponibles.map((cat) => {
                  const activo = categoriaFiltro === cat
                  const conteo = cat === 'Todas' ? productos.length : productos.filter((p) => (p.categoria || 'General') === cat).length
                  return (
                    <button key={cat} type="button" onClick={() => setCategoriaFiltro(cat)} style={activo ? st.catChipActive : st.catChip}>
                      {cat} ({conteo})
                    </button>
                  )
                })}
              </div>

              {productosFiltrados.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#78716c', padding: '24px 12px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px', marginTop: '12px' }}>
                  No hay productos en esta categoría.
                </p>
              ) : vistaCuadricula ? (
                <div style={st.gridContainer}>
                  {productosFiltrados.map((p) => {
                    const estaDisp = p.disponible !== false
                    return (
                      <div key={p.id} className="anim-card" style={estaDisp ? st.gridCard : st.gridCardAgotado}>
                        <div style={st.gridImgWrapper}>
                          {p.foto_url ? <img src={p.foto_url} alt={p.nombre} style={st.gridImg} /> : <div style={st.gridPlaceholder}><Package size={26} color="#fdba74" /></div>}
                          <span style={st.gridCatBadge}>{p.categoria || 'General'}</span>
                          <button
                            type="button"
                            onClick={() => toggleDisponibilidadProducto(p)}
                            style={estaDisp ? st.stockBadgeOn : st.stockBadgeOff}
                            title={estaDisp ? 'Marcar como agotado' : 'Marcar como disponible'}
                          >
                            {estaDisp ? <Eye size={11} /> : <EyeOff size={11} />}
                            {estaDisp ? 'Stock' : 'Agotado'}
                          </button>
                        </div>

                        <div style={{ padding: '8px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div>
                            <div style={st.gridTitle}>{p.nombre}</div>
                            <div style={st.gridPrice}>{fmt(p.precio)}</div>
                          </div>

                          <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                            <button onClick={() => abrirEdicion(p)} style={st.btnEditGrid}>
                              <Edit3 size={13} /> Editar
                            </button>
                            <button onClick={() => eliminarProducto(p.id)} style={st.btnDelGrid} title="Eliminar">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {productosFiltrados.map((p) => {
                    const estaDisp = p.disponible !== false
                    return (
                      <div key={p.id} className="anim-card" style={estaDisp ? st.itemCard : st.itemCardAgotado}>
                        {p.foto_url ? (
                          <img src={p.foto_url} alt={p.nombre} style={st.prodImg} />
                        ) : (
                          <div style={{ ...st.prodImg, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed' }}>
                            <Package size={20} color="#fdba74" />
                          </div>
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={st.miniCatTag}>{p.categoria || 'General'}</span>
                            <span style={estaDisp ? st.miniStockOn : st.miniStockOff}>
                              {estaDisp ? 'Disponible' : 'Agotado'}
                            </span>
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {p.nombre}
                          </div>
                          <div style={{ color: '#ea580c', fontWeight: '800', fontSize: '14px' }}>{fmt(p.precio)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDisponibilidadProducto(p)}
                          style={estaDisp ? st.btnIconStockOn : st.btnIconStockOff}
                          title={estaDisp ? 'Marcar agotado' : 'Marcar disponible'}
                        >
                          {estaDisp ? <Eye size={15} /> : <EyeOff size={15} />}
                        </button>
                        <button onClick={() => abrirEdicion(p)} style={st.btnIconEdit} title="Editar"><Edit3 size={16} /></button>
                        <button onClick={() => eliminarProducto(p.id)} style={st.btnIconDanger} title="Eliminar"><Trash2 size={16} /></button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* MODAL DE EDICIÓN DE PRODUCTO */}
          {editandoProd && (
            <div style={st.modalOverlay}>
              <form onSubmit={guardarEdicionProducto} className="anim-card" style={st.modalBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Editar producto</h3>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCerrarMini}>
                    <X size={16} />
                  </button>
                </div>

                <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                  {editPreview ? (
                    <img src={editPreview} alt="Producto" style={st.editImgPreview} />
                  ) : (
                    <div style={{ ...st.editImgPreview, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed', margin: '0 auto' }}>
                      <Package size={32} color="#fdba74" />
                    </div>
                  )}

                  <div style={{ ...st.photoActionsRow, marginTop: '8px' }}>
                    <label style={st.btnCameraPick}>
                      <Camera size={15} color="#ffffff" />
                      <span>Tomar foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => manejarSeleccionFotoEditar(e, 'camara')}
                        style={{ display: 'none' }}
                      />
                    </label>

                    <label style={st.btnGalleryPick}>
                      <ImageIcon size={15} color="#ea580c" />
                      <span>Galería</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => manejarSeleccionFotoEditar(e, 'galeria')}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>

                  {editFotoFile && (
                    <div style={{ fontSize: '11px', color: '#15803d', fontWeight: '700', marginTop: '4px' }}>
                      {origenFotoEditar === 'camara' ? '📸 Nueva foto con cámara lista' : '🖼️ Nueva imagen de galería lista'}
                    </div>
                  )}
                </div>

                <label style={st.fieldLabel}>Nombre del producto</label>
                <input type="text" value={editNombre} onChange={(e) => setEditNombre(e.target.value)} required style={st.input} />

                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <label style={st.fieldLabel}>Precio ({cfgMoneda.simbolo})</label>
                    <input
                      type="number"
                      step={pasoMinimoMoneda}
                      min={pasoMinimoMoneda}
                      value={editPrecio}
                      onChange={(e) => setEditPrecio(e.target.value)}
                      required
                      style={st.input}
                    />
                  </div>
                  <div style={{ flex: 1.2 }}>
                    <label style={st.fieldLabel}>Categoría</label>
                    <select value={editCategoria} onChange={(e) => setEditCategoria(e.target.value)} style={{ ...st.input, fontWeight: '600' }}>
                      {CATEGORIAS_TIENDA.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <button type="button" onClick={regresarConFlecha} style={st.btnCancelarModal}>Cancelar</button>
                  <button type="submit" disabled={guardandoEdicion} style={{ ...st.btnPrimary, flex: 1 }}>
                    <Save size={15} /> {guardandoEdicion ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SECCIÓN: REPARTIDORES DE CONFIANZA */}
          {pestana === 'repartidores' && (
            <div key="repartidores" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
                <strong style={{ color: '#16a34a' }}>{repartidoresDisponiblesLibres.length}</strong> libres de <strong>{repartidoresAprobados.length}</strong> verificados (máx. 1 domicilio activo por repartidor).
              </p>
              {solicitudes.length === 0 && (
                <p style={{ textAlign: 'center', color: '#78716c', padding: '20px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px' }}>
                  Aún no hay repartidores inscritos en esta tienda.
                </p>
              )}
              {solicitudes.map((sol) => {
                const estaOcupado = repartidoresOcupadosIds.includes(sol.repartidor.id)
                const esPendiente = sol.estado === 'pendiente'
                return (
                  <div key={sol.id} style={esPendiente ? st.repCardPendiente : st.repCard}>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      {sol.repartidor.foto_fachada_url ? (
                        <img src={sol.repartidor.foto_fachada_url} alt="Casa" style={st.casaImg} />
                      ) : (
                        <div style={{ ...st.casaImg, backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: '#ea580c' }}>
                          {sol.repartidor.nombres?.charAt(0)}
                        </div>
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                          <strong style={{ fontSize: '14px', color: '#0f172a' }}>{sol.repartidor.nombres} {sol.repartidor.apellidos}</strong>
                          <span style={estaOcupado ? st.pillBusy : sol.repartidor.disponible ? st.pillOnline : st.pillOffline}>
                            {estaOcupado ? '🟠 Ocupado' : sol.repartidor.disponible ? '🟢 Libre' : '⚪ Offline'}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>ID: {sol.repartidor.cedula}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{sol.repartidor.direccion_texto}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                          <span style={sol.estado === 'aprobado' ? st.tagOk : st.tagPend}>
                            {esPendiente ? '🔔 SOLICITUD NUEVA' : sol.estado.toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() => abrirReputacionUsuario(sol.repartidor.id, `${sol.repartidor.nombres} ${sol.repartidor.apellidos}`, 'repartidor')}
                            style={st.btnMiniReputacion}
                          >
                            ⭐ Reseñas
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                      {sol.estado !== 'aprobado' && (
                        <button onClick={() => gestionarRepartidor(sol.id, 'aprobado', false)} style={st.btnApprove}>
                          <CheckCircle size={15} /> Verificar
                        </button>
                      )}
                      {sol.estado === 'aprobado' && (
                        <button
                          onClick={() => gestionarRepartidor(sol.id, 'aprobado', !sol.permite_fiado)}
                          style={sol.permite_fiado ? st.btnFiadoOn : st.btnFiadoOff}
                        >
                          {sol.permite_fiado ? '✓ Cuenta corriente' : 'Permitir sin base'}
                        </button>
                      )}
                      <button onClick={() => gestionarRepartidor(sol.id, 'rechazado')} style={st.btnReject}>
                        <XCircle size={15} /> Bloquear
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* SECCIÓN: RESEÑAS 360° */}
          {pestana === 'resenas' && (
            <div key="resenas" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ backgroundColor: '#fff7ed', border: '1.5px solid #fed7aa', padding: '14px', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#9a3412' }}>CALIFICACIÓN PROMEDIO</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>
                    {promedioEstrellas ? `⭐ ${promedioEstrellas} / 5.0` : 'Sin calificaciones aún'}
                  </div>
                </div>
                <span style={st.badge}>{resenasConEstrellasTienda.length} reseñas</span>
              </div>

              {resenasConEstrellasTienda.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#78716c', padding: '24px 12px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px' }}>
                  Aún no hay reseñas de clientes para esta tienda.
                </p>
              ) : (
                resenasConEstrellasTienda.map((r) => (
                  <div key={r.id} style={{ padding: '12px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', borderRadius: '14px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#0f172a' }}>{r.cliente?.nombres} {r.cliente?.apellidos}</strong>
                      <span>{'⭐'.repeat(Number(r.estrellas_tienda || 0))}</span>
                    </div>
                    {r.comentario && <p style={{ margin: '5px 0 0', color: '#475569' }}>"{r.comentario}"</p>}
                    {r.comentario_tienda_rep && (
                      <p style={{ margin: '5px 0 0', fontSize: '12px', color: '#0369a1' }}>
                        🛵 Repartidor ({r.repartidor?.nombres || 'Domiciliario'}): "{r.comentario_tienda_rep}"
                      </p>
                    )}
                    {r.repartidor && (
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                        🛵 Repartidor: {r.repartidor.nombres} ({r.estrellas_repartidor ? `${r.estrellas_repartidor}⭐` : 'sin calificar'})
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* SECCIÓN: AJUSTES (PERFIL / MÉTODOS DE PAGO / HORARIO) */}
          {pestana === 'ajustes' && (
            <div key="ajustes" className="anim-card">
              <div style={st.ajustesSubTabs}>
                <button
                  type="button"
                  onClick={() => setSubTabAjustes('perfil')}
                  style={subTabAjustes === 'perfil' ? st.ajustesSubTabOn : st.ajustesSubTabOff}
                >
                  <Store size={14} /> Perfil
                </button>
                <button
                  type="button"
                  onClick={() => setSubTabAjustes('pagos')}
                  style={subTabAjustes === 'pagos' ? st.ajustesSubTabOn : st.ajustesSubTabOff}
                >
                  <CreditCard size={14} /> Métodos de pago
                </button>
                <button
                  type="button"
                  onClick={() => setSubTabAjustes('horario')}
                  style={subTabAjustes === 'horario' ? st.ajustesSubTabOn : st.ajustesSubTabOff}
                >
                  <Clock size={14} /> Horario
                </button>
              </div>

              <form onSubmit={guardarDatosTiendaActiva} style={st.formBox}>
                {subTabAjustes === 'perfil' && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={st.fieldLabel}>Nombre de la tienda:</label>
                      <span style={st.badge}>{cfgMoneda.bandera} {cfgMoneda.pais} ({cfgMoneda.moneda})</span>
                    </div>
                    <input
                      type="text"
                      value={editNombreTienda}
                      onChange={(e) => setEditNombreTienda(e.target.value)}
                      required
                      style={st.input}
                    />

                    <div style={{ marginTop: '4px' }}>
                      <label style={st.fieldLabel}>Categoría de tu negocio:</label>
                     <select
                        value={editCategoriaTienda}
                        onChange={(e) => setEditCategoriaTienda(e.target.value)}
                        style={{ ...st.input, fontWeight: '700' }}
                      >
                        {CATEGORIAS_NEGOCIO.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.label}</option>
                        ))}
                      </select>
                      {editCategoriaTienda === 'Otro' && (
                        <input
                          type="text"
                          placeholder="Escribe tu categoría (Ej: Papelería, Ferretería, Floristería...)"
                          value={editCategoriaOtro}
                          onChange={(e) => setEditCategoriaOtro(e.target.value)}
                          required
                          style={{ ...st.input, marginTop: '6px' }}
                        />
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                      <label style={{ ...st.fieldLabel, marginBottom: 0 }}>Dirección de la tienda:</label>
                      {bloqueoDir.bloqueado && (
                        <span style={{ fontSize: '10px', fontWeight: '800', color: '#b45309', backgroundColor: '#fef3c7', padding: '2px 7px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Lock size={10} /> Disponible el {bloqueoDir.fechaDisponible}
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      value={editDirTienda}
                      onChange={(e) => setEditDirTienda(e.target.value)}
                      disabled={bloqueoDir.bloqueado}
                      required
                      style={{
                        ...st.input,
                        backgroundColor: bloqueoDir.bloqueado ? '#f1f5f9' : '#ffffff',
                        color: bloqueoDir.bloqueado ? '#64748b' : '#0f172a'
                      }}
                    />

                    <button
                      type="button"
                      disabled={bloqueoDir.bloqueado}
                      onClick={() => {
                        if (coordsGps?.lat && coordsGps?.lon) {
                          setEditGpsTienda({ lat: coordsGps.lat, lon: coordsGps.lon })
                        } else {
                          navigator.geolocation?.getCurrentPosition((pos) =>
                            setEditGpsTienda({ lat: pos.coords.latitude, lon: pos.coords.longitude })
                          )
                        }
                      }}
                      style={bloqueoDir.bloqueado ? { ...st.btnGpsMini, opacity: 0.65, cursor: 'not-allowed' } : st.btnGpsOkMini}
                    >
                      <MapPin size={15} />{' '}
                      {bloqueoDir.bloqueado
                        ? `Ubicación bloqueada (${bloqueoDir.diasRestantes} días restantes)`
                        : `Actualizar GPS tienda (${editGpsTienda.lat?.toFixed(4)}, ${editGpsTienda.lon?.toFixed(4)})`}
                    </button>

                    <label style={st.uploadLabel}>
                      <Camera size={16} color="#ea580c" />
                      <span>{editFotoTiendaFile ? editFotoTiendaFile.name : 'Cambiar foto de la tienda'}</span>
                      <input type="file" accept="image/*" onChange={manejarSeleccionFachadaEditar} style={{ display: 'none' }} />
                    </label>

                    {(previewFachadaEdit || tiendaActiva.foto_fachada_url) && (
                      <div>
                        <span style={{ display: 'block', fontSize: '10px', fontWeight: '700', color: '#64748b', marginBottom: '4px' }}>
                          Vista previa de la tienda:
                        </span>
                        <img
                          src={previewFachadaEdit || tiendaActiva.foto_fachada_url}
                          alt="Foto tienda"
                          style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '12px', border: '1.5px solid #fdba74' }}
                        />
                      </div>
                    )}
                  </>
                )}

                {subTabAjustes === 'pagos' && (
                  <>
                    <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fdba74', borderRadius: '13px', padding: '12px' }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={editRecibeTodo}
                          disabled={guardandoRecibeTodo}
                          onChange={toggleRecibeTodoBD}
                          style={{ marginTop: '3px', accentColor: '#ea580c', width: '18px', height: '18px' }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '13px', fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span>Productos + domicilio</span>
                            <span style={editRecibeTodo ? st.tagOk : st.tagPend}>
                              {guardandoRecibeTodo ? 'Sincronizando...' : editRecibeTodo ? 'ACTIVO' : 'INACTIVO'}
                            </span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: '1.35', marginTop: '2px' }}>
                            Habilítalo si quieres recibir el dinero de los productos y el domicilio en una sola transferencia a tu cuenta. Se sincroniza al instante con la base de datos y se acumula en <strong>"Debo a repartidores"</strong>.
                          </div>
                        </div>
                      </label>
                    </div>

                    <div style={st.pagosConfigBox}>
                      <div style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <CreditCard size={14} color="#ea580c" /> Transferencias para {nombreBilletera1} y {nombreBilletera2}
                      </div>
                      <p style={{ margin: '4px 0 10px', fontSize: '11px', color: '#9a3412', lineHeight: '1.35' }}>
                        ℹ️ Estos datos son opcionales. El cliente los verá junto al nombre del titular cuando elija pagar por {nombreBilletera1} o {nombreBilletera2} y se asigne repartidor.
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                        <label style={st.fieldLabel}>{labelBilletera1} (Opcional):</label>
                        <input
                          type="text"
                          placeholder={`Número, alias o clave para ${nombreBilletera1}`}
                          value={nequi}
                          onChange={(e) => setNequi(e.target.value)}
                          style={st.input}
                        />
                        <input
                          type="text"
                          placeholder={`Nombre del titular de ${nombreBilletera1}`}
                          value={titularNequi}
                          onChange={(e) => setTitularNequi(e.target.value)}
                          style={st.input}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={st.fieldLabel}>{labelBilletera2} (Opcional):</label>
                        <input
                          type="text"
                          placeholder={`Número, alias o cuenta para ${nombreBilletera2}`}
                          value={daviplata}
                          onChange={(e) => setDaviplata(e.target.value)}
                          style={st.input}
                        />
                        <input
                          type="text"
                          placeholder={`Nombre del titular de ${nombreBilletera2}`}
                          value={titularDaviplata}
                          onChange={(e) => setTitularDaviplata(e.target.value)}
                          style={st.input}
                        />
                      </div>
                    </div>
                  </>
                )}

                {subTabAjustes === 'horario' && (
                  <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fdba74', borderRadius: '14px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={16} color="#ea580c" /> ¿A qué hora cierras hoy?
                      </div>
                      <span style={{ backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '12px', fontWeight: '900', padding: '4px 10px', borderRadius: '999px' }}>
                        {formatearHora12h(editHoraCierre)}
                      </span>
                    </div>

                    <div>
                      <span style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#64748b', marginBottom: '6px' }}>
                        Elige rápido una hora:
                      </span>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {PRESETS_HORA_CIERRE.map((p) => (
                          <button
                            key={p.valor}
                            type="button"
                            onClick={() => setEditHoraCierre(p.valor)}
                            style={editHoraCierre === p.valor ? st.presetHoraOn : st.presetHoraOff}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label style={st.fieldLabel}>O ajusta la hora exacta:</label>
                      <input
                        type="time"
                        value={editHoraCierre}
                        onChange={(e) => setEditHoraCierre(e.target.value)}
                        style={st.input}
                      />
                    </div>

                    <div style={st.horarioResumenBox}>
                      <div style={{ fontSize: '12px', fontWeight: '900', color: '#9a3412', marginBottom: '4px' }}>
                        Así funciona tu cierre automático:
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', lineHeight: '1.5' }}>
                        1. A las <strong>{calcularHoraAviso10MinAntes(editHoraCierre)}</strong> (10 min antes) te preguntaremos si quieres seguir abierto <strong>+1 hora</strong> o cerrar ya.<br />
                        2. Si no respondes, la tienda se cerrará sola a las <strong>{formatearHora12h(editHoraCierre)}</strong>.
                      </div>
                    </div>
                  </div>
                )}

                <button type="submit" disabled={guardandoTienda} style={st.btnPrimary}>
                  <Save size={16} /> {guardandoTienda ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </form>

              {subTabAjustes === 'perfil' && (
                <div style={st.dangerZoneBox}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#991b1b', marginBottom: '4px' }}>
                    Eliminar tienda
                  </div>
                  <p style={{ fontSize: '11.5px', color: '#7f1d1d', margin: '0 0 10px', lineHeight: '1.35' }}>
                    Se eliminará <strong>"{tiendaActiva.nombre_tienda}"</strong> junto con su catálogo y repartidores vinculados, incluso si es la única tienda que tienes.
                  </p>
                  <button
                    type="button"
                    onClick={abrirModalEliminarTienda}
                    style={{ ...st.btnEliminarTienda, cursor: 'pointer' }}
                  >
                    <Trash2 size={15} /> Eliminar "{tiendaActiva.nombre_tienda}"
                  </button>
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
  container: {
    minHeight: '92vh',
    display: 'flex',
    justifyContent: 'center',
    padding: '12px',
    background: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 45%, #fffaf5 100%)'
  },
  resumenPedidoAmarillo: {
    backgroundColor: '#fef9c3',
    border: '1.5px solid #facc15',
    padding: '11px 12px',
    borderRadius: '13px',
    marginTop: '10px',
    boxShadow: '0 3px 10px rgba(234, 179, 8, 0.14)'
  },
  qtyBadgeAmarillo: {
    backgroundColor: '#f59e0b',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900',
    padding: '2px 6px',
    borderRadius: '6px'
  },
  presetHoraOff: {
    padding: '7px 11px',
    borderRadius: '999px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#fff7ed',
    color: '#9a3412',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  presetHoraOn: {
    padding: '7px 11px',
    borderRadius: '999px',
    border: '1.5px solid #ea580c',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(234, 88, 12, 0.25)'
  },
  horarioResumenPill: {
    marginTop: '8px',
    backgroundColor: '#fff7ed',
    border: '1px solid #fed7aa',
    color: '#9a3412',
    fontSize: '11.5px',
    padding: '7px 10px',
    borderRadius: '10px',
    lineHeight: '1.35'
  },
  horarioResumenBox: {
    backgroundColor: '#fff7ed',
    border: '1.5px solid #fdba74',
    borderRadius: '12px',
    padding: '10px 12px'
  },
  ajustesSubTabs: {
    display: 'flex',
    gap: '6px',
    marginBottom: '12px',
    backgroundColor: '#ffedd5',
    padding: '5px',
    borderRadius: '14px',
    border: '1px solid #fed7aa'
  },
  ajustesSubTabOn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    padding: '9px 6px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(234, 88, 12, 0.25)'
  },
  ajustesSubTabOff: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    padding: '9px 6px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#9a3412',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  pedidoCompactCard: {
    border: '1.5px solid #fed7aa',
    borderRadius: '16px',
    padding: '13px',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 3px 12px rgba(15, 23, 42, 0.05)',
    transition: 'transform 0.15s ease'
  },
  pedidoCompactCardAlert: {
    border: '2px solid #f97316',
    borderRadius: '16px',
    padding: '13px',
    backgroundColor: '#fff7ed',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.16)',
    transition: 'transform 0.15s ease'
  },
  progressTrack: {
    width: '100%',
    height: '7px',
    borderRadius: '999px',
    backgroundColor: 'rgba(15, 23, 42, 0.09)',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: '999px',
    transition: 'width 0.35s ease'
  },
  btnEntrarPedido: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    padding: '6px 10px',
    borderRadius: '999px',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800'
  },
  badgeChatCompact: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    padding: '4px 8px',
    borderRadius: '999px',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900'
  },
  miniAlertPill: {
    backgroundColor: '#ffffff',
    border: '1px solid #fdba74',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  limitBlockedBanner: {
    background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
    border: '2px solid #ef4444',
    borderRadius: '16px',
    padding: '12px',
    marginBottom: '12px',
    boxShadow: '0 6px 16px rgba(220, 38, 38, 0.14)'
  },
  btnUpgradeLimit: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 14px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #ea580c 0%, #dc2626 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    boxShadow: '0 3px 10px rgba(220, 38, 38, 0.25)'
  },
  toastFloat: {
    position: 'fixed',
    top: '14px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 9999,
    backgroundColor: '#7c2d12',
    color: '#ffffff',
    padding: '10px 16px',
    borderRadius: '999px',
    fontSize: '12.5px',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    boxShadow: '0 10px 26px rgba(124, 45, 18, 0.35)',
    border: '1px solid #f97316',
    maxWidth: '92vw',
    textAlign: 'center'
  },
  card: {
    width: '100%',
    maxWidth: '490px',
    backgroundColor: '#ffffff',
    borderRadius: '26px',
    overflow: 'hidden',
    boxShadow: '0 18px 42px rgba(234, 88, 12, 0.15)',
    border: '1.5px solid #fed7aa'
  },
  heroHeader: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 55%, #c2410c 100%)',
    padding: '16px 16px 14px',
    boxShadow: '0 6px 18px rgba(234, 88, 12, 0.25)'
  },
  bodyContainer: {
    padding: '14px 16px 20px',
    backgroundColor: '#fffaf5'
  },
  storeLogoBadge: {
    width: '38px',
    height: '38px',
    borderRadius: '13px',
    backgroundColor: 'rgba(255,255,255,0.2)',
    border: '1.5px solid rgba(255,255,255,0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  storeChipsScroll: {
    display: 'flex',
    gap: '6px',
    overflowX: 'auto',
    paddingBottom: '10px',
    marginBottom: '6px'
  },
  storeChip: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    padding: '5px 11px',
    borderRadius: '999px',
    border: '1px solid rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  storeChipActive: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    padding: '5px 11px',
    borderRadius: '999px',
    border: '1.5px solid #ffffff',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '14px'
  },
  starPillBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    border: '1px solid #fde68a',
    borderRadius: '999px',
    padding: '2px 7px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer',
    flexShrink: 0
  },
  btnAbierta: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '999px',
    border: '1.5px solid #86efac',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12px',
    cursor: 'pointer',
    boxShadow: '0 4px 10px rgba(22, 163, 74, 0.28)'
  },
  btnCerrada: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '999px',
    border: '1.5px solid #fca5a5',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12px',
    cursor: 'pointer',
    boxShadow: '0 4px 10px rgba(220, 38, 38, 0.28)'
  },
  btnMenu: {
    position: 'relative',
    width: '38px',
    height: '38px',
    borderRadius: '13px',
    border: '1.5px solid rgba(255,255,255,0.4)',
    backgroundColor: 'rgba(255,255,255,0.18)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  btnMenuActive: {
    position: 'relative',
    width: '38px',
    height: '38px',
    borderRadius: '13px',
    border: '1.5px solid #ffffff',
    backgroundColor: '#ffffff',
    color: '#ea580c',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  badgeNotifMenu: {
    position: 'absolute',
    top: '-5px',
    right: '-5px',
    backgroundColor: '#fef08a',
    color: '#9a3412',
    fontSize: '10px',
    fontWeight: '900',
    minWidth: '18px',
    height: '18px',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #ea580c',
    padding: '0 4px'
  },
  badgeNotifItem: {
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  badgeNotifInline: {
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '800',
    padding: '4px 9px',
    borderRadius: '999px',
    whiteSpace: 'nowrap'
  },
  bannerSolicitudRep: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#fff7ed',
    border: '1.5px solid #fdba74',
    padding: '10px 12px',
    borderRadius: '14px',
    marginBottom: '12px',
    cursor: 'pointer'
  },
  menuBackdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 90,
    backgroundColor: 'transparent'
  },
  menuDropdown: {
    position: 'absolute',
    top: '46px',
    right: 0,
    width: '260px',
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    border: '1.5px solid #fed7aa',
    boxShadow: '0 18px 40px rgba(15, 23, 42, 0.2)',
    padding: '7px',
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  menuHeader: {
    fontSize: '10.5px',
    fontWeight: '800',
    color: '#9a3412',
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
    padding: '6px 10px 4px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  menuIconBox: {
    width: '28px',
    height: '28px',
    borderRadius: '9px',
    backgroundColor: '#fff7ed',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    textAlign: 'left',
    padding: '8px 9px',
    borderRadius: '12px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#1e293b',
    fontSize: '13px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  menuItemActive: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    textAlign: 'left',
    padding: '8px 9px',
    borderRadius: '12px',
    border: '1px solid #fdba74',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontSize: '13px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  menuDivider: {
    height: '1px',
    backgroundColor: '#ffedd5',
    margin: '4px 6px'
  },
  tabs: {
    display: 'flex',
    gap: '6px',
    backgroundColor: 'rgba(124, 45, 18, 0.25)',
    padding: '5px',
    borderRadius: '16px',
    border: '1px solid rgba(255,255,255,0.2)'
  },
  tab: {
    flex: 1,
    padding: '9px 6px',
    border: 'none',
    borderRadius: '12px',
    background: 'transparent',
    color: '#ffedd5',
    fontWeight: '700',
    fontSize: '12.5px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  tabActive: {
    flex: 1,
    padding: '9px 6px',
    border: 'none',
    borderRadius: '12px',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontWeight: '900',
    fontSize: '12.5px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    boxShadow: '0 4px 12px rgba(124, 45, 18, 0.22)'
  },
  tabCounter: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  tabCounterActive: {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  pillCountAlert: {
    backgroundColor: '#fef08a',
    color: '#9a3412',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  emptyStateBox: {
    textAlign: 'center',
    padding: '28px 16px',
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    border: '1.5px dashed #fdba74'
  },
  emptyIconCircle: {
    width: '54px',
    height: '54px',
    borderRadius: '18px',
    backgroundColor: '#ffedd5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 10px'
  },
  subSectionBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
    paddingBottom: '8px',
    borderBottom: '1.5px solid #fed7aa'
  },
  btnVolverPedidos: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '6px 10px',
    borderRadius: '10px',
    border: '1px solid #fdba74',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  convCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px',
    borderRadius: '14px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#ffffff',
    cursor: 'pointer'
  },
  convCardUnread: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px',
    borderRadius: '14px',
    border: '2px solid #ea580c',
    backgroundColor: '#fff7ed',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.12)'
  },
  convCardBlocked: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px',
    borderRadius: '14px',
    border: '1.5px solid #fca5a5',
    backgroundColor: '#fef2f2',
    cursor: 'pointer',
    opacity: 0.9
  },
  badgeBlocked: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  badgeMuted: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
    fontSize: '10px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  btnMiniChatAction: {
    width: '28px',
    height: '28px',
    borderRadius: '8px',
    border: '1px solid #fed7aa',
    backgroundColor: '#fffaf5',
    color: '#64748b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  btnMiniChatMuted: {
    width: '28px',
    height: '28px',
    borderRadius: '8px',
    border: '1px solid #94a3b8',
    backgroundColor: '#e2e8f0',
    color: '#334155',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  btnMiniChatBlockedActive: {
    width: '28px',
    height: '28px',
    borderRadius: '8px',
    border: '1px solid #ef4444',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  btnMiniChatDelete: {
    width: '28px',
    height: '28px',
    borderRadius: '8px',
    border: '1px solid #fecaca',
    backgroundColor: '#fff1f2',
    color: '#dc2626',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  chatModerationBar: {
    display: 'flex',
    gap: '6px',
    padding: '7px 10px',
    backgroundColor: '#fffaf5',
    borderBottom: '1px solid #fed7aa',
    flexWrap: 'wrap'
  },
  btnModNeutral: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '11px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  btnModMutedOn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #64748b',
    backgroundColor: '#e2e8f0',
    color: '#1e293b',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnModWarn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #fdba74',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontSize: '11px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  btnModBlockedOn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #dc2626',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnModDelete: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #fecaca',
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    fontSize: '11px',
    fontWeight: '700',
    cursor: 'pointer',
    marginLeft: 'auto'
  },
  blockedListBox: {
    marginTop: '6px',
    padding: '10px',
    borderRadius: '14px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca'
  },
  blockedRowItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: '7px 10px',
    borderRadius: '10px',
    border: '1px solid #fecaca'
  },
  blockedFooterNotice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '10px',
    backgroundColor: '#fee2e2',
    borderTop: '1px solid #fca5a5',
    color: '#991b1b',
    fontSize: '11.5px',
    fontWeight: '800'
  },
  btnUnblockMini: {
    padding: '5px 10px',
    borderRadius: '8px',
    border: '1px solid #16a34a',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  chatPreContainer: {
    border: '1.5px solid #fdba74',
    borderRadius: '16px',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '420px',
    maxHeight: '560px'
  },
  chatPreHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px',
    backgroundColor: '#fff7ed',
    borderBottom: '1px solid #fed7aa'
  },
  btnCrearPedidoChat: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '7px 10px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  chatPreMessages: {
    flex: 1,
    overflowY: 'auto',
    padding: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '7px',
    backgroundColor: '#fffaf5'
  },
  msgBubbleMine: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    padding: '8px 11px',
    borderRadius: '14px 14px 4px 14px'
  },
  msgBubbleOther: {
    alignSelf: 'flex-start',
    maxWidth: '82%',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    border: '1px solid #fed7aa',
    padding: '8px 11px',
    borderRadius: '14px 14px 14px 4px'
  },
  propuestaCardMini: {
    marginTop: '6px',
    padding: '7px 9px',
    borderRadius: '10px',
    backgroundColor: '#f0fdf4',
    border: '1px solid #86efac'
  },
  chatPreForm: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px',
    borderTop: '1px solid #fed7aa',
    backgroundColor: '#ffffff'
  },
  btnAttachChat: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    border: '1px solid #fed7aa',
    backgroundColor: '#fff7ed',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  btnSendChat: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  kpiBanner: {
    background: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)',
    padding: '15px',
    borderRadius: '18px',
    boxShadow: '0 8px 20px rgba(234, 88, 12, 0.25)'
  },
  btnExportCsv: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    padding: '5px 10px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.45)',
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginTop: '12px'
  },
  kpiMiniBox: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: '12px',
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  kpiMiniLabel: {
    fontSize: '10px',
    color: '#ffedd5',
    fontWeight: '700',
    textTransform: 'uppercase'
  },
  kpiMiniVal: {
    fontSize: '14px',
    color: '#ffffff',
    fontWeight: '900',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  cajaBox: {
    backgroundColor: '#fff7ed',
    border: '1.5px solid #fed7aa',
    borderRadius: '14px',
    padding: '10px'
  },
  cajaCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #ffedd5',
    borderRadius: '10px',
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  alertaEsperaBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    marginTop: '8px',
    padding: '8px 10px',
    borderRadius: '10px',
    backgroundColor: '#fef3c7',
    border: '1px solid #f59e0b',
    color: '#92400e',
    fontSize: '11.5px'
  },
  alertaPagoBox: {
    marginTop: '8px',
    padding: '10px',
    borderRadius: '12px',
    backgroundColor: '#fffbeb',
    border: '1.5px solid #f59e0b'
  },
  pagoOkBox: {
    marginTop: '8px',
    padding: '9px 10px',
    borderRadius: '12px',
    backgroundColor: '#f0fdf4',
    border: '1.5px solid #86efac'
  },
  btnConfirmarPago: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '10px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12.5px',
    cursor: 'pointer'
  },
  prepBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '6px',
    marginTop: '8px',
    padding: '8px 10px',
    borderRadius: '11px',
    backgroundColor: '#fff7ed',
    border: '1px solid #fed7aa'
  },
  prepBtnOff: {
    padding: '4px 8px',
    borderRadius: '7px',
    border: '1px solid #fed7aa',
    backgroundColor: '#ffffff',
    color: '#9a3412',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  prepBtnOn: {
    padding: '4px 8px',
    borderRadius: '7px',
    border: '1px solid #ea580c',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  pagosConfigBox: {
    backgroundColor: '#ffffff',
    border: '1.5px solid #fdba74',
    borderRadius: '13px',
    padding: '12px'
  },
  subTabBtnOn: {
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800',
    padding: '5px 10px',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  subTabBtnOff: {
    border: 'none',
    backgroundColor: 'transparent',
    color: '#9a3412',
    fontSize: '11.5px',
    fontWeight: '700',
    padding: '5px 10px',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  rankProdCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '11px',
    borderRadius: '14px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#ffffff'
  },
  rankNumber: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontWeight: '900',
    fontSize: '13px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  ventaDetailCard: {
    border: '1.5px solid #fed7aa',
    borderRadius: '14px',
    padding: '11px',
    backgroundColor: '#ffffff'
  },
  btnMiniCalificar: {
    border: '1px solid #f59e0b',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '7px',
    cursor: 'pointer'
  },
  btnMiniChatHist: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    border: '1px solid #fdba74',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '7px',
    cursor: 'pointer'
  },
  histChipOff: {
    padding: '7px 10px',
    borderRadius: '10px',
    border: '1px solid #fed7aa',
    backgroundColor: '#fffaf5',
    color: '#475569',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    textAlign: 'left'
  },
  histChipOn: {
    padding: '7px 10px',
    borderRadius: '10px',
    border: '1.5px solid #ea580c',
    backgroundColor: '#ffedd5',
    color: '#9a3412',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    textAlign: 'left'
  },
  btnNuevoProd: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    padding: '12px',
    borderRadius: '14px',
    border: '1.5px dashed #ea580c',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontWeight: '800',
    fontSize: '14px',
    cursor: 'pointer'
  },
  formBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
    backgroundColor: '#fff7ed',
    padding: '14px',
    borderRadius: '16px',
    border: '1.5px solid #fed7aa'
  },
  fieldLabel: {
    fontSize: '11.5px',
    fontWeight: '700',
    color: '#7c2d12',
    marginBottom: '2px',
    display: 'block'
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '11px',
    border: '1.5px solid #fed7aa',
    fontSize: '13.5px',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
    outline: 'none'
  },
  photoActionsRow: {
    display: 'flex',
    gap: '8px'
  },
  btnCameraPick: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '10px',
    borderRadius: '11px',
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnGalleryPick: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '10px',
    borderRadius: '11px',
    border: '1.5px solid #fdba74',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  uploadLabel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '10px',
    borderRadius: '11px',
    border: '1.5px dashed #fdba74',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontSize: '12.5px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  btnGpsMini: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '9px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  btnGpsOkMini: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '9px',
    borderRadius: '10px',
    border: '1px solid #16a34a',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  dangerZoneBox: {
    marginTop: '14px',
    padding: '13px',
    borderRadius: '15px',
    backgroundColor: '#fef2f2',
    border: '1.5px solid #fecaca'
  },
  btnEliminarTienda: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    padding: '10px',
    borderRadius: '11px',
    border: '1.5px solid #dc2626',
    backgroundColor: '#ffffff',
    color: '#dc2626',
    fontWeight: '800',
    fontSize: '13px'
  },
  previewImg: {
    width: '100%',
    height: '120px',
    objectFit: 'cover',
    borderRadius: '10px',
    border: '1px solid #fed7aa'
  },
  btnPrimary: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '12px',
    borderRadius: '13px',
    border: 'none',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '14px',
    cursor: 'pointer',
    boxShadow: '0 6px 14px rgba(234, 88, 12, 0.25)'
  },
  btnCerrarMini: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    border: '1px solid #fed7aa',
    backgroundColor: '#ffffff',
    color: '#9a3412',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  searchWrapper: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#ffffff',
    border: '1.5px solid #fed7aa',
    borderRadius: '11px',
    padding: '0 10px'
  },
  searchInput: {
    width: '100%',
    border: 'none',
    backgroundColor: 'transparent',
    padding: '8px 0',
    fontSize: '13px',
    outline: 'none'
  },
  viewToggle: {
    display: 'flex',
    backgroundColor: '#ffedd5',
    padding: '3px',
    borderRadius: '10px',
    gap: '2px'
  },
  viewBtn: {
    border: 'none',
    backgroundColor: 'transparent',
    color: '#9a3412',
    padding: '6px 8px',
    borderRadius: '7px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center'
  },
  viewBtnActive: {
    border: 'none',
    backgroundColor: '#ffffff',
    color: '#ea580c',
    padding: '6px 8px',
    borderRadius: '7px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    boxShadow: '0 1px 4px rgba(234,88,12,0.18)'
  },
  catScroll: {
    display: 'flex',
    gap: '6px',
    overflowX: 'auto',
    padding: '10px 0 4px'
  },
  catChip: {
    padding: '6px 11px',
    borderRadius: '999px',
    border: '1px solid #fed7aa',
    backgroundColor: '#ffffff',
    color: '#9a3412',
    fontSize: '11.5px',
    fontWeight: '700',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  catChipActive: {
    padding: '6px 11px',
    borderRadius: '999px',
    border: '1px solid #ea580c',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  gridContainer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
    gap: '10px',
    marginTop: '10px'
  },
  gridCard: {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '15px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    boxShadow: '0 3px 10px rgba(234, 88, 12, 0.06)'
  },
  gridCardAgotado: {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '15px',
    border: '1.5px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
    opacity: 0.78
  },
  gridImgWrapper: {
    position: 'relative',
    width: '100%',
    height: '112px',
    backgroundColor: '#fff7ed'
  },
  gridImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  gridPlaceholder: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  gridCatBadge: {
    position: 'absolute',
    top: '6px',
    left: '6px',
    backgroundColor: 'rgba(124, 45, 18, 0.8)',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  stockBadgeOn: {
    position: 'absolute',
    top: '6px',
    right: '6px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '800',
    padding: '3px 6px',
    borderRadius: '999px',
    cursor: 'pointer'
  },
  stockBadgeOff: {
    position: 'absolute',
    top: '6px',
    right: '6px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '800',
    padding: '3px 6px',
    borderRadius: '999px',
    cursor: 'pointer'
  },
  gridTitle: {
    fontSize: '13px',
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: '1.25'
  },
  gridPrice: {
    fontSize: '14.5px',
    fontWeight: '900',
    color: '#ea580c',
    marginTop: '3px'
  },
  btnEditGrid: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '6px',
    borderRadius: '8px',
    border: '1px solid #fdba74',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnDelGrid: {
    padding: '6px 8px',
    borderRadius: '8px',
    border: '1px solid #fecaca',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center'
  },
  itemCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '9px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#ffffff',
    borderRadius: '14px'
  },
  itemCardAgotado: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '9px',
    border: '1.5px dashed #cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: '14px',
    opacity: 0.78
  },
  miniCatTag: {
    display: 'inline-block',
    fontSize: '9.5px',
    fontWeight: '800',
    color: '#9a3412',
    backgroundColor: '#ffedd5',
    padding: '1px 6px',
    borderRadius: '6px',
    marginBottom: '2px'
  },
  miniStockOn: {
    fontSize: '9.5px',
    fontWeight: '800',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    padding: '1px 6px',
    borderRadius: '6px',
    marginBottom: '2px'
  },
  miniStockOff: {
    fontSize: '9.5px',
    fontWeight: '800',
    color: '#b91c1c',
    backgroundColor: '#fee2e2',
    padding: '1px 6px',
    borderRadius: '6px',
    marginBottom: '2px'
  },
  prodImg: {
    width: '54px',
    height: '54px',
    borderRadius: '11px',
    objectFit: 'cover',
    flexShrink: 0
  },
  btnIconStockOn: {
    background: '#dcfce7',
    color: '#15803d',
    border: 'none',
    padding: '8px',
    borderRadius: '9px',
    cursor: 'pointer'
  },
  btnIconStockOff: {
    background: '#fee2e2',
    color: '#b91c1c',
    border: 'none',
    padding: '8px',
    borderRadius: '9px',
    cursor: 'pointer'
  },
  btnIconEdit: {
    background: '#fff7ed',
    color: '#c2410c',
    border: '1px solid #fdba74',
    padding: '8px',
    borderRadius: '9px',
    cursor: 'pointer'
  },
  btnIconDanger: {
    background: '#fee2e2',
    color: '#dc2626',
    border: 'none',
    padding: '8px',
    borderRadius: '9px',
    cursor: 'pointer'
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '14px',
    zIndex: 999
  },
  modalBox: {
    width: '100%',
    maxWidth: '390px',
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    padding: '16px',
    boxShadow: '0 20px 44px rgba(0,0,0,0.28)'
  },
  califModalBox: {
    width: '100%',
    maxWidth: '380px',
    backgroundColor: '#fff7ed',
    borderRadius: '22px',
    padding: '18px',
    border: '2px solid #f97316',
    boxShadow: '0 22px 48px rgba(0,0,0,0.34)'
  },
  obligatorioTag: {
    display: 'inline-block',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px',
    letterSpacing: '0.4px'
  },
  starBtnOff: {
    flex: 1,
    padding: '8px 0',
    borderRadius: '10px',
    border: '1px solid #fed7aa',
    backgroundColor: '#ffffff',
    color: '#7c2d12',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  starBtnOn: {
    flex: 1,
    padding: '8px 0',
    borderRadius: '10px',
    border: '1.5px solid #f59e0b',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  starBtnSelected: {
    flex: 1,
    padding: '8px 0',
    borderRadius: '10px',
    border: '2px solid #ea580c',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer'
  },
  errorResenaBox: {
    marginTop: '8px',
    padding: '7px 10px',
    borderRadius: '9px',
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    fontSize: '11.5px',
    fontWeight: '700'
  },
  badge: {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '3px 9px',
    borderRadius: '999px',
    border: '1px solid #fdba74'
  },
  editImgPreview: {
    width: '120px',
    height: '120px',
    objectFit: 'cover',
    borderRadius: '14px',
    border: '2px solid #fed7aa'
  },
  btnCancelarModal: {
    padding: '11px 14px',
    borderRadius: '12px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    fontWeight: '700',
    fontSize: '13px',
    cursor: 'pointer'
  },
  btnConfirmCancel: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '11px',
    borderRadius: '12px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '13px',
    cursor: 'pointer'
  },
  motivoBtnOff: {
    textAlign: 'left',
    padding: '9px 11px',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#334155',
    fontSize: '12.5px',
    fontWeight: '600',
    cursor: 'pointer'
  },
  motivoBtnOn: {
    textAlign: 'left',
    padding: '9px 11px',
    borderRadius: '10px',
    border: '1.5px solid #dc2626',
    backgroundColor: '#fef2f2',
    color: '#991b1b',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnCancelarPedidoMini: {
    marginTop: '10px',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    padding: '8px',
    borderRadius: '10px',
    border: '1px solid #fecaca',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  pedidoCard: {
    border: '1.5px solid #fed7aa',
    borderRadius: '16px',
    padding: '12px',
    backgroundColor: '#ffffff',
    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.06)'
  },
  btnMiniReputacion: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    padding: '2px 7px',
    borderRadius: '999px',
    border: '1px solid #fde68a',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    fontSize: '10.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  alertaConfirmarRep: {
    backgroundColor: '#fff7ed',
    border: '2px solid #f97316',
    padding: '10px',
    borderRadius: '12px',
    marginTop: '8px'
  },
  asignarBox: {
    backgroundColor: '#fffaf5',
    padding: '9px',
    borderRadius: '11px',
    border: '1px solid #fed7aa',
    marginTop: '8px'
  },
  selectRep: {
    flex: 1,
    padding: '8px',
    borderRadius: '9px',
    border: '1.5px solid #fdba74',
    fontSize: '12px',
    backgroundColor: '#ffffff',
    minWidth: 0
  },
  btnAsignar: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '8px 12px',
    borderRadius: '9px',
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12px',
    cursor: 'pointer'
  },
  badgeEfectivo: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    padding: '2px 8px',
    borderRadius: '999px',
    fontWeight: '800',
    fontSize: '10.5px'
  },
  badgeNequi: {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    padding: '2px 8px',
    borderRadius: '999px',
    fontWeight: '800',
    fontSize: '10.5px'
  },
  repCard: {
    border: '1.5px solid #fed7aa',
    borderRadius: '15px',
    padding: '12px',
    backgroundColor: '#ffffff'
  },
  repCardPendiente: {
    border: '2px solid #f97316',
    borderRadius: '15px',
    padding: '12px',
    backgroundColor: '#fff7ed',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.14)'
  },
  casaImg: {
    width: '54px',
    height: '54px',
    borderRadius: '12px',
    objectFit: 'cover',
    flexShrink: 0
  },
  pillOnline: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  pillBusy: {
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  pillOffline: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
    fontSize: '10.5px',
    fontWeight: '700',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  tagOk: {
    display: 'inline-block',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '10px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  tagPend: {
    display: 'inline-block',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  btnApprove: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '9px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12px',
    cursor: 'pointer'
  },
  btnReject: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '9px 12px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontWeight: '800',
    fontSize: '12px',
    cursor: 'pointer'
  },
  btnFiadoOn: {
    flex: 1,
    padding: '9px',
    borderRadius: '10px',
    border: '1px solid #ea580c',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontWeight: '800',
    fontSize: '11.5px',
    cursor: 'pointer'
  },
  btnFiadoOff: {
    flex: 1,
    padding: '9px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    fontWeight: '700',
    fontSize: '11.5px',
    cursor: 'pointer'
  }
}