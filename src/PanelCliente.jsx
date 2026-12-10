import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  ShoppingBag, Plus, Minus, CheckCircle, Clock, Sparkles, Star,
  ChevronRight, ShieldCheck, Search, LayoutGrid, List,
  Package, MessageSquareText, X, Edit3, XCircle, Zap, DollarSign, Heart, Lock, ArrowLeft, History, Camera, MapPin,
  MessageCircle, Send, CreditCard, Bike, Handshake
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

function MascotaVecina({ estadoContexto, nombreUsuario }) {
  const [indiceTip, setIndiceTip] = useState(0)
  const [minimizado, setMinimizado] = useState(false)
  const [animando, setAnimando] = useState(false)

  const mensajesContextuales = {
    explorando: `¡Hola ${nombreUsuario || 'vecino'}! 🐾 Explora las tiendas de tu barrio a menos de 2 km y apoya el comercio local.`,
    visitando_barrio: '📍 Estás visitando otro barrio: puedes mirar las tiendas de esta zona, pero solo puedes pedir desde tu casa registrada.',
    catalogo: '¡Miau! 🛒 Guarda tus productos favoritos con el ❤️ o pregúntale directo a la tienda si buscas algo especial.',
    negociando: '🤝 Acuerda el valor y el método de pago con tu domiciliario antes de confirmar la orden.',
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

  const tocarMascota = () => {
    setMinimizado(false)
    setAnimando(true)
    setIndiceTip((prev) => (prev + 1) % totalTips)
    setTimeout(() => setAnimando(false), 350)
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
        title="Toca a Michi para ver otro consejo"
        style={{
          ...stMascota.avatarBtn,
          transform: animando ? 'scale(1.1) rotate(-5deg)' : 'scale(1) rotate(0deg)'
        }}
      >
        <svg width="50" height="50" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="michiPelajeGrad" cx="42%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fdba74" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </radialGradient>
            <radialGradient id="michiHocicoGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fff7ed" />
              <stop offset="100%" stopColor="#fed7aa" />
            </radialGradient>
            <linearGradient id="michiOrejaInt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#fed7aa" />
            </linearGradient>
          </defs>

          <ellipse cx="40" cy="73" rx="22" ry="4.5" fill="rgba(154, 52, 18, 0.2)" />
          <path d="M23 61L40 70L57 61L51 55H29L23 61Z" fill="#18181b" stroke="#ea580c" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="40" cy="63" r="2.5" fill="#fbbf24" />
          <path d="M18 33L13 11L33 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 29L16.5 15.5L29 22Z" fill="url(#michiOrejaInt)" />
          <path d="M62 33L67 11L47 21Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M60 29L63.5 15.5L51 22Z" fill="url(#michiOrejaInt)" />
          <ellipse cx="40" cy="43" rx="26" ry="22" fill="url(#michiPelajeGrad)" stroke="#7c2d12" strokeWidth="2.4" />
          <path d="M15 41L10.5 43L15 46L11 49L16.5 51" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65 41L69.5 43L65 46L69 49L63.5 51" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 22V29M34 23.5L35.5 29M46 23.5L44.5 29" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="29.5" cy="40" rx="3.8" ry="4.2" fill="#0f172a" />
          <ellipse cx="50.5" cy="40" rx="3.8" ry="4.2" fill="#0f172a" />
          <circle cx="30.8" cy="38.5" r="1.4" fill="#ffffff" />
          <circle cx="28.6" cy="41.2" r="0.7" fill="#ffffff" />
          <circle cx="51.8" cy="38.5" r="1.4" fill="#ffffff" />
          <circle cx="49.6" cy="41.2" r="0.7" fill="#ffffff" />
          <ellipse cx="22" cy="46" rx="3.6" ry="2" fill="#fb7185" opacity="0.75" />
          <ellipse cx="58" cy="46" rx="3.6" ry="2" fill="#fb7185" opacity="0.75" />
          <ellipse cx="40" cy="50.5" rx="11" ry="7.5" fill="url(#michiHocicoGrad)" />
          <path d="M37.5 46.5H42.5L40 49.5Z" fill="#e11d48" />
          <path d="M34 51.5C36 54 38.8 54 40 51C41.2 54 44 54 46 51.5" stroke="#7c2d12" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M13 44H22M12 48.5H21.5M58 44H67M58.5 48.5H68" stroke="#7c2d12" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <span style={stMascota.nombreTag}>Michi</span>
      </button>

      {!minimizado ? (
        <div style={stMascota.bubble}>
          <div style={{ flex: 1 }}>
            <div style={stMascota.bubbleHeader}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={11} color="#ea580c" /> Consejo de Michi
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
          💬 Ver consejo de Michi ({totalTips})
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
    background: 'linear-gradient(135deg, #fffaf5 0%, #fff7ed 100%)',
    padding: '9px 11px',
    borderRadius: '18px',
    border: '1.5px solid #fed7aa',
    boxShadow: '0 4px 12px rgba(249, 115, 22, 0.08)'
  },
  avatarBtn: {
    position: 'relative',
    width: '56px',
    height: '56px',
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
    boxShadow: '0 6px 14px rgba(249, 115, 22, 0.22)'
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
    letterSpacing: '0.3px',
    border: '1px solid #f97316'
  },
  bubble: {
    flex: 1,
    backgroundColor: '#ffffff',
    border: '1px solid #fde68a',
    borderRadius: '14px',
    padding: '8px 10px',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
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

  // Métodos de pago de productos y domicilio
  const [metodoPago, setMetodoPago] = useState('efectivo_total')
  const [pagoConEfectivo, setPagoConEfectivo] = useState('')
  const [metodoPagoDomi, setMetodoPagoDomi] = useState('efectivo')
  const [ofertaInicialDomi, setOfertaInicialDomi] = useState(1000)

  // SOLICITUD DE NEGOCIACIÓN PREVIA CON REPARTIDORES (ANTES DE CREAR EL PEDIDO)
  const [solicitudNegociacion, setSolicitudNegociacion] = useState(null)
  const [contraofertaPreInput, setContraofertaPreInput] = useState(1500)
  const [metodoDomiNegociando, setMetodoDomiNegociando] = useState('efectivo')
  const [creandoOrdenFinal, setCreandoOrdenFinal] = useState(false)

  // CHAT PRE-COMPRA CON LA TIENDA (Antes de realizar el pedido)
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
  const prevFirmaSolicitudRef = useRef(null)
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
      if (modalChatPrecompraRef.current) {
        setModalChatPrecompra(false)
        return
      }
      if (modalCancelarRef.current) {
        setModalCancelarPedido(false)
        return
      }
      if (modalHistorialRef.current) {
        setModalHistorial(false)
        setPedidoHistorialSel(null)
        return
      }
      if (modalResenasRef.current) {
        setModalResenas(null)
        return
      }
      if (tiendaSelRef.current) {
        setTiendaSel(null)
        return
      }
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
    cargarSolicitudNegociacionActiva()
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_domicilio', filter: `cliente_id=eq.${perfil.id}` }, () => {
        cargarSolicitudNegociacionActiva(true)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos', filter: `cliente_id=eq.${perfil.id}` }, (payload) => {
        if (payload.new?.estado === 'entregado' && pedidoActivoRef.current) {
          const pedidoCerrado = pedidoActivoRef.current
          sonarPedidoEntregado()
          iniciarCalificacionObligatoria(pedidoCerrado)
          setPedidoActivo(null)
        } else if (payload.new?.estado === 'cancelado' && pedidoActivoRef.current) {
          sonarAlertaNueva()
          mostrarToast('❌ El pedido fue cancelado')
          setPedidoActivo(null)
        } else {
          cargarPedidoActivo(true)
        }
      })
      .subscribe()

    const intervalo = setInterval(() => {
      cargarSolicitudNegociacionActiva(true)
      cargarPedidoActivo(true)
    }, 12000)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(intervalo)
    }
  }, [perfil.id])

  // Realtime para el chat pre-compra cuando el cliente tiene una tienda abierta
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
    const { data, error } = await supabase
      .from('mensajes_precompra')
      .select('*')
      .eq('tienda_id', tId)
      .eq('cliente_id', perfil.id)
      .order('creado_en', { ascending: true })
      .limit(120)

    if (error) {
      console.error('Error cargando mensajes_precompra:', error)
      return
    }

    if (data) {
      if (prevPrecompraLenRef.current !== null && data.length > prevPrecompraLenRef.current) {
        const ultimo = data[data.length - 1]
        if (ultimo && ultimo.emisor_rol === 'tendero') {
          sonarAlertaNueva()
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

  // Cargar negociación previa activa antes de crear el pedido
  async function cargarSolicitudNegociacionActiva(esPolling = false) {
    const { data, error } = await supabase
      .from('solicitudes_domicilio')
      .select(`
        *,
        tienda:tienda_id(id, nombre_tienda, nequi, titular_nequi, daviplata, titular_daviplata, direccion_texto, latitud, longitud),
        repartidor:repartidor_id(id, nombres, apellidos, foto_fachada_url, nequi, daviplata)
      `)
      .eq('cliente_id', perfil.id)
      .eq('estado', 'negociando')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('Error cargando solicitudes_domicilio:', error)
      return
    }

    setSolicitudNegociacion(data || null)
    if (data && !esPolling) {
      setContraofertaPreInput(Math.max(1000, Number(data.oferta_repartidor || data.oferta_cliente || 1000)))
      setMetodoDomiNegociando(data.metodo_pago_domicilio || 'efectivo')
    }
  }

  // Notificaciones sonoras en negociación previa
  useEffect(() => {
    if (!solicitudNegociacion) {
      prevFirmaSolicitudRef.current = null
      return
    }
    const firma = `${solicitudNegociacion.repartidor_id}_${solicitudNegociacion.oferta_repartidor}_${solicitudNegociacion.turno_negociacion}_${solicitudNegociacion.metodo_pago_domicilio}`
    if (prevFirmaSolicitudRef.current && prevFirmaSolicitudRef.current !== firma) {
      if (solicitudNegociacion.repartidor_id && solicitudNegociacion.turno_negociacion === 'cliente') {
        sonarAlertaNueva()
        mostrarToast(
          `🛵 ${solicitudNegociacion.repartidor?.nombres || 'Un repartidor'} propone $${Number(solicitudNegociacion.oferta_repartidor).toLocaleString('es-CO')} (${formatearMetodoDomi(solicitudNegociacion.metodo_pago_domicilio)})`
        )
        setContraofertaPreInput(Math.max(1000, Number(solicitudNegociacion.oferta_repartidor || 1000)))
        setMetodoDomiNegociando(solicitudNegociacion.metodo_pago_domicilio || 'efectivo')
      }
    }
    prevFirmaSolicitudRef.current = firma
  }, [solicitudNegociacion])

  useEffect(() => {
    if (!pedidoActivo) {
      prevFirmaPedidoRef.current = null
      return
    }
    const firma = `${pedidoActivo.repartidor_id}_${pedidoActivo.costo_domicilio}_${pedidoActivo.ok_tienda}_${pedidoActivo.ok_repartidor}_${pedidoActivo.ok_cliente}_${pedidoActivo.estado}_${pedidoActivo.pago_confirmado}`
    if (prevFirmaPedidoRef.current && prevFirmaPedidoRef.current !== firma) {
      if (pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente) {
        sonarAlertaNueva()
        mostrarToast(`🛵 El repartidor propone $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} por el envío`)
      } else if (pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor && pedidoActivo.ok_cliente) {
        sonarAlertaNueva()
        mostrarToast(`✅ ¡Tarifa acordada en $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}!`)
      } else if (pedidoActivo.pago_confirmado) {
        sonarAlertaNueva()
        mostrarToast('✅ La tienda confirmó tu transferencia')
      }
    }
    prevFirmaPedidoRef.current = firma
  }, [pedidoActivo])

  function mostrarToast(texto) {
    setToastAviso(texto)
    setTimeout(() => setToastAviso(null), 4000)
  }

  const abrirHistorialChats = async () => {
    empujarHistorialVista('historial')
    setModalHistorial(true)
    setPedidoHistorialSel(null)
    setCargandoHistorial(true)

    const { data, error } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(nombre_tienda), repartidor:repartidor_id(nombres, apellidos)`)
      .eq('cliente_id', perfil.id)
      .in('estado', ['entregado', 'cancelado'])
      .order('creado_en', { ascending: false })
      .limit(20)

    if (error) console.error('Error cargando historial:', error)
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
    if (pedidoActivo || solicitudNegociacion) {
      return alert('No puedes cambiar la dirección de tu casa mientras tienes una negociación o pedido activo.')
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
    const { data, error } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(id, nombre_tienda, nequi, titular_nequi, daviplata, titular_daviplata, direccion_texto, latitud, longitud), repartidor:repartidor_id(id, nombres, apellidos, foto_fachada_url)`)
      .eq('cliente_id', perfil.id)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('Error cargando pedidoActivo:', error)
      return
    }

    if (!data && pedidoActivoRef.current) {
      const { data: recienCerrado } = await supabase
        .from('pedidos')
        .select('id, estado')
        .eq('id', pedidoActivoRef.current.id)
        .maybeSingle()
      if (recienCerrado?.estado === 'entregado') {
        sonarPedidoEntregado()
        iniciarCalificacionObligatoria(pedidoActivoRef.current)
      } else if (recienCerrado?.estado === 'cancelado') {
        sonarAlertaNueva()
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
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.tienda_id === tienda.id && r.estrellas_tienda)
    setModalResenas({ titulo: tienda.nombre_tienda, tipo: 'tienda', lista })
  }

  const abrirResenasRepartidor = (rep) => {
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.repartidor_id === rep.id && r.estrellas_repartidor)
    setModalResenas({ titulo: `${rep.nombres} ${rep.apellidos}`, tipo: 'repartidor', lista })
  }

  const abrirMisResenasCliente = () => {
    empujarHistorialVista('resenas')
    const lista = todasResenas.filter((r) => r.cliente_id === perfil.id && r.estrellas_cliente)
    setModalResenas({ titulo: `${perfil.nombres} ${perfil.apellidos}`, tipo: 'cliente', lista })
  }

  const modificarCantidad = (prod, delta) => {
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

  // ENVIAR MENSAJE O FOTO EN EL CHAT PRE-COMPRA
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
      await cargarMensajesPrecompraTienda(tiendaSel.id)
    } catch (err) {
      alert('No se pudo subir la imagen: ' + err.message)
    } finally {
      setSubiendoFotoPrecompra(false)
    }
  }

  // INICIAR NEGOCIACIÓN CON REPARTIDORES ANTES DE CREAR EL PEDIDO (DESDE CATÁLOGO O DESDE PROPUESTA CHAT)
  const iniciarNegociacionPrePedido = async ({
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

    setEnviando(true)
    if (mensajePropuestaId) setConfirmandoPropuestaId(mensajePropuestaId)

    try {
      await supabase
        .from('solicitudes_domicilio')
        .update({ estado: 'cancelada' })
        .eq('cliente_id', perfil.id)
        .eq('estado', 'negociando')

      const { data: creada, error } = await supabase
        .from('solicitudes_domicilio')
        .insert([{
          cliente_id: perfil.id,
          tienda_id: tiendaSel.id,
          repartidor_id: null,
          items: itemsLista,
          total_productos: subTotal,
          metodo_pago_productos: metodoPagoGuardar,
          metodo_pago_domicilio: metodoDomicilio,
          oferta_cliente: ofertaLimpia,
          oferta_repartidor: null,
          turno_negociacion: 'repartidor',
          direccion_entrega: perfil.direccion_texto,
          latitud_entrega: latCasa,
          longitud_entrega: lngCasa,
          estado: 'negociando'
        }])
        .select(`
          *,
          tienda:tienda_id(id, nombre_tienda, nequi, titular_nequi, daviplata, titular_daviplata, direccion_texto, latitud, longitud)
        `)
        .single()

      if (error) throw error

      if (mensajePropuestaId) {
        await supabase.from('mensajes_precompra').insert([{
          tienda_id: tiendaSel.id,
          cliente_id: perfil.id,
          emisor_id: perfil.id,
          emisor_rol: 'cliente',
          texto: `🤝 Buscando repartidor para esta orden ($${ofertaLimpia.toLocaleString('es-CO')} • ${formatearMetodoDomi(metodoDomicilio)})...`
        }])
        setModalChatPrecompra(false)
      }

      setSolicitudNegociacion(creada)
      setContraofertaPreInput(ofertaLimpia)
      setMetodoDomiNegociando(metodoDomicilio)
      setTiendaSel(null)
      setPagoConEfectivo('')
      mostrarToast('🛵 Buscando domiciliario para acordar envío y método de pago...')
    } catch (err) {
      alert('No se pudo iniciar la negociación con domiciliarios: ' + err.message)
    } finally {
      setEnviando(false)
      setConfirmandoPropuestaId(null)
    }
  }

  const confirmarPedido = async () => {
    if (itemsCarrito.length === 0 || enviando) return
    await iniciarNegociacionPrePedido({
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

    await iniciarNegociacionPrePedido({
      itemsLista: [{ nombre: prop.nombre, precio: precioUnit, cantidad: cant }],
      subTotal,
      metodoProductos: pagoPropuestaSel[mensajePropuesta.id] || 'efectivo_total',
      billeteEfectivo: billetePropuestaSel[mensajePropuesta.id] || '',
      metodoDomicilio: pagoDomiPropuestaSel[mensajePropuesta.id] || 'efectivo',
      ofertaDomi: ofertaDomiPropuestaSel[mensajePropuesta.id] || 1000,
      mensajePropuestaId: mensajePropuesta.id
    })
  }

  // ACCIONES DE NEGOCIACIÓN PREVIA CON EL REPARTIDOR (ANTES DE CREAR EL PEDIDO)
  const actualizarSolicitudPrePedido = async ({ nuevaOferta, nuevoMetodoDomi }) => {
    if (!solicitudNegociacion || respondiendoTarifa) return
    const valor = Math.min(15000, Math.max(1000, Number(nuevaOferta) || 1000))
    const metodo = nuevoMetodoDomi || metodoDomiNegociando
    setRespondiendoTarifa(true)

    try {
      const { error } = await supabase
        .from('solicitudes_domicilio')
        .update({
          oferta_cliente: valor,
          metodo_pago_domicilio: metodo,
          turno_negociacion: 'repartidor'
        })
        .eq('id', solicitudNegociacion.id)

      if (error) throw error

      setSolicitudNegociacion((prev) => ({
        ...prev,
        oferta_cliente: valor,
        metodo_pago_domicilio: metodo,
        turno_negociacion: 'repartidor'
      }))
      mostrarToast(`💸 Oferta enviada: $${valor.toLocaleString('es-CO')} (${formatearMetodoDomi(metodo)})`)
    } catch (err) {
      alert('Error al enviar contraoferta: ' + err.message)
    } finally {
      setRespondiendoTarifa(false)
    }
  }

  const rechazarRepartidorEnPreNegociacion = async () => {
    if (!solicitudNegociacion || respondiendoTarifa) return
    setRespondiendoTarifa(true)
    try {
      const { error } = await supabase
        .from('solicitudes_domicilio')
        .update({
          repartidor_id: null,
          oferta_repartidor: null,
          turno_negociacion: 'repartidor'
        })
        .eq('id', solicitudNegociacion.id)

      if (error) throw error

      setSolicitudNegociacion((prev) => ({
        ...prev,
        repartidor_id: null,
        repartidor: null,
        oferta_repartidor: null,
        turno_negociacion: 'repartidor'
      }))
      mostrarToast('🔄 Buscando otro domiciliario disponible...')
    } catch (err) {
      alert('Error al liberar repartidor: ' + err.message)
    } finally {
      setRespondiendoTarifa(false)
    }
  }

  const cancelarSolicitudPreNegociacion = async () => {
    if (!solicitudNegociacion || respondiendoTarifa) return
    if (!window.confirm('¿Cancelar la búsqueda de repartidor y volver a las tiendas?')) return
    setRespondiendoTarifa(true)
    try {
      await supabase
        .from('solicitudes_domicilio')
        .update({ estado: 'cancelada' })
        .eq('id', solicitudNegociacion.id)
      setSolicitudNegociacion(null)
      mostrarToast('❌ Búsqueda de domiciliario cancelada')
    } finally {
      setRespondiendoTarifa(false)
    }
  }

  // CONFIRMAR TRATO CON EL REPARTIDOR Y CREAR EL PEDIDO OFICIAL EN LA TIENDA
  const aceptarTratoYCrearPedido = async () => {
    if (!solicitudNegociacion || !solicitudNegociacion.repartidor_id || creandoOrdenFinal) return

    const valorAcordado = Number(
      solicitudNegociacion.oferta_repartidor || solicitudNegociacion.oferta_cliente || 1000
    )
    const metodoDomiAcordado = solicitudNegociacion.metodo_pago_domicilio || 'efectivo'
    const metodoProdGuardar = solicitudNegociacion.metodo_pago_productos || 'efectivo_total:exacto'
    const esEfectivoProd = metodoProdGuardar.startsWith('efectivo_total')

    setCreandoOrdenFinal(true)
    try {
      const { data: pedidoCreado, error } = await supabase
        .from('pedidos')
        .insert([{
          cliente_id: perfil.id,
          tienda_id: solicitudNegociacion.tienda_id,
          repartidor_id: solicitudNegociacion.repartidor_id,
          estado_repartidor_tienda: 'postulado',
          items: solicitudNegociacion.items,
          total_productos: Number(solicitudNegociacion.total_productos),
          costo_domicilio: valorAcordado,
          metodo_pago: metodoProdGuardar,
          metodo_pago_domicilio: metodoDomiAcordado,
          pago_confirmado: esEfectivoProd,
          ok_cliente: true,
          ok_repartidor: true,
          ok_tienda: false,
          direccion_entrega: solicitudNegociacion.direccion_entrega || perfil.direccion_texto,
          latitud_entrega: solicitudNegociacion.latitud_entrega ?? latCasa,
          longitud_entrega: solicitudNegociacion.longitud_entrega ?? lngCasa,
          estado: 'negociando_domicilio'
        }])
        .select('id')
        .single()

      if (error) throw error

      await supabase
        .from('solicitudes_domicilio')
        .update({
          estado: 'confirmada',
          turno_negociacion: 'acordado'
        })
        .eq('id', solicitudNegociacion.id)

      if (pedidoCreado?.id) {
        const nomRep = solicitudNegociacion.repartidor?.nombres || 'el domiciliario'
        await registrarEventoChat({
          pedidoId: pedidoCreado.id,
          perfil,
          texto: `🤝 ¡Trato previo cerrado! ${perfil.nombres} y ${nomRep} acordaron $${valorAcordado.toLocaleString('es-CO')} de domicilio pagando por ${formatearMetodoDomi(metodoDomiAcordado)}.`
        })

        if (esEfectivoProd) {
          const billete = metodoProdGuardar.split(':')[1]
          const textoReporteChat =
            billete && billete !== 'exacto' && Number(billete) > 0
              ? `💵 Productos en efectivo: el vecino ${perfil.nombres} pagará con $${Number(billete).toLocaleString('es-CO')}.`
              : `💵 Productos en efectivo: el vecino ${perfil.nombres} pagará con monto exacto.`
          await registrarEventoChat({ pedidoId: pedidoCreado.id, perfil, texto: textoReporteChat })
        } else {
          const nomMetodo = metodoProdGuardar === 'daviplata' ? 'Daviplata' : 'Nequi'
          await registrarEventoChat({
            pedidoId: pedidoCreado.id,
            perfil,
            texto: `📱 El vecino ${perfil.nombres} pagará $${Number(solicitudNegociacion.total_productos).toLocaleString('es-CO')} de productos por ${nomMetodo}. Sube aquí la captura de la transferencia para que la tienda confirme.`
          })
        }
      }

      setSolicitudNegociacion(null)
      sonarAlertaNueva()
      mostrarToast('✅ ¡Trato cerrado! Pedido creado y enviado a la tienda')
      await cargarPedidoActivo()
    } catch (err) {
      alert('Error al crear el pedido tras acordar con el repartidor: ' + err.message)
    } finally {
      setCreandoOrdenFinal(false)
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
    const nuevoValor = Math.min(15000, Math.max(1000, Number(valorPropuesto ?? contraofertaInput) || 1000))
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
      texto: `💬 El vecino ${perfil.nombres} propuso $${nuevoValor.toLocaleString('es-CO')} por el domicilio.`
    })

    mostrarToast(`💸 Propuesta de $${nuevoValor.toLocaleString('es-CO')} enviada al repartidor`)
    setRespondiendoTarifa(false)
    cargarPedidoActivo(true)
  }

  const rechazarOfertaRepartidor = async () => {
    if (!pedidoActivo || respondiendoTarifa) return
    if (!window.confirm('¿Rechazar la tarifa de este repartidor y buscar otro domiciliario?')) return
    setRespondiendoTarifa(true)

    const idPed = pedidoActivo.id
    const nombreRep = pedidoActivo.repartidor?.nombres || 'el repartidor'

    setPedidoActivo((prev) => ({
      ...prev,
      repartidor_id: null,
      repartidor: null,
      costo_domicilio: 1000,
      ok_tienda: false,
      ok_repartidor: false,
      ok_cliente: false,
      estado: 'buscando_repartidor',
      estado_repartidor_tienda: 'sin_postular'
    }))

    await supabase
      .from('pedidos')
      .update({
        repartidor_id: null,
        costo_domicilio: 1000,
        ok_tienda: false,
        ok_repartidor: false,
        ok_cliente: false,
        estado: 'buscando_repartidor',
        estado_repartidor_tienda: 'sin_postular'
      })
      .eq('id', idPed)

    await registrarEventoChat({
      pedidoId: idPed,
      perfil,
      texto: `⚠️ El vecino ${perfil.nombres} no acordó el envío con ${nombreRep}. Se busca otro domiciliario.`
    })

    mostrarToast('🔄 Repartidor liberado, buscando otro disponible...')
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
      const payloadPaso1 = {
        estrellas_repartidor: estrellasRep
      }
      if (comentarioResena.trim()) {
        payloadPaso1.comentario = comentarioResena.trim()
      }

      await guardarResenaCliente(pedidoPorCalificar, payloadPaso1)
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
      const payloadPaso2 = {
        estrellas_tienda: estrellasTienda
      }
      if (pedidoPorCalificar.repartidor_id && estrellasRep > 0) {
        payloadPaso2.estrellas_repartidor = estrellasRep
      }
      if (comentarioResena.trim()) {
        payloadPaso2.comentario = comentarioResena.trim()
      }

      await guardarResenaCliente(pedidoPorCalificar, payloadPaso2)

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

  const acuerdoListo = Boolean(
    pedidoActivo &&
    pedidoActivo.ok_tienda &&
    pedidoActivo.ok_repartidor &&
    pedidoActivo.ok_cliente
  )

  const esperandoPropuestaRepartidor = Boolean(
    pedidoActivo &&
    pedidoActivo.ok_tienda &&
    !pedidoActivo.ok_repartidor &&
    !pedidoActivo.ok_cliente
  )

  const repartidorPropusoTarifa = Boolean(
    pedidoActivo &&
    pedidoActivo.ok_tienda &&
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
  const esperandoValidacionPagoTienda = Boolean(esDigitalActivo && !pedidoActivo.pago_confirmado)

  const infoEfectivoActivo = pedidoActivo?.metodo_pago?.startsWith('efectivo_total')
    ? pedidoActivo.metodo_pago.split(':')[1]
    : null

  const contextoMascota = pedidoPorCalificar
    ? 'calificando'
    : solicitudNegociacion
      ? 'negociando'
      : pedidoActivo
        ? (!acuerdoListo ? 'negociando' : 'en_camino')
        : estaEnOtroBarrio
          ? 'visitando_barrio'
          : tiendaSel
            ? 'catalogo'
            : 'explorando'

  const mostrarAvisoGpsSoloError =
    estadoGps === 'denegado' || estadoGps === 'error' || estadoGps === 'no_soportado'

  return (
    <div style={st.container}>
      {toastAviso && (
        <div className="anim-card" style={st.toastFloat}>
          <Zap size={15} color="#fbbf24" /> {toastAviso}
        </div>
      )}

      {/* MODAL BLOQUEANTE OBLIGATORIO AL ENTREGAR PEDIDO */}
      {pedidoPorCalificar && (
        <div style={st.modalOverlay}>
          {pasoCalificacion === 'domicilio' && pedidoPorCalificar.repartidor_id ? (
            <form onSubmit={avanzarCalificacionDomicilio} className="anim-card" style={st.resenaModalBox}>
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
                    onClick={() => { setEstrellasRep(n); setErrorResena('') }}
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

              <button type="submit" disabled={enviandoResena} style={{ ...st.btnPedir, width: '100%', marginTop: '12px' }}>
                {enviandoResena ? 'Guardando...' : 'Siguiente: Calificar Tienda →'}
              </button>
            </form>
          ) : (
            <form onSubmit={finalizarCalificacionTienda} className="anim-card" style={st.resenaModalBox}>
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
                    onClick={() => { setEstrellasTienda(n); setErrorResena('') }}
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

              <button type="submit" disabled={enviandoResena} style={{ ...st.btnPedir, width: '100%', marginTop: '12px' }}>
                {enviandoResena ? 'Guardando...' : 'Completar Calificación'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* MODAL CHAT PRE-COMPRA CON LA TIENDA */}
      {modalChatPrecompra && tiendaSel && (
        <div style={st.modalOverlay}>
          <div className="anim-card" style={{ ...st.modalBox, maxWidth: '440px', padding: '14px', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #fed7aa', paddingBottom: '8px', marginBottom: '8px' }}>
              <div>
                <span style={st.badge}>CONSULTA DIRECTA</span>
                <h3 style={{ margin: '4px 0 0', fontSize: '15.5px', fontWeight: '800', color: '#0f172a' }}>
                  Chat con {tiendaSel.nombre_tienda}
                </h3>
              </div>
              <button type="button" onClick={regresarConFlecha} style={st.btnCloseModal}><X size={16} /></button>
            </div>

            <div style={{ fontSize: '11.5px', color: '#7c2d12', backgroundColor: '#fff7ed', padding: '7px 10px', borderRadius: '10px', border: '1px solid #fed7aa', marginBottom: '8px' }}>
              💬 Pregunta por productos que no veas en el catálogo. Cuando la tienda te envíe la propuesta, negociarás tarifa y método de pago con el repartidor antes de confirmar.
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
                            🛍️ Producto listo para negociar envío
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
                              2. Pago del domicilio (al repartidor):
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
                              <Bike size={14} />{' '}
                              {confirmandoPropuestaId === m.id
                                ? 'Buscando repartidor...'
                                : `Negociar con repartidor ($${totalEstProp.toLocaleString('es-CO')})`}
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

      <div className="anim-card" style={st.card}>
        <div style={st.header}>
          <div style={{ flex: 1, paddingRight: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={st.badge}>VECINO • 2 KM</span>
              <button
                type="button"
                onClick={abrirMisResenasCliente}
                style={st.starPillBtn}
                title="Ver las reseñas que tiendas y repartidores han dejado sobre ti"
              >
                <Star size={12} fill="#f59e0b" color="#f59e0b" /> {promedioCliente || 'Nuevo'} ({misResenasComoCliente.length})
              </button>
            </div>
            <h2 style={{ margin: '6px 0 2px', fontSize: '21px', fontWeight: '800', color: '#0f172a' }}>Hola, {perfil.nombres}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <small style={{ color: '#64748b', fontWeight: '500' }}>🏠 {perfil.direccion_texto}</small>
              {onAbrirEditarCasa && (
                <button
                  type="button"
                  onClick={manejarClickCambiarDireccion}
                  style={bloqueoDir.bloqueado ? st.btnEditDirLocked : st.btnEditDirMini}
                  title={
                    bloqueoDir.bloqueado
                      ? `Podrás cambiar tu dirección nuevamente el ${bloqueoDir.fechaDisponible}`
                      : bloqueoDir.enPeriodoGracia
                        ? 'Período de gracia inicial (24h) para corregir tu dirección'
                        : 'Cambiar dirección de tu casa (1 vez cada 30 días)'
                  }
                >
                  {bloqueoDir.bloqueado ? (
                    <>
                      <Lock size={10} /> Bloqueada ({bloqueoDir.diasRestantes}d)
                    </>
                  ) : bloqueoDir.enPeriodoGracia ? (
                    <>
                      <Edit3 size={11} /> Corregir dirección (Gracia 24h)
                    </>
                  ) : (
                    <>
                      <Edit3 size={11} /> Cambiar dirección
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <button type="button" onClick={abrirHistorialChats} style={st.btnHistorial}>
              <History size={13} /> Historial
            </button>
            <button onClick={onCerrarSesion} style={st.btnSalir}>Salir</button>
          </div>
        </div>

        {mostrarAvisoGpsSoloError && (
          <AvisoGpsObligatorio
            estadoGps={estadoGps}
            precision={precision}
            errorDetalle={errorDetalle}
            onReintentar={reintentarGps}
            rolTexto="cliente / vecino"
          />
        )}

        {!pedidoActivo && !solicitudNegociacion && estaEnOtroBarrio && (
          <div style={st.bannerOtroBarrio}>
            <MapPin size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <div>
              <strong>Estás explorando otro barrio ({distanciaDeCasaKm.toFixed(1)} km de tu casa).</strong> Puedes ver las tiendas abiertas de esta zona, pero <strong>no puedes realizar pedidos</strong> porque tu casa registrada pertenece a otro sector.
            </div>
          </div>
        )}

        <MascotaVecina estadoContexto={contextoMascota} nombreUsuario={perfil.nombres} />

        {/* MODAL HISTORIAL DE CHATS Y EVIDENCIAS DE ENTREGA */}
        {modalHistorial && (
          <div style={st.modalOverlay}>
            <div className="anim-card" style={{ ...st.modalBox, maxWidth: '450px', maxHeight: '88vh', overflowY: 'auto' }}>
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
                          onClick={() => setPedidoHistorialSel(h)}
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
                      <div style={{ backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '12px', padding: '10px', fontSize: '12px' }}>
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
            <form onSubmit={cancelarPedidoCliente} className="anim-card" style={st.modalBox}>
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
            <div className="anim-card" style={st.modalBox}>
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

        {/* PASO PREVIO OBLIGATORIO: NEGOCIAR TARIFA Y MÉTODO DE PAGO CON REPARTIDOR ANTES DE CREAR EL PEDIDO */}
        {!pedidoPorCalificar && !pedidoActivo && solicitudNegociacion ? (
          <div className="anim-card" style={st.pedidoBox}>
            <div style={st.estadoBanner}>
              <Handshake size={22} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '11.5px', fontWeight: '700', opacity: 0.9 }}>
                  Paso previo • {solicitudNegociacion.tienda?.nombre_tienda}
                </div>
                <strong style={{ fontSize: '14.5px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                  NEGOCIANDO ENVÍO Y MÉTODO DE PAGO
                </strong>
              </div>
            </div>

            <div style={st.acuerdoPendBox}>
              <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#78350f', marginBottom: '6px' }}>
                📋 El pedido aún NO se envía a la tienda hasta que acuerdes con el domiciliario:
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', backgroundColor: '#ffffff', padding: '10px', borderRadius: '11px', border: '1px solid #fde68a' }}>
                <div>
                  💵 Tu oferta actual de envío:{' '}
                  <strong style={{ color: '#ea580c', fontSize: '14px' }}>
                    ${Number(solicitudNegociacion.oferta_cliente).toLocaleString('es-CO')}
                  </strong>
                </div>
                <div>
                  💳 Método de pago para el domicilio:{' '}
                  <strong>{formatearMetodoDomi(solicitudNegociacion.metodo_pago_domicilio)}</strong>
                </div>
                <div>
                  🛍️ Productos ({solicitudNegociacion.items?.length || 0}):{' '}
                  <strong>${Number(solicitudNegociacion.total_productos).toLocaleString('es-CO')}</strong>
                </div>
              </div>

              {!solicitudNegociacion.repartidor_id ? (
                <div style={{ marginTop: '10px', padding: '11px', backgroundColor: '#ffffff', borderRadius: '12px', border: '1.5px dashed #f59e0b' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#92400e', marginBottom: '6px' }}>
                    🛵 Buscando domiciliario disponible en tu sector (2 km)...
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '8px' }}>
                    Si deseas atraer un repartidor más rápido, puedes ajustar tu oferta o el método de pago:
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px', marginBottom: '8px' }}>
                    {METODOS_DOMICILIO.map((md) => (
                      <button
                        key={md.id}
                        type="button"
                        onClick={() => setMetodoDomiNegociando(md.id)}
                        style={metodoDomiNegociando === md.id ? st.pagoBtnOn : st.pagoBtnOff}
                      >
                        {md.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '7px' }}>
                    {[1000, 1500, 2000, 2500, 3000, 4000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setContraofertaPreInput(val)}
                        style={Number(contraofertaPreInput) === val ? st.domiPillOn : st.domiPillOff}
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
                        value={contraofertaPreInput}
                        onChange={(e) => setContraofertaPreInput(e.target.value)}
                        style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0', fontSize: '14px', fontWeight: '800', outline: 'none' }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => actualizarSolicitudPrePedido({ nuevaOferta: contraofertaPreInput, nuevoMetodoDomi: metodoDomiNegociando })}
                      disabled={respondiendoTarifa}
                      style={st.btnContraoferta}
                    >
                      Actualizar oferta
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '10px', padding: '12px', backgroundColor: '#ffffff', borderRadius: '14px', border: '2px solid #16a34a' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>
                      🛵 {solicitudNegociacion.repartidor?.nombres} {solicitudNegociacion.repartidor?.apellidos}
                    </strong>
                    {solicitudNegociacion.repartidor && (
                      <button
                        type="button"
                        onClick={() => abrirResenasRepartidor(solicitudNegociacion.repartidor)}
                        style={st.btnVerResenasMini}
                      >
                        ⭐ {ratingsRepartidores[solicitudNegociacion.repartidor.id]
                          ? `${(ratingsRepartidores[solicitudNegociacion.repartidor.id].suma / ratingsRepartidores[solicitudNegociacion.repartidor.id].total).toFixed(1)}`
                          : 'Ver reseñas'}
                      </button>
                    )}
                  </div>

                  {Array.isArray(solicitudNegociacion.metodos_repartidor) && solicitudNegociacion.metodos_repartidor.length > 0 && (
                    <div style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', marginTop: '4px' }}>
                      Recibe para el envío: {solicitudNegociacion.metodos_repartidor.map(formatearMetodoDomi).join(' • ')}
                    </div>
                  )}

                  {solicitudNegociacion.turno_negociacion === 'cliente' ? (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#92400e', marginBottom: '8px' }}>
                        Propone cobrar{' '}
                        <strong style={{ color: '#16a34a', fontSize: '15px' }}>
                          ${Number(solicitudNegociacion.oferta_repartidor || solicitudNegociacion.oferta_cliente).toLocaleString('es-CO')}
                        </strong>{' '}
                        por <strong>{formatearMetodoDomi(solicitudNegociacion.metodo_pago_domicilio)}</strong>:
                      </div>

                      <button
                        type="button"
                        onClick={aceptarTratoYCrearPedido}
                        disabled={creandoOrdenFinal}
                        style={{ ...st.btnPedir, width: '100%', padding: '12px', fontSize: '13.5px', marginBottom: '8px', background: '#16a34a', boxShadow: '0 4px 12px rgba(22,163,74,0.28)' }}
                      >
                        <ShieldCheck size={17} />{' '}
                        {creandoOrdenFinal
                          ? 'Creando pedido...'
                          : `Aceptar $${Number(solicitudNegociacion.oferta_repartidor || solicitudNegociacion.oferta_cliente).toLocaleString('es-CO')} y enviar pedido`}
                      </button>

                      <div style={{ fontSize: '11px', fontWeight: '800', color: '#475569', marginBottom: '5px' }}>
                        O contraoferta tarifa y/o método de pago:
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', marginBottom: '6px' }}>
                        {METODOS_DOMICILIO.filter((m) => m.id !== 'cualquiera').map((md) => (
                          <button
                            key={md.id}
                            type="button"
                            onClick={() => setMetodoDomiNegociando(md.id)}
                            style={metodoDomiNegociando === md.id ? st.miniPayOn : st.miniPayOff}
                          >
                            {md.label}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        {[1000, 1500, 2000, 2500, 3000, 4000].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setContraofertaPreInput(val)}
                            style={Number(contraofertaPreInput) === val ? st.domiPillOn : st.domiPillOff}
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
                            value={contraofertaPreInput}
                            onChange={(e) => setContraofertaPreInput(e.target.value)}
                            style={{ border: 'none', background: 'transparent', width: '100%', padding: '8px 0', fontSize: '14px', fontWeight: '800', outline: 'none' }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => actualizarSolicitudPrePedido({ nuevaOferta: contraofertaPreInput, nuevoMetodoDomi: metodoDomiNegociando })}
                          disabled={respondiendoTarifa}
                          style={st.btnContraoferta}
                        >
                          Contraofertar
                        </button>
                        <button
                          type="button"
                          onClick={rechazarRepartidorEnPreNegociacion}
                          disabled={respondiendoTarifa}
                          style={st.btnRechazarDomi}
                          title="Rechazar y buscar otro repartidor"
                        >
                          <XCircle size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: '700', color: '#92400e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span>
                        ⏳ Esperando respuesta de {solicitudNegociacion.repartidor?.nombres} a tu oferta de{' '}
                        <strong>${Number(solicitudNegociacion.oferta_cliente).toLocaleString('es-CO')}</strong> ({formatearMetodoDomi(solicitudNegociacion.metodo_pago_domicilio)})...
                      </span>
                      <button type="button" onClick={rechazarRepartidorEnPreNegociacion} style={st.btnCancelarBusquedaMini}>
                        Cambiar repartidor
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={st.resumenBox}>
              <strong style={{ color: '#0f172a' }}>Canasta lista para enviar al cerrar trato:</strong>
              {(solicitudNegociacion.items || []).map((it, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginTop: '5px', color: '#334155' }}>
                  <span>{it.cantidad}x {it.nombre}</span>
                  <span style={{ fontWeight: '600' }}>${(it.precio * it.cantidad).toLocaleString('es-CO')}</span>
                </div>
              ))}
              <hr style={{ border: 'none', borderTop: '1px solid #fed7aa', margin: '10px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', fontSize: '15px', color: '#ea580c' }}>
                <span>Total estimado (Productos + Envío):</span>
                <span>
                  ${(
                    Number(solicitudNegociacion.total_productos || 0) +
                    Number(solicitudNegociacion.oferta_repartidor || solicitudNegociacion.oferta_cliente || 1000)
                  ).toLocaleString('es-CO')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={cancelarSolicitudPreNegociacion}
              disabled={respondiendoTarifa}
              style={st.btnCancelarPedidoFull}
            >
              <XCircle size={15} /> Cancelar negociación y volver
            </button>
          </div>
        ) : !pedidoPorCalificar && pedidoActivo ? (
          /* SEGUIMIENTO DE PEDIDO ACTIVO */
          <div className="anim-card" style={st.pedidoBox}>
            <div style={st.estadoBanner}>
              <Clock size={22} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '12px', fontWeight: '600', opacity: 0.9 }}>Pedido en {pedidoActivo.tienda?.nombre_tienda}:</div>
                <strong style={{ fontSize: '15px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                  {esperandoValidacionPagoTienda
                    ? 'VALIDANDO TRANSFERENCIA'
                    : !pedidoActivo.ok_tienda
                      ? 'TIENDA CONFIRMANDO ORDEN'
                      : !acuerdoListo
                        ? 'NEGOCIANDO VALOR DE DOMICILIO'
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
                💵 Domicilio acordado: <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>{' '}
                {pedidoActivo.metodo_pago_domicilio && (
                  <span>• Pago envío: <strong>{formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}</strong></span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', fontWeight: '800' }}>
                {esDigitalActivo && (
                  <span style={pedidoActivo.pago_confirmado ? st.chipOk : st.chipWait}>
                    {pedidoActivo.pago_confirmado ? '✅ Pago confirmado' : '⏳ Validando pago'}
                  </span>
                )}
                <span style={pedidoActivo.ok_repartidor ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_repartidor ? '✅ Tarifa repartidor' : '⏳ Tarifa repartidor'}
                </span>
                <span style={pedidoActivo.ok_cliente ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_cliente ? '✅ Tú aceptaste' : '⏳ Tu confirmación'}
                </span>
                <span style={pedidoActivo.ok_tienda ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_tienda ? '✅ Tienda confirmó' : '⏳ Tienda alistando'}
                </span>
              </div>

              {esperandoPropuestaRepartidor && (
                <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: '700', color: '#92400e' }}>
                  🛵 ¡La tienda ya escogió a tu domiciliario! En segundos te enviará el valor del domicilio para que lo apruebes o negocies.
                </div>
              )}

              {repartidorPropusoTarifa && (
                <div style={{ marginTop: '10px', padding: '11px', backgroundColor: '#ffffff', borderRadius: '12px', border: '1.5px solid #f59e0b' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#92400e', marginBottom: '8px' }}>
                    🛵 Tu domiciliario propone cobrar <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong> por el envío:
                  </div>

                  <button
                    onClick={aceptarPropuestaRepartidor}
                    disabled={respondiendoTarifa}
                    style={{ ...st.btnPedir, width: '100%', padding: '11px', fontSize: '13px', marginBottom: '8px', background: '#16a34a', boxShadow: '0 4px 12px rgba(22,163,74,0.25)' }}
                  >
                    <ShieldCheck size={16} /> Aceptar ${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} y arrancar
                  </button>

                  <div style={{ fontSize: '11px', fontWeight: '800', color: '#475569', marginBottom: '5px' }}>
                    O propón otro valor ($1.000 - $15.000):
                  </div>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '7px' }}>
                    {[1000, 1500, 2000, 2500, 3000, 4000, 5000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setContraofertaInput(val)}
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
                    <button onClick={() => enviarContraofertaDomi()} disabled={respondiendoTarifa} style={st.btnContraoferta}>
                      Proponer
                    </button>
                    <button onClick={rechazarOfertaRepartidor} disabled={respondiendoTarifa} style={st.btnRechazarDomi} title="Rechazar y buscar otro repartidor">
                      <XCircle size={15} />
                    </button>
                  </div>
                </div>
              )}

              {pedidoActivo.ok_tienda && pedidoActivo.ok_cliente && !pedidoActivo.ok_repartidor && (
                <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: '700', color: '#92400e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>⏳ Enviaste propuesta de <strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>. Esperando respuesta...</span>
                  <button type="button" onClick={rechazarOfertaRepartidor} style={st.btnCancelarBusquedaMini}>
                    Cambiar repartidor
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
                    {!pedidoActivo.ok_tienda
                      ? 'Trato cerrado contigo — esperando que la tienda confirme el despacho'
                      : !acuerdoListo
                        ? 'Acordando tarifa de envío...'
                        : 'Autorizado y en marcha'}
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '13px', color: '#9a3412', backgroundColor: '#ffedd5', border: '1px solid #fed7aa', padding: '11px', borderRadius: '12px', margin: 0, fontWeight: '600' }}>
                {esperandoValidacionPagoTienda
                  ? '📸 Sube en el chat de abajo la captura de tu transferencia. Apenas la tienda confirme el pago, despachará tu orden.'
                  : '🔔 Pedido enviado. La tienda está confirmando el despacho con tu domiciliario...'}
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
              <hr style={{ border: 'none', borderTop: '1px solid #fed7aa', margin: '10px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#475569' }}>
                <span>Domicilio barrio ({formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}):</span>
                <span>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', marginTop: '6px', fontSize: '16px', color: '#ea580c' }}>
                <span>Total:</span>
                <span>${(Number(pedidoActivo.total_productos) + Number(pedidoActivo.costo_domicilio)).toLocaleString('es-CO')}</span>
              </div>

              {pedidoActivo.metodo_pago?.startsWith('efectivo_total') && (
                <div style={{ marginTop: '10px', padding: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '10px', fontSize: '12px', color: '#166534' }}>
                  💵 <strong>Pago en efectivo:</strong>{' '}
                  {infoEfectivoActivo && infoEfectivoActivo !== 'exacto' && Number(infoEfectivoActivo) > 0
                    ? `Pagas con $${Number(infoEfectivoActivo).toLocaleString('es-CO')}.`
                    : 'Pagas con monto exacto.'}
                </div>
              )}

              {pedidoActivo.metodo_pago === 'nequi' && (
                <div style={{ marginTop: '10px', padding: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', fontSize: '12px', color: '#92400e', lineHeight: '1.45' }}>
                  <div>
                    📱 Transfiere <strong>${Number(pedidoActivo.total_productos).toLocaleString('es-CO')}</strong> al <strong>Nequi</strong> de la tienda:{' '}
                    <strong>{pedidoActivo.tienda?.nequi || 'Solicítalo en el chat'}</strong>
                  </div>
                  {pedidoActivo.tienda?.titular_nequi && (
                    <div>
                      👤 Titular de la cuenta: <strong>{pedidoActivo.tienda.titular_nequi}</strong>
                    </div>
                  )}
                  <div style={{ marginTop: '3px' }}>
                    🛵 El domicilio (<strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>) se paga por <strong>{formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}</strong> al repartidor.
                  </div>
                </div>
              )}

              {pedidoActivo.metodo_pago === 'daviplata' && (
                <div style={{ marginTop: '10px', padding: '10px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', fontSize: '12px', color: '#991b1b', lineHeight: '1.45' }}>
                  <div>
                    🔴 Transfiere <strong>${Number(pedidoActivo.total_productos).toLocaleString('es-CO')}</strong> al <strong>Daviplata</strong> de la tienda:{' '}
                    <strong>{pedidoActivo.tienda?.daviplata || 'Solicítalo en el chat'}</strong>
                  </div>
                  {pedidoActivo.tienda?.titular_daviplata && (
                    <div>
                      👤 Titular de la cuenta: <strong>{pedidoActivo.tienda.titular_daviplata}</strong>
                    </div>
                  )}
                  <div style={{ marginTop: '3px' }}>
                    🛵 El domicilio (<strong>${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}</strong>) se paga por <strong>{formatearMetodoDomi(pedidoActivo.metodo_pago_domicilio)}</strong> al repartidor.
                  </div>
                </div>
              )}
            </div>

            <ChatPedido pedidoId={pedidoActivo.id} perfil={perfil} />

            {puedeCancelarCliente && (
              <button
                type="button"
                onClick={() => {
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '10px 0 12px', gap: '8px', flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0, fontSize: '15px', color: '#1e293b', fontWeight: '800' }}>
                {estaEnOtroBarrio ? 'Tiendas en esta zona (Solo vista)' : 'Tiendas abiertas (2 km)'}
              </h4>
              <div style={{ display: 'flex', gap: '5px' }}>
                <button
                  type="button"
                  onClick={() => setSoloTiendasFav(false)}
                  style={!soloTiendasFav ? st.favFilterOn : st.favFilterOff}
                >
                  Todas ({tiendas.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSoloTiendasFav(true)}
                  style={soloTiendasFav ? st.favFilterHeartOn : st.favFilterOff}
                >
                  <Heart size={12} fill={soloTiendasFav ? '#ffffff' : '#ef4444'} color={soloTiendasFav ? '#ffffff' : '#ef4444'} /> Favoritas ({tiendas.filter((t) => tiendasFavIds.has(t.id)).length})
                </button>
              </div>
            </div>

            {tiendasVisibles.length === 0 && (
              <p style={{ textAlign: 'center', color: '#78716c', padding: '28px 16px', fontSize: '14px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1px dashed #fed7aa' }}>
                {soloTiendasFav
                  ? 'Aún no has marcado tiendas favoritas. Toca el corazón ❤️ en cualquier tienda para guardarla aquí.'
                  : 'No hay tiendas abiertas en un radio de 2 km aún.'}
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {tiendasVisibles.map((t) => {
                const rat = ratingsTiendas[t.id]
                const promedio = rat ? (rat.suma / rat.total).toFixed(1) : 'Sin calif.'
                const esFav = tiendasFavIds.has(t.id)
                return (
                  <div key={t.id} onClick={() => seleccionarTienda(t)} style={t.esNueva ? st.tiendaCardNueva : st.tiendaCard}>
                    {t.foto_fachada_url ? (
                      <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaImg} />
                    ) : (
                      <div style={{ ...st.tiendaImg, backgroundColor: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: '#ea580c' }}>
                        {t.nombre_tienda?.charAt(0)}
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '15px', color: '#0f172a' }}>{t.nombre_tienda}</strong>
                        {t.esNueva && (
                          <span className="float-pill" style={st.newBadge}><Sparkles size={11} /> NUEVA TIENDA</span>
                        )}
                        {!t.habilitadaParaPedir && (
                          <span style={st.soloVistaBadge}>Solo vista (otro barrio)</span>
                        )}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{t.direccion_texto}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '12px', flexWrap: 'wrap' }}>
                        <span style={{ color: '#ea580c', fontWeight: '800' }}>
                          {t.distancia < 1 ? `${(t.distancia * 1000).toFixed(0)} m` : `${t.distancia.toFixed(1)} km`}
                        </span>
                        <span style={{ color: '#cbd5e1' }}>•</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: '800', color: '#d97706' }}>
                          <Star size={12} fill="#f59e0b" color="#f59e0b" /> {promedio}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => abrirResenasTienda(e, t)}
                          style={st.btnLeerResenas}
                        >
                          <MessageSquareText size={11} /> Reseñas ({rat?.total || 0})
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={(e) => toggleTiendaFavorita(e, t.id)}
                        style={esFav ? st.heartBtnOn : st.heartBtnOff}
                        title={esFav ? 'Quitar tienda de favoritos' : 'Agregar tienda a favoritos'}
                      >
                        <Heart size={16} fill={esFav ? '#ef4444' : 'none'} color={esFav ? '#ef4444' : '#94a3b8'} />
                      </button>
                      <ChevronRight size={20} color="#f97316" />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : !pedidoPorCalificar && tiendaSel && (
          /* CATÁLOGO DE LA TIENDA */
          <div className="anim-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button onClick={regresarConFlecha} style={st.btnVolver}>
                <ArrowLeft size={14} /> Tiendas
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    empujarHistorialVista('chat_precompra')
                    setModalChatPrecompra(true)
                    setTimeout(() => finChatPrecompraRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
                  }}
                  style={st.btnPreguntarTienda}
                >
                  <MessageCircle size={13} /> Preguntar a la tienda
                  {mensajesPrecompra.length > 0 && (
                    <span style={st.badgeMiniChatCount}>{mensajesPrecompra.length}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => toggleTiendaFavorita(e, tiendaSel.id)}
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

            <h3 style={{ margin: '10px 0 10px', fontSize: '19px', fontWeight: '800', color: '#0f172a' }}>{tiendaSel.nombre_tienda}</h3>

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
                onClick={() => setSoloProductosFav((v) => !v)}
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
                    <button key={cat} type="button" onClick={() => setCategoriaFiltro(cat)} style={activo ? st.catChipActive : st.catChip}>
                      {cat} ({conteo})
                    </button>
                  )
                })}
              </div>
            )}

            <div style={{ marginTop: '10px', marginBottom: '16px' }}>
              {productos.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 12px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1px dashed #fed7aa' }}>
                  <p style={{ color: '#7c2d12', margin: '0 0 10px', fontSize: '13px' }}>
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
                <p style={{ color: '#78716c', textAlign: 'center', padding: '20px 12px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px' }}>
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
                      <div key={p.id} className="anim-card" style={cant > 0 ? st.gridCardSelected : st.gridCard}>
                        <div style={st.gridImgWrapper}>
                          {p.foto_url ? (
                            <img src={p.foto_url} alt={p.nombre} style={st.gridImg} />
                          ) : (
                            <div style={st.gridPlaceholder}><Package size={26} color="#fdba74" /></div>
                          )}
                          <span style={st.gridCatBadge}>{p.categoria || 'General'}</span>

                          <button
                            type="button"
                            onClick={(e) => toggleProductoFavorito(e, p)}
                            style={st.gridFavBtn}
                            title={esProdFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                          >
                            <Heart size={14} fill={esProdFav ? '#ef4444' : 'none'} color={esProdFav ? '#ef4444' : '#475569'} />
                          </button>

                          {cant > 0 && <span style={st.gridQtyBadge}>{cant}</span>}
                        </div>

                        <div style={{ padding: '8px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div>
                            <div style={st.gridTitle}>{p.nombre}</div>
                            <div style={st.gridPrice}>${Number(p.precio).toLocaleString('es-CO')}</div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '8px' }}>
                            {cant > 0 ? (
                              <>
                                <button onClick={() => modificarCantidad(p, -1)} style={st.btnCantGrid}><Minus size={14} /></button>
                                <strong style={{ minWidth: '18px', textAlign: 'center', fontSize: '14px' }}>{cant}</strong>
                                <button onClick={() => modificarCantidad(p, 1)} style={st.btnCantAddGrid}><Plus size={14} /></button>
                              </>
                            ) : (
                              <button onClick={() => modificarCantidad(p, 1)} style={st.btnAgregarFull}>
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
                      <div key={p.id} style={st.prodRow}>
                        {p.foto_url ? (
                          <img src={p.foto_url} alt={p.nombre} style={st.prodImg} />
                        ) : (
                          <div style={{ ...st.prodImg, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed', flexShrink: 0 }}>
                            <Package size={20} color="#fdba74" />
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
                              <button onClick={() => modificarCantidad(p, -1)} style={st.btnCant}><Minus size={14} /></button>
                              <strong style={{ minWidth: '18px', textAlign: 'center' }}>{cant}</strong>
                            </>
                          )}
                          <button onClick={() => modificarCantidad(p, 1)} style={st.btnCantAdd}><Plus size={14} /></button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {itemsCarrito.length > 0 && (
              <div className="anim-card" style={st.checkoutBox}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: '800', color: '#1e293b', display: 'block', marginBottom: '6px' }}>
                    1. Método de pago de productos (para la tienda):
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setMetodoPago('efectivo_total')}
                      style={metodoPago === 'efectivo_total' ? st.pagoBtnOn : st.pagoBtnOff}
                    >
                      💵 Efectivo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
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
                        setMetodoPago('daviplata')
                        setPagoConEfectivo('')
                      }}
                      style={metodoPago === 'daviplata' ? st.pagoBtnOn : st.pagoBtnOff}
                    >
                      🔴 Daviplata
                    </button>
                  </div>
                </div>

                {metodoPago === 'nequi' && (
                  <div style={st.digitalPreviewBox}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#92400e', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <CreditCard size={14} color="#d97706" /> Datos Nequi de {tiendaSel.nombre_tienda}:
                    </div>
                    <div style={{ fontSize: '13px', color: '#0f172a', marginTop: '4px' }}>
                      Número: <strong>{tiendaSel.nequi || 'Solicítalo en el chat al enviar'}</strong>
                    </div>
                    {tiendaSel.titular_nequi && (
                      <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '2px' }}>
                        Titular: <strong>{tiendaSel.titular_nequi}</strong>
                      </div>
                    )}
                    <div style={{ fontSize: '11px', color: '#78350f', marginTop: '5px' }}>
                      Transfieres <strong>${totalProductos.toLocaleString('es-CO')}</strong> de productos cuando cierres trato con el repartidor.
                    </div>
                  </div>
                )}

                {metodoPago === 'daviplata' && (
                  <div style={{ ...st.digitalPreviewBox, backgroundColor: '#fef2f2', borderColor: '#fecaca' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <CreditCard size={14} color="#dc2626" /> Datos Daviplata de {tiendaSel.nombre_tienda}:
                    </div>
                    <div style={{ fontSize: '13px', color: '#0f172a', marginTop: '4px' }}>
                      Número: <strong>{tiendaSel.daviplata || 'Solicítalo en el chat al enviar'}</strong>
                    </div>
                    {tiendaSel.titular_daviplata && (
                      <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '2px' }}>
                        Titular: <strong>{tiendaSel.titular_daviplata}</strong>
                      </div>
                    )}
                    <div style={{ fontSize: '11px', color: '#7f1d1d', marginTop: '5px' }}>
                      Transfieres <strong>${totalProductos.toLocaleString('es-CO')}</strong> de productos cuando cierres trato con el repartidor.
                    </div>
                  </div>
                )}

                {metodoPago === 'efectivo_total' && (
                  <div style={{ backgroundColor: '#ffffff', padding: '10px 12px', borderRadius: '12px', border: '1.5px solid #fed7aa' }}>
                    <label style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', display: 'block', marginBottom: '6px' }}>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#fff7ed', border: '1.5px solid #fdba74', borderRadius: '10px', padding: '0 10px' }}>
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
                  <label style={{ fontSize: '12.5px', fontWeight: '800', color: '#7c2d12', display: 'block', marginBottom: '6px' }}>
                    2. 🛵 ¿Cómo pagarás el domicilio al repartidor?
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px', marginBottom: '9px' }}>
                    {METODOS_DOMICILIO.map((md) => (
                      <button
                        key={md.id}
                        type="button"
                        onClick={() => setMetodoPagoDomi(md.id)}
                        style={metodoPagoDomi === md.id ? st.pagoBtnOn : st.pagoBtnOff}
                      >
                        {md.label}
                      </button>
                    ))}
                  </div>

                  <label style={{ fontSize: '12px', fontWeight: '800', color: '#7c2d12', display: 'block', marginBottom: '5px' }}>
                    💸 Tu oferta inicial por el envío (Base $1.000):
                  </label>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    {[1000, 1500, 2000, 2500, 3000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setOfertaInicialDomi(val)}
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

                <div style={{ fontSize: '12px', color: '#7c2d12', backgroundColor: '#ffedd5', padding: '8px 10px', borderRadius: '10px', fontWeight: '700' }}>
                  🤝 Primero negocias tarifa y método de pago con el domiciliario; apenas acepten el trato, el pedido se crea y llega a la tienda.
                </div>

                {motivoBloqueoPedido ? (
                  <div style={st.btnPedirBloqueado}>
                    <Lock size={15} /> No disponible fuera de tu casa / barrio
                  </div>
                ) : (
                  <button onClick={confirmarPedido} disabled={enviando} style={st.btnPedir}>
                    <Bike size={18} /> {enviando ? 'Buscando repartidor...' : `Negociar envío y pedir ($${totalEstimado.toLocaleString('es-CO')})`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', padding: '20px', borderRadius: '24px', boxShadow: '0 14px 36px rgba(15,23,42,0.09)', border: '1px solid #fed7aa', height: 'fit-content' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' },
  badge: { backgroundColor: '#ffedd5', color: '#c2410c', padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', border: '1px solid #fed7aa' },
  starPillBtn: { backgroundColor: '#fffbeb', color: '#92400e', padding: '4px 9px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px', border: '1px solid #fde68a', cursor: 'pointer' },
  btnEditDirMini: { backgroundColor: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74', padding: '2px 7px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  btnEditDirLocked: { backgroundColor: '#f1f5f9', color: '#64748b', border: '1px solid #cbd5e1', padding: '2px 7px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', cursor: 'not-allowed', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  btnHistorial: { backgroundColor: '#fff7ed', color: '#ea580c', border: '1.5px solid #fdba74', padding: '6px 10px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  btnSalir: { backgroundColor: '#18181b', color: '#ffffff', border: 'none', padding: '7px 14px', borderRadius: '10px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' },
  toastFloat: { position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 1200, backgroundColor: '#18181b', color: '#ffffff', padding: '10px 16px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', boxShadow: '0 10px 25px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', gap: '6px', maxWidth: '92vw', textAlign: 'center' },

  btnPreguntarTienda: { backgroundColor: '#18181b', color: '#fbbf24', border: '1.5px solid #f97316', padding: '6px 10px', borderRadius: '10px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' },
  badgeMiniChatCount: { backgroundColor: '#ea580c', color: '#ffffff', fontSize: '10px', fontWeight: '900', padding: '1px 5px', borderRadius: '999px' },
  precompraList: { flex: 1, minHeight: '220px', maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', padding: '6px 2px' },
  preBubbleMine: { alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: '#ea580c', color: '#ffffff', padding: '8px 11px', borderRadius: '14px 14px 3px 14px' },
  preBubbleStore: { alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: '#fffaf5', color: '#0f172a', padding: '9px 11px', borderRadius: '14px 14px 14px 3px', border: '1.5px solid #fed7aa' },
  propuestaClienteCard: { marginTop: '7px', backgroundColor: '#ffffff', border: '1.5px solid #16a34a', borderRadius: '12px', padding: '10px' },
  miniPayOn: { flex: 1, padding: '6px 4px', borderRadius: '8px', border: '1.5px solid #ea580c', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '11px', cursor: 'pointer' },
  miniPayOff: { flex: 1, padding: '6px 4px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '11px', cursor: 'pointer' },
  precompraForm: { display: 'flex', alignItems: 'center', gap: '6px', borderTop: '1px solid #fed7aa', paddingTop: '8px', marginTop: '8px' },
  btnPreAttach: { width: '36px', height: '36px', borderRadius: '10px', border: '1.5px solid #fdba74', backgroundColor: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 },
  btnPreSend: { width: '36px', height: '36px', borderRadius: '10px', border: 'none', backgroundColor: '#ea580c', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 },
  digitalPreviewBox: { backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '12px', padding: '10px 12px' },

  bannerOtroBarrio: { backgroundColor: '#eff6ff', border: '1.5px solid #93c5fd', color: '#1e3a8a', padding: '10px 12px', borderRadius: '14px', fontSize: '12px', lineHeight: '1.4', display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '12px' },
  alertaRestriccionPedido: { backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', color: '#991b1b', padding: '9px 11px', borderRadius: '12px', fontSize: '12px', fontWeight: '700', lineHeight: '1.35', display: 'flex', alignItems: 'flex-start', gap: '7px', marginBottom: '10px' },
  soloVistaBadge: { backgroundColor: '#e2e8f0', color: '#475569', fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '999px' },
  btnPedirBloqueado: { padding: '13px', backgroundColor: '#e2e8f0', color: '#64748b', borderRadius: '14px', fontWeight: '800', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', textAlign: 'center' },

  histChipOn: { padding: '7px 11px', borderRadius: '11px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },
  histChipOff: { padding: '7px 11px', borderRadius: '11px', border: '1.5px solid #fed7aa', backgroundColor: '#fff7ed', color: '#7c2d12', cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' },

  btnCancelarPedidoFull: { width: '100%', padding: '11px', backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '4px' },
  motivoBtnOn: { width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: '11px', border: '1.5px solid #dc2626', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' },
  motivoBtnOff: { width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' },
  btnConfirmCancel: { flex: 1, padding: '12px', backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },

  favFilterOn: { padding: '5px 10px', borderRadius: '10px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  favFilterHeartOn: { padding: '5px 10px', borderRadius: '10px', border: '1.5px solid #ef4444', backgroundColor: '#ef4444', color: '#ffffff', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  favFilterOff: { padding: '5px 10px', borderRadius: '10px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartBtnOn: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #fecaca', backgroundColor: '#fef2f2', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heartBtnOff: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heartPillOn: { backgroundColor: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', padding: '5px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  heartPillOff: { backgroundColor: '#f8fafc', color: '#475569', border: '1.5px solid #e2e8f0', padding: '5px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  favProdFilterOn: { border: '1.5px solid #ef4444', backgroundColor: '#ef4444', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  favProdFilterOff: { border: '1.5px solid #fecaca', backgroundColor: '#fef2f2', padding: '8px 10px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridFavBtn: { position: 'absolute', bottom: '6px', right: '6px', width: '28px', height: '28px', borderRadius: '50%', border: '1px solid #fecaca', backgroundColor: 'rgba(255,255,255,0.92)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' },

  tiendaCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1.5px solid #e2e8f0', borderRadius: '18px', cursor: 'pointer', backgroundColor: '#ffffff' },
  tiendaCardNueva: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '2px solid #f97316', borderRadius: '18px', cursor: 'pointer', backgroundColor: '#fff7ed', boxShadow: '0 6px 18px rgba(249,115,22,0.16)' },
  newBadge: { background: 'linear-gradient(135deg, #f97316 0%, #f59e0b 100%)', color: '#ffffff', fontSize: '10px', fontWeight: '800', padding: '3px 9px', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '3px' },
  tiendaImg: { width: '62px', height: '62px', objectFit: 'cover', borderRadius: '14px', border: '1px solid #fed7aa', flexShrink: 0 },
  btnLeerResenas: { backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', padding: '3px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' },
  btnVerResenasMini: { backgroundColor: '#ffffff', color: '#b45309', border: '1px solid #fde68a', padding: '3px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  btnVolver: { background: '#fff7ed', border: '1.5px solid #fdba74', color: '#ea580c', fontWeight: '800', cursor: 'pointer', padding: '6px 12px', borderRadius: '10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' },

  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.68)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1100, backdropFilter: 'blur(3px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', padding: '20px', borderRadius: '22px', border: '1.5px solid #fed7aa', boxShadow: '0 20px 45px rgba(0,0,0,0.25)' },
  resenaModalBox: { backgroundColor: '#fffbeb', width: '100%', maxWidth: '400px', padding: '20px', borderRadius: '22px', border: '2.5px solid #f59e0b', boxShadow: '0 24px 50px rgba(0,0,0,0.35)' },
  obligatorioTag: { display: 'inline-block', backgroundColor: '#ffedd5', color: '#c2410c', fontSize: '11px', fontWeight: '900', padding: '4px 11px', borderRadius: '999px' },
  errorResenaBox: { marginTop: '8px', padding: '7px 10px', borderRadius: '10px', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '11.5px', fontWeight: '800' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  reviewItem: { padding: '10px 12px', backgroundColor: '#fffaf5', border: '1px solid #fed7aa', borderRadius: '12px' },

  searchWrapper: { flex: 1, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '0 10px' },
  searchInput: { width: '100%', border: 'none', background: 'transparent', padding: '9px 0', fontSize: '13px', outline: 'none', color: '#0f172a' },
  viewToggle: { display: 'flex', backgroundColor: '#fff7ed', padding: '3px', borderRadius: '10px', border: '1px solid #fed7aa' },
  viewBtn: { border: 'none', background: 'transparent', color: '#78716c', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  viewBtnActive: { border: 'none', backgroundColor: '#ea580c', color: '#ffffff', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  catScroll: { display: 'flex', gap: '6px', overflowX: 'auto', padding: '10px 0 2px', scrollbarWidth: 'none' },
  catChip: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#78716c', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  catChipActive: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },

  gridContainer: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' },
  gridCard: { border: '1.5px solid #fed7aa', borderRadius: '16px', overflow: 'hidden', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column' },
  gridCardSelected: { border: '2px solid #ea580c', borderRadius: '16px', overflow: 'hidden', backgroundColor: '#fffaf5', display: 'flex', flexDirection: 'column' },
  gridImgWrapper: { position: 'relative', width: '100%', height: '105px', backgroundColor: '#fff7ed' },
  gridImg: { width: '100%', height: '100%', objectFit: 'cover' },
  gridPlaceholder: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridCatBadge: { position: 'absolute', top: '6px', left: '6px', backgroundColor: 'rgba(15,23,42,0.75)', color: '#ffffff', fontSize: '10px', fontWeight: '700', padding: '2px 7px', borderRadius: '8px' },
  gridQtyBadge: { position: 'absolute', top: '6px', right: '6px', backgroundColor: '#ea580c', color: '#ffffff', fontSize: '11px', fontWeight: '800', minWidth: '22px', height: '22px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridTitle: { fontSize: '13px', fontWeight: '800', color: '#0f172a', lineHeight: '1.25' },
  gridPrice: { color: '#ea580c', fontWeight: '800', fontSize: '14px', marginTop: '3px' },
  btnAgregarFull: { width: '100%', padding: '7px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' },
  btnCantGrid: { flex: 1, height: '30px', borderRadius: '9px', border: '1.5px solid #fed7aa', backgroundColor: '#fff7ed', color: '#ea580c', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAddGrid: { flex: 1, height: '30px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  prodRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px', border: '1.5px solid #f1f5f9', borderRadius: '16px', backgroundColor: '#ffffff' },
  prodImg: { width: '52px', height: '52px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #fed7aa', flexShrink: 0 },
  miniCatTag: { display: 'inline-block', fontSize: '10px', fontWeight: '700', color: '#c2410c', backgroundColor: '#ffedd5', padding: '1px 7px', borderRadius: '6px', marginBottom: '2px' },
  btnCant: { width: '32px', height: '32px', borderRadius: '10px', border: '1.5px solid #fed7aa', backgroundColor: '#fff7ed', color: '#ea580c', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCantAdd: { width: '32px', height: '32px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  checkoutBox: { backgroundColor: '#fff7ed', padding: '14px', borderRadius: '16px', border: '1.5px solid #fed7aa', display: 'flex', flexDirection: 'column', gap: '12px' },
  domiPillOn: { padding: '6px 8px', borderRadius: '8px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', fontWeight: '800', fontSize: '11px', cursor: 'pointer' },
  domiPillOff: { padding: '6px 8px', borderRadius: '8px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#7c2d12', fontWeight: '700', fontSize: '11px', cursor: 'pointer' },
  pagoBtnOn: { flex: 1, padding: '10px 6px', borderRadius: '11px', border: '2px solid #ea580c', backgroundColor: '#ffedd5', color: '#7c2d12', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  pagoBtnOff: { flex: 1, padding: '10px 6px', borderRadius: '11px', border: '1.5px solid #e2e8f0', backgroundColor: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '12px', cursor: 'pointer' },
  btnContraoferta: { backgroundColor: '#18181b', color: '#fbbf24', border: 'none', padding: '9px 12px', borderRadius: '10px', fontWeight: '800', fontSize: '12px', cursor: 'pointer' },
  btnRechazarDomi: { backgroundColor: '#fee2e2', color: '#dc2626', border: 'none', padding: '9px 10px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  btnCancelarBusquedaMini: { backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', padding: '4px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  acuerdoPendBox: { backgroundColor: '#fef3c7', border: '1.5px solid #f59e0b', color: '#78350f', padding: '12px', borderRadius: '14px' },
  acuerdoOkBox: { backgroundColor: '#f0fdf4', border: '1.5px solid #16a34a', color: '#14532d', padding: '12px', borderRadius: '14px' },
  chipOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '8px', border: '1px solid #86efac' },
  chipWait: { backgroundColor: '#ffffff', color: '#b45309', padding: '3px 8px', borderRadius: '8px', border: '1px solid #fcd34d' },
  btnPedir: { flex: 1, padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 6px 16px rgba(234,88,12,0.35)' },
  btnOmitir: { padding: '12px 16px', backgroundColor: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: '700', cursor: 'pointer' },
  starBtnOn: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '1.5px solid #f59e0b', backgroundColor: '#fef3c7', color: '#92400e', fontWeight: '800', cursor: 'pointer', fontSize: '12px' },
  starBtnSelected: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '2px solid #d97706', backgroundColor: '#fde68a', color: '#78350f', fontWeight: '900', cursor: 'pointer', fontSize: '12px' },
  starBtnOff: { flex: 1, padding: '8px 4px', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#64748b', cursor: 'pointer', fontSize: '12px' },
  input: { width: '100%', padding: '11px 13px', borderRadius: '12px', border: '1.5px solid #fde68a', fontSize: '13px', backgroundColor: '#ffffff', marginTop: '6px', boxSizing: 'border-box' },
  pedidoBox: { display: 'flex', flexDirection: 'column', gap: '10px' },
  estadoBanner: { background: 'linear-gradient(135deg, #18181b 0%, #27272a 100%)', color: '#fbbf24', padding: '14px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '12px', border: '1.5px solid #f97316' },
  repInfo: { backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', padding: '11px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#14532d' },
  resumenBox: { border: '1.5px solid #fed7aa', backgroundColor: '#fffaf5', padding: '14px', borderRadius: '14px' }
}