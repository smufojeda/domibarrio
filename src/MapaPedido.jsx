import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from './supabaseClient'
import {
  Navigation, Store, Home, Footprints, Crosshair, Maximize2, Minimize2, ExternalLink, BellRing, X, MessageCircle
} from 'lucide-react'

const ESTILOS_MAPA_DOMIBARRIO = `
@keyframes pulsoRadarRepartidor {
  0% { transform: scale(0.8); opacity: 0.9; }
  70% { transform: scale(2.1); opacity: 0; }
  100% { transform: scale(2.1); opacity: 0; }
}
@keyframes rutaDashAnimada {
  to { stroke-dashoffset: -30; }
}
.leaflet-tile-pane {
  filter: saturate(0.88) contrast(1.04) brightness(1.02);
}
.leaflet-popup-content-wrapper {
  border-radius: 14px !important;
  font-family: inherit !important;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.22) !important;
  border: 1px solid #fed7aa !important;
}
.leaflet-popup-tip {
  box-shadow: 0 8px 16px rgba(15, 23, 42, 0.14) !important;
}
.leaflet-control-zoom {
  border: none !important;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14) !important;
  border-radius: 12px !important;
  overflow: hidden;
  margin-top: 10px !important;
  margin-left: 10px !important;
}
.leaflet-control-zoom a {
  background: rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(8px);
  color: #0f172a !important;
  border-bottom: 1px solid #e2e8f0 !important;
  width: 30px !important;
  height: 30px !important;
  line-height: 30px !important;
  font-weight: 800 !important;
}
.leaflet-control-zoom a:hover {
  background: #fff7ed !important;
  color: #ea580c !important;
}
.domi-ruta-animada {
  animation: rutaDashAnimada 1.2s linear infinite;
}
`

function crearIconoPin(emoji, bgColor, conPulso = false, rumbo = null) {
  const flechaHtml = rumbo !== null
    ? `<div style="
        position: absolute;
        top: -7px;
        left: 50%;
        width: 0;
        height: 0;
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-bottom: 9px solid #15803d;
        transform: translateX(-50%);
        transform-origin: 50% 28px;
        filter: drop-shadow(0 2px 3px rgba(0,0,0,0.28));
      "></div>`
    : ''

  return L.divIcon({
    className: 'domibarrio-pin',
    html: `
      <div style="position: relative; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center;">
        ${conPulso ? `
          <div style="
            position: absolute;
            inset: 0;
            border-radius: 50%;
            background: rgba(22, 163, 74, 0.42);
            animation: pulsoRadarRepartidor 1.8s ease-out infinite;
          "></div>
        ` : ''}
        ${rumbo !== null ? `
          <div style="position: absolute; inset: 0; transform: rotate(${rumbo}deg); transition: transform 0.5s ease;">
            ${flechaHtml}
          </div>
        ` : ''}
        <div style="
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: ${bgColor};
          border: 3px solid #ffffff;
          box-shadow: 0 6px 16px rgba(15, 23, 42, 0.34);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 17px;
          line-height: 1;
        ">${emoji}</div>
      </div>
    `,
    iconSize: [42, 42],
    iconAnchor: [21, 21]
  })
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return null
  }
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function calcularRumbo(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const toDeg = (rad) => (rad * 180) / Math.PI
  const dLon = toRad(lon2 - lon1)
  const y = Math.sin(dLon) * Math.cos(toRad(lat2))
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
            Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

function formatearDistancia(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return null
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(2)} km`
}

export default function MapaPedido({
  tienda,
  cliente,
  repartidorId,
  latCliente,
  lngCliente,
  estadoPedido = '',
  modoFlotante = false,
  abiertoInicial = false,
  onAvisarChat = null
}) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const staticLayerRef = useRef(null)
  const routeLayerRef = useRef(null)
  const repMarkerRef = useRef(null)
  const animFrameRef = useRef(null)
  const ultimaFirmaEncuadreRef = useRef('')
  const ultimaConsultaOsrmRef = useRef({ firma: '', timestamp: 0, lat: null, lng: null })
  const desmontadoRef = useRef(false)
  const posRepRef = useRef(null)
  const rumboRef = useRef(null)
  const usuarioManipuloMapaRef = useRef(false)

  const [posRepartidor, setPosRepartidor] = useState(null)
  const [expandido, setExpandido] = useState(false)
  const [abiertoFlotante, setAbiertoFlotante] = useState(abiertoInicial)
  const [siguiendoRepartidor, setSiguiendoRepartidor] = useState(false)
  const [ahoraTick, setAhoraTick] = useState(Date.now())
  const [rutaVial, setRutaVial] = useState({
    tramoRecogida: [],
    tramoEntrega: [],
    distanciaKm: null,
    mins: null,
    esReal: false
  })

  posRepRef.current = posRepartidor

  const latT = Number(tienda?.latitud)
  const lngT = Number(tienda?.longitud)
  const latC = Number(latCliente ?? cliente?.latitud)
  const lngC = Number(lngCliente ?? cliente?.longitud)

  const tieneTienda = Number.isFinite(latT) && Number.isFinite(lngT) && (latT !== 0 || lngT !== 0)
  const tieneCliente = Number.isFinite(latC) && Number.isFinite(lngC) && (latC !== 0 || lngC !== 0)
  const tieneRep = Boolean(
    posRepartidor &&
    Number.isFinite(posRepartidor.lat) &&
    Number.isFinite(posRepartidor.lng) &&
    (posRepartidor.lat !== 0 || posRepartidor.lng !== 0)
  )

  // Actualizar reloj interno para mostrar "GPS hace Xs" / "Señal pausada"
  useEffect(() => {
    if (!tieneRep) return
    const timer = setInterval(() => setAhoraTick(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [tieneRep])

  // 1. Escuchar ubicación EN VIVO del repartidor
  useEffect(() => {
    if (!repartidorId) {
      setPosRepartidor(null)
      return
    }

    let activo = true

    const actualizarDesdePerfil = (data) => {
      if (!data) return
      const latRaw = data.lat_actual ?? data.latitud
      const lngRaw = data.lng_actual ?? data.longitud
      const nuevaLat = Number(latRaw)
      const nuevaLng = Number(lngRaw)

      if (
        Number.isFinite(nuevaLat) &&
        Number.isFinite(nuevaLng) &&
        (nuevaLat !== 0 || nuevaLng !== 0)
      ) {
        const nombreRep = data.nombres || 'Repartidor'
        setPosRepartidor((prev) => {
          if (prev && prev.lat === nuevaLat && prev.lng === nuevaLng && prev.nombre === nombreRep) {
            return prev
          }
          if (prev) {
            const distMovidaKm = calcularDistanciaKm(prev.lat, prev.lng, nuevaLat, nuevaLng)
            if (distMovidaKm && distMovidaKm >= 0.004) {
              rumboRef.current = calcularRumbo(prev.lat, prev.lng, nuevaLat, nuevaLng)
            }
          }
          return {
            lat: nuevaLat,
            lng: nuevaLng,
            nombre: nombreRep,
            actualizadoEn: Date.now()
          }
        })
      }
    }

    async function cargarUbicacionRep() {
      if (document.hidden) return
      const { data } = await supabase
        .from('perfiles')
        .select('id, nombres, lat_actual, lng_actual, latitud, longitud')
        .eq('id', repartidorId)
        .maybeSingle()

      if (activo && data) actualizarDesdePerfil(data)
    }

    cargarUbicacionRep()

    const nombreCanal = `gps_rep_${repartidorId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const canal = supabase
      .channel(nombreCanal)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${repartidorId}` },
        (payload) => {
          if (activo && payload.new) actualizarDesdePerfil(payload.new)
        }
      )
      .subscribe()

    const polling = setInterval(cargarUbicacionRep, 4000)

    return () => {
      activo = false
      supabase.removeChannel(canal)
      clearInterval(polling)
    }
  }, [repartidorId])

  // 2. Waypoints y tramos
  const tramoActivo = useMemo(() => {
    const waypoints = []
    let destinoNav = null
    let etiquetaDestino = ''
    let incluyeRecogida = false

    if (tieneRep) {
      const pRep = [posRepartidor.lat, posRepartidor.lng]
      if (estadoPedido === 'en_camino') {
        waypoints.push(pRep)
        if (tieneCliente) {
          waypoints.push([latC, lngC])
          destinoNav = { lat: latC, lng: lngC }
          etiquetaDestino = 'al cliente'
        }
      } else {
        waypoints.push(pRep)
        if (tieneTienda) {
          waypoints.push([latT, lngT])
          destinoNav = { lat: latT, lng: lngT }
          etiquetaDestino = 'a la tienda'
          incluyeRecogida = true
        }
        if (tieneCliente) {
          waypoints.push([latC, lngC])
          if (!destinoNav) {
            destinoNav = { lat: latC, lng: lngC }
            etiquetaDestino = 'al cliente'
          }
        }
      }
    } else {
      if (tieneTienda) waypoints.push([latT, lngT])
      if (tieneCliente) {
        waypoints.push([latC, lngC])
        destinoNav = { lat: latC, lng: lngC }
        etiquetaDestino = 'al cliente'
      } else if (tieneTienda) {
        destinoNav = { lat: latT, lng: lngT }
        etiquetaDestino = 'a la tienda'
      }
    }

    return { waypoints, destinoNav, etiquetaDestino, incluyeRecogida }
  }, [tieneRep, posRepartidor, estadoPedido, tieneTienda, tieneCliente, latT, lngT, latC, lngC])

  // 3. Ruta OSRM con filtro de desplazamiento mínimo (20m) para ahorrar datos y batería
  useEffect(() => {
    const pts = tramoActivo.waypoints
    if (pts.length < 2) {
      setRutaVial({ tramoRecogida: [], tramoEntrega: [], distanciaKm: null, mins: null, esReal: false })
      return
    }

    let distDirecta = 0
    for (let i = 0; i < pts.length - 1; i++) {
      distDirecta += calcularDistanciaKm(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) || 0
    }
    const minsDirecto = Math.max(1, Math.round((distDirecta / 5.5) * 60))

    const firma = `${pts.map(([la, lo]) => `${la.toFixed(4)},${lo.toFixed(4)}`).join(';')}|${tramoActivo.incluyeRecogida}`
    const ahora = Date.now()
    const prevOsrm = ultimaConsultaOsrmRef.current
    const seMovioPoco =
      prevOsrm.lat !== null &&
      prevOsrm.lng !== null &&
      (calcularDistanciaKm(prevOsrm.lat, prevOsrm.lng, pts[0][0], pts[0][1]) || 0) < 0.02

    if (
      (firma === prevOsrm.firma && ahora - prevOsrm.timestamp < 8000) ||
      (prevOsrm.timestamp > 0 && seMovioPoco && ahora - prevOsrm.timestamp < 15000)
    ) {
      return
    }
    ultimaConsultaOsrmRef.current = { firma, timestamp: ahora, lat: pts[0][0], lng: pts[0][1] }

    const controller = new AbortController()
    const coordsQuery = pts.map(([la, lo]) => `${lo},${la}`).join(';')
    const url = `https://router.project-osrm.org/route/v1/foot/${coordsQuery}?overview=full&geometries=geojson&steps=true`

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('OSRM error'))))
      .then((json) => {
        const ruta = json?.routes?.[0]
        if (ruta?.geometry?.coordinates?.length >= 2) {
          const leafletCoords = ruta.geometry.coordinates.map(([lon, lat]) => [lat, lon])
          const km = ruta.distance / 1000
          const minsCaminando = Math.max(1, Math.round((km / 5.5) * 60))

          if (tramoActivo.incluyeRecogida && pts.length === 3 && ruta.legs?.length === 2) {
            const coordsLeg0 = ruta.legs[0].steps.flatMap((s) =>
              s.geometry.coordinates.map(([lon, lat]) => [lat, lon])
            )
            const coordsLeg1 = ruta.legs[1].steps.flatMap((s) =>
              s.geometry.coordinates.map(([lon, lat]) => [lat, lon])
            )
            setRutaVial({
              tramoRecogida: coordsLeg0.length >= 2 ? coordsLeg0 : [pts[0], pts[1]],
              tramoEntrega: coordsLeg1.length >= 2 ? coordsLeg1 : [pts[1], pts[2]],
              distanciaKm: km,
              mins: minsCaminando,
              esReal: true
            })
          } else {
            setRutaVial({
              tramoRecogida: [],
              tramoEntrega: leafletCoords,
              distanciaKm: km,
              mins: minsCaminando,
              esReal: true
            })
          }
        } else {
          setRutaVial({
            tramoRecogida: tramoActivo.incluyeRecogida && pts.length === 3 ? [pts[0], pts[1]] : [],
            tramoEntrega: tramoActivo.incluyeRecogida && pts.length === 3 ? [pts[1], pts[2]] : pts,
            distanciaKm: distDirecta,
            mins: minsDirecto,
            esReal: false
          })
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setRutaVial({
          tramoRecogida: tramoActivo.incluyeRecogida && pts.length === 3 ? [pts[0], pts[1]] : [],
          tramoEntrega: tramoActivo.incluyeRecogida && pts.length === 3 ? [pts[1], pts[2]] : pts,
          distanciaKm: distDirecta,
          mins: minsDirecto,
          esReal: false
        })
      })

    return () => controller.abort()
  }, [tramoActivo])

  const encuadrarMapa = useCallback((animar = true, forzar = false) => {
    const mapa = mapInstanceRef.current
    if (!mapa) return
    if (!forzar && usuarioManipuloMapaRef.current) return

    const puntos = []
    if (tieneTienda) puntos.push([latT, lngT])
    if (tieneCliente) puntos.push([latC, lngC])
    const repActual = posRepRef.current
    if (
      repActual &&
      Number.isFinite(repActual.lat) &&
      Number.isFinite(repActual.lng) &&
      (repActual.lat !== 0 || repActual.lng !== 0)
    ) {
      puntos.push([repActual.lat, repActual.lng])
    }

    try {
      if (puntos.length === 1) {
        mapa.setView(puntos[0], 16, { animate: animar })
      } else if (puntos.length > 1) {
        const bounds = L.latLngBounds(puntos)
        mapa.fitBounds(bounds, { padding: [44, 44], maxZoom: 16.5, animate: animar })
      }
    } catch (e) {}
  }, [tieneTienda, tieneCliente, latT, lngT, latC, lngC])

  // Inicializar mapa
  useEffect(() => {
    desmontadoRef.current = false
    if (modoFlotante && !abiertoFlotante) return
    if (!mapContainerRef.current) return
    if (!tieneTienda && !tieneCliente && !tieneRep) return

    if (!mapInstanceRef.current) {
      const centroInicial = tieneTienda
        ? [latT, lngT]
        : tieneCliente
          ? [latC, lngC]
          : [posRepartidor.lat, posRepartidor.lng]

      const mapa = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView(centroInicial, 15)

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        detectRetina: true
      }).addTo(mapa)

      mapa.on('zoomstart dragstart', () => {
        usuarioManipuloMapaRef.current = true
        setSiguiendoRepartidor(false)
      })

      routeLayerRef.current = L.layerGroup().addTo(mapa)
      staticLayerRef.current = L.layerGroup().addTo(mapa)
      mapInstanceRef.current = mapa
    }

    return () => {
      if (modoFlotante && mapInstanceRef.current) {
        try {
          mapInstanceRef.current.stop()
          mapInstanceRef.current.remove()
        } catch (e) {}
        mapInstanceRef.current = null
        staticLayerRef.current = null
        routeLayerRef.current = null
        repMarkerRef.current = null
      }
    }
  }, [modoFlotante, abiertoFlotante, tieneTienda, tieneCliente, tieneRep, latT, lngT, latC, lngC, posRepartidor])

  // Pines fijos
  useEffect(() => {
    const layer = staticLayerRef.current
    if (!layer) return
    layer.clearLayers()

    const superpuestos =
      tieneTienda &&
      tieneCliente &&
      calcularDistanciaKm(latT, lngT, latC, lngC) < 0.015

    if (tieneTienda) {
      const posTienda = superpuestos ? [latT, lngT - 0.00018] : [latT, lngT]
      L.marker(posTienda, {
        icon: crearIconoPin('🏪', 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)')
      })
        .bindPopup(`<b>🏪 ${tienda?.nombre_tienda || 'Tienda'}</b><br/><span style="color:#475569;font-size:12px;">${tienda?.direccion_texto || ''}</span>`)
        .addTo(layer)
    }

    if (tieneCliente) {
      const posCliente = superpuestos ? [latC, lngC + 0.00018] : [latC, lngC]
      L.marker(posCliente, {
        icon: crearIconoPin('🏠', 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)')
      })
        .bindPopup(`<b>🏠 Entrega: ${cliente?.nombres || 'Vecino'}</b><br/><span style="color:#475569;font-size:12px;">${cliente?.direccion_texto || ''}</span>`)
        .addTo(layer)
    }
  }, [
    tieneTienda, tieneCliente, latT, lngT, latC, lngC,
    tienda?.nombre_tienda, tienda?.direccion_texto,
    cliente?.nombres, cliente?.direccion_texto,
    abiertoFlotante
  ])

  // Movimiento fluido y flecha direccional del repartidor
  useEffect(() => {
    const mapa = mapInstanceRef.current
    if (!mapa) return

    if (!tieneRep) {
      if (repMarkerRef.current) {
        repMarkerRef.current.remove()
        repMarkerRef.current = null
      }
      return
    }

    const destino = L.latLng(posRepartidor.lat, posRepartidor.lng)
    const iconoActual = crearIconoPin('🚶', 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)', true, rumboRef.current)

    if (!repMarkerRef.current) {
      repMarkerRef.current = L.marker(destino, {
        icon: iconoActual,
        zIndexOffset: 500
      })
        .bindPopup(`<b>🛵 Domiciliario: ${posRepartidor.nombre}</b><br/><span style="color:#16a34a;font-size:12px;font-weight:700;">● Transmitiendo GPS en vivo</span>`)
        .addTo(mapa)
      return
    }

    repMarkerRef.current.setIcon(iconoActual)

    const origen = repMarkerRef.current.getLatLng()
    if (origen.lat === destino.lat && origen.lng === destino.lng) return

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)

    const duracionMs = 1400
    const inicio = performance.now()

    const animarPaso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / duracionMs)
      const ease = 1 - Math.pow(1 - t, 3)
      const latActual = origen.lat + (destino.lat - origen.lat) * ease
      const lngActual = origen.lng + (destino.lng - origen.lng) * ease

      if (repMarkerRef.current) {
        repMarkerRef.current.setLatLng([latActual, lngActual])
      }
      if (siguiendoRepartidor && mapInstanceRef.current) {
        mapInstanceRef.current.panTo([latActual, lngActual], { animate: false })
      }
      if (t < 1 && !desmontadoRef.current) {
        animFrameRef.current = requestAnimationFrame(animarPaso)
      }
    }

    animFrameRef.current = requestAnimationFrame(animarPaso)

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    }
  }, [tieneRep, posRepartidor, siguiendoRepartidor, abiertoFlotante])

  // Polilíneas
  useEffect(() => {
    const layer = routeLayerRef.current
    if (!layer) return
    layer.clearLayers()

    if (rutaVial.tramoRecogida.length >= 2) {
      L.polyline(rutaVial.tramoRecogida, { color: 'rgba(15, 23, 42, 0.18)', weight: 10, lineCap: 'round', lineJoin: 'round' }).addTo(layer)
      L.polyline(rutaVial.tramoRecogida, { color: '#ffffff', weight: 7, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(layer)
      L.polyline(rutaVial.tramoRecogida, { color: '#2563eb', weight: 4.5, opacity: 0.95, dashArray: '8, 9', className: 'domi-ruta-animada', lineCap: 'round', lineJoin: 'round' }).addTo(layer)
    }

    if (rutaVial.tramoEntrega.length >= 2) {
      L.polyline(rutaVial.tramoEntrega, { color: 'rgba(15, 23, 42, 0.18)', weight: 11, lineCap: 'round', lineJoin: 'round' }).addTo(layer)
      L.polyline(rutaVial.tramoEntrega, { color: '#ffffff', weight: 8, opacity: 0.98, lineCap: 'round', lineJoin: 'round' }).addTo(layer)
      L.polyline(rutaVial.tramoEntrega, { color: '#ea580c', weight: 5, opacity: 1, dashArray: rutaVial.esReal ? null : '7, 9', lineCap: 'round', lineJoin: 'round' }).addTo(layer)
    }
  }, [rutaVial, abiertoFlotante])

  useEffect(() => {
    if (!mapInstanceRef.current) return
    const firmaEncuadre = `${tieneTienda ? `${latT.toFixed(4)},${lngT.toFixed(4)}` : 'noT'}|${tieneCliente ? `${latC.toFixed(4)},${lngC.toFixed(4)}` : 'noC'}|${tieneRep ? 'repOn' : 'repOff'}|${estadoPedido}`
    if (firmaEncuadre !== ultimaFirmaEncuadreRef.current) {
      ultimaFirmaEncuadreRef.current = firmaEncuadre
      encuadrarMapa(false, false)
    }
  }, [tieneTienda, tieneCliente, tieneRep, latT, lngT, latC, lngC, estadoPedido, encuadrarMapa, abiertoFlotante])

  useEffect(() => {
    const timerResize = setTimeout(() => {
      if (desmontadoRef.current || !mapInstanceRef.current || !mapContainerRef.current || !mapContainerRef.current.offsetParent) return
      try {
        mapInstanceRef.current.invalidateSize({ pan: false })
        if (!usuarioManipuloMapaRef.current && !siguiendoRepartidor) {
          encuadrarMapa(false, false)
        }
      } catch (e) {}
    }, 180)
    return () => clearTimeout(timerResize)
  }, [expandido, abiertoFlotante, encuadrarMapa, siguiendoRepartidor])

  useEffect(() => {
    return () => {
      desmontadoRef.current = true
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      if (repMarkerRef.current) { repMarkerRef.current.remove(); repMarkerRef.current = null }
      if (mapInstanceRef.current) {
        try { mapInstanceRef.current.stop(); mapInstanceRef.current.remove() } catch (e) {}
        mapInstanceRef.current = null
        staticLayerRef.current = null
        routeLayerRef.current = null
      }
    }
  }, [])

  if (!tieneTienda && !tieneCliente && !tieneRep) {
    return null
  }

  const distanciaTexto = formatearDistancia(rutaVial.distanciaKm)
  const estaMuyCerca =
    estadoPedido === 'en_camino' &&
    rutaVial.distanciaKm !== null &&
    rutaVial.distanciaKm <= 0.15

  const segsDesdeUpdate = posRepartidor?.actualizadoEn
    ? Math.max(0, Math.round((ahoraTick - posRepartidor.actualizadoEn) / 1000))
    : null
  const gpsPausado = segsDesdeUpdate !== null && segsDesdeUpdate > 25

  const urlGoogleMaps = tramoActivo.destinoNav
    ? `https://www.google.com/maps/dir/?api=1&destination=${tramoActivo.destinoNav.lat},${tramoActivo.destinoNav.lng}&travelmode=walking`
    : null

  const contenidoMapa = (
    <div style={modoFlotante ? st.wrapperFlotante : st.wrapper}>
      <style>{ESTILOS_MAPA_DOMIBARRIO}</style>

      <div style={st.topBar}>
        <span style={st.title}>
          <Navigation size={13} color="#ea580c" /> Ruta HD en Vivo
          {distanciaTexto && rutaVial.mins && (
            <span style={st.etaBadge}>
              {distanciaTexto} {tramoActivo.etiquetaDestino} • ~{rutaVial.mins} min
            </span>
          )}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={st.legend}>
            {tieneTienda && (
              <span style={st.legItem}><Store size={11} color="#ea580c" /> Tienda</span>
            )}
            {repartidorId && (
              <span style={{ ...st.legItem, color: gpsPausado ? '#b45309' : '#15803d', fontWeight: '800' }}>
                <Footprints size={11} color={gpsPausado ? '#d97706' : '#16a34a'} />{' '}
                {!tieneRep
                  ? 'Esperando GPS...'
                  : gpsPausado
                    ? `Pausado hace ${segsDesdeUpdate}s`
                    : `GPS hace ${segsDesdeUpdate ?? 0}s`}
              </span>
            )}
            {tieneCliente && (
              <span style={st.legItem}><Home size={11} color="#2563eb" /> Entrega</span>
            )}
          </div>
          {modoFlotante && (
            <button type="button" onClick={() => setAbiertoFlotante(false)} style={st.closeFloatBtn} title="Minimizar mapa">
              <X size={15} strokeWidth={2.6} />
            </button>
          )}
        </div>
      </div>

      {estaMuyCerca && (
        <div style={st.nearBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <BellRing size={14} color="#15803d" />
            <span>¡Tu domiciliario está llegando! A menos de 150 m.</span>
          </div>
          {onAvisarChat && (
            <button type="button" onClick={onAvisarChat} style={st.nearChatBtn}>
              <MessageCircle size={12} /> Avisar
            </button>
          )}
        </div>
      )}

      <div style={{ position: 'relative', flex: modoFlotante ? 1 : 'unset' }}>
        <div
          ref={mapContainerRef}
          style={{
            ...st.mapBox,
            height: modoFlotante ? '65dvh' : (expandido ? '370px' : '220px'),
            maxHeight: modoFlotante ? '520px' : 'none'
          }}
        />

        <div style={st.floatingControls}>
          {tieneRep && (
            <button
              type="button"
              onClick={() => {
                setSiguiendoRepartidor(true)
                usuarioManipuloMapaRef.current = true
                if (mapInstanceRef.current && posRepartidor) {
                  mapInstanceRef.current.flyTo([posRepartidor.lat, posRepartidor.lng], 17, { duration: 0.8 })
                }
              }}
              style={siguiendoRepartidor ? st.floatBtnActive : st.floatBtn}
              title="Seguir ubicación del domiciliario"
            >
              <Footprints size={15} color={siguiendoRepartidor ? '#ffffff' : '#16a34a'} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSiguiendoRepartidor(false)
              usuarioManipuloMapaRef.current = false
              encuadrarMapa(true, true)
            }}
            style={st.floatBtn}
            title="Centrar todos los puntos"
          >
            <Crosshair size={14} color="#0f172a" />
          </button>

          {!modoFlotante && (
            <button
              type="button"
              onClick={() => setExpandido((prev) => !prev)}
              style={st.floatBtn}
              title={expandido ? 'Reducir mapa' : 'Ampliar mapa'}
            >
              {expandido ? <Minimize2 size={14} color="#0f172a" /> : <Maximize2 size={14} color="#0f172a" />}
            </button>
          )}

          {urlGoogleMaps && (
            <a
              href={urlGoogleMaps}
              target="_blank"
              rel="noopener noreferrer"
              style={st.navExternalBtn}
              title="Abrir navegación peatonal en Google Maps"
            >
              <ExternalLink size={12} /> Ir con Maps
            </a>
          )}
        </div>
      </div>
    </div>
  )

  if (!modoFlotante) return contenidoMapa

  return typeof document !== 'undefined' && createPortal(
    <>
      {!abiertoFlotante && (
        <button
          type="button"
          onClick={() => setAbiertoFlotante(true)}
          style={st.fabMapa}
          aria-label="Abrir mapa en vivo"
        >
          <Navigation size={18} color="#ffffff" />
          <span>{distanciaTexto ? `${distanciaTexto} • ~${rutaVial.mins || 1}m` : 'Ver Ruta'}</span>
        </button>
      )}
      {abiertoFlotante && (
        <div style={st.floatOverlay} onClick={() => setAbiertoFlotante(false)}>
          <div style={st.floatDrawer} onClick={(e) => e.stopPropagation()}>
            {contenidoMapa}
          </div>
        </div>
      )}
    </>,
    document.body
  )
}

const st = {
  wrapper: {
    border: '1.5px solid #fed7aa', borderRadius: '18px', overflow: 'hidden',
    backgroundColor: '#fffaf5', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)'
  },
  wrapperFlotante: {
    border: '1.5px solid #fdba74', borderRadius: '22px', overflow: 'hidden',
    backgroundColor: '#fffaf5', boxShadow: '0 22px 55px rgba(15, 23, 42, 0.35)',
    display: 'flex', flexDirection: 'column', width: '100%'
  },
  fabMapa: {
    position: 'fixed', bottom: '86px', right: '16px', zIndex: 1190,
    height: '44px', padding: '0 14px', borderRadius: '999px', border: '2px solid #ffffff',
    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', color: '#ffffff',
    boxShadow: '0 10px 24px rgba(37, 99, 235, 0.38)', display: 'inline-flex',
    alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: '900', cursor: 'pointer'
  },
  floatOverlay: {
    position: 'fixed', inset: 0, zIndex: 1300, backgroundColor: 'rgba(15, 23, 42, 0.48)',
    backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    padding: '12px'
  },
  floatDrawer: { width: '100%', maxWidth: '520px' },
  closeFloatBtn: {
    width: '26px', height: '26px', borderRadius: '999px', border: 'none',
    backgroundColor: '#ef4444', color: '#ffffff', display: 'flex',
    alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
  },
  topBar: {
    padding: '9px 13px', background: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
    borderBottom: '1px solid #fed7aa', display: 'flex', justifyContent: 'space-between',
    alignItems: 'center', gap: '6px', flexWrap: 'wrap'
  },
  title: {
    fontSize: '12px', fontWeight: '900', color: '#7c2d12',
    display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap'
  },
  etaBadge: {
    backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac',
    padding: '2px 8px', borderRadius: '999px', fontSize: '10.5px', fontWeight: '800'
  },
  nearBanner: {
    backgroundColor: '#dcfce7', color: '#14532d', borderBottom: '1px solid #86efac',
    padding: '7px 12px', fontSize: '11.5px', fontWeight: '800',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'
  },
  nearChatBtn: {
    border: 'none', backgroundColor: '#16a34a', color: '#ffffff', borderRadius: '999px',
    padding: '4px 10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0
  },
  legend: {
    display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', fontWeight: '700', color: '#475569'
  },
  legItem: { display: 'inline-flex', alignItems: 'center', gap: '3px' },
  mapBox: { width: '100%', transition: 'height 0.25s cubic-bezier(0.16, 1, 0.3, 1)', zIndex: 1 },
  floatingControls: {
    position: 'absolute', bottom: '12px', right: '12px', zIndex: 500,
    display: 'flex', alignItems: 'center', gap: '7px'
  },
  floatBtn: {
    width: '34px', height: '34px', borderRadius: '11px', backgroundColor: 'rgba(255, 255, 255, 0.92)',
    backdropFilter: 'blur(8px)', border: '1px solid rgba(226, 232, 240, 0.9)',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.16)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0
  },
  floatBtnActive: {
    width: '34px', height: '34px', borderRadius: '11px', backgroundColor: '#16a34a',
    border: '1.5px solid #15803d', boxShadow: '0 4px 14px rgba(22, 163, 74, 0.38)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0
  },
  navExternalBtn: {
    height: '34px', padding: '0 12px', borderRadius: '11px',
    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', color: '#ffffff',
    fontSize: '11.5px', fontWeight: '800', textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.38)'
  }
}