import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from './supabaseClient'
import {
  Navigation, Store, Home, Footprints, Crosshair, Maximize2, Minimize2, ExternalLink, BellRing
} from 'lucide-react'

const ESTILOS_MAPA_DOMIBARRIO = `
@keyframes pulsoRadarRepartidor {
  0% { transform: scale(0.85); opacity: 0.85; }
  70% { transform: scale(1.85); opacity: 0; }
  100% { transform: scale(1.85); opacity: 0; }
}
.leaflet-popup-content-wrapper {
  border-radius: 12px !important;
  font-family: inherit !important;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.18) !important;
}
.leaflet-tile-pane {
  filter: saturate(0.85) contrast(1.03) brightness(1.02);
}
`

function crearIconoPin(emoji, bgColor, conPulso = false) {
  return L.divIcon({
    className: 'domibarrio-pin',
    html: `
      <div style="position: relative; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
        ${conPulso ? `
          <div style="
            position: absolute;
            inset: 0;
            border-radius: 50%;
            background: rgba(22, 163, 74, 0.45);
            animation: pulsoRadarRepartidor 1.8s ease-out infinite;
          "></div>
        ` : ''}
        <div style="
          position: relative;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: ${bgColor};
          border: 2.5px solid #ffffff;
          box-shadow: 0 4px 12px rgba(15,23,42,0.34);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          line-height: 1;
        ">${emoji}</div>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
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
  estadoPedido = ''
}) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const staticLayerRef = useRef(null)
  const routeLayerRef = useRef(null)
  const repMarkerRef = useRef(null)
  const animFrameRef = useRef(null)
  const ultimaFirmaEncuadreRef = useRef('')
  const ultimaConsultaOsrmRef = useRef({ firma: '', timestamp: 0 })
  const desmontadoRef = useRef(false)
  const posRepRef = useRef(null)
  const usuarioManipuloMapaRef = useRef(false)

  const [posRepartidor, setPosRepartidor] = useState(null)
  const [expandido, setExpandido] = useState(false)
  const [siguiendoRepartidor, setSiguiendoRepartidor] = useState(false)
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

  // 1. Escuchar ubicación en tiempo real del repartidor
  useEffect(() => {
    if (!repartidorId) {
      setPosRepartidor(null)
      return
    }

    let activo = true

    async function cargarUbicacionRep() {
      const { data } = await supabase
        .from('perfiles')
        .select('id, nombres, latitud, longitud')
        .eq('id', repartidorId)
        .maybeSingle()

      if (activo && data && Number.isFinite(Number(data.latitud)) && Number.isFinite(Number(data.longitud))) {
        const nuevaLat = Number(data.latitud)
        const nuevaLng = Number(data.longitud)
        setPosRepartidor((prev) => {
          if (prev && prev.lat === nuevaLat && prev.lng === nuevaLng && prev.nombre === (data.nombres || 'Repartidor')) {
            return prev
          }
          return {
            lat: nuevaLat,
            lng: nuevaLng,
            nombre: data.nombres || 'Repartidor'
          }
        })
      }
    }

    cargarUbicacionRep()

    const nombreCanal = `gps_rep_${repartidorId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const canal = supabase
      .channel(nombreCanal)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${repartidorId}` },
        (payload) => {
          const n = payload.new
          if (n && Number.isFinite(Number(n.latitud)) && Number.isFinite(Number(n.longitud))) {
            const nuevaLat = Number(n.latitud)
            const nuevaLng = Number(n.longitud)
            setPosRepartidor((prev) => {
              if (prev && prev.lat === nuevaLat && prev.lng === nuevaLng) return prev
              return {
                lat: nuevaLat,
                lng: nuevaLng,
                nombre: n.nombres || 'Repartidor'
              }
            })
          }
        }
      )
      .subscribe()

    const polling = setInterval(cargarUbicacionRep, 3500)

    return () => {
      activo = false
      supabase.removeChannel(canal)
      clearInterval(polling)
    }
  }, [repartidorId])

  // 2. Determinar waypoints y separar recogida vs entrega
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

  // 3. Consultar ruta peatonal/barrial en OSRM con respaldo y separación de tramos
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
    // Velocidad promedio caminando rápido en barrio (~5.5 km/h)
    const minsDirecto = Math.max(1, Math.round((distDirecta / 5.5) * 60))

    const firma = `${pts.map(([la, lo]) => `${la.toFixed(4)},${lo.toFixed(4)}`).join(';')}|${tramoActivo.incluyeRecogida}`
    const ahora = Date.now()
    if (
      firma === ultimaConsultaOsrmRef.current.firma &&
      ahora - ultimaConsultaOsrmRef.current.timestamp < 7000
    ) {
      return
    }
    ultimaConsultaOsrmRef.current = { firma, timestamp: ahora }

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

  // 4. Encuadrar puntos visibles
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
        mapa.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: animar })
      }
    } catch (e) {}
  }, [tieneTienda, tieneCliente, latT, lngT, latC, lngC])

  // 5. Inicializar mapa Leaflet con OpenStreetMap oficial (sin API Key)
  useEffect(() => {
    desmontadoRef.current = false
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
        maxZoom: 19
      }).addTo(mapa)

      mapa.on('zoomstart dragstart', () => {
        usuarioManipuloMapaRef.current = true
        setSiguiendoRepartidor(false)
      })

      routeLayerRef.current = L.layerGroup().addTo(mapa)
      staticLayerRef.current = L.layerGroup().addTo(mapa)
      mapInstanceRef.current = mapa
    }
  }, [tieneTienda, tieneCliente, tieneRep, latT, lngT, latC, lngC, posRepartidor])

  // 6. Dibujar pines fijos (Tienda y Casa) separándolos al ladito si están en el mismo punto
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
      L.marker(posTienda, { icon: crearIconoPin('🏪', '#ea580c') })
        .bindPopup(`<b>${tienda?.nombre_tienda || 'Tienda'}</b><br/>${tienda?.direccion_texto || ''}`)
        .addTo(layer)
    }

    if (tieneCliente) {
      const posCliente = superpuestos ? [latC, lngC + 0.00018] : [latC, lngC]
      L.marker(posCliente, { icon: crearIconoPin('🏠', '#2563eb') })
        .bindPopup(`<b>Entrega: ${cliente?.nombres || 'Vecino'}</b><br/>${cliente?.direccion_texto || ''}`)
        .addTo(layer)
    }
  }, [
    tieneTienda, tieneCliente, latT, lngT, latC, lngC,
    tienda?.nombre_tienda, tienda?.direccion_texto,
    cliente?.nombres, cliente?.direccion_texto
  ])

  // 7. Animar movimiento fluido del repartidor caminando (interpolación suave)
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

    if (!repMarkerRef.current) {
      repMarkerRef.current = L.marker(destino, {
        icon: crearIconoPin('🚶', '#16a34a', true),
        zIndexOffset: 500
      })
        .bindPopup(`<b>Domiciliario: ${posRepartidor.nombre}</b><br/>Transmitiendo GPS en vivo`)
        .addTo(mapa)
      return
    }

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
  }, [tieneRep, posRepartidor, siguiendoRepartidor])

  // 8. Dibujar polilíneas diferenciadas (recogida vs entrega)
  useEffect(() => {
    const layer = routeLayerRef.current
    if (!layer) return
    layer.clearLayers()

    // Tramo 1: Repartidor hacia tienda (azul punteado)
    if (rutaVial.tramoRecogida.length >= 2) {
      L.polyline(rutaVial.tramoRecogida, {
        color: '#ffffff',
        weight: 6,
        opacity: 0.85
      }).addTo(layer)

      L.polyline(rutaVial.tramoRecogida, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.9,
        dashArray: '7, 8'
      }).addTo(layer)
    }

    // Tramo 2: Entrega hacia cliente (naranja sólido)
    if (rutaVial.tramoEntrega.length >= 2) {
      L.polyline(rutaVial.tramoEntrega, {
        color: '#ffffff',
        weight: 7,
        opacity: 0.9
      }).addTo(layer)

      L.polyline(rutaVial.tramoEntrega, {
        color: '#ea580c',
        weight: 4.5,
        opacity: 0.95,
        dashArray: rutaVial.esReal ? null : '6, 8'
      }).addTo(layer)
    }
  }, [rutaVial])

  // 9. Encuadre inicial automático
  useEffect(() => {
    if (!mapInstanceRef.current) return
    const firmaEncuadre = `${tieneTienda ? `${latT.toFixed(4)},${lngT.toFixed(4)}` : 'noT'}|${tieneCliente ? `${latC.toFixed(4)},${lngC.toFixed(4)}` : 'noC'}|${tieneRep ? 'repOn' : 'repOff'}|${estadoPedido}`
    if (firmaEncuadre !== ultimaFirmaEncuadreRef.current) {
      ultimaFirmaEncuadreRef.current = firmaEncuadre
      encuadrarMapa(false, false)
    }
  }, [tieneTienda, tieneCliente, tieneRep, latT, lngT, latC, lngC, estadoPedido, encuadrarMapa])

  // 10. Recalcular tamaño al expandir/contraer
  useEffect(() => {
    const timerResize = setTimeout(() => {
      if (
        desmontadoRef.current ||
        !mapInstanceRef.current ||
        !mapContainerRef.current ||
        !mapContainerRef.current.offsetParent
      ) {
        return
      }
      try {
        mapInstanceRef.current.invalidateSize({ pan: false })
        if (!usuarioManipuloMapaRef.current && !siguiendoRepartidor) {
          encuadrarMapa(false, false)
        }
      } catch (e) {}
    }, 180)

    return () => clearTimeout(timerResize)
  }, [expandido, encuadrarMapa, siguiendoRepartidor])

  // 11. Limpieza al desmontar
  useEffect(() => {
    return () => {
      desmontadoRef.current = true
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      if (repMarkerRef.current) {
        repMarkerRef.current.remove()
        repMarkerRef.current = null
      }
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.stop()
          mapInstanceRef.current.remove()
        } catch (e) {}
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

  const urlGoogleMaps = tramoActivo.destinoNav
    ? `https://www.google.com/maps/dir/?api=1&destination=${tramoActivo.destinoNav.lat},${tramoActivo.destinoNav.lng}&travelmode=walking`
    : null

  return (
    <div style={st.wrapper}>
      <style>{ESTILOS_MAPA_DOMIBARRIO}</style>

      <div style={st.topBar}>
        <span style={st.title}>
          <Navigation size={13} color="#ea580c" /> Ruta en Vivo
          {distanciaTexto && rutaVial.mins && (
            <span style={st.etaBadge}>
              {distanciaTexto} {tramoActivo.etiquetaDestino} • ~{rutaVial.mins} min
            </span>
          )}
        </span>

        <div style={st.legend}>
          {tieneTienda && (
            <span style={st.legItem}>
              <Store size={11} color="#ea580c" /> Tienda
            </span>
          )}
          {repartidorId && (
            <span style={st.legItem}>
              <Footprints size={11} color="#16a34a" /> {tieneRep ? 'GPS Activo' : 'Esperando...'}
            </span>
          )}
          {tieneCliente && (
            <span style={st.legItem}>
              <Home size={11} color="#2563eb" /> Entrega
            </span>
          )}
        </div>
      </div>

      {estaMuyCerca && (
        <div style={st.nearBanner}>
          <BellRing size={14} color="#15803d" />
          <span>¡Tu domiciliario está llegando! A menos de 150 metros.</span>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <div
          ref={mapContainerRef}
          style={{ ...st.mapBox, height: expandido ? '350px' : '200px' }}
        />

        {/* Botones flotantes sobre el mapa */}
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

          <button
            type="button"
            onClick={() => setExpandido((prev) => !prev)}
            style={st.floatBtn}
            title={expandido ? 'Reducir mapa' : 'Ampliar mapa'}
          >
            {expandido ? <Minimize2 size={14} color="#0f172a" /> : <Maximize2 size={14} color="#0f172a" />}
          </button>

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
}

const st = {
  wrapper: {
    border: '1.5px solid #fed7aa',
    borderRadius: '14px',
    overflow: 'hidden',
    backgroundColor: '#fffaf5',
    boxShadow: '0 4px 12px rgba(15,23,42,0.05)'
  },
  topBar: {
    padding: '8px 11px',
    backgroundColor: '#fff7ed',
    borderBottom: '1px solid #fed7aa',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap'
  },
  title: {
    fontSize: '11.5px',
    fontWeight: '800',
    color: '#7c2d12',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexWrap: 'wrap'
  },
  etaBadge: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1px solid #86efac',
    padding: '1.5px 7px',
    borderRadius: '999px',
    fontSize: '10px',
    fontWeight: '800'
  },
  nearBanner: {
    backgroundColor: '#dcfce7',
    color: '#14532d',
    borderBottom: '1px solid #86efac',
    padding: '6px 11px',
    fontSize: '11px',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  },
  legend: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '10.5px',
    fontWeight: '700',
    color: '#475569'
  },
  legItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  mapBox: {
    width: '100%',
    transition: 'height 0.22s ease',
    zIndex: 1
  },
  floatingControls: {
    position: 'absolute',
    bottom: '10px',
    right: '10px',
    zIndex: 500,
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  },
  floatBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    backgroundColor: '#ffffff',
    border: '1.5px solid #e2e8f0',
    boxShadow: '0 3px 10px rgba(15,23,42,0.18)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0
  },
  floatBtnActive: {
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    backgroundColor: '#16a34a',
    border: '1.5px solid #15803d',
    boxShadow: '0 3px 10px rgba(22,163,74,0.35)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0
  },
  navExternalBtn: {
    height: '32px',
    padding: '0 10px',
    borderRadius: '10px',
    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '800',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    boxShadow: '0 3px 10px rgba(37,99,235,0.35)'
  }
}