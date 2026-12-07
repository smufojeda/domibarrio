import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import { Send, MessageCircle } from 'lucide-react'

export async function registrarEventoChat({ pedidoId, perfil, texto }) {
  if (!pedidoId || !texto) return
  await supabase.from('mensajes').insert([
    {
      pedido_id: pedidoId,
      remitente_id: perfil?.id || null,
      remitente_nombre: perfil?.nombres || 'Sistema',
      remitente_rol: 'negociacion',
      texto
    }
  ])
}

function esMensajeNegociacion(m) {
  if (m.remitente_rol === 'negociacion') return true
  const t = (m.texto || '').trim()
  return ['💸', '💬', '🤝', '🏪', '✅', '⚠️', '❌'].some((emoji) => t.startsWith(emoji))
}

export default function ChatPedido({ pedidoId, perfil }) {
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const finChatRef = useRef(null)

  useEffect(() => {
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
            return [...prev, payload.new]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(canal)
    }
  }, [pedidoId])

  useEffect(() => {
    finChatRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensajes])

  async function cargarMensajes() {
    const { data } = await supabase
      .from('mensajes')
      .select('*')
      .eq('pedido_id', pedidoId)
      .order('creado_en', { ascending: true })
    if (data) setMensajes(data)
  }

  const enviarMensaje = async (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    const msg = texto.trim()
    setTexto('')

    await supabase.from('mensajes').insert([
      {
        pedido_id: pedidoId,
        remitente_id: perfil.id,
        remitente_nombre: perfil.nombres,
        remitente_rol: perfil.rol,
        texto: msg
      }
    ])
  }

  return (
    <div style={st.box}>
      <div style={st.header}>
        <MessageCircle size={15} color="#2563eb" /> Chat del Pedido en Vivo
      </div>
      <div style={st.lista}>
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
              <div>{m.texto}</div>
            </div>
          )
        })}
        <div ref={finChatRef} />
      </div>
      <form onSubmit={enviarMensaje} style={st.form}>
        <input
          type="text"
          placeholder="Escribe un mensaje..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          style={st.input}
        />
        <button type="submit" style={st.btn}>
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
  msgMio: { alignSelf: 'flex-end', backgroundColor: '#2563eb', color: '#fff', padding: '9px 13px', borderRadius: '14px 14px 4px 14px', maxWidth: '80%', fontSize: '13px', boxShadow: '0 2px 6px rgba(37,99,235,0.2)' },
  msgOtro: { alignSelf: 'flex-start', backgroundColor: '#ffffff', color: '#0f172a', padding: '9px 13px', borderRadius: '14px 14px 14px 4px', maxWidth: '80%', fontSize: '13px', border: '1px solid #e2e8f0' },
  msgNegocio: { alignSelf: 'center', backgroundColor: '#fef3c7', color: '#78350f', padding: '8px 12px', borderRadius: '12px', maxWidth: '92%', fontSize: '12px', border: '1px solid #fde68a', textAlign: 'center' },
  msgAcuerdo: { alignSelf: 'center', backgroundColor: '#dcfce7', color: '#14532d', padding: '8px 12px', borderRadius: '12px', maxWidth: '92%', fontSize: '12px', border: '1px solid #86efac', textAlign: 'center' },
  form: { display: 'flex', borderTop: '1px solid #e2e8f0', backgroundColor: '#fff', padding: '4px' },
  input: { flex: 1, border: 'none', padding: '9px 12px', fontSize: '13px', outline: 'none' },
  btn: { backgroundColor: '#2563eb', color: '#fff', border: 'none', padding: '0 14px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }
}