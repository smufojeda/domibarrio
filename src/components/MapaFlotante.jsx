import { useState } from 'react'
import { MapPin, X } from 'lucide-react'

export default function MapaFlotante({ titulo = 'Ruta HD en Vivo', children }) {
  const [abierto, setAbierto] = useState(false)

  return (
    <>
      {/* Burbuja flotante en la esquina inferior derecha */}
      {!abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          style={{
            position: 'fixed',
            bottom: '84px',
            right: '16px',
            zIndex: 990,
            backgroundColor: '#ea580c',
            color: '#ffffff',
            border: '2px solid #ffffff',
            borderRadius: '999px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontWeight: '800',
            fontSize: '13.5px',
            boxShadow: '0 8px 22px rgba(234, 88, 12, 0.45)',
            cursor: 'pointer'
          }}
        >
          <MapPin size={18} /> {titulo}
        </button>
      )}

      {/* Modal con el mapa cuando se abre */}
      {abierto && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1050,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            flexDirection: 'column',
            padding: '12px',
            backdropFilter: 'blur(3px)'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '20px',
              overflow: 'hidden',
              flex: 1,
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
                padding: '12px 16px',
                backgroundColor: '#ea580c',
                color: '#ffffff'
              }}
            >
              <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '15px' }}>
                <MapPin size={18} /> {titulo}
              </strong>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: '#ffffff',
                  width: '32px',
                  height: '32px',
                  borderRadius: '9px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
              {children}
            </div>
          </div>
        </div>
      )}
    </>
  )
}