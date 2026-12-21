import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { MapPin, RefreshCw, AlertTriangle, Navigation } from 'lucide-react'

function calcularDistanciaMetros(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return Infinity
  }
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function useGpsObligatorio({
  perfilId,
  activo = true,
  intervaloSyncMs = 3500,
  distanciaMinimaSyncMetros = 6,
  precisionMaximaMetros = 150
}) {
  const [estadoGps, setEstadoGps] = useState('buscando') // 'buscando' | 'activo' | 'requiere_permiso' | 'denegado' | 'error'
  const [coords, setCoords] = useState(null)
  const [precision, setPrecision] = useState(null)
  const [errorDetalle, setErrorDetalle] = useState('')
  const [intentoTrigger, setIntentoTrigger] = useState(0)

  const ultimoSyncRef = useRef(0)
  const ultimaCoordSyncRef = useRef(null)
  const tieneLecturaInicialRef = useRef(false)
  const usandoFallbackRef = useRef(false)

  const reintentarGps = useCallback(() => {
    setEstadoGps('buscando')
    setErrorDetalle('')
    ultimoSyncRef.current = 0
    ultimaCoordSyncRef.current = null
    tieneLecturaInicialRef.current = false
    usandoFallbackRef.current = false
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
    let watchId = null

    const manejarPosicion = async (pos) => {
      if (cancelado) return
      const lat = pos.coords.latitude
      const lon = pos.coords.longitude
      const acc = pos.coords.accuracy

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

      const precisionActual = Number.isFinite(acc) ? Math.round(acc) : null

      // Ignorar saltos bruscos de antena si ya tenemos señal inicial fijada
      if (
        tieneLecturaInicialRef.current &&
        precisionActual !== null &&
        precisionActual > precisionMaximaMetros
      ) {
        setPrecision(precisionActual)
        return
      }

      tieneLecturaInicialRef.current = true
      setCoords({ lat, lon })
      setPrecision(precisionActual)
      setEstadoGps('activo')
      setErrorDetalle('')

      if (!perfilId) return

      const ahora = Date.now()
      const tiempoTranscurrido = ahora - ultimoSyncRef.current
      const distanciaMovida = ultimaCoordSyncRef.current
        ? calcularDistanciaMetros(
            ultimaCoordSyncRef.current.lat,
            ultimaCoordSyncRef.current.lon,
            lat,
            lon
          )
        : Infinity

      const esPrimeraSync = ultimaCoordSyncRef.current === null
      const superoUmbral =
        tiempoTranscurrido >= intervaloSyncMs && distanciaMovida >= distanciaMinimaSyncMetros

      if (esPrimeraSync || superoUmbral) {
        ultimoSyncRef.current = ahora
        ultimaCoordSyncRef.current = { lat, lon }

        // Actualiza SOLO la ubicación en vivo (lat_actual / lng_actual),
        // dejando intacta la dirección oficial registrada (latitud / longitud)
        const { error } = await supabase
          .from('perfiles')
          .update({
            lat_actual: lat,
            lng_actual: lon,
            gps_actualizado_en: new Date().toISOString()
          })
          .eq('id', perfilId)

        if (error) {
          console.warn('Error sincronizando GPS en vivo:', error.message)
        }
      }
    }

    const iniciarWatch = (altaPrecision) => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId)
      }
      watchId = navigator.geolocation.watchPosition(manejarPosicion, manejarError, {
        enableHighAccuracy: altaPrecision,
        maximumAge: altaPrecision ? 5000 : 30000,
        timeout: 12000
      })
    }

    const manejarError = (err) => {
      if (cancelado) return

      // Si el usuario denegó el permiso explícitamente
      if (err.code === 1) {
        setEstadoGps('denegado')
        setErrorDetalle('Permiso de ubicación denegado. Activa el GPS y permite el acceso a DomiBarrio.')
        return
      }

      // Fallback automático a red/Wi-Fi si falla el GPS satelital (ideal dentro de casas)
      if (!tieneLecturaInicialRef.current && !usandoFallbackRef.current) {
        usandoFallbackRef.current = true
        iniciarWatch(false)
        return
      }

      if (!tieneLecturaInicialRef.current) {
        if (err.code === 2) {
          setEstadoGps('error')
          setErrorDetalle('No se pudo detectar tu ubicación. Verifica que el GPS del celular esté encendido.')
        } else {
          setEstadoGps('error')
          setErrorDetalle('Señal GPS débil o tiempo de espera agotado. Intenta nuevamente.')
        }
      }
    }

    // Evita disparar 2 llamadas simultáneas: revisa permisos antes de arrancar
    // y usa solo watchPosition para no provocar falsos denegados en Android/Chrome
    const arrancar = async () => {
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({ name: 'geolocation' })
          if (cancelado) return
          if (status.state === 'denied') {
            setEstadoGps('denegado')
            setErrorDetalle('Permiso de ubicación bloqueado en tu navegador o app.')
            return
          }
          if (status.state === 'prompt' && intentoTrigger === 0) {
            setEstadoGps('requiere_permiso')
            return
          }
        }
      } catch (e) {
        // Si no soporta Permissions API, seguimos normal
      }
      iniciarWatch(true)
    }

    arrancar()

    const manejarVisibilidad = () => {
      if (document.visibilityState === 'visible' && !cancelado && tieneLecturaInicialRef.current) {
        navigator.geolocation.getCurrentPosition(
          manejarPosicion,
          () => {},
          {
            enableHighAccuracy: !usandoFallbackRef.current,
            maximumAge: 5000,
            timeout: 8000
          }
        )
      }
    }
    document.addEventListener('visibilitychange', manejarVisibilidad)

    return () => {
      cancelado = true
      if (watchId !== null) navigator.geolocation.clearWatch(watchId)
      document.removeEventListener('visibilitychange', manejarVisibilidad)
    }
  }, [
    activo,
    perfilId,
    intervaloSyncMs,
    distanciaMinimaSyncMetros,
    precisionMaximaMetros,
    intentoTrigger
  ])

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
  rolTexto = 'usuario',
  obligatorio = false
}) {
  if (estadoGps === 'activo') {
    const senalDebil = typeof precision === 'number' && precision > 100
    return (
      <div
        style={{
          ...stGps.pillActivo,
          backgroundColor: senalDebil ? '#fffbeb' : '#f0fdf4',
          borderColor: senalDebil ? '#fde68a' : '#86efac',
          color: senalDebil ? '#b45309' : '#15803d'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Navigation size={13} color={senalDebil ? '#d97706' : '#16a34a'} />
          <span>
            {senalDebil
              ? `GPS activo • señal aproximada (±${precision} m)`
              : `GPS activo en tiempo real ${precision ? `(±${precision} m)` : ''}`}
          </span>
        </div>
        <button
          type="button"
          onClick={onReintentar}
          style={{
            ...stGps.btnMiniRefresh,
            backgroundColor: senalDebil ? '#fef3c7' : '#dcfce7',
            color: senalDebil ? '#b45309' : '#15803d'
          }}
          title="Actualizar GPS"
        >
          <RefreshCw size={12} />
        </button>
      </div>
    )
  }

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

  if (estadoGps === 'requiere_permiso' || !obligatorio) {
    return (
      <div style={stGps.bannerBuscando}>
        <MapPin size={16} color="#ea580c" style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>
          {estadoGps === 'requiere_permiso'
            ? `Activa tu GPS para usar todas las funciones como ${rolTexto}.`
            : `GPS sin permiso (usando ubicación guardada).`}
        </span>
        <button type="button" onClick={onReintentar} style={stGps.btnRetryInline}>
          Activar GPS
        </button>
      </div>
    )
  }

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
          <div>1. Enciende la <strong>Ubicación / GPS</strong> en tu celular.</div>
          <div>2. <strong>Si usas la App:</strong> Ajustes → Apps → DomiBarrio → Permisos → Ubicación → <strong>Permitir</strong>.</div>
          <div>3. <strong>Si usas el navegador:</strong> toca el candado junto a la dirección web y dale <strong>Permitir ubicación</strong>.</div>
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
    cursor: 'pointer',
    whiteSpace: 'nowrap'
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