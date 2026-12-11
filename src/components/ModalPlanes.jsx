import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { X, Sparkles, CheckCircle, Bike, Store, Send, Zap, ShieldCheck } from 'lucide-react'

const PLANES_TIENDA = [
  {
    id: 'tienda_basico',
    nombre: 'Plan Barrio',
    precio: 29900,
    periodo: '/ mes',
    descripcion: 'Ideal para tiendas de barrio que inician en domicilios locales.',
    beneficios: ['Hasta 30 productos activos', 'Visibilidad en radio de 2 km', 'Chat directo con repartidores']
  },
  {
    id: 'tienda_pro',
    nombre: 'Plan Súper Tienda',
    precio: 59900,
    periodo: '/ mes',
    destacado: true,
    descripcion: 'Máxima exposición y catálogo ilimitado en tu sector.',
    beneficios: ['Productos ilimitados', 'Posición destacada en inicio', 'Estadísticas de ventas en vivo']
  }
]

const PAQUETES_REPARTIDOR = [
  {
    id: 'tokens_20',
    nombre: 'Pack Arranque • 20 Tokens',
    precio: 10000,
    tokens: 20,
    descripcion: 'Cada domicilio aceptado consume 1 token.',
    beneficios: ['20 domicilios disponibles', 'Sin fecha de vencimiento', 'Prioridad en alertas cercanas']
  },
  {
    id: 'tokens_60',
    nombre: 'Pack Pro • 60 Tokens',
    precio: 25000,
    tokens: 60,
    destacado: true,
    descripcion: 'Ahorra $5.000 y trabaja toda la semana sin pausas.',
    beneficios: ['60 domicilios disponibles', 'Bono de +5 tokens gratis', 'Soporte prioritario']
  }
]

export default function ModalPlanes({ abierto, onCerrar, perfil, rolVista = 'tienda', esPostulacion = false }) {
  const [planSeleccionado, setPlanSeleccionado] = useState(null)
  const [comprobanteRef, setComprobanteRef] = useState('')
  const [mensajePostulacion, setMensajePostulacion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviadoOk, setEnviadoOk] = useState(false)

  const listaOpciones = rolVista === 'repartidor' ? PAQUETES_REPARTIDOR : PLANES_TIENDA

  useEffect(() => {
    if (abierto) {
      setPlanSeleccionado(listaOpciones[1] || listaOpciones[0])
      setComprobanteRef('')
      setMensajePostulacion('')
      setEnviadoOk(false)
    }
  }, [abierto, rolVista])

  if (!abierto) return null

  const handleEnviarSolicitud = async (e) => {
    e.preventDefault()
    if (!perfil?.id || !planSeleccionado) return

    setEnviando(true)
    try {
      const { error } = await supabase.from('solicitudes_planes').insert([
        {
          usuario_id: perfil.id,
          correo_usuario: perfil.correo || '',
          nombre_usuario: `${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim(),
          rol_solicitado: rolVista,
          tipo_solicitud: esPostulacion ? 'postulacion' : 'compra_plan',
          plan_id: planSeleccionado.id,
          plan_nombre: planSeleccionado.nombre,
          monto: planSeleccionado.precio,
          tokens_solicitados: planSeleccionado.tokens || 0,
          referencia_pago: comprobanteRef.trim() || null,
          notas: mensajePostulacion.trim() || null,
          estado: 'pendiente'
        }
      ])

      if (error) throw error
      setEnviadoOk(true)
    } catch (err) {
      alert('No se pudo enviar la solicitud: ' + err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div style={st.overlay}>
      <div style={st.modal}>
        <div style={st.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={st.iconBadge}>
              {rolVista === 'repartidor' ? <Bike size={18} color="#ff441f" /> : <Store size={18} color="#ff441f" />}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
                {esPostulacion
                  ? `Postulación ${rolVista === 'repartidor' ? 'Repartidor' : 'Tienda'}`
                  : rolVista === 'repartidor'
                    ? 'Recargar Tokens de Reparto'
                    : 'Planes para tu Tienda'}
              </h3>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600' }}>
                Activa tu capacidad operativa en DomiBarrio
              </span>
            </div>
          </div>

          <button type="button" onClick={onCerrar} style={st.closeBtn}>
            <X size={16} />
          </button>
        </div>

        {enviadoOk ? (
          <div style={{ textAlign: 'center', padding: '24px 10px' }}>
            <CheckCircle size={48} color="#16a34a" style={{ margin: '0 auto 10px' }} />
            <h4 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
              ¡Solicitud enviada con éxito!
            </h4>
            <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: '#475569', lineHeight: '1.45' }}>
              El equipo fundador revisará tu solicitud de <strong>{planSeleccionado?.nombre}</strong> y activará tu cuenta en minutos.
            </p>
            <button type="button" onClick={onCerrar} style={st.primaryBtn}>
              Entendido, volver al panel
            </button>
          </div>
        ) : (
          <form onSubmit={handleEnviarSolicitud} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {listaOpciones.map((item) => {
                const activo = planSeleccionado?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPlanSeleccionado(item)}
                    style={activo ? st.planCardActive : st.planCard}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: '900', fontSize: '14px', color: '#0f172a' }}>{item.nombre}</span>
                          {item.destacado && (
                            <span style={st.tagPopular}>
                              <Sparkles size={10} /> Recomendado
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748b' }}>{item.descripcion}</p>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontWeight: '900', fontSize: '16px', color: '#ff441f' }}>
                          ${item.precio.toLocaleString('es-CO')}
                        </div>
                        {item.periodo && (
                          <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '700' }}>{item.periodo}</span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div style={st.pagoInfoBox}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '800', fontSize: '12px', color: '#9a3412' }}>
                <Zap size={14} color="#ff441f" /> Pago vía Nequi / Daviplata: <strong>300 000 0000</strong>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '11.5px', color: '#7c2d12' }}>
                Si ya realizaste la transferencia o deseas postularte primero, deja los datos abajo:
              </p>
            </div>

            <input
              type="text"
              placeholder="Número de comprobante / referencia (opcional)"
              value={comprobanteRef}
              onChange={(e) => setComprobanteRef(e.target.value)}
              style={st.input}
            />

            <input
              type="text"
              placeholder={esPostulacion ? 'Cuéntanos sobre tu vehículo o tienda...' : 'Nota adicional (opcional)'}
              value={mensajePostulacion}
              onChange={(e) => setMensajePostulacion(e.target.value)}
              style={st.input}
            />

            <button type="submit" disabled={enviando} style={st.primaryBtn}>
              <Send size={16} />
              <span>{enviando ? 'Enviando...' : esPostulacion ? 'Enviar Postulación' : 'Solicitar Activación'}</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', fontSize: '11px', color: '#64748b' }}>
              <ShieldCheck size={13} color="#16a34a" /> Verificación rápida directa desde el Centro Fundador
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

const st = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1200
  },
  modal: {
    width: '100%',
    maxWidth: '430px',
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    padding: '20px',
    border: '1.5px solid #ffd6cc',
    boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
    maxHeight: '90vh',
    overflowY: 'auto'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '14px'
  },
  iconBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '12px',
    backgroundColor: '#fff1ee',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeBtn: {
    width: '30px',
    height: '30px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  planCard: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  planCardActive: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '16px',
    border: '2px solid #ff441f',
    backgroundColor: '#fff7f5',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    boxShadow: '0 6px 16px rgba(255, 68, 31, 0.14)'
  },
  tagPopular: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  pagoInfoBox: {
    backgroundColor: '#fffbeb',
    border: '1px solid #fde68a',
    borderRadius: '12px',
    padding: '10px 12px'
  },
  input: {
    width: '100%',
    padding: '11px 13px',
    borderRadius: '12px',
    border: '1.5px solid #e2e8f0',
    fontSize: '13.5px',
    fontWeight: '600',
    backgroundColor: '#f8fafc',
    boxSizing: 'border-box',
    outline: 'none'
  },
  primaryBtn: {
    width: '100%',
    padding: '13px',
    borderRadius: '14px',
    border: 'none',
    background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)',
    color: '#ffffff',
    fontSize: '14.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 8px 20px rgba(255, 68, 31, 0.3)'
  }
}