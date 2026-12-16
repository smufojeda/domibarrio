import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { Send, Camera, X, Smile, CheckCheck, Sparkles, Lock, AlertTriangle, Image as ImageIcon, Zap } from 'lucide-react'

const EMOJIS_CHATS = [
  '👋', '😊', '🙏', '👍', '👌', '🚶', '🏪', '📦',
  '🚪', '💵', '💸', '✅', '⏳', '❤️', '😂', '🔥',
  '📍', '🏃', '🎉', '⚠️', '🤝', '🙌', '💯', '🕒'
]

const EFECTOS_MSN = [
  {
    id: 'zumbido',
    emoji: '📳',
    titulo: 'Zumbido',
    textoChat: '📳 ¡ZUMBIDO! Llamando tu atención...',
    color: '#ea580c',
    bg: '#ffedd5'
  },
  {
    id: 'globo_agua',
    emoji: '💦',
    titulo: 'Globo de agua',
    textoChat: '💦 ¡SPLASH! Te lanzó un globo de agua',
    color: '#0284c7',
    bg: '#e0f2fe'
  },
  {
    id: 'timbre',
    emoji: '🔔',
    titulo: 'Timbre',
    textoChat: '🔔 ¡DING-DONG! Tocando el timbre',
    color: '#d97706',
    bg: '#fef3c7'
  },
  {
    id: 'aplausos',
    emoji: '👏',
    titulo: 'Aplausos',
    textoChat: '👏 ¡Excelente servicio! Envió aplausos',
    color: '#16a34a',
    bg: '#dcfce7'
  },
  {
    id: 'corazon',
    emoji: '❤️',
    titulo: 'Corazón',
    textoChat: '❤️ Envió un corazón gigante',
    color: '#e11d48',
    bg: '#ffe4e6'
  },
  {
    id: 'cohete',
    emoji: '🚀',
    titulo: 'Cohete',
    textoChat: '🚀 ¡A toda velocidad!',
    color: '#7c3aed',
    bg: '#ede9fe'
  }
]

const ESTILOS_MSN_CHAT = `
@keyframes msnZumbido {
  0%, 100% { transform: translate(0, 0) rotate(0deg); }
  10% { transform: translate(-8px, -4px) rotate(-1.5deg); }
  20% { transform: translate(8px, 3px) rotate(1.5deg); }
  30% { transform: translate(-7px, 4px) rotate(-1deg); }
  40% { transform: translate(7px, -3px) rotate(1deg); }
  50% { transform: translate(-6px, -2px) rotate(-1.2deg); }
  60% { transform: translate(6px, 2px) rotate(1.2deg); }
  70% { transform: translate(-4px, 3px) rotate(-0.8deg); }
  80% { transform: translate(4px, -2px) rotate(0.8deg); }
  90% { transform: translate(-2px, 1px) rotate(0deg); }
}

@keyframes msnSplashPop {
  0% { transform: scale(0.2) translateY(-60px); opacity: 0; }
  35% { transform: scale(1.25) translateY(0); opacity: 1; }
  55% { transform: scale(0.95); opacity: 1; }
  80% { transform: scale(1.08); opacity: 1; }
  100% { transform: scale(1.35); opacity: 0; }
}

@keyframes msnLatido {
  0% { transform: scale(0.3); opacity: 0; }
  25% { transform: scale(1.3); opacity: 1; }
  45% { transform: scale(0.95); opacity: 1; }
  65% { transform: scale(1.25); opacity: 1; }
  100% { transform: scale(0.8); opacity: 0; }
}

@keyframes msnCohete {
  0% { transform: translate(-40px, 60px) scale(0.5); opacity: 0; }
  30% { transform: translate(0, 0) scale(1.2); opacity: 1; }
  70% { transform: translate(15px, -15px) scale(1.15); opacity: 1; }
  100% { transform: translate(65px, -85px) scale(0.8); opacity: 0; }
}

@keyframes msnCampana {
  0%, 100% { transform: rotate(0deg) scale(1); opacity: 1; }
  15% { transform: rotate(24deg) scale(1.2); }
  30% { transform: rotate(-22deg) scale(1.2); }
  45% { transform: rotate(18deg) scale(1.15); }
  60% { transform: rotate(-14deg) scale(1.1); }
  75% { transform: rotate(8deg) scale(1.05); }
  95% { opacity: 0; }
}
`

// Comprime la imagen en el navegador antes de subirla (~150 KB en lugar de 5 MB)
async function comprimirImagenChat(archivo, maxLado = 1080, calidad = 0.78) {
  if (!archivo.type.startsWith('image/') || archivo.size < 280 * 1024) {
    return archivo
  }
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(archivo)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      if (width > maxLado || height > maxLado) {
        if (width > height) {
          height = Math.round((height * maxLado) / width)
          width = maxLado
        } else {
          width = Math.round((width * maxLado) / height)
          height = maxLado
        }
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return resolve(archivo)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(archivo)
          const nombreBase = (archivo.name || 'evidencia').replace(/\.[^.]+$/, '')
          resolve(new File([blob], `${nombreBase}.jpg`, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        calidad
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(archivo)
    }
    img.src = url
  })
}

// Sonidos sintetizados estilo MSN Messenger
function reproducirSonidoMsn(tipo = 'mensaje') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const ahora = ctx.currentTime

    if (tipo === 'zumbido') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(140, ahora)
      osc.frequency.linearRampToValueAtTime(290, ahora + 0.12)
      osc.frequency.linearRampToValueAtTime(150, ahora + 0.25)
      osc.frequency.linearRampToValueAtTime(320, ahora + 0.42)
      gain.gain.setValueAtTime(0.14, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.48)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.48)
      if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 200])
      return
    }

    if (tipo === 'globo_agua') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, ahora)
      osc.frequency.exponentialRampToValueAtTime(160, ahora + 0.14)
      osc.frequency.exponentialRampToValueAtTime(740, ahora + 0.26)
      gain.gain.setValueAtTime(0.14, ahora)
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.3)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.3)
      if (navigator.vibrate) navigator.vibrate([80, 40, 140])
      return
    }

    if (tipo === 'timbre') {
      [784, 659].forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, ahora + i * 0.22)
        gain.gain.setValueAtTime(0.14, ahora + i * 0.22)
        gain.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.22 + 0.35)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ahora + i * 0.22)
        osc.stop(ahora + i * 0.22 + 0.35)
      })
      if (navigator.vibrate) navigator.vibrate([100, 80, 150])
      return
    }

    // Sonido suave de mensaje o guiño general
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, ahora)
    osc.frequency.exponentialRampToValueAtTime(920, ahora + 0.1)
    gain.gain.setValueAtTime(0.09, ahora)
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.18)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.18)
    if (navigator.vibrate) navigator.vibrate(100)
  } catch {
    // Ignorar si el navegador bloquea audio sin interacción previa
  }
}

export async function subirFotoEvidenciaChat(archivo, pedidoId, usuarioId) {
  const archivoOptimizado = await comprimirImagenChat(archivo)
  const ext = (archivoOptimizado.name?.split('.').pop() || 'jpg').toLowerCase()
  const ruta = `evidencias/${pedidoId}_${usuarioId}_${Date.now()}.${ext}`

  const { error: upErr } = await supabase.storage
    .from('productos')
    .upload(ruta, archivoOptimizado, { cacheControl: '3600', upsert: false })

  if (upErr) throw upErr

  const { data } = supabase.storage.from('productos').getPublicUrl(ruta)
  return data.publicUrl
}

export async function registrarEventoChat({ pedidoId, perfil, texto, imagenUrl = null }) {
  if (!pedidoId || (!texto && !imagenUrl)) return

  const payloadBase = {
    pedido_id: pedidoId,
    remitente_id: perfil?.id || null,
    remitente_nombre: perfil?.nombres || 'Sistema',
    remitente_rol: 'negociacion',
    texto: texto || '📷 Foto enviada',
    imagen_url: imagenUrl || null
  }

  const { error } = await supabase.from('mensajes').insert([payloadBase])
  if (error) {
    await supabase.from('mensajes').insert([{
      pedido_id: pedidoId,
      remitente_id: perfil?.id || null,
      remitente_nombre: perfil?.nombres || 'Sistema',
      remitente_rol: 'negociacion',
      texto: texto || '📷 Foto enviada'
    }])
  }
}

export async function registrarAlertaSeguridadChat({ pedidoId, clienteId, metrosAlejados }) {
  if (!pedidoId) return
  const textoAlerta = `🚨 ALERTA DE SEGURIDAD: El cliente se ha alejado a ${Math.round(metrosAlejados)} m de su dirección de entrega registrada.`

  const { data: existentes } = await supabase
    .from('mensajes')
    .select('id, texto')
    .eq('pedido_id', pedidoId)
    .ilike('texto', '🚨 ALERTA DE SEGURIDAD:%')
    .limit(1)

  if (existentes && existentes.length > 0) return

  await supabase.from('mensajes').insert([{
    pedido_id: pedidoId,
    remitente_id: clienteId || null,
    remitente_nombre: 'Sistema Anti-Fraude',
    remitente_rol: 'alerta_seguridad',
    texto: textoAlerta
  }])
}

function detectarEfectoMsn(m) {
  const txt = (m.texto || '').trim()
  return EFECTOS_MSN.find((ef) => txt.startsWith(ef.emoji) || txt === ef.textoChat) || null
}

function esMensajeAlertaSeguridad(m) {
  if (m.remitente_rol === 'alerta_seguridad') return true
  return (m.texto || '').trim().startsWith('🚨')
}

function esMensajeNegociacion(m) {
  if (m.remitente_rol === 'negociacion') return true
  const t = (m.texto || '').trim()
  return ['💸', '💬', '🤝', '🏪', '📦', '✅', '⚠️', '❌', '📸'].some((emoji) => t.startsWith(emoji))
}

function formatearHora(fechaIso) {
  if (!fechaIso) return ''
  try {
    return new Date(fechaIso).toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return ''
  }
}

function obtenerInfoRol(rol) {
  const r = (rol || '').toLowerCase()
  if (r === 'repartidor') {
    return { icono: '🚶', etiqueta: 'Domiciliario', color: '#16a34a', bg: '#dcfce7' }
  }
  if (r === 'tienda') {
    return { icono: '🏪', etiqueta: 'Tienda', color: '#7c3aed', bg: '#ede9fe' }
  }
  return { icono: '🏠', etiqueta: 'Cliente', color: '#0284c7', bg: '#e0f2fe' }
}

export default function ChatPedido({ pedidoId, perfil, soloLectura = false }) {
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [fotoAdjunta, setFotoAdjunta] = useState(null)
  const [previewFoto, setPreviewFoto] = useState(null)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)
  const [mostrarEmojis, setMostrarEmojis] = useState(false)
  const [mostrarEfectosMsn, setMostrarEfectosMsn] = useState(false)
  const [mostrarMenuFoto, setMostrarMenuFoto] = useState(false)

  // Estados para animaciones MSN en vivo
  const [zumbando, setZumbando] = useState(false)
  const [guinoActivo, setGuinoActivo] = useState(null)

  const listaRef = useRef(null)
  const prevCountRef = useRef(0)
  const ultimoIdConocidoRef = useRef(null)
  const camaraInputRef = useRef(null)
  const galeriaInputRef = useRef(null)
  const inputTextoRef = useRef(null)
  const timerEfectoRef = useRef(null)

  const activarAnimacionMsn = useCallback((efecto, autorNombre = '') => {
    if (!efecto) return
    if (timerEfectoRef.current) clearTimeout(timerEfectoRef.current)

    reproducirSonidoMsn(efecto.id)

    if (efecto.id === 'zumbido') {
      setZumbando(false)
      requestAnimationFrame(() => setZumbando(true))
      setGuinoActivo({ ...efecto, autor: autorNombre })
      timerEfectoRef.current = setTimeout(() => {
        setZumbando(false)
        setGuinoActivo(null)
      }, 1600)
    } else {
      setGuinoActivo({ ...efecto, autor: autorNombre })
      timerEfectoRef.current = setTimeout(() => {
        setGuinoActivo(null)
      }, 2200)
    }
  }, [])

  useEffect(() => {
    prevCountRef.current = 0
    ultimoIdConocidoRef.current = null
    if (!pedidoId) return
    cargarMensajes(true)

    if (soloLectura) return

    const canal = supabase
      .channel(`chat_${pedidoId}_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensajes', filter: `pedido_id=eq.${pedidoId}` },
        (payload) => {
          const nuevo = payload.new
          if (nuevo && nuevo.remitente_id !== perfil?.id && ultimoIdConocidoRef.current !== nuevo.id) {
            ultimoIdConocidoRef.current = nuevo.id
            const efectoMsn = detectarEfectoMsn(nuevo)
            if (efectoMsn) {
              activarAnimacionMsn(efectoMsn, nuevo.remitente_nombre)
            } else {
              reproducirSonidoMsn('mensaje')
            }
          }
          setMensajes((prev) => {
            if (prev.some((item) => item.id === nuevo.id)) return prev
            const sinTemp = prev.filter(
              (item) => !(String(item.id).startsWith('temp_') && item.texto === nuevo.texto && item.remitente_id === nuevo.remitente_id)
            )
            return [...sinTemp, nuevo]
          })
        }
      )
      .subscribe()

    const polling = setInterval(() => cargarMensajes(false), 2500)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(polling)
      if (timerEfectoRef.current) clearTimeout(timerEfectoRef.current)
    }
  }, [pedidoId, soloLectura, perfil?.id, activarAnimacionMsn])

  useEffect(() => {
    if (mensajes.length > prevCountRef.current && listaRef.current) {
      requestAnimationFrame(() => {
        if (listaRef.current) {
          listaRef.current.scrollTop = listaRef.current.scrollHeight
        }
      })
    }
    prevCountRef.current = mensajes.length
  }, [mensajes])

  useEffect(() => {
    return () => {
      if (previewFoto && previewFoto.startsWith('blob:')) {
        URL.revokeObjectURL(previewFoto)
      }
    }
  }, [previewFoto])

  async function cargarMensajes(esCargaInicial = false) {
    const { data } = await supabase
      .from('mensajes')
      .select('*')
      .eq('pedido_id', pedidoId)
      .order('creado_en', { ascending: true })

    if (data) {
      const ultimo = data[data.length - 1]
      if (
        !esCargaInicial &&
        !soloLectura &&
        ultimo &&
        ultimo.remitente_id !== perfil?.id &&
        ultimoIdConocidoRef.current !== ultimo.id
      ) {
        ultimoIdConocidoRef.current = ultimo.id
        const efectoMsn = detectarEfectoMsn(ultimo)
        if (efectoMsn) {
          activarAnimacionMsn(efectoMsn, ultimo.remitente_nombre)
        } else {
          reproducirSonidoMsn('mensaje')
        }
      } else if (esCargaInicial && ultimo) {
        ultimoIdConocidoRef.current = ultimo.id
      }
      setMensajes(data)
    }
  }

  const manejarFoto = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setMostrarMenuFoto(false)
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Por favor selecciona una imagen válida.')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      alert('La foto supera los 12 MB. Intenta con una imagen más ligera.')
      return
    }

    if (previewFoto && previewFoto.startsWith('blob:')) {
      URL.revokeObjectURL(previewFoto)
    }

    setFotoAdjunta(file)
    setPreviewFoto(URL.createObjectURL(file))
    setMostrarEmojis(false)
    setMostrarEfectosMsn(false)
  }

  const limpiarFoto = () => {
    if (previewFoto && previewFoto.startsWith('blob:')) {
      URL.revokeObjectURL(previewFoto)
    }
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
    if (soloLectura || subiendoFoto || !perfil) return
    setMostrarEfectosMsn(false)
    setMostrarEmojis(false)
    setMostrarMenuFoto(false)
    activarAnimacionMsn(efecto, perfil.nombres)
    await dispararEnvio(efecto.textoChat)
  }

  const dispararEnvio = async (textoDirecto = null) => {
    if (soloLectura || subiendoFoto || !perfil) return
    const contenido = typeof textoDirecto === 'string' ? textoDirecto : texto
    if (!contenido.trim() && !fotoAdjunta) return

    const msg = contenido.trim() || '📷 Foto enviada'
    const archivo = fotoAdjunta
    const previewActual = previewFoto

    if (typeof textoDirecto !== 'string') {
      setTexto('')
    }
    setMostrarEmojis(false)
    setMostrarEfectosMsn(false)
    setMostrarMenuFoto(false)
    setFotoAdjunta(null)
    setPreviewFoto(null)
    if (camaraInputRef.current) camaraInputRef.current.value = ''
    if (galeriaInputRef.current) galeriaInputRef.current.value = ''

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    setMensajes((prev) => [
      ...prev,
      {
        id: tempId,
        pedido_id: pedidoId,
        remitente_id: perfil.id,
        remitente_nombre: perfil.nombres,
        remitente_rol: perfil.rol,
        texto: msg,
        imagen_url: previewActual || null,
        creado_en: new Date().toISOString()
      }
    ])

    try {
      let imagenUrl = null
      if (archivo) {
        setSubiendoFoto(true)
        imagenUrl = await subirFotoEvidenciaChat(archivo, pedidoId, perfil.id)
      }

      const payload = {
        pedido_id: pedidoId,
        remitente_id: perfil.id,
        remitente_nombre: perfil.nombres,
        remitente_rol: perfil.rol,
        texto: msg,
        imagen_url: imagenUrl
      }

      let { data, error } = await supabase
        .from('mensajes')
        .insert([payload])
        .select()
        .single()

      if (error) {
        const fallback = await supabase
          .from('mensajes')
          .insert([{
            pedido_id: pedidoId,
            remitente_id: perfil.id,
            remitente_nombre: perfil.nombres,
            remitente_rol: perfil.rol,
            texto: msg
          }])
          .select()
          .single()
        data = fallback.data
        error = fallback.error
      }

      if (error) {
        setMensajes((prev) => prev.filter((item) => item.id !== tempId))
        if (typeof textoDirecto !== 'string') setTexto(msg)
        alert('Error enviando mensaje: ' + error.message)
      } else if (data) {
        ultimoIdConocidoRef.current = data.id
        setMensajes((prev) => prev.map((item) => (item.id === tempId ? data : item)))
      }
    } catch (err) {
      setMensajes((prev) => prev.filter((item) => item.id !== tempId))
      if (typeof textoDirecto !== 'string') setTexto(msg)
      alert('Error al subir la foto: ' + err.message)
    } finally {
      if (previewActual && previewActual.startsWith('blob:')) {
        URL.revokeObjectURL(previewActual)
      }
      setSubiendoFoto(false)
    }
  }

  const enviarMensaje = (e) => {
    e.preventDefault()
    dispararEnvio(null)
  }

  const obtenerAnimacionCssGuino = (id) => {
    if (id === 'corazon') return 'msnLatido 2.1s ease-out forwards'
    if (id === 'cohete') return 'msnCohete 2.1s ease-in-out forwards'
    if (id === 'timbre') return 'msnCampana 2.1s ease-in-out forwards'
    return 'msnSplashPop 2.1s ease-out forwards'
  }

  return (
    <div
      style={{
        ...st.box,
        animation: zumbando ? 'msnZumbido 0.55s ease-in-out 2' : 'none'
      }}
    >
      <style>{ESTILOS_MSN_CHAT}</style>

      {fotoAmpliada && (
        <div onClick={() => setFotoAmpliada(null)} style={st.lightboxOverlay}>
          <div style={st.lightboxCard} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setFotoAmpliada(null)} style={st.lightboxClose}>
              <X size={18} />
            </button>
            <img src={fotoAmpliada} alt="Evidencia" style={st.lightboxImg} />
          </div>
        </div>
      )}

      {/* ENCABEZADO DEL CHAT */}
      <div style={st.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={st.headerAvatar}>💬</div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '900', color: '#ffffff', lineHeight: '1.1' }}>
              {soloLectura ? 'Historial del Chat y Evidencias' : 'Chat del Pedido'}
            </div>
            <div style={{ fontSize: '10.5px', color: '#fed7aa', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
              {soloLectura ? (
                <>
                  <Lock size={10} /> Registro guardado • Toca cualquier foto para ampliar
                </>
              ) : (
                <>
                  <span style={st.onlineDot} /> En vivo • Cliente, Tienda y Domiciliario
                </>
              )}
            </div>
          </div>
        </div>
        <span style={st.countPill}>{mensajes.length}</span>
      </div>

      {/* ZONA DE MENSAJES CON OVERLAY DE GUIÑOS MSN */}
      <div style={{ position: 'relative' }}>
        {guinoActivo && (
          <div style={st.winkOverlay}>
            <div
              style={{
                fontSize: '64px',
                lineHeight: 1,
                animation: obtenerAnimacionCssGuino(guinoActivo.id),
                filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.25))'
              }}
            >
              {guinoActivo.emoji}
            </div>
            {guinoActivo.id === 'globo_agua' && (
              <div style={{ fontSize: '22px', marginTop: '4px', letterSpacing: '6px' }}>
                💧💦💧
              </div>
            )}
            <div style={st.winkLabel}>
              {guinoActivo.autor ? `${guinoActivo.autor}: ` : ''}
              {guinoActivo.titulo}
            </div>
          </div>
        )}

        <div ref={listaRef} style={soloLectura ? { ...st.lista, height: '290px' } : st.lista}>
          {mensajes.length === 0 && (
            <div style={st.emptyState}>
              <div style={{ fontSize: '28px', marginBottom: '4px' }}>👋🚶</div>
              <strong style={{ fontSize: '12.5px', color: '#475569' }}>
                {soloLectura ? 'Sin mensajes guardados en este pedido' : '¡Inicia la conversación!'}
              </strong>
              {!soloLectura && (
                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  Coordina el pedido o manda un zumbido ⚡ estilo Messenger.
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
                <div key={m.id} style={st.msgAlertaSeguridad}>
                  <div style={st.systemTopRow}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#991b1b' }}>
                      <AlertTriangle size={12} /> {m.remitente_nombre || 'Alerta de Ubicación'}
                    </span>
                    {hora && <span>{hora}</span>}
                  </div>
                  <div style={{ fontWeight: '900', fontSize: '12.5px', lineHeight: '1.35' }}>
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
                  onClick={() => activarAnimacionMsn(efectoMsn, m.remitente_nombre)}
                  title="Toca para repetir efecto"
                  style={{
                    ...st.msgEfectoMsn,
                    backgroundColor: efectoMsn.bg,
                    borderColor: efectoMsn.color,
                    color: efectoMsn.color
                  }}
                >
                  <div style={st.systemTopRow}>
                    <span>{m.remitente_nombre || 'Usuario'}</span>
                    {hora && <span>{hora}</span>}
                  </div>
                  <div style={{ fontWeight: '900', fontSize: '12.5px' }}>
                    {m.texto}
                  </div>
                </div>
              )
            }

            if (esMensajeNegociacion(m)) {
              const esCierre = (m.texto || '').includes('Trato cerrado') || (m.texto || '').includes('aceptó')
              return (
                <div key={m.id} style={esCierre ? st.msgAcuerdo : st.msgNegocio}>
                  <div style={st.systemTopRow}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Sparkles size={11} /> {m.remitente_nombre || 'Sistema'}
                    </span>
                    {hora && <span>{hora}</span>}
                  </div>
                  {m.imagen_url && (
                    <img
                      src={m.imagen_url}
                      alt="Evidencia del envío"
                      onClick={() => setFotoAmpliada(m.imagen_url)}
                      style={st.chatImg}
                    />
                  )}
                  <div style={{ fontWeight: '800', fontSize: '12.5px', lineHeight: '1.35' }}>{m.texto}</div>
                </div>
              )
            }

            const esMio = m.remitente_id === perfil?.id
            const infoRol = obtenerInfoRol(m.remitente_rol)

            if (esMio) {
              return (
                <div key={m.id} style={st.rowMio}>
                  <div style={st.msgMio}>
                    {m.imagen_url && (
                      <img
                        src={m.imagen_url}
                        alt="Foto enviada"
                        onClick={() => setFotoAmpliada(m.imagen_url)}
                        style={st.chatImg}
                      />
                    )}
                    <div style={{ lineHeight: '1.4', wordBreak: 'break-word' }}>{m.texto}</div>
                    <div style={st.metaMio}>
                      <span>{hora}</span>
                      <CheckCheck size={13} color={String(m.id).startsWith('temp_') ? '#fed7aa' : '#fef08a'} />
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <div key={m.id} style={st.rowOtro}>
                {mismoRemitenteQueAnterior ? (
                  <div style={{ width: '28px', flexShrink: 0 }} />
                ) : (
                  <div style={{ ...st.avatarRol, backgroundColor: infoRol.bg, color: infoRol.color }}>
                    {infoRol.icono}
                  </div>
                )}
                <div style={st.msgOtro}>
                  {!mismoRemitenteQueAnterior && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                      <strong style={{ fontSize: '11.5px', color: '#0f172a' }}>{m.remitente_nombre}</strong>
                      <span style={{ ...st.rolTag, backgroundColor: infoRol.bg, color: infoRol.color }}>
                        {infoRol.etiqueta}
                      </span>
                    </div>
                  )}
                  {m.imagen_url && (
                    <img
                      src={m.imagen_url}
                      alt="Foto recibida"
                      onClick={() => setFotoAmpliada(m.imagen_url)}
                      style={st.chatImg}
                    />
                  )}
                  <div style={{ lineHeight: '1.4', color: '#1e293b', wordBreak: 'break-word' }}>{m.texto}</div>
                  {hora && <div style={st.metaOtro}>{hora}</div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* BANDEJA DE GUIÑOS Y ZUMBIDOS ESTILO MSN MESSENGER */}
      {!soloLectura && mostrarEfectosMsn && (
        <div style={st.msnTray}>
          {EFECTOS_MSN.map((ef) => (
            <button
              key={ef.id}
              type="button"
              onClick={() => enviarEfectoMsn(ef)}
              style={{
                ...st.msnEffectBtn,
                backgroundColor: ef.bg,
                borderColor: ef.color,
                color: ef.color
              }}
            >
              <span style={{ fontSize: '20px', lineHeight: 1 }}>{ef.emoji}</span>
              <span style={{ fontSize: '10.5px', fontWeight: '900' }}>{ef.titulo}</span>
            </button>
          ))}
        </div>
      )}

      {/* PANEL DE EMOJIS DESPLEGABLE */}
      {!soloLectura && mostrarEmojis && (
        <div style={st.emojiTray}>
          {EMOJIS_CHATS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => agregarEmoji(em)}
              style={st.emojiItemBtn}
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* MENÚ PARA ESCOGER ENTRE TOMAR FOTO O GALERÍA */}
      {!soloLectura && mostrarMenuFoto && (
        <div style={st.photoMenuBar}>
          <button
            type="button"
            onClick={() => camaraInputRef.current?.click()}
            style={st.photoOptionCam}
          >
            <Camera size={15} /> Tomar foto
          </button>
          <button
            type="button"
            onClick={() => galeriaInputRef.current?.click()}
            style={st.photoOptionGal}
          >
            <ImageIcon size={15} /> Galería
          </button>
          <button
            type="button"
            onClick={() => setMostrarMenuFoto(false)}
            style={st.removeThumbBtn}
            title="Cerrar"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* VISTA PREVIA DE FOTO ADJUNTA */}
      {!soloLectura && previewFoto && (
        <div style={st.previewBar}>
          <img src={previewFoto} alt="Vista previa" style={st.previewThumb} />
          <span style={{ flex: 1, fontSize: '12px', fontWeight: '800', color: '#9a3412' }}>
            {subiendoFoto ? '⏳ Comprimiendo y enviando...' : '📸 Foto lista para enviar'}
          </span>
          <button type="button" onClick={limpiarFoto} style={st.removeThumbBtn}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* BARRA DE ESCRITURA */}
      {!soloLectura && (
        <form onSubmit={enviarMensaje} style={st.form}>
          <input
            ref={camaraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={manejarFoto}
            style={{ display: 'none' }}
          />
          <input
            ref={galeriaInputRef}
            type="file"
            accept="image/*"
            onChange={manejarFoto}
            style={{ display: 'none' }}
          />

          <button
            type="button"
            onClick={() => {
              setMostrarMenuFoto(false)
              setMostrarEmojis(false)
              setMostrarEfectosMsn((prev) => !prev)
            }}
            style={mostrarEfectosMsn ? st.iconBtnActive : st.iconBtn}
            title="Zumbidos y guiños estilo Messenger"
          >
            <Zap size={17} />
          </button>

          <button
            type="button"
            onClick={() => {
              setMostrarMenuFoto(false)
              setMostrarEfectosMsn(false)
              setMostrarEmojis((prev) => !prev)
            }}
            style={mostrarEmojis ? st.iconBtnActive : st.iconBtn}
            title="Elegir emoji"
          >
            <Smile size={18} />
          </button>

          <button
            type="button"
            onClick={() => {
              setMostrarEmojis(false)
              setMostrarEfectosMsn(false)
              setMostrarMenuFoto((prev) => !prev)
            }}
            style={mostrarMenuFoto ? st.iconBtnActive : st.iconBtn}
            title="Tomar foto o elegir de galería"
          >
            <Camera size={17} />
          </button>

          <input
            ref={inputTextoRef}
            type="text"
            placeholder="Escribe un mensaje... 😊"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            style={st.input}
          />

          <button
            type="submit"
            disabled={subiendoFoto || (!texto.trim() && !fotoAdjunta)}
            style={
              subiendoFoto || (!texto.trim() && !fotoAdjunta)
                ? { ...st.btnSend, opacity: 0.55 }
                : st.btnSend
            }
            title="Enviar mensaje"
          >
            <Send size={15} />
          </button>
        </form>
      )}
    </div>
  )
}

const st = {
  box: {
    border: '1.5px solid #fdba74',
    borderRadius: '18px',
    overflow: 'hidden',
    marginTop: '12px',
    backgroundColor: '#ffffff',
    boxShadow: '0 6px 18px rgba(234, 88, 12, 0.08)'
  },
  header: {
    background: 'linear-gradient(135deg, #18181b 0%, #27272a 100%)',
    padding: '10px 14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  headerAvatar: {
    width: '30px',
    height: '30px',
    borderRadius: '10px',
    backgroundColor: '#f97316',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '15px'
  },
  onlineDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
    display: 'inline-block'
  },
  countPill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: '#fbbf24',
    fontSize: '11px',
    fontWeight: '800',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  winkOverlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 30,
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 250, 245, 0.55)',
    backdropFilter: 'blur(1.5px)'
  },
  winkLabel: {
    marginTop: '8px',
    backgroundColor: '#18181b',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '800',
    padding: '4px 12px',
    borderRadius: '999px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.25)'
  },
  lista: {
    height: '220px',
    overflowY: 'auto',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '7px',
    backgroundColor: '#fffaf5',
    backgroundImage: 'radial-gradient(#fed7aa 0.75px, transparent 0.75px)',
    backgroundSize: '14px 14px'
  },
  emptyState: {
    margin: 'auto',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '16px',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: '14px',
    border: '1px dashed #fdba74'
  },
  rowMio: {
    display: 'flex',
    justifyContent: 'flex-end'
  },
  msgMio: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    padding: '9px 13px 7px',
    borderRadius: '16px 16px 4px 16px',
    maxWidth: '80%',
    fontSize: '13.5px',
    boxShadow: '0 4px 10px rgba(234, 88, 12, 0.22)',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  metaMio: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '4px',
    fontSize: '10px',
    color: '#ffedd5',
    fontWeight: '700'
  },
  rowOtro: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '7px',
    maxWidth: '86%'
  },
  avatarRol: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
    flexShrink: 0,
    border: '1px solid rgba(0,0,0,0.06)'
  },
  msgOtro: {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    padding: '9px 12px 7px',
    borderRadius: '16px 16px 16px 4px',
    fontSize: '13.5px',
    border: '1px solid #fed7aa',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)',
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  rolTag: {
    fontSize: '9.5px',
    fontWeight: '800',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  metaOtro: {
    fontSize: '10px',
    color: '#94a3b8',
    fontWeight: '700',
    textAlign: 'right',
    marginTop: '1px'
  },
  systemTopRow: {
    width: '100%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '10px',
    fontWeight: '800',
    opacity: 0.78,
    textTransform: 'uppercase'
  },
  msgAlertaSeguridad: {
    alignSelf: 'center',
    backgroundColor: '#fee2e2',
    color: '#7f1d1d',
    padding: '9px 12px',
    borderRadius: '14px',
    width: '94%',
    fontSize: '12px',
    border: '1.5px solid #f87171',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    boxShadow: '0 3px 10px rgba(220, 38, 38, 0.16)'
  },
  msgEfectoMsn: {
    alignSelf: 'center',
    padding: '7px 12px',
    borderRadius: '14px',
    width: '90%',
    fontSize: '12px',
    border: '1.5px dashed',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '3px',
    cursor: 'pointer'
  },
  msgNegocio: {
    alignSelf: 'center',
    backgroundColor: '#fef3c7',
    color: '#78350f',
    padding: '8px 12px',
    borderRadius: '14px',
    width: '92%',
    fontSize: '12px',
    border: '1px solid #fde68a',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '5px',
    boxShadow: '0 2px 6px rgba(245, 158, 11, 0.1)'
  },
  msgAcuerdo: {
    alignSelf: 'center',
    backgroundColor: '#dcfce7',
    color: '#14532d',
    padding: '8px 12px',
    borderRadius: '14px',
    width: '92%',
    fontSize: '12px',
    border: '1px solid #86efac',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '5px',
    boxShadow: '0 2px 6px rgba(22, 163, 74, 0.12)'
  },
  chatImg: {
    width: '175px',
    maxWidth: '100%',
    height: '130px',
    objectFit: 'cover',
    borderRadius: '11px',
    cursor: 'pointer',
    border: '1.5px solid rgba(255,255,255,0.6)'
  },
  msnTray: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '6px',
    padding: '8px',
    backgroundColor: '#fff7ed',
    borderTop: '1px solid #fed7aa'
  },
  msnEffectBtn: {
    border: '1.5px solid',
    borderRadius: '12px',
    padding: '7px 4px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
  },
  emojiTray: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 1fr)',
    gap: '4px',
    padding: '8px',
    backgroundColor: '#fff7ed',
    borderTop: '1px solid #fed7aa'
  },
  emojiItemBtn: {
    border: 'none',
    backgroundColor: '#ffffff',
    borderRadius: '9px',
    padding: '6px 0',
    fontSize: '17px',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
  },
  photoMenuBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '7px 10px',
    backgroundColor: '#fff7ed',
    borderTop: '1px solid #fed7aa'
  },
  photoOptionCam: {
    flex: 1,
    padding: '8px 10px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  photoOptionGal: {
    flex: 1,
    padding: '8px 10px',
    borderRadius: '10px',
    border: '1.5px solid #fdba74',
    backgroundColor: '#ffffff',
    color: '#c2410c',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  previewBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '7px 10px',
    backgroundColor: '#fff7ed',
    borderTop: '1px solid #fed7aa'
  },
  previewThumb: {
    width: '40px',
    height: '40px',
    objectFit: 'cover',
    borderRadius: '9px',
    border: '1.5px solid #fb923c'
  },
  removeThumbBtn: {
    border: 'none',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    width: '26px',
    height: '26px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  form: {
    display: 'flex',
    borderTop: '1px solid #fed7aa',
    backgroundColor: '#ffffff',
    padding: '6px',
    alignItems: 'center',
    gap: '5px'
  },
  iconBtn: {
    border: '1px solid #fed7aa',
    backgroundColor: '#fff7ed',
    color: '#ea580c',
    width: '34px',
    height: '36px',
    borderRadius: '11px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  iconBtnActive: {
    border: '1.5px solid #ea580c',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    width: '34px',
    height: '36px',
    borderRadius: '11px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  input: {
    flex: 1,
    border: '1px solid #f1f5f9',
    backgroundColor: '#f8fafc',
    borderRadius: '11px',
    padding: '9px 10px',
    fontSize: '13.5px',
    outline: 'none',
    minWidth: 0
  },
  btnSend: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: 'none',
    width: '36px',
    height: '36px',
    borderRadius: '11px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 3px 8px rgba(234, 88, 12, 0.25)'
  },
  lightboxOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15,23,42,0.85)',
    zIndex: 2500,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px'
  },
  lightboxCard: {
    position: 'relative',
    maxWidth: '94vw',
    maxHeight: '88vh',
    backgroundColor: '#18181b',
    padding: '10px',
    borderRadius: '16px'
  },
  lightboxImg: {
    maxWidth: '100%',
    maxHeight: '80vh',
    borderRadius: '12px',
    display: 'block'
  },
  lightboxClose: {
    position: 'absolute',
    top: '14px',
    right: '14px',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    border: 'none',
    backgroundColor: 'rgba(15,23,42,0.75)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  }
}