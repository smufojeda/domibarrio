import { useState } from 'react'
import { createPortal } from 'react-dom'
import { MapPin, X } from 'lucide-react'

const ESTILOS_MAPA = `
  .domi-btn-ruta-hd {
    position: fixed;
    bottom: 84px;
    right: 16px;
    z-index: 9990;
    transition: bottom 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }
  body.domi-chat-abierto .domi-btn-ruta-hd {
    bottom: calc(min(72vh, 560px) + 22px);
  }
`

export default function MapaFlotante({
  titulo = 'Ruta HD en Vivo',
  pedidos = [],
  pedidoId = null,
  onSeleccionarPedido = null,
  children
}) {
  const [abierto, setAbierto] = useState(false)

  const contenido = (
    <>
      <style>{ESTILOS_MAPA}</style>

      {/* Burbuja flotante SIEMPRE visible en pantalla */}
      {!abierto && (
        <button
          type="button"
          className="domi-btn-ruta-hd"
          onClick={() => setAbierto(true)}
          style={{
            backgroundColor: '#ea580c',
            color: '#ffffff',
            border: '2px solid #ffffff',
            borderRadius: '999px',
            padding: '11px 15px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontWeight: '800',
            fontSize: '13px',
            boxShadow: '0 8px 22px rgba(234, 88, 12, 0.45)',
            cursor: 'pointer'
          }}
        >
          <MapPin size={17} /> {titulo}
        </button>
      )}

      {/* Tarjeta compacta centrada */}
      {abierto && (
        <div
          onClick={() => setAbierto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
            backdropFilter: 'blur(3px)'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              overflow: 'hidden',
              width: '100%',
              maxWidth: '460px',
              height: 'fit-content',
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              border: '2px solid #f97316',
              boxShadow: '0 20px 45px rgba(0,0,0,0.35)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '11px 15px',
                backgroundColor: '#ea580c',
                color: '#ffffff'
              }}
            >
              <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14.5px' }}>
                <MapPin size={17} /> {titulo}
              </strong>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  border: 'none',
                  color: '#ffffff',
                  width: '30px',
                  height: '30px',
                  borderRadius: '9px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Pestañas horizontales cuando hay más de 1 pedido */}
            {pedidos.length > 1 && (
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  overflowX: 'auto',
                  padding: '8px 10px',
                  backgroundColor: '#fff7ed',
                  borderBottom: '1px solid #fed7aa',
                  scrollbarWidth: 'none'
                }}
              >
                {pedidos.map((p) => {
                  const activo = p.id === pedidoId
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSeleccionarPedido && onSeleccionarPedido(p.id)}
                      style={{
                        whiteSpace: 'nowrap',
                        padding: '6px 11px',
                        borderRadius: '999px',
                        border: activo ? '1.5px solid #ea580c' : '1px solid #fdba74',
                        backgroundColor: activo ? '#ea580c' : '#ffffff',
                        color: activo ? '#ffffff' : '#7c2d12',
                        fontSize: '12px',
                        fontWeight: activo ? '800' : '700',
                        cursor: 'pointer'
                      }}
                    >
                      📍 {p.cliente?.nombres || 'Vecino'}
                    </button>
                  )
                })}
              </div>
            )}

            <div style={{ padding: '10px', overflowY: 'auto' }}>
              {children}
            </div>
          </div>
        </div>
      )}
    </>
  )

  return typeof document !== 'undefined' ? createPortal(contenido, document.body) : contenido
}