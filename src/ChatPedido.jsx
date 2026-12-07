import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import { Send, MessageCircle, Camera, X } from 'lucide-react'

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

  let { error } = await supabase.from('mensajes').insert([payloadBase])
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

function esMensajeNegociacion(m) {
  if (m.remitente_rol === 'negociacion') return true
  const t = (m.texto || '').trim()
  return ['💸', '💬', '🤝', '🏪', '📦', '✅', '⚠️', '❌'].some((emoji) => t.startsWith(emoji))
}

export default function ChatPedido({ pedidoId, perfil }) {
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [fotoAdjunta, setFotoAdjunta] = useState(null)
  const [previewFoto, setPreviewFoto] = useState(null)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)

  const listaRef = useRef(null)
  const prevCountRef = useRef(0)
  const fileInputRef = useRef(null)

  useEffect(() => {
    prevCountRef.current = 0
    if (!pedidoId) return
    cargarMensajes()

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
  }, [pedidoId])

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
    if (!file) return
    setFotoAdjunta(file)
    setPreviewFoto(URL.createObjectURL(file))
  }

  const limpiarFoto = () => {
    setFotoAdjunta(null)
    setPreviewFoto(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const enviarMensaje = async (e) => {
    e.preventDefault()
    if ((!texto.trim() && !fotoAdjunta) || subiendoFoto) return

    const msg = texto.trim() || '📷 Foto enviada'
    const archivo = fotoAdjunta
    const previewActual = previewFoto

    setTexto('')
    limpiarFoto()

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

      <div style={st.header}>
        <MessageCircle size={15} color="#2563eb" /> Chat del Pedido en Vivo
      </div>

      <div ref={listaRef} style={st.lista}>
        {mensajes.length === 0 && (
          <small style={{ color: '#94a3b8', textAlign: 'center', marginTop: '36px', fontSize: '12px' }}>
            Coordina aquí detalles del pedido, portería o vueltas...
          </small>
        )}

        {mensajes.map((m) => {
          if (esMensajeNegociacion(m)) {
            const esCierre = (m.texto || '').includes('Trato cerrado') || (m.texto || '').includes('aceptó')
            return (
              <div key={m.id} style={esCierre ? st.msgAcuerdo : st.msgNegocio}>
                <div style={{ fontSize: '10px', fontWeight: '800', opacity: 0.75, marginBottom: '2px', textTransform: 'uppercase' }}>
                  Movimiento de envío • {m.remitente_nombre || 'Sistema'}
                </div>
                {m.imagen_url && (
                  <img
                    src={m.imagen_url}
                    alt="Evidencia del envío"
                    onClick={() => setFotoAmpliada(m.imagen_url)}
                    style={st.chatImg}
                  />
                )}
                <div style={{ fontWeight: '700' }}>{m.texto}</div>
              </div>
            )
          }

          const esMio = m.remitente_id === perfil.id
          return (
            <div key={m.id} style={esMio ? st.msgMio : st.msgOtro}>
              <div style={{ fontSize: '10px', opacity: 0.8, marginBottom: '2px', fontWeight: '700' }}>
                {m.remitente_nombre} • {m.remitente_rol}
              </div>
              {m.imagen_url && (
                <img
                  src={m.imagen_url}
                  alt="Foto en chat"
                  onClick={() => setFotoAmpliada(m.imagen_url)}
                  style={st.chatImg}
                />
              )}
              <div>{m.texto}</div>
            </div>
          )
        })}
      </div>

      {previewFoto && (
        <div style={st.previewBar}>
          <img src={previewFoto} alt="Vista previa" style={st.previewThumb} />
          <span style={{ flex: 1, fontSize: '11.5px', fontWeight: '700', color: '#1e293b' }}>
            Foto lista para enviar
          </span>
          <button type="button" onClick={limpiarFoto} style={st.removeThumbBtn}>
            <X size={14} />
          </button>
        </div>
      )}

      <form onSubmit={enviarMensaje} style={st.form}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={manejarFoto}
          style={{ display: 'none' }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={st.camBtn}
          title="Tomar o elegir foto"
        >
          <Camera size={16} />
        </button>

        <input
          type="text"
          placeholder="Escribe un mensaje..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          style={st.input}
        />

        <button type="submit" disabled={subiendoFoto} style={st.btn}>
          <Send size={15} />
        </button>
      </form>
    </div>
  )
}

const st = {
  box: { border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', marginTop: '12px', backgroundColor: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' },
  header: { backgroundColor: '#f8fafc', padding: '10px 14px', fontSize: '12px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', borderBottom: '1px solid #e2e8f0' },
  lista: { height: '185px', overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#f8fafc' },
  msgMio: { alignSelf: 'flex-end', backgroundColor: '#2563eb', color: '#fff', padding: '9px 13px', borderRadius: '14px 14px 4px 14px', maxWidth: '80%', fontSize: '13px', boxShadow: '0 2px 6px rgba(37,99,235,0.2)', display: 'flex', flexDirection: 'column', gap: '5px' },
  msgOtro: { alignSelf: 'flex-start', backgroundColor: '#ffffff', color: '#0f172a', padding: '9px 13px', borderRadius: '14px 14px 14px 4px', maxWidth: '80%', fontSize: '13px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '5px' },
  msgNegocio: { alignSelf: 'center', backgroundColor: '#fef3c7', color: '#78350f', padding: '8px 12px', borderRadius: '12px', maxWidth: '92%', fontSize: '12px', border: '1px solid #fde68a', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' },
  msgAcuerdo: { alignSelf: 'center', backgroundColor: '#dcfce7', color: '#14532d', padding: '8px 12px', borderRadius: '12px', maxWidth: '92%', fontSize: '12px', border: '1px solid #86efac', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' },
  chatImg: { width: '165px', maxWidth: '100%', height: '125px', objectFit: 'cover', borderRadius: '10px', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.45)' },
  previewBar: { display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', backgroundColor: '#eff6ff', borderTop: '1px solid #dbeafe' },
  previewThumb: { width: '40px', height: '40px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #93c5fd' },
  removeThumbBtn: { border: 'none', backgroundColor: '#fee2e2', color: '#dc2626', width: '24px', height: '24px', borderRadius: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  form: { display: 'flex', borderTop: '1px solid #e2e8f0', backgroundColor: '#fff', padding: '4px', alignItems: 'center', gap: '4px' },
  camBtn: { border: '1px solid #dbeafe', backgroundColor: '#eff6ff', color: '#2563eb', padding: '0 10px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, border: 'none', padding: '9px 10px', fontSize: '13px', outline: 'none' },
  btn: { backgroundColor: '#2563eb', color: '#fff', border: 'none', padding: '0 14px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  lightboxOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.82)', zIndex: 1500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' },
  lightboxCard: { position: 'relative', maxWidth: '94vw', maxHeight: '88vh', backgroundColor: '#18181b', padding: '10px', borderRadius: '16px' },
  lightboxImg: { maxWidth: '100%', maxHeight: '80vh', borderRadius: '12px', display: 'block' },
  lightboxClose: { position: 'absolute', top: '14px', right: '14px', width: '32px', height: '32px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(15,23,42,0.75)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }
}