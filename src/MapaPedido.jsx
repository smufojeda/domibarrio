import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from './supabaseClient'
import { Navigation, Store, Home, Bike } from 'lucide-react'

function crearIconoPin(emoji, bgColor) {
  return L.divIcon({
    className: 'domibarrio-pin',
    html: `
      <div style="
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: ${bgColor};
        border: 2.5px solid #ffffff;
        box-shadow: 0 4px 12px rgba(15,23,42,0.32);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        line-height: 1;
      ">${emoji}</div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  })
}

export default function MapaPedido({ tienda, cliente, repartidorId, latCliente, lngCliente }) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersLayerRef = useRef(null)

  const [posRepartidor, setPosRepartidor] = useState(null)

  const latT = Number(tienda?.latitud)
  const lngT = Number(tienda?.longitud)
  const latC = Number(latCliente ?? cliente?.latitud)
  const lngC = Number(lngCliente ?? cliente?.longitud)

  const tieneTienda = Number.isFinite(latT) && Number.isFinite(lngT) && (latT !== 0 || lngT !== 0)
  const tieneCliente = Number.isFinite(latC) && Number.isFinite(lngC) && (latC !== 0 || lngC !== 0)

  // Escuchar ubicación en tiempo real del repartidor desde la tabla `perfiles`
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
        setPosRepartidor({
          lat: Number(data.latitud),
          lng: Number(data.longitud),
          nombre: data.nombres || 'Repartidor'
        })
      }
    }

    cargarUbicacionRep()

    const canal = supabase
      .channel(`gps_rep_${repartidorId}_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${repartidorId}` },
        (payload) => {
          const n = payload.new
          if (n && Number.isFinite(Number(n.latitud)) && Number.isFinite(Number(n.longitud))) {
            setPosRepartidor({
              lat: Number(n.latitud),
              lng: Number(n.longitud),
              nombre: n.nombres || 'Repartidor'
            })
          }
        }
      )
      .subscribe()

    const polling = setInterval(cargarUbicacionRep, 3000)

    return () => {
      activo = false
      supabase.removeChannel(canal)
      clearInterval(polling)
    }
  }, [repartidorId])

  // Inicializar mapa Leaflet y actualizar marcadores + ruta
  useEffect(() => {
    if (!mapContainerRef.current) return
    if (!tieneTienda && !tieneCliente) return

    if (!mapInstanceRef.current) {
      const centroInicial = tieneTienda ? [latT, lngT] : [latC, lngC]
      const mapa = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false
      }).setView(centroInicial, 15)

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(mapa)

      markersLayerRef.current = L.layerGroup().addTo(mapa)
      mapInstanceRef.current = mapa
    }

    const mapa = mapInstanceRef.current
    const layer = markersLayerRef.current
    layer.clearLayers()

    const puntos = []
    const rutaCoords = []

    if (tieneTienda) {
      const pTienda = [latT, lngT]
      puntos.push(pTienda)
      rutaCoords.push(pTienda)
      L.marker(pTienda, { icon: crearIconoPin('🏪', '#ea580c') })
        .bindPopup(`<b>${tienda?.nombre_tienda || 'Tienda'}</b><br/>${tienda?.direccion_texto || ''}`)
        .addTo(layer)
    }

    if (posRepartidor && Number.isFinite(posRepartidor.lat) && Number.isFinite(posRepartidor.lng)) {
      const pRep = [posRepartidor.lat, posRepartidor.lng]
      puntos.push(pRep)
      L.marker(pRep, { icon: crearIconoPin('🛵', '#16a34a') })
        .bindPopup(`<b>Repartidor: ${posRepartidor.nombre}</b><br/>En ruta en vivo`)
        .addTo(layer)
    }

    if (tieneCliente) {
      const pCliente = [latC, lngC]
      puntos.push(pCliente)
      rutaCoords.push(pCliente)
      L.marker(pCliente, { icon: crearIconoPin('🏠', '#2563eb') })
        .bindPopup(`<b>Entrega: ${cliente?.nombres || 'Vecino'}</b><br/>${cliente?.direccion_texto || ''}`)
        .addTo(layer)
    }

    if (rutaCoords.length >= 2) {
      L.polyline(rutaCoords, {
        color: '#ea580c',
        weight: 4,
        opacity: 0.8,
        dashArray: '6, 8'
      }).addTo(layer)
    }

    if (puntos.length === 1) {
      mapa.setView(puntos[0], 16)
    } else if (puntos.length > 1) {
      const bounds = L.latLngBounds(puntos)
      mapa.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 })
    }

    setTimeout(() => {
      mapa.invalidateSize()
    }, 150)
  }, [tieneTienda, tieneCliente, latT, lngT, latC, lngC, tienda?.nombre_tienda, tienda?.direccion_texto, cliente?.nombres, cliente?.direccion_texto, posRepartidor])

  // Limpiar instancia al desmontar
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  if (!tieneTienda && !tieneCliente) {
    return null
  }

  return (
    <div style={st.wrapper}>
      <div style={st.topBar}>
        <span style={st.title}>
          <Navigation size={13} color="#ea580c" /> Mapa del Pedido en Vivo
        </span>
        <div style={st.legend}>
          {tieneTienda && (
            <span style={st.legItem}>
              <Store size={11} color="#ea580c" /> Tienda
            </span>
          )}
          {repartidorId && (
            <span style={st.legItem}>
              <Bike size={11} color="#16a34a" /> {posRepartidor ? 'GPS Activo' : 'Conectando...'}
            </span>
          )}
          {tieneCliente && (
            <span style={st.legItem}>
              <Home size={11} color="#2563eb" /> Entrega
            </span>
          )}
        </div>
      </div>

      <div ref={mapContainerRef} style={st.mapBox} />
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
    gap: '5px'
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
    height: '185px',
    zIndex: 1
  }
}