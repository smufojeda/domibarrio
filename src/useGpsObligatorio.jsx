import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { MapPin, RefreshCw, AlertTriangle, Navigation } from 'lucide-react'

export function useGpsObligatorio({
  perfilId,
  activo = true,
  intervaloSyncMs = 4000
}) {
  const [estadoGps, setEstadoGps] = useState('buscando') // 'buscando' | 'activo' | 'denegado' | 'error'
  const [coords, setCoords] = useState(null)
  const [precision, setPrecision] = useState(null)
  const [errorDetalle, setErrorDetalle] = useState('')
  const [intentoTrigger, setIntentoTrigger] = useState(0)

  const ultimoSyncRef = useRef(0)

  const reintentarGps = useCallback(() => {
    setEstadoGps('buscando')
    setErrorDetalle('')
    setIntentoTrigger((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!activo) {
      setEstadoGps('buscando')
      return
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setEstadoGps('error')
      setErrorDetalle('Tu navegador o dispositivo no soporta geolocalización GPS.')
      return
    }

    let cancelado = false

    const manejarPosicion = async (pos) => {
      if (cancelado) return
      const lat = pos.coords.latitude
      const lon = pos.coords.longitude
      const acc = pos.coords.accuracy

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

      setCoords({ lat, lon })
      setPrecision(Number.isFinite(acc) ? Math.round(acc) : null)
      setEstadoGps('activo')
      setErrorDetalle('')

      const ahora = Date.now()
      if (perfilId && ahora - ultimoSyncRef.current >= intervaloSyncMs) {
        ultimoSyncRef.current = ahora
        const { error } = await supabase
          .from('perfiles')
          .update({ latitud: lat, longitud: lon })
          .eq('id', perfilId)

        if (error) {
          console.warn('Error sincronizando coordenadas GPS:', error.message)
        }
      }
    }

    const manejarError = (err) => {
      if (cancelado) return
      if (err.code === 1) {
        setEstadoGps('denegado')
        setErrorDetalle('Permiso de ubicación denegado. Activa el GPS y permite el acceso en tu navegador.')
      } else if (err.code === 2) {
        setEstadoGps('error')
        setErrorDetalle('No se pudo detectar tu ubicación. Verifica que el GPS del celular esté encendido.')
      } else {
        setEstadoGps('error')
        setErrorDetalle('Señal GPS débil o tiempo de espera agotado. Intenta nuevamente.')
      }
    }

    // Lectura rápida inicial para desbloquear lo antes posible
    navigator.geolocation.getCurrentPosition(manejarPosicion, manejarError, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 12000
    })

    // Seguimiento continuo en tiempo real
    const watchId = navigator.geolocation.watchPosition(manejarPosicion, manejarError, {
      enableHighAccuracy: true,
      maximumAge: 2500,
      timeout: 12000
    })

    return () => {
      cancelado = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [activo, perfilId, intervaloSyncMs, intentoTrigger])

  return {
    estadoGps,
    coords,
    precision,
    errorDetalle,
    reintentarGps
  }
}

export function AvisoGpsObligatorio({
  estadoGps,
  precision,
  errorDetalle,
  onReintentar,
  rolTexto = 'usuario'
}) {
  // Cuando el GPS está activo, muestra solo una barra compacta no intrusiva
  if (estadoGps === 'activo') {
    return (
      <div style={stGps.pillActivo}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Navigation size={13} color="#16a34a" />
          <span>
            GPS activo en tiempo real {precision ? `(±${precision} m)` : ''}
          </span>
        </div>
        <button type="button" onClick={onReintentar} style={stGps.btnMiniRefresh} title="Actualizar GPS">
          <RefreshCw size={12} />
        </button>
      </div>
    )
  }

  // Mientras busca señal inicial, muestra banner informativo
  if (estadoGps === 'buscando') {
    return (
      <div style={stGps.bannerBuscando}>
        <MapPin size={16} color="#ea580c" style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>
          Obteniendo tu ubicación GPS en tiempo real como <strong>{rolTexto}</strong>...
        </span>
        <button type="button" onClick={onReintentar} style={stGps.btnRetryInline}>
          Reintentar
        </button>
      </div>
    )
  }

  // Si está denegado o con error, bloquea la pantalla hasta que active el GPS
  return (
    <div style={stGps.overlay}>
      <div className="anim-card" style={stGps.modalBox}>
        <div style={stGps.iconCircle}>
          <AlertTriangle size={28} color="#dc2626" />
        </div>
        <div style={stGps.badgeObligatorio}>UBICACIÓN GPS OBLIGATORIA</div>
        <h3 style={stGps.titulo}>
          Activa tu GPS para continuar como {rolTexto}
        </h3>
        <p style={stGps.descripcion}>
          {errorDetalle || 'Necesitamos tu ubicación exacta en tiempo real para calcular distancias, mostrar tiendas cercanas y coordinar entregas.'}
        </p>

        <div style={stGps.pasosBox}>
          <div>1. Enciende la <strong>Ubicación / GPS</strong> en tu celular o PC.</div>
          <div>2. Toca el candado o ícono de ajustes junto a la barra de dirección y selecciona <strong>Permitir ubicación</strong>.</div>
          <div>3. Pulsa el botón de abajo para verificar tu señal.</div>
        </div>

        <button type="button" onClick={onReintentar} style={stGps.btnReintentarBig}>
          <RefreshCw size={16} /> Ya activé el GPS, reintentar
        </button>
      </div>
    </div>
  )
}

const stGps = {
  pillActivo: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f0fdf4',
    border: '1px solid #86efac',
    color: '#15803d',
    padding: '6px 11px',
    borderRadius: '12px',
    fontSize: '11.5px',
    fontWeight: '800',
    marginBottom: '12px'
  },
  btnMiniRefresh: {
    border: 'none',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    borderRadius: '8px',
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0
  },
  bannerBuscando: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#fff7ed',
    border: '1.5px solid #fdba74',
    color: '#9a3412',
    padding: '9px 12px',
    borderRadius: '14px',
    fontSize: '12px',
    fontWeight: '700',
    marginBottom: '12px'
  },
  btnRetryInline: {
    border: 'none',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    borderRadius: '9px',
    padding: '5px 10px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    zIndex: 2000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    backdropFilter: 'blur(5px)'
  },
  modalBox: {
    width: '100%',
    maxWidth: '390px',
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    padding: '24px 20px',
    textAlign: 'center',
    border: '2.5px solid #f97316',
    boxShadow: '0 24px 50px rgba(0, 0, 0, 0.35)'
  },
  iconCircle: {
    width: '54px',
    height: '54px',
    borderRadius: '50%',
    backgroundColor: '#fee2e2',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 10px'
  },
  badgeObligatorio: {
    display: 'inline-block',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '4px 11px',
    borderRadius: '999px',
    letterSpacing: '0.4px'
  },
  titulo: {
    margin: '10px 0 6px',
    fontSize: '18px',
    fontWeight: '900',
    color: '#0f172a'
  },
  descripcion: {
    margin: '0 0 12px',
    fontSize: '12.5px',
    color: '#475569',
    lineHeight: '1.45'
  },
  pasosBox: {
    textAlign: 'left',
    backgroundColor: '#fffaf5',
    border: '1px solid #fed7aa',
    borderRadius: '14px',
    padding: '10px 12px',
    fontSize: '11.5px',
    color: '#7c2d12',
    lineHeight: '1.5',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    marginBottom: '14px'
  },
  btnReintentarBig: {
    width: '100%',
    padding: '12px 16px',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '14px',
    fontWeight: '800',
    fontSize: '13.5px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    boxShadow: '0 6px 16px rgba(234, 88, 12, 0.28)'
  }
}