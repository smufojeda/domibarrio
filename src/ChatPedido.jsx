import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import { Send, Camera, X, Smile, CheckCheck, Sparkles, Lock, AlertTriangle, Image as ImageIcon } from 'lucide-react'

const EMOJIS_CHATS = [
  '👋', '😊', '🙏', '👍', '👌', '🛵', '🏪', '📦',
  '🚪', '💵', '💸', '✅', '⏳', '❤️', '😂', '🔥',
  '📍', '🏃', '🎉', '⚠️', '🤝', '🙌', '💯', '🕒'
]

export async function subirFotoEvidenciaChat(archivo, pedidoId, usuarioId) {
  const ext = (archivo.name?.split('.').pop() || 'jpg').toLowerCase()
  const ruta = `evidencias/${pedidoId}_${usuarioId}_${Date.now()}.${ext}`

  const { error: upErr } = await supabase.storage
    .from('productos')
    .upload(ruta, archivo, { cacheControl: '3600', upsert: false })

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
    return { icono: '🛵', etiqueta: 'Repartidor', color: '#ea580c', bg: '#ffedd5' }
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
  const [mostrarMenuFoto, setMostrarMenuFoto] = useState(false)

  const listaRef = useRef(null)
  const prevCountRef = useRef(0)
  const camaraInputRef = useRef(null)
  const galeriaInputRef = useRef(null)
  const inputTextoRef = useRef(null)

  useEffect(() => {
    prevCountRef.current = 0
    if (!pedidoId) return
    cargarMensajes()

    if (soloLectura) return

    const canal = supabase
      .channel(`chat_${pedidoId}_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensajes', filter: `pedido_id=eq.${pedidoId}` },
        (payload) => {
          setMensajes((prev) => {
            if (prev.some((item) => item.id === payload.new.id)) return prev
            const sinTemp = prev.filter(
              (item) => !(String(item.id).startsWith('temp_') && item.texto === payload.new.texto && item.remitente_id === payload.new.remitente_id)
            )
            return [...sinTemp, payload.new]
          })
        }
      )
      .subscribe()

    const polling = setInterval(cargarMensajes, 2000)

    return () => {
      supabase.removeChannel(canal)
      clearInterval(polling)
    }
  }, [pedidoId, soloLectura])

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

  async function cargarMensajes() {
    const { data } = await supabase
      .from('mensajes')
      .select('*')
      .eq('pedido_id', pedidoId)
      .order('creado_en', { ascending: true })
    if (data) setMensajes(data)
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
    if (file.size > 8 * 1024 * 1024) {
      alert('La foto supera los 8 MB. Intenta con una imagen más ligera.')
      return
    }

    if (previewFoto && previewFoto.startsWith('blob:')) {
      URL.revokeObjectURL(previewFoto)
    }

    setFotoAdjunta(file)
    setPreviewFoto(URL.createObjectURL(file))
    setMostrarEmojis(false)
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

  const enviarMensaje = async (e) => {
    e.preventDefault()
    if (soloLectura || (!texto.trim() && !fotoAdjunta) || subiendoFoto || !perfil) return

    const msg = texto.trim() || '📷 Foto enviada'
    const archivo = fotoAdjunta
    const previewActual = previewFoto

    setTexto('')
    setMostrarEmojis(false)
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
        alert('Error enviando mensaje: ' + error.message)
      } else if (data) {
        setMensajes((prev) => prev.map((item) => (item.id === tempId ? data : item)))
      }
    } catch (err) {
      setMensajes((prev) => prev.filter((item) => item.id !== tempId))
      alert('Error al subir la foto: ' + err.message)
    } finally {
      if (previewActual && previewActual.startsWith('blob:')) {
        URL.revokeObjectURL(previewActual)
      }
      setSubiendoFoto(false)
    }
  }

  return (
    <div style={st.box}>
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
                  <span style={st.onlineDot} /> En vivo • Cliente, Tienda y Repartidor
                </>
              )}
            </div>
          </div>
        </div>
        <span style={st.countPill}>{mensajes.length}</span>
      </div>

      {/* ZONA DE MENSAJES */}
      <div ref={listaRef} style={soloLectura ? { ...st.lista, height: '290px' } : st.lista}>
        {mensajes.length === 0 && (
          <div style={st.emptyState}>
            <div style={{ fontSize: '28px', marginBottom: '4px' }}>👋🛵</div>
            <strong style={{ fontSize: '12.5px', color: '#475569' }}>
              {soloLectura ? 'Sin mensajes guardados en este pedido' : '¡Inicia la conversación!'}
            </strong>
            {!soloLectura && (
              <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                Coordina dirección, portería, vueltas o estado del envío.
              </span>
            )}
          </div>
        )}

        {mensajes.map((m) => {
          const hora = formatearHora(m.creado_en)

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
              <div style={{ ...st.avatarRol, backgroundColor: infoRol.bg, color: infoRol.color }}>
                {infoRol.icono}
              </div>
              <div style={st.msgOtro}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                  <strong style={{ fontSize: '11.5px', color: '#0f172a' }}>{m.remitente_nombre}</strong>
                  <span style={{ ...st.rolTag, backgroundColor: infoRol.bg, color: infoRol.color }}>
                    {infoRol.etiqueta}
                  </span>
                </div>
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
            📸 Foto lista para enviar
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
  lista: {
    height: '220px',
    overflowY: 'auto',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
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
    width: '36px',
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
    width: '36px',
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
    padding: '9px 12px',
    fontSize: '13.5px',
    outline: 'none',
    minWidth: 0
  },
  btnSend: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: 'none',
    width: '38px',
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