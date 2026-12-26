import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from './supabaseClient'
import {
  Send, Camera, X, Smile, CheckCheck, Sparkles, Lock, AlertTriangle, Image as ImageIcon, Zap, MessageCircle
} from 'lucide-react'

const EMOJIS_CHATS = [
  '👋', '😊', '🙏', '👍', '👌', '🛵', '🏪', '🏠',
  '📦', '🚪', '💵', '💸', '✅', '⏳', '❤️', '😂',
  '🔥', '📍', '🎉', '⚠️', '🤝', '🙌', '💯', '🕒'
]

const RESPUESTAS_RAPIDAS_POR_ROL = {
  repartidor: [
    '🛵 Ya voy saliendo',
    '🏪 Ya estoy en la tienda',
    '📍 Estoy afuera',
    '✅ ¡Gracias, ya entregué!'
  ],
  tienda: [
    '📦 Ya estamos alistando',
    '✅ Pedido listo para recoger',
    '💸 ¿Me regalas el comprobante?',
    '🙏 ¡Gracias por tu compra!'
  ],
  cliente: [
    '🚪 Ya salgo a recibir',
    '💸 Ya te hice la transferencia',
    '📍 Es la casa de al lado',
    '🙏 ¡Muchas gracias!'
  ]
}

const EFECTOS_MSN = [
  { id: 'zumbido', emoji: '📳', titulo: 'Zumbido', textoChat: '📳 ¡ZUMBIDO! Llamando tu atención...', color: '#ea580c', bg: '#ffedd5' },
  { id: 'globo_agua', emoji: '💦', titulo: 'Globo de agua', textoChat: '💦 ¡SPLASH! Te lanzó un globo de agua', color: '#0284c7', bg: '#e0f2fe' },
  { id: 'timbre', emoji: '🔔', titulo: 'Timbre', textoChat: '🔔 ¡DING-DONG! Tocando el timbre', color: '#d97706', bg: '#fef3c7' },
  { id: 'aplausos', emoji: '👏', titulo: 'Aplausos', textoChat: '👏 ¡Excelente servicio! Envió aplausos', color: '#16a34a', bg: '#dcfce7' },
  { id: 'corazon', emoji: '❤️', titulo: 'Corazón', textoChat: '❤️ Envió un corazón gigante', color: '#e11d48', bg: '#ffe4e6' },
  { id: 'cohete', emoji: '🚀', titulo: 'Cohete', textoChat: '🚀 ¡A toda velocidad!', color: '#7c3aed', bg: '#ede9fe' }
]

const ESTILOS_MSN_CHAT = `
@keyframes chatMsgPop {
  0% { opacity: 0; transform: translateY(8px) scale(0.97); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes domiPulseBadge {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.18); }
}
@keyframes msnZumbido {
  0%, 100% { transform: translate(0, 0) rotate(0deg); }
  10% { transform: translate(-10px, -5px) rotate(-2deg); }
  20% { transform: translate(10px, 4px) rotate(2deg); }
  30% { transform: translate(-9px, 5px) rotate(-1.5deg); }
  40% { transform: translate(9px, -4px) rotate(1.5deg); }
  50% { transform: translate(-7px, -3px) rotate(-1.2deg); }
  60% { transform: translate(7px, 3px) rotate(1.2deg); }
  70% { transform: translate(-5px, 4px) rotate(-0.8deg); }
  80% { transform: translate(5px, -3px) rotate(0.8deg); }
  90% { transform: translate(-2px, 1px) rotate(0deg); }
}
@keyframes msnSplashPop {
  0% { transform: scale(0.2) translateY(-80px); opacity: 0; }
  30% { transform: scale(1.35) translateY(0); opacity: 1; }
  50% { transform: scale(0.95); opacity: 1; }
  78% { transform: scale(1.12); opacity: 1; }
  100% { transform: scale(1.4); opacity: 0; }
}
@keyframes msnLatido {
  0% { transform: scale(0.3); opacity: 0; }
  25% { transform: scale(1.35); opacity: 1; }
  45% { transform: scale(0.95); opacity: 1; }
  65% { transform: scale(1.3); opacity: 1; }
  100% { transform: scale(0.8); opacity: 0; }
}
@keyframes msnCohete {
  0% { transform: translate(-50px, 80px) scale(0.5); opacity: 0; }
  30% { transform: translate(0, 0) scale(1.25); opacity: 1; }
  70% { transform: translate(20px, -20px) scale(1.2); opacity: 1; }
  100% { transform: translate(85px, -110px) scale(0.8); opacity: 0; }
}
@keyframes msnCampana {
  0%, 100% { transform: rotate(0deg) scale(1); opacity: 1; }
  15% { transform: rotate(26deg) scale(1.25); }
  30% { transform: rotate(-24deg) scale(1.25); }
  45% { transform: rotate(20deg) scale(1.2); }
  60% { transform: rotate(-16deg) scale(1.15); }
  75% { transform: rotate(10deg) scale(1.05); }
  95% { opacity: 0; }
}
.domi-chat-anim { animation: chatMsgPop 0.22s cubic-bezier(0.16, 1, 0.3, 1); }
.domi-badge-pulse { animation: domiPulseBadge 1.4s infinite ease-in-out; }
.domi-chat-scroll::-webkit-scrollbar { width: 5px; }
.domi-chat-scroll::-webkit-scrollbar-track { background: transparent; }
.domi-chat-scroll::-webkit-scrollbar-thumb { background: rgba(251, 146, 60, 0.45); border-radius: 999px; }
.domi-tabs-scroll::-webkit-scrollbar { height: 4px; }
.domi-tabs-scroll::-webkit-scrollbar-track { background: transparent; }
.domi-tabs-scroll::-webkit-scrollbar-thumb { background: rgba(251, 146, 60, 0.4); border-radius: 999px; }
.domi-burbuja-mio { position: relative; }
.domi-burbuja-mio::after {
  content: ''; position: absolute; bottom: 0; right: -7px; width: 12px; height: 14px;
  background: #ea580c; clip-path: polygon(0 0, 0 100%, 100% 100%); border-bottom-right-radius: 3px;
}
.domi-burbuja-otro { position: relative; }
.domi-burbuja-otro::before {
  content: ''; position: absolute; bottom: -1px; left: -8px; width: 12px; height: 14px;
  background: #fed7aa; clip-path: polygon(100% 0, 100% 100%, 0 100%);
}
.domi-burbuja-otro::after {
  content: ''; position: absolute; bottom: 0; left: -6px; width: 11px; height: 12px;
  background: #ffffff; clip-path: polygon(100% 0, 100% 100%, 0 100%);
}
`

// Única instancia global de AudioContext para no saturar Android WebView
let audioCtxGlobal = null
function obtenerAudioCtx() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!audioCtxGlobal || audioCtxGlobal.state === 'closed') {
      audioCtxGlobal = new AudioCtx()
    }
    if (audioCtxGlobal.state === 'suspended') {
      audioCtxGlobal.resume().catch(() => {})
    }
    return audioCtxGlobal
  } catch {
    return null
  }
}

async function comprimirImagenChat(archivo, maxLado = 1080, calidad = 0.78) {
  if (!archivo.type.startsWith('image/') || archivo.size < 280 * 1024) return archivo
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(archivo)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      if (width > maxLado || height > maxLado) {
        if (width > height) { height = Math.round((height * maxLado) / width); width = maxLado }
        else { width = Math.round((width * maxLado) / height); height = maxLado }
      }
      const canvas = document.createElement('canvas')
      canvas.width = width; canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return resolve(archivo)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(archivo)
          const nombreBase = (archivo.name || 'evidencia').replace(/\.[^.]+$/, '')
          resolve(new File([blob], `${nombreBase}.jpg`, { type: 'image/jpeg' }))
        },
        'image/jpeg', calidad
      )
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(archivo) }
    img.src = url
  })
}

function reproducirSonidoMsn(tipo = 'mensaje') {
  try {
    const ctx = obtenerAudioCtx()
    if (!ctx) return
    const ahora = ctx.currentTime
    if (tipo === 'zumbido') {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(140, ahora)
      osc.frequency.linearRampToValueAtTime(290, ahora + 0.12)
      osc.frequency.linearRampToValueAtTime(150, ahora + 0.25)
      osc.frequency.linearRampToValueAtTime(320, ahora + 0.42)
      gain.gain.setValueAtTime(0.14, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.48)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(ahora); osc.stop(ahora + 0.48)
      if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 200])
      return
    }
    if (tipo === 'globo_agua') {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, ahora)
      osc.frequency.exponentialRampToValueAtTime(160, ahora + 0.14)
      osc.frequency.exponentialRampToValueAtTime(740, ahora + 0.26)
      gain.gain.setValueAtTime(0.14, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.3)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(ahora); osc.stop(ahora + 0.3)
      if (navigator.vibrate) navigator.vibrate([80, 40, 140])
      return
    }
    if (tipo === 'timbre') {
      [784, 659].forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, ahora + i * 0.22)
        gain.gain.setValueAtTime(0.14, ahora + i * 0.22)
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.22 + 0.35)
        osc.connect(gain); gain.connect(ctx.destination)
        osc.start(ahora + i * 0.22); osc.stop(ahora + i * 0.22 + 0.35)
      })
      if (navigator.vibrate) navigator.vibrate([100, 80, 150])
      return
    }
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, ahora)
    osc.frequency.exponentialRampToValueAtTime(920, ahora + 0.1)
    gain.gain.setValueAtTime(0.09, ahora)
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.18)
    osc.connect(gain); gain.connect(ctx.destination)
    osc.start(ahora); osc.stop(ahora + 0.18)
    if (navigator.vibrate) navigator.vibrate(100)
  } catch { /* ignorar */ }
}

export async function subirFotoEvidenciaChat(archivo, pedidoId, usuarioId) {
  const archivoOptimizado = await comprimirImagenChat(archivo)
  const ext = (archivoOptimizado.name?.split('.').pop() || 'jpg').toLowerCase()
  const ruta = `evidencias/${pedidoId}_${usuarioId}_${Date.now()}.${ext}`
  const { error: upErr } = await supabase.storage.from('productos').upload(ruta, archivoOptimizado, { cacheControl: '3600', upsert: false })
  if (upErr) throw upErr
  const { data } = supabase.storage.from('productos').getPublicUrl(ruta)
  return data.publicUrl
}

export async function registrarEventoChat({ pedidoId, perfil, texto, imagenUrl = null }) {
  if (!pedidoId || (!texto && !imagenUrl)) return
  const payloadBase = {
    pedido_id: pedidoId, remitente_id: perfil?.id || null,
    remitente_nombre: perfil?.nombres || 'Sistema', remitente_rol: 'negociacion',
    texto: texto || '📷 Foto enviada', imagen_url: imagenUrl || null
  }
  const { error } = await supabase.from('mensajes').insert([payloadBase])
  if (error) {
    await supabase.from('mensajes').insert([{
      pedido_id: pedidoId, remitente_id: perfil?.id || null,
      remitente_nombre: perfil?.nombres || 'Sistema', remitente_rol: 'negociacion',
      texto: texto || '📷 Foto enviada'
    }])
  }
}

export async function registrarAlertaSeguridadChat({ pedidoId, clienteId, metrosAlejados }) {
  if (!pedidoId) return
  const textoAlerta = `🚨 ALERTA DE SEGURIDAD: El cliente se ha alejado a ${Math.round(metrosAlejados)} m de su dirección de entrega registrada.`
  const { data: existentes } = await supabase.from('mensajes').select('id, texto').eq('pedido_id', pedidoId).ilike('texto', '🚨 ALERTA DE SEGURIDAD:%').limit(1)
  if (existentes && existentes.length > 0) return
  await supabase.from('mensajes').insert([{
    pedido_id: pedidoId, remitente_id: clienteId || null,
    remitente_nombre: 'Sistema Anti-Fraude', remitente_rol: 'alerta_seguridad', texto: textoAlerta
  }])
}

function detectarEfectoMsn(m) {
  const txt = (m.texto || '').trim()
  return EFECTOS_MSN.find((ef) => txt === ef.textoChat || (txt.startsWith(ef.emoji) && txt.length > 8)) || null
}

function esMensajeReciente(fechaIso, ventanaSegundos = 14) {
  if (!fechaIso) return false
  const ms = Date.now() - new Date(fechaIso).getTime()
  return ms >= -5000 && ms <= ventanaSegundos * 1000
}

function esMensajeAlertaSeguridad(m) {
  return m.remitente_rol === 'alerta_seguridad' || (m.texto || '').trim().startsWith('🚨')
}

function esMensajeNegociacion(m) {
  if (m.remitente_rol === 'negociacion') return true
  const t = (m.texto || '').trim()
  if (t.length < 18) return false
  return ['💸', '🤝', '🛒'].some((emoji) => t.startsWith(emoji))
}

function formatearHora(fechaIso) {
  if (!fechaIso) return ''
  try {
    return new Date(fechaIso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  } catch { return '' }
}

function obtenerInfoRol(rol) {
  const r = (rol || '').toLowerCase()
  if (r === 'repartidor') return { icono: '🛵', etiqueta: 'Domiciliario', color: '#15803d', bg: '#dcfce7' }
  if (r === 'tienda') return { icono: '🏪', etiqueta: 'Tienda', color: '#6d28d9', bg: '#ede9fe' }
  return { icono: '🏠', etiqueta: 'Cliente', color: '#0369a1', bg: '#e0f2fe' }
}

function obtenerEtiquetaPedido(p, idx) {
  if (!p) return `Pedido #${idx + 1}`
  return (
    p.cliente_nombre ||
    p.nombre_cliente ||
    p.perfiles?.nombres ||
    p.etiqueta ||
    `Pedido #${String(p.id || idx + 1).slice(0, 4)}`
  )
}

export default function ChatPedido({
  pedidoId,
  pedidos = [],
  onSeleccionarPedido = null,
  perfil,
  soloLectura = false,
  modoFlotante = false,
  abiertoInicial = false
}) {
  const [pedidoActivoId, setPedidoActivoId] = useState(
    pedidoId || (pedidos.length > 0 ? pedidos[0].id : null)
  )

  useEffect(() => {
    if (pedidoId) {
      setPedidoActivoId(pedidoId)
    } else if (pedidos.length > 0 && !pedidos.some((p) => p.id === pedidoActivoId)) {
      setPedidoActivoId(pedidos[0].id)
    }
  }, [pedidoId, pedidos, pedidoActivoId])

  const idActual = pedidoActivoId || pedidoId

  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [fotoAdjunta, setFotoAdjunta] = useState(null)
  const [previewFoto, setPreviewFoto] = useState(null)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)
  const [mostrarEmojis, setMostrarEmojis] = useState(false)
  const [mostrarEfectosMsn, setMostrarEfectosMsn] = useState(false)
  const [mostrarMenuFoto, setMostrarMenuFoto] = useState(false)

  const [abiertoFlotante, setAbiertoFlotante] = useState(abiertoInicial)
  const [noLeidosPorPedido, setNoLeidosPorPedido] = useState({})
  const [cooldownEfectoSegs, setCooldownEfectoSegs] = useState(0)

  const [zumbando, setZumbando] = useState(false)
  const [guinoActivo, setGuinoActivo] = useState(null)

  const abiertoRef = useRef(abiertoFlotante)
  abiertoRef.current = abiertoFlotante

  const listaRef = useRef(null)
  const prevCountRef = useRef(0)
  const idsProcesadosRef = useRef(new Set())
  const camaraInputRef = useRef(null)
  const galeriaInputRef = useRef(null)
  const inputTextoRef = useRef(null)
  const timerEfectoRef = useRef(null)
  const ultimoEfectoTsRef = useRef(0)

  const totalNoLeidos = Object.values(noLeidosPorPedido).reduce((a, b) => a + b, 0)
  const claveVisto = (pid) => (pid ? `domi_chat_visto_${pid}` : null)

  const marcarComoLeido = useCallback((pid, listaMensajes = []) => {
    const k = claveVisto(pid)
    if (!k) return
    const ultimo = listaMensajes[listaMensajes.length - 1]
    const timestamp = ultimo?.creado_en ? new Date(ultimo.creado_en).getTime() : Date.now()
    try { localStorage.setItem(k, String(timestamp)) } catch { /* ignorar */ }
    setNoLeidosPorPedido((prev) => (prev[pid] ? { ...prev, [pid]: 0 } : prev))
  }, [])

  const contarNoLeidosDeLista = useCallback((pid, listaMensajes) => {
    const k = claveVisto(pid)
    if (!k) return 0
    let ultimoVisto = 0
    try { ultimoVisto = Number(localStorage.getItem(k) || 0) } catch { ultimoVisto = 0 }
    return listaMensajes.filter((m) => {
      if (!m || m.remitente_id === perfil?.id) return false
      const t = m.creado_en ? new Date(m.creado_en).getTime() : 0
      return t > ultimoVisto
    }).length
  }, [perfil?.id])

  // Cooldown visual de zumbidos/guiños
  useEffect(() => {
    if (cooldownEfectoSegs <= 0) return
    const t = setTimeout(() => setCooldownEfectoSegs((s) => Math.max(0, s - 1)), 1000)
    return () => clearTimeout(t)
  }, [cooldownEfectoSegs])

  // Soporte botón/gesto "Atrás" de Android para cerrar el cajón flotante
  useEffect(() => {
    if (!modoFlotante || !abiertoFlotante) return
    const stateKey = { domiChatOpen: true }
    window.history.pushState(stateKey, '')
    const handlePopState = () => {
      setAbiertoFlotante(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [modoFlotante, abiertoFlotante])

  const activarAnimacionMsn = useCallback((efecto, autorNombre = '') => {
    if (!efecto) return
    if (timerEfectoRef.current) clearTimeout(timerEfectoRef.current)
    reproducirSonidoMsn(efecto.id)
    if (efecto.id === 'zumbido') {
      setZumbando(false)
      requestAnimationFrame(() => setZumbando(true))
      setGuinoActivo({ ...efecto, autor: autorNombre })
      timerEfectoRef.current = setTimeout(() => { setZumbando(false); setGuinoActivo(null) }, 1700)
    } else {
      setGuinoActivo({ ...efecto, autor: autorNombre })
      timerEfectoRef.current = setTimeout(() => { setGuinoActivo(null) }, 2300)
    }
  }, [])

  const procesarNotificacionMensaje = useCallback((msg) => {
    if (!msg || !msg.id || String(msg.id).startsWith('temp_')) return
    if (idsProcesadosRef.current.has(msg.id)) return
    idsProcesadosRef.current.add(msg.id)
    if (!esMensajeReciente(msg.creado_en, 14)) return

    const efectoMsn = detectarEfectoMsn(msg)
    if (efectoMsn) {
      activarAnimacionMsn(efectoMsn, msg.remitente_nombre)
    } else if (msg.remitente_id !== perfil?.id) {
      reproducirSonidoMsn('mensaje')
    }
  }, [activarAnimacionMsn, perfil?.id])

  const cambiarTabPedido = (nuevoId) => {
    if (nuevoId === idActual) return
    setPedidoActivoId(nuevoId)
    setMensajes([])
    setTexto('')
    setMostrarEmojis(false)
    setMostrarEfectosMsn(false)
    setMostrarMenuFoto(false)
    if (onSeleccionarPedido) onSeleccionarPedido(nuevoId)
  }

  // Escuchar no leídos de las OTRAS pestañas (si hay múltiples pedidos)
  useEffect(() => {
    if (!Array.isArray(pedidos) || pedidos.length <= 1 || soloLectura) return
    const otrosIds = pedidos.map((p) => p.id).filter((pid) => pid && pid !== idActual)
    if (otrosIds.length === 0) return

    let activo = true
    const cargarOtrosNoLeidos = async () => {
      if (document.hidden) return
      const { data } = await supabase
        .from('mensajes')
        .select('id, pedido_id, remitente_id, creado_en')
        .in('pedido_id', otrosIds)
      if (!activo || !data) return
      const porPedido = {}
      otrosIds.forEach((pid) => { porPedido[pid] = [] })
      data.forEach((m) => { if (porPedido[m.pedido_id]) porPedido[m.pedido_id].push(m) })
      setNoLeidosPorPedido((prev) => {
        const next = { ...prev }
        otrosIds.forEach((pid) => {
          next[pid] = contarNoLeidosDeLista(pid, porPedido[pid])
        })
        return next
      })
    }

    cargarOtrosNoLeidos()

    const canalOtros = supabase
      .channel(`chat_otros_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes' }, (payload) => {
        const nuevo = payload.new
        if (!nuevo || !otrosIds.includes(nuevo.pedido_id)) return
        if (nuevo.remitente_id !== perfil?.id) {
          reproducirSonidoMsn('mensaje')
          setNoLeidosPorPedido((prev) => ({
            ...prev,
            [nuevo.pedido_id]: (prev[nuevo.pedido_id] || 0) + 1
          }))
        }
      })
      .subscribe()

    return () => {
      activo = false
      supabase.removeChannel(canalOtros)
    }
  }, [pedidos, idActual, soloLectura, perfil?.id, contarNoLeidosDeLista])

  // Mensajes del pedido activo
  useEffect(() => {
    prevCountRef.current = 0
    idsProcesadosRef.current = new Set()
    if (!idActual) return
    cargarMensajes(true)

    if (soloLectura) return

    const canal = supabase
      .channel(`chat_${idActual}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensajes', filter: `pedido_id=eq.${idActual}` },
        (payload) => {
          const nuevo = payload.new
          if (nuevo) procesarNotificacionMensaje(nuevo)
          setMensajes((prev) => {
            if (prev.some((item) => item.id === nuevo.id)) return prev
            const sinTemp = prev.filter(
              (item) => !(String(item.id).startsWith('temp_') && item.texto === nuevo.texto && item.remitente_id === nuevo.remitente_id)
            )
            const actualizados = [...sinTemp, nuevo]
            if (!modoFlotante || abiertoRef.current) {
              marcarComoLeido(idActual, actualizados)
            } else {
              const cant = contarNoLeidosDeLista(idActual, actualizados)
              setNoLeidosPorPedido((p) => ({ ...p, [idActual]: cant }))
            }
            return actualizados
          })
        }
      )
      .subscribe()

    const polling = setInterval(() => {
      if (!document.hidden) cargarMensajes(false)
    }, 4500)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(polling)
      if (timerEfectoRef.current) clearTimeout(timerEfectoRef.current)
    }
  }, [idActual, soloLectura, modoFlotante, procesarNotificacionMensaje, marcarComoLeido, contarNoLeidosDeLista])

  useEffect(() => {
    if (modoFlotante) {
      document.body.classList.toggle('domi-chat-abierto', abiertoFlotante)
    }
    if ((!modoFlotante || abiertoFlotante) && idActual) {
      marcarComoLeido(idActual, mensajes)
      requestAnimationFrame(() => {
        if (listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight
      })
    }
    return () => {
      if (modoFlotante) document.body.classList.remove('domi-chat-abierto')
    }
  }, [abiertoFlotante, modoFlotante, idActual, mensajes, marcarComoLeido])

  useEffect(() => {
    if (mensajes.length > prevCountRef.current && listaRef.current) {
      requestAnimationFrame(() => {
        if (listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight
      })
    }
    prevCountRef.current = mensajes.length
  }, [mensajes])

  useEffect(() => {
    return () => {
      if (previewFoto && previewFoto.startsWith('blob:')) URL.revokeObjectURL(previewFoto)
    }
  }, [previewFoto])

  async function cargarMensajes(esCargaInicial = false) {
    if (!idActual) return
    const { data } = await supabase
      .from('mensajes')
      .select('*')
      .eq('pedido_id', idActual)
      .order('creado_en', { ascending: true })

    if (data) {
      if (esCargaInicial) {
        data.forEach((m) => idsProcesadosRef.current.add(m.id))
      } else if (!soloLectura) {
        data.forEach((m) => procesarNotificacionMensaje(m))
      }
      setMensajes(data)
      if (!modoFlotante || abiertoRef.current) {
        marcarComoLeido(idActual, data)
      } else {
        const cant = contarNoLeidosDeLista(idActual, data)
        setNoLeidosPorPedido((p) => ({ ...p, [idActual]: cant }))
      }
    }
  }

  const manejarFoto = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setMostrarMenuFoto(false)
    if (!file) return
    if (!file.type.startsWith('image/')) return alert('Por favor selecciona una imagen válida.')
    if (file.size > 12 * 1024 * 1024) return alert('La foto supera los 12 MB.')
    if (previewFoto && previewFoto.startsWith('blob:')) URL.revokeObjectURL(previewFoto)
    setFotoAdjunta(file)
    setPreviewFoto(URL.createObjectURL(file))
    setMostrarEmojis(false)
    setMostrarEfectosMsn(false)
  }

  const limpiarFoto = () => {
    if (previewFoto && previewFoto.startsWith('blob:')) URL.revokeObjectURL(previewFoto)
    setFotoAdjunta(null)
    setPreviewFoto(null)
    if (camaraInputRef.current) camaraInputRef.current.value = ''
    if (galeriaInputRef.current) galeriaInputRef.current.value = ''
  }

  const agregarEmoji = (emoji) => {
    setTexto((prev) => `${prev}${emoji}`)
    inputTextoRef.current?.focus()
  }

  const enviarEfectoMsn = async (efecto) => {
    if (soloLectura || subiendoFoto || !perfil || !idActual) return
    const ahora = Date.now()
    if (ahora - ultimoEfectoTsRef.current < 8000) {
      return
    }
    ultimoEfectoTsRef.current = ahora
    setCooldownEfectoSegs(8)
    setMostrarEfectosMsn(false); setMostrarEmojis(false); setMostrarMenuFoto(false)
    activarAnimacionMsn(efecto, perfil.nombres)
    await dispararEnvio(efecto.textoChat)
  }

  const dispararEnvio = async (textoDirecto = null) => {
    if (soloLectura || subiendoFoto || !perfil || !idActual) return
    const contenido = typeof textoDirecto === 'string' ? textoDirecto : texto
    if (!contenido.trim() && !fotoAdjunta) return

    const msg = contenido.trim() || '📷 Foto enviada'
    const archivo = fotoAdjunta
    const previewActual = previewFoto

    if (typeof textoDirecto !== 'string') setTexto('')
    setMostrarEmojis(false); setMostrarEfectosMsn(false); setMostrarMenuFoto(false)
    setFotoAdjunta(null); setPreviewFoto(null)
    if (camaraInputRef.current) camaraInputRef.current.value = ''
    if (galeriaInputRef.current) galeriaInputRef.current.value = ''

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    setMensajes((prev) => [
      ...prev,
      {
        id: tempId, pedido_id: idActual, remitente_id: perfil.id,
        remitente_nombre: perfil.nombres, remitente_rol: perfil.rol,
        texto: msg, imagen_url: previewActual || null, creado_en: new Date().toISOString()
      }
    ])

    try {
      let imagenUrl = null
      if (archivo) {
        setSubiendoFoto(true)
        imagenUrl = await subirFotoEvidenciaChat(archivo, idActual, perfil.id)
      }
      const payload = {
        pedido_id: idActual, remitente_id: perfil.id, remitente_nombre: perfil.nombres,
        remitente_rol: perfil.rol, texto: msg, imagen_url: imagenUrl
      }
      let { data, error } = await supabase.from('mensajes').insert([payload]).select().single()
      if (error) {
        const fallback = await supabase.from('mensajes').insert([{
          pedido_id: idActual, remitente_id: perfil.id, remitente_nombre: perfil.nombres,
          remitente_rol: perfil.rol, texto: msg
        }]).select().single()
        data = fallback.data; error = fallback.error
      }
      if (error) {
        setMensajes((prev) => prev.filter((item) => item.id !== tempId))
        if (typeof textoDirecto !== 'string') setTexto(msg)
        alert('Error enviando mensaje: ' + error.message)
      } else if (data) {
        idsProcesadosRef.current.add(data.id)
        setMensajes((prev) => prev.map((item) => (item.id === tempId ? data : item)))
        if (previewActual && previewActual.startsWith('blob:')) URL.revokeObjectURL(previewActual)
      }
    } catch (err) {
      setMensajes((prev) => prev.filter((item) => item.id !== tempId))
      if (typeof textoDirecto !== 'string') setTexto(msg)
      alert('Error al subir la foto: ' + err.message)
    } finally {
      setSubiendoFoto(false)
    }
  }

  const enviarMensaje = (e) => {
    e.preventDefault()
    dispararEnvio(null)
  }

  const obtenerAnimacionCssGuino = (id) => {
    if (id === 'corazon') return 'msnLatido 2.2s ease-out forwards'
    if (id === 'cohete') return 'msnCohete 2.2s ease-in-out forwards'
    if (id === 'timbre') return 'msnCampana 2.2s ease-in-out forwards'
    if (id === 'zumbido') return 'msnZumbido 0.45s ease-in-out 3'
    return 'msnSplashPop 2.2s ease-out forwards'
  }

  const rolActual = (perfil?.rol || 'cliente').toLowerCase()
  const respuestasRapidas = RESPUESTAS_RAPIDAS_POR_ROL[rolActual] || RESPUESTAS_RAPIDAS_POR_ROL.cliente
  const mostrarTabs = Array.isArray(pedidos) && pedidos.length > 1

  const contenidoChat = (
    <div
      style={{
        ...(modoFlotante ? st.boxFlotante : st.box),
        animation: zumbando ? 'msnZumbido 0.5s ease-in-out 3' : 'none'
      }}
    >
      {/* ENCABEZADO */}
      <div style={st.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <div style={st.headerAvatar}>💬</div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#ffffff', lineHeight: '1.15' }}>
              {soloLectura ? 'Historial del Chat y Evidencias' : 'Chat del Pedido'}
            </div>
            <div style={{ fontSize: '10.5px', color: '#fed7aa', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
              {soloLectura ? (
                <><Lock size={10} /> Registro guardado • Toca cualquier foto</>
              ) : (
                <><span style={st.onlineDot} /> En vivo • 🏠 Cliente · 🏪 Tienda · 🛵 Domi</>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={st.countPill}>{mensajes.length}</span>
          {modoFlotante && (
            <button
              type="button"
              onClick={() => setAbiertoFlotante(false)}
              style={st.closeFloatBtn}
              title="Minimizar chat"
            >
              <X size={16} strokeWidth={2.6} />
            </button>
          )}
        </div>
      </div>

      {/* BARRA DE PESTAÑAS HORIZONTAL CON BADGE DE NO LEÍDOS POR PEDIDO */}
      {mostrarTabs && (
        <div className="domi-tabs-scroll" style={st.tabsBar}>
          {pedidos.map((p, idx) => {
            const activo = p.id === idActual
            const etiqueta = obtenerEtiquetaPedido(p, idx)
            const sinLeerTab = activo ? 0 : (noLeidosPorPedido[p.id] || 0)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => cambiarTabPedido(p.id)}
                style={activo ? st.tabBtnActivo : st.tabBtn}
              >
                <span>👤</span>
                <span style={{ maxWidth: '110px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {etiqueta}
                </span>
                {sinLeerTab > 0 && (
                  <span style={st.tabBadge}>
                    {sinLeerTab > 9 ? '9+' : sinLeerTab}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* ZONA DE MENSAJES */}
      <div
        ref={listaRef}
        className="domi-chat-scroll"
        style={modoFlotante ? { ...st.lista, height: 'auto', flex: 1, minHeight: '200px' } : (soloLectura ? { ...st.lista, height: '295px' } : st.lista)}
      >
        {mensajes.length === 0 && (
          <div style={st.emptyState}>
            <div style={{ fontSize: '30px', marginBottom: '4px' }}>🏠🏪🛵</div>
            <strong style={{ fontSize: '12.5px', color: '#334155' }}>
              {soloLectura ? 'Sin mensajes guardados en este pedido' : '¡Inicia la conversación!'}
            </strong>
            {!soloLectura && (
              <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                Coordina tu entrega o envía un zumbido ⚡ estilo Messenger.
              </span>
            )}
          </div>
        )}

        {mensajes.map((m, idx) => {
          const hora = formatearHora(m.creado_en)
          const anterior = idx > 0 ? mensajes[idx - 1] : null
          const mismoRemitenteQueAnterior =
            anterior &&
            !esMensajeAlertaSeguridad(anterior) &&
            !esMensajeNegociacion(anterior) &&
            !detectarEfectoMsn(anterior) &&
            anterior.remitente_id === m.remitente_id

          if (esMensajeAlertaSeguridad(m)) {
            return (
              <div key={m.id} className="domi-chat-anim" style={st.msgAlertaSeguridad}>
                <div style={st.systemTopRow}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#991b1b' }}>
                    <AlertTriangle size={12} /> {m.remitente_nombre || 'Alerta de Ubicación'}
                  </span>
                  {hora && <span>{hora}</span>}
                </div>
                <div style={{ fontWeight: '800', fontSize: '12px', lineHeight: '1.4', textAlign: 'left', width: '100%' }}>
                  {m.texto}
                </div>
              </div>
            )
          }

          const efectoMsn = detectarEfectoMsn(m)
          if (efectoMsn) {
            return (
              <div
                key={m.id}
                className="domi-chat-anim"
                onClick={() => activarAnimacionMsn(efectoMsn, m.remitente_nombre)}
                style={{ ...st.msgEfectoMsn, backgroundColor: efectoMsn.bg, borderColor: efectoMsn.color, color: efectoMsn.color }}
              >
                <div style={st.systemTopRow}>
                  <span>{m.remitente_nombre || 'Usuario'}</span>
                  {hora && <span>{hora}</span>}
                </div>
                <div style={{ fontWeight: '900', fontSize: '12.5px' }}>{m.texto}</div>
              </div>
            )
          }

          if (esMensajeNegociacion(m)) {
            const esCierre = (m.texto || '').includes('Trato cerrado') || (m.texto || '').includes('aceptó')
            return (
              <div key={m.id} className="domi-chat-anim" style={esCierre ? st.msgAcuerdo : st.msgNegocio}>
                <div style={st.systemTopRow}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Sparkles size={11} /> {m.remitente_nombre || 'Sistema'}
                  </span>
                  {hora && <span>{hora}</span>}
                </div>
                {m.imagen_url && <img src={m.imagen_url} alt="Evidencia" onClick={() => setFotoAmpliada(m.imagen_url)} style={st.chatImg} />}
                <div style={{ fontWeight: '700', fontSize: '12px', lineHeight: '1.42', textAlign: 'left', width: '100%' }}>{m.texto}</div>
              </div>
            )
          }

          const esMio = m.remitente_id === perfil?.id
          const infoRol = obtenerInfoRol(m.remitente_rol)

          if (esMio) {
            return (
              <div key={m.id} className="domi-chat-anim" style={st.rowMio}>
                <div className={mismoRemitenteQueAnterior ? '' : 'domi-burbuja-mio'} style={st.msgMio}>
                  {m.imagen_url && <img src={m.imagen_url} alt="Foto" onClick={() => setFotoAmpliada(m.imagen_url)} style={st.chatImg} />}
                  <div style={{ lineHeight: '1.42', wordBreak: 'break-word' }}>{m.texto}</div>
                  <div style={st.metaMio}>
                    <span>{infoRol.icono} {hora}</span>
                    <CheckCheck size={13} color={String(m.id).startsWith('temp_') ? '#fed7aa' : '#fef08a'} />
                  </div>
                </div>
              </div>
            )
          }

          return (
            <div key={m.id} className="domi-chat-anim" style={st.rowOtro}>
              {mismoRemitenteQueAnterior ? (
                <div style={{ width: '30px', flexShrink: 0 }} />
              ) : (
                <div style={{ ...st.avatarRol, backgroundColor: infoRol.bg, color: infoRol.color }}>{infoRol.icono}</div>
              )}
              <div className={mismoRemitenteQueAnterior ? '' : 'domi-burbuja-otro'} style={st.msgOtro}>
                {!mismoRemitenteQueAnterior && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                    <strong style={{ fontSize: '11.5px', color: '#0f172a' }}>{m.remitente_nombre}</strong>
                    <span style={{ ...st.rolTag, backgroundColor: infoRol.bg, color: infoRol.color }}>{infoRol.icono} {infoRol.etiqueta}</span>
                  </div>
                )}
                {m.imagen_url && <img src={m.imagen_url} alt="Foto" onClick={() => setFotoAmpliada(m.imagen_url)} style={st.chatImgOtro} />}
                <div style={{ lineHeight: '1.42', color: '#1e293b', wordBreak: 'break-word' }}>{m.texto}</div>
                {hora && <div style={st.metaOtro}>{hora}</div>}
              </div>
            </div>
          )
        })}
      </div>

      {/* RESPUESTAS RÁPIDAS (1 TOQUE) */}
      {!soloLectura && (
        <div className="domi-tabs-scroll" style={st.quickRepliesBar}>
          {respuestasRapidas.map((resp) => (
            <button
              key={resp}
              type="button"
              disabled={subiendoFoto}
              onClick={() => dispararEnvio(resp)}
              style={st.quickReplyBtn}
            >
              {resp}
            </button>
          ))}
        </div>
      )}

      {/* BANDEJA DE GUIÑOS */}
      {!soloLectura && mostrarEfectosMsn && (
        <div style={st.msnTray}>
          {EFECTOS_MSN.map((ef) => (
            <button
              key={ef.id}
              type="button"
              disabled={cooldownEfectoSegs > 0}
              onClick={() => enviarEfectoMsn(ef)}
              style={{
                ...st.msnEffectBtn,
                backgroundColor: ef.bg,
                borderColor: ef.color,
                color: ef.color,
                opacity: cooldownEfectoSegs > 0 ? 0.5 : 1
              }}
            >
              <span style={{ fontSize: '20px', lineHeight: 1 }}>{ef.emoji}</span>
              <span style={{ fontSize: '10.5px', fontWeight: '900' }}>
                {cooldownEfectoSegs > 0 ? `Espera ${cooldownEfectoSegs}s` : ef.titulo}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* EMOJIS */}
      {!soloLectura && mostrarEmojis && (
        <div style={st.emojiTray}>
          {EMOJIS_CHATS.map((em) => (
            <button key={em} type="button" onClick={() => agregarEmoji(em)} style={st.emojiItemBtn}>{em}</button>
          ))}
        </div>
      )}

      {/* MENÚ FOTO */}
      {!soloLectura && mostrarMenuFoto && (
        <div style={st.photoMenuBar}>
          <button type="button" onClick={() => camaraInputRef.current?.click()} style={st.photoOptionCam}><Camera size={15} /> Tomar foto</button>
          <button type="button" onClick={() => galeriaInputRef.current?.click()} style={st.photoOptionGal}><ImageIcon size={15} /> Galería</button>
          <button type="button" onClick={() => setMostrarMenuFoto(false)} style={st.removeThumbBtn}><X size={14} /></button>
        </div>
      )}

      {/* PREVIEW FOTO */}
      {!soloLectura && previewFoto && (
        <div style={st.previewBar}>
          <img src={previewFoto} alt="Vista previa" style={st.previewThumb} />
          <span style={{ flex: 1, fontSize: '12px', fontWeight: '800', color: '#9a3412' }}>
            {subiendoFoto ? '⏳ Comprimiendo y enviando...' : '📸 Foto lista para enviar'}
          </span>
          <button type="button" onClick={limpiarFoto} style={st.removeThumbBtn}><X size={14} /></button>
        </div>
      )}

      {/* INPUT */}
      {!soloLectura && (
        <form onSubmit={enviarMensaje} style={st.form}>
          <input ref={camaraInputRef} type="file" accept="image/*" capture="environment" onChange={manejarFoto} style={{ display: 'none' }} />
          <input ref={galeriaInputRef} type="file" accept="image/*" onChange={manejarFoto} style={{ display: 'none' }} />
          <button type="button" onClick={() => { setMostrarMenuFoto(false); setMostrarEmojis(false); setMostrarEfectosMsn((p) => !p) }} style={mostrarEfectosMsn ? st.iconBtnActive : st.iconBtn} title="Zumbidos y guiños"><Zap size={17} /></button>
          <button type="button" onClick={() => { setMostrarMenuFoto(false); setMostrarEfectosMsn(false); setMostrarEmojis((p) => !p) }} style={mostrarEmojis ? st.iconBtnActive : st.iconBtn} title="Emojis"><Smile size={18} /></button>
          <button type="button" onClick={() => { setMostrarEmojis(false); setMostrarEfectosMsn(false); setMostrarMenuFoto((p) => !p) }} style={mostrarMenuFoto ? st.iconBtnActive : st.iconBtn} title="Enviar foto"><Camera size={17} /></button>
          <input ref={inputTextoRef} type="text" placeholder="Escribe un mensaje... 😊" value={texto} onChange={(e) => setTexto(e.target.value)} style={st.input} />
          <button type="submit" disabled={subiendoFoto || (!texto.trim() && !fotoAdjunta)} style={subiendoFoto || (!texto.trim() && !fotoAdjunta) ? { ...st.btnSend, opacity: 0.55 } : st.btnSend}><Send size={15} /></button>
        </form>
      )}
    </div>
  )

  return (
    <>
      <style>{ESTILOS_MSN_CHAT}</style>

      {guinoActivo && (
        <div style={st.globalWinkOverlay}>
          <div style={{ fontSize: '88px', lineHeight: 1, animation: obtenerAnimacionCssGuino(guinoActivo.id), filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.32))' }}>
            {guinoActivo.emoji}
          </div>
          {guinoActivo.id === 'globo_agua' && <div style={{ fontSize: '28px', marginTop: '6px', letterSpacing: '10px' }}>💧💦💧</div>}
          <div style={st.winkLabel}>{guinoActivo.autor ? `${guinoActivo.autor}: ` : ''}{guinoActivo.titulo}</div>
        </div>
      )}

      {fotoAmpliada && (
        <div onClick={() => setFotoAmpliada(null)} style={st.lightboxOverlay}>
          <div style={st.lightboxCard} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setFotoAmpliada(null)} style={st.lightboxClose}><X size={18} /></button>
            <img src={fotoAmpliada} alt="Evidencia" style={st.lightboxImg} />
          </div>
        </div>
      )}

      {!modoFlotante ? (
        contenidoChat
      ) : (
        typeof document !== 'undefined' &&
        createPortal(
          <>
            {!abiertoFlotante && (
              <button
                type="button"
                onClick={() => setAbiertoFlotante(true)}
                style={st.fabChat}
                aria-label="Abrir chat del pedido"
              >
                <MessageCircle size={26} color="#ffffff" strokeWidth={2.3} />
                {totalNoLeidos > 0 && (
                  <span className="domi-badge-pulse" style={st.fabBadge}>
                    {totalNoLeidos > 99 ? '99+' : totalNoLeidos}
                  </span>
                )}
              </button>
            )}

            {abiertoFlotante && (
              <div style={st.floatOverlay} onClick={() => setAbiertoFlotante(false)}>
                <div style={st.floatDrawer} onClick={(e) => e.stopPropagation()}>
                  {contenidoChat}
                </div>
              </div>
            )}
          </>,
          document.body
        )
      )}
    </>
  )
}

const st = {
  box: {
    border: '1.5px solid #fdba74', borderRadius: '20px', overflow: 'hidden',
    marginTop: '12px', backgroundColor: '#ffffff', boxShadow: '0 10px 26px rgba(234, 88, 12, 0.1)'
  },
  boxFlotante: {
    border: '1.5px solid #fdba74', borderRadius: '22px', overflow: 'hidden',
    backgroundColor: '#ffffff', boxShadow: '0 22px 55px rgba(15, 23, 42, 0.35)',
    display: 'flex', flexDirection: 'column', width: '100%', height: '72dvh', maxHeight: '580px'
  },
  tabsBar: {
    display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 10px',
    backgroundColor: '#fff7ed', borderBottom: '1.5px solid #fed7aa',
    overflowX: 'auto', whiteSpace: 'nowrap', flexShrink: 0
  },
  tabBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px',
    borderRadius: '999px', border: '1px solid #fdba74', backgroundColor: '#ffffff',
    color: '#9a3412', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer', flexShrink: 0
  },
  tabBtnActivo: {
    display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px',
    borderRadius: '999px', border: '1px solid #c2410c',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff', fontSize: '11.5px', fontWeight: '900', cursor: 'pointer',
    flexShrink: 0, boxShadow: '0 2px 8px rgba(234, 88, 12, 0.28)'
  },
  tabBadge: {
    backgroundColor: '#dc2626', color: '#ffffff', fontSize: '10px', fontWeight: '900',
    minWidth: '17px', height: '17px', padding: '0 4px', borderRadius: '999px',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
  },
  quickRepliesBar: {
    display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 8px',
    backgroundColor: '#fffaf5', borderTop: '1px solid #ffedd5',
    overflowX: 'auto', whiteSpace: 'nowrap', flexShrink: 0
  },
  quickReplyBtn: {
    padding: '5px 10px', borderRadius: '999px', border: '1px solid #fdba74',
    backgroundColor: '#ffffff', color: '#9a3412', fontSize: '11px', fontWeight: '700',
    cursor: 'pointer', flexShrink: 0
  },
  fabChat: {
    position: 'fixed', bottom: '20px', right: '16px', zIndex: 1200,
    width: '58px', height: '58px', borderRadius: '999px', border: '2px solid #ffffff',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    boxShadow: '0 10px 24px rgba(234, 88, 12, 0.42)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
  },
  fabBadge: {
    position: 'absolute', top: '-4px', right: '-4px', minWidth: '23px', height: '23px',
    padding: '0 6px', borderRadius: '999px', backgroundColor: '#dc2626', color: '#ffffff',
    border: '2px solid #ffffff', fontSize: '11.5px', fontWeight: '900',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 3px 8px rgba(220, 38, 38, 0.45)'
  },
  floatOverlay: {
    position: 'fixed', inset: 0, zIndex: 1300, backgroundColor: 'rgba(15, 23, 42, 0.48)',
    backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    padding: '12px'
  },
  floatDrawer: { width: '100%', maxWidth: '460px' },
  closeFloatBtn: {
    width: '28px', height: '28px', borderRadius: '999px', border: 'none',
    backgroundColor: '#ef4444', color: '#ffffff', display: 'flex',
    alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
  },
  header: {
    background: 'linear-gradient(135deg, #18181b 0%, #27272a 100%)', padding: '11px 14px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid #ea580c'
  },
  headerAvatar: {
    width: '32px', height: '32px', borderRadius: '11px',
    background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px',
    boxShadow: '0 3px 10px rgba(234, 88, 12, 0.35)'
  },
  onlineDot: {
    width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#22c55e',
    display: 'inline-block', boxShadow: '0 0 0 2px rgba(34, 197, 94, 0.25)'
  },
  countPill: {
    backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(251, 191, 36, 0.35)',
    color: '#fbbf24', fontSize: '11px', fontWeight: '900', padding: '2px 9px', borderRadius: '999px'
  },
  globalWinkOverlay: {
    position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.14)', backdropFilter: 'blur(1px)'
  },
  winkLabel: {
    marginTop: '12px', backgroundColor: '#18181b', color: '#ffffff', fontSize: '13px',
    fontWeight: '900', padding: '6px 16px', borderRadius: '999px', boxShadow: '0 6px 18px rgba(0,0,0,0.3)'
  },
  lista: {
    height: '240px', overflowY: 'auto', padding: '14px 14px 12px',
    display: 'flex', flexDirection: 'column', gap: '9px', backgroundColor: '#fffaf5',
    backgroundImage: 'radial-gradient(rgba(253, 186, 116, 0.55) 0.9px, transparent 0.9px)',
    backgroundSize: '16px 16px'
  },
  emptyState: {
    margin: 'auto', textAlign: 'center', display: 'flex', flexDirection: 'column',
    alignItems: 'center', padding: '18px 20px', backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: '16px', border: '1.5px dashed #fdba74', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)'
  },
  rowMio: { display: 'flex', justifyContent: 'flex-end', paddingRight: '7px' },
  msgMio: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff',
    padding: '10px 13px 7px', borderRadius: '16px 16px 2px 16px', maxWidth: '82%',
    fontSize: '13.5px', border: '1px solid #c2410c', boxShadow: '0 4px 12px rgba(234, 88, 12, 0.24)',
    display: 'flex', flexDirection: 'column', gap: '4px'
  },
  metaMio: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', fontSize: '10px', color: '#ffedd5', fontWeight: '700' },
  rowOtro: { display: 'flex', alignItems: 'flex-end', gap: '9px', maxWidth: '88%' },
  avatarRol: {
    width: '30px', height: '30px', borderRadius: '50%', display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: '15px', flexShrink: 0, border: '1.5px solid #ffffff',
    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.12)'
  },
  msgOtro: {
    backgroundColor: '#ffffff', color: '#0f172a', padding: '10px 13px 7px',
    borderRadius: '16px 16px 16px 2px', fontSize: '13.5px', border: '1.5px solid #fed7aa',
    boxShadow: '0 3px 10px rgba(15, 23, 42, 0.06)', display: 'flex', flexDirection: 'column', gap: '3px'
  },
  rolTag: { fontSize: '9.5px', fontWeight: '800', padding: '1px 7px', borderRadius: '999px' },
  metaOtro: { fontSize: '10px', color: '#94a3b8', fontWeight: '700', textAlign: 'right', marginTop: '1px' },
  systemTopRow: {
    width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    fontSize: '10px', fontWeight: '800', opacity: 0.82, textTransform: 'uppercase', letterSpacing: '0.2px'
  },
  msgAlertaSeguridad: {
    alignSelf: 'center', backgroundColor: '#fef2f2', color: '#7f1d1d', padding: '10px 12px',
    borderRadius: '14px', width: '96%', fontSize: '12px', border: '1.5px solid #fca5a5',
    borderLeft: '4px solid #dc2626', display: 'flex', flexDirection: 'column', gap: '4px',
    boxShadow: '0 3px 10px rgba(220, 38, 38, 0.12)'
  },
  msgEfectoMsn: {
    alignSelf: 'center', padding: '8px 13px', borderRadius: '14px', width: '92%',
    fontSize: '12px', border: '1.5px dashed', textAlign: 'center', display: 'flex',
    flexDirection: 'column', alignItems: 'center', gap: '3px', cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)'
  },
  msgNegocio: {
    alignSelf: 'center', backgroundColor: '#fffbeb', color: '#78350f', padding: '10px 13px',
    borderRadius: '14px', width: '95%', fontSize: '12px', border: '1px solid #fde68a',
    borderLeft: '4px solid #f59e0b', display: 'flex', flexDirection: 'column', gap: '5px',
    boxShadow: '0 3px 10px rgba(245, 158, 11, 0.1)'
  },
  msgAcuerdo: {
    alignSelf: 'center', backgroundColor: '#f0fdf4', color: '#14532d', padding: '10px 13px',
    borderRadius: '14px', width: '95%', fontSize: '12px', border: '1px solid #86efac',
    borderLeft: '4px solid #16a34a', display: 'flex', flexDirection: 'column', gap: '5px',
    boxShadow: '0 3px 10px rgba(22, 163, 74, 0.1)'
  },
  chatImg: {
    width: '185px', maxWidth: '100%', height: '132px', objectFit: 'cover', borderRadius: '12px',
    cursor: 'pointer', border: '2px solid rgba(255,255,255,0.7)', boxShadow: '0 3px 8px rgba(0,0,0,0.12)'
  },
  chatImgOtro: {
    width: '185px', maxWidth: '100%', height: '132px', objectFit: 'cover', borderRadius: '12px',
    cursor: 'pointer', border: '1.5px solid #fed7aa'
  },
  msnTray: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', padding: '8px', backgroundColor: '#fff7ed', borderTop: '1px solid #fed7aa' },
  msnEffectBtn: { border: '1.5px solid', borderRadius: '12px', padding: '7px 4px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px' },
  emojiTray: { display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '4px', padding: '8px', backgroundColor: '#fff7ed', borderTop: '1px solid #fed7aa' },
  emojiItemBtn: { border: '1px solid #fed7aa', backgroundColor: '#ffffff', borderRadius: '9px', padding: '6px 0', fontSize: '17px', cursor: 'pointer' },
  photoMenuBar: { display: 'flex', alignItems: 'center', gap: '7px', padding: '7px 10px', backgroundColor: '#fff7ed', borderTop: '1px solid #fed7aa' },
  photoOptionCam: { flex: 1, padding: '8px 10px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  photoOptionGal: { flex: 1, padding: '8px 10px', borderRadius: '10px', border: '1.5px solid #fdba74', backgroundColor: '#ffffff', color: '#c2410c', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  previewBar: { display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', backgroundColor: '#fff7ed', borderTop: '1px solid #fed7aa' },
  previewThumb: { width: '40px', height: '40px', objectFit: 'cover', borderRadius: '9px', border: '1.5px solid #fb923c' },
  removeThumbBtn: { border: 'none', backgroundColor: '#fee2e2', color: '#dc2626', width: '26px', height: '26px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  form: { display: 'flex', borderTop: '1.5px solid #fed7aa', backgroundColor: '#ffffff', padding: '7px', alignItems: 'center', gap: '6px' },
  iconBtn: { border: '1px solid #fed7aa', backgroundColor: '#fff7ed', color: '#ea580c', width: '34px', height: '36px', borderRadius: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  iconBtnActive: { border: '1.5px solid #ea580c', backgroundColor: '#ffedd5', color: '#c2410c', width: '34px', height: '36px', borderRadius: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  input: { flex: 1, border: '1.5px solid #e2e8f0', backgroundColor: '#f8fafc', borderRadius: '12px', padding: '9px 11px', fontSize: '13.5px', outline: 'none', minWidth: 0 },
  btnSend: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: '1px solid #c2410c', width: '38px', height: '36px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  lightboxOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.86)', zIndex: 2500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' },
  lightboxCard: { position: 'relative', maxWidth: '94vw', maxHeight: '88vh', backgroundColor: '#18181b', padding: '10px', borderRadius: '16px', border: '1.5px solid #3f3f46' },
  lightboxImg: { maxWidth: '100%', maxHeight: '80vh', borderRadius: '12px', display: 'block' },
  lightboxClose: { position: 'absolute', top: '14px', right: '14px', width: '32px', height: '32px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(15,23,42,0.75)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }
}