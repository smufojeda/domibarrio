// src/components/TarjetaImpulsoBarrio.jsx
import { useState } from 'react'
import { Store, Bike, Users, Share2, Sparkles, Copy, Check, Eye, EyeOff } from 'lucide-react'

// =========================================================================
// INTERRUPTOR FÁCIL:
// - true  = Modo tester (envía link del grupo + esperar 8 min + Play Store)
// - false = Ya publicada (envía solo el link directo de Play Store)
// =========================================================================
const MODO_TESTER = true

const URL_PLAY_STORE = 'https://play.google.com/store/apps/details?id=app.vercel.domibarrio.twa'
const URL_GRUPO_TESTERS = 'https://groups.google.com/g/testersmuf'
const URL_VIDEO = 'https://domibarrio.vercel.app/publicidad1.mp4'

const TEXTO_DESCARGA = MODO_TESTER
  ? `\n\nSigue estos 2 pasos para instalarla:\n1) Únete al grupo de testers:\n${URL_GRUPO_TESTERS}\n(Espera unos 8 minutos mientras Google reconoce que eres parte del grupo)\n\n2) Descarga la app:\n${URL_PLAY_STORE}`
  : `\n\nDescarga la app gratis en Google Play:\n${URL_PLAY_STORE}`

const CONFIG_POR_ROL = {
  cliente: {
    Icono: Store,
    badge: 'Haz crecer tu barrio',
    tituloVacio: '¿Aún no hay tiendas en tu zona?',
    tituloPocas: '¡Hagamos que lleguen más tiendas!',
    mensaje:
      'Ve a la tienda o panadería donde siempre compras y recomiéndales crear su perfil en DomiBarrio. Así podrás pedirles a domicilio en minutos y con vecinos de confianza.',
    textoBoton: 'Compartir por WhatsApp',
    mensajeWhatsapp: `¡Hola! Te recomiendo registrar tu negocio en DomiBarrio para recibir pedidos a domicilio de los vecinos del barrio en minutos y sin comisiones exageradas.${TEXTO_DESCARGA}`,
    colorAcento: '#ff441f',
    bgGradiente: 'linear-gradient(135deg, #fff7f5 0%, #ffedd5 100%)',
    bordeColor: '#fdba74',
    iconoBg: '#ff441f',
    barraBg: '#fed7aa'
  },
  tendero: {
    Icono: Users,
    badge: 'Arma tu equipo',
    tituloVacio: '¿Conoces vecinos que quieran ganar haciendo tus domicilios?',
    tituloPocas: 'Suma más repartidores de confianza',
    mensaje:
      'Invítalos a registrarse como repartidores y autorízalos desde tu tienda. ¿Tienes clientes frecuentes? Avísales que ya pueden pedirte por DomiBarrio y recibir en casa con repartidores verificados por ti.',
    textoBoton: 'Invitar vecinos por WhatsApp',
    mensajeWhatsapp: `¡Hola! Mi negocio ya está en DomiBarrio. Si quieres ganar haciendo domicilios en el barrio o pedirme tus productos a casa con repartidores de confianza, únete aquí.${TEXTO_DESCARGA}`,
    colorAcento: '#ea580c',
    bgGradiente: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
    bordeColor: '#fcd34d',
    iconoBg: '#d97706',
    barraBg: '#fde68a'
  },
  repartidor: {
    Icono: Bike,
    badge: 'Consigue más carreras',
    tituloVacio: '¿Aún no hay tiendas activas en tu barrio?',
    tituloPocas: 'Consigue más tiendas para repartir',
    mensaje:
      'Pásate por las tiendas donde siempre compras y recomiéndales DomiBarrio. Diles que tú puedes hacerles los domicilios y ayudarles a conseguir más clientes y aumentar sus ventas.',
    textoBoton: 'Recomendar a una tienda',
    mensajeWhatsapp: `¡Hola! Estoy trabajando como repartidor en DomiBarrio y quiero ofrecerte mis servicios para hacer tus domicilios en el barrio. Te ayudo a conseguir más clientes y aumentar tus ventas. Crea tu tienda gratis.${TEXTO_DESCARGA}`,
    colorAcento: '#16a34a',
    bgGradiente: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
    bordeColor: '#86efac',
    iconoBg: '#16a34a',
    barraBg: '#bbf7d0'
  }
}

export default function TarjetaImpulsoBarrio({
  rol = 'cliente',
  cantidadActual = 0,
  limiteOcultar = 3,
  nombreTienda = ''
}) {
  const [copiado, setCopiado] = useState(false)
  const [verPreview, setVerPreview] = useState(false)
  const [cargandoVideo, setCargandoVideo] = useState(false)

  // Regla automática: al llegar a 3 o más, deja de aparecer
  const actual = Number(cantidadActual) || 0
  if (actual >= limiteOcultar) return null

  const cfg = CONFIG_POR_ROL[rol] || CONFIG_POR_ROL.cliente
  const Icono = cfg.Icono
  const esVacio = actual === 0
  const porcentaje = Math.min(100, Math.round((actual / limiteOcultar) * 100))

  const textoWaFinal =
    rol === 'tendero' && nombreTienda.trim()
      ? `¡Hola! "${nombreTienda.trim()}" ya está en DomiBarrio. Si quieres ganar haciendo domicilios en el barrio o pedirme tus productos a casa con repartidores verificados por mí, únete aquí.${TEXTO_DESCARGA}`
      : cfg.mensajeWhatsapp

  const abrirWhatsApp = () => {
    const textoConVideo = `${textoWaFinal}\n\nMira el video:\n${URL_VIDEO}`
    const url = `https://wa.me/?text=${encodeURIComponent(textoConVideo)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const copiarMensaje = async () => {
    try {
      await navigator.clipboard.writeText(textoWaFinal)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
    } catch {
      // Fallback por si el navegador bloquea clipboard API
      const textarea = document.createElement('textarea')
      textarea.value = textoWaFinal
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
    }
  }

  const compartirNativo = async () => {
    if (navigator.share) {
      try {
        setCargandoVideo(true)

        // 1) Copiamos el mensaje automáticamente al portapapeles antes de abrir WhatsApp
        try {
          await navigator.clipboard.writeText(textoWaFinal)
          setCopiado(true)
          setTimeout(() => setCopiado(false), 3500)
        } catch {
          const textarea = document.createElement('textarea')
          textarea.value = textoWaFinal
          document.body.appendChild(textarea)
          textarea.select()
          document.execCommand('copy')
          document.body.removeChild(textarea)
          setCopiado(true)
          setTimeout(() => setCopiado(false), 3500)
        }

        // 2) Preparamos y compartimos el video
        const resp = await fetch('/publicidad1.mp4')
        const blob = await resp.blob()
        const archivoVideo = new File([blob], 'domibarrio-publicidad.mp4', {
          type: blob.type || 'video/mp4'
        })

        if (navigator.canShare && navigator.canShare({ files: [archivoVideo] })) {
          await navigator.share({
            files: [archivoVideo],
            text: textoWaFinal
          })
          return
        }

        // Respaldo si el celular no soporta archivos
        await navigator.share({
          title: 'DomiBarrio',
          text: `${textoWaFinal}\n\nMira el video:\n${URL_VIDEO}`
        })
        return
      } catch {
        return
      } finally {
        setCargandoVideo(false)
      }
    }

    abrirWhatsApp()
  }

  return (
    <div
      style={{
        background: cfg.bgGradiente,
        border: `1.5px solid ${cfg.bordeColor}`,
        borderRadius: '18px',
        padding: '15px 14px',
        boxShadow: '0 8px 22px rgba(15, 23, 42, 0.07)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        margin: '12px 0'
      }}
    >
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            backgroundColor: cfg.iconoBg,
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.14)'
          }}
        >
          <Icono size={20} strokeWidth={2.4} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
              flexWrap: 'wrap',
              marginBottom: '2px'
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '10.5px',
                fontWeight: '900',
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                color: cfg.colorAcento
              }}
            >
              <Sparkles size={12} /> {cfg.badge}
            </div>

            {MODO_TESTER && (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: '900',
                  backgroundColor: '#18181b',
                  color: '#fbbf24',
                  padding: '2px 7px',
                  borderRadius: '999px'
                }}
              >
                BETA TESTER
              </span>
            )}
          </div>

          <h4
            style={{
              margin: 0,
              fontSize: '14.5px',
              fontWeight: '900',
              color: '#0f172a',
              lineHeight: '1.25'
            }}
          >
            {esVacio ? cfg.tituloVacio : cfg.tituloPocas}
          </h4>
        </div>
      </div>

      {/* Barra de progreso si ya lleva al menos 1 */}
      {!esVacio && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: '800', color: cfg.colorAcento }}>
            <span>Progreso de tu zona</span>
            <span>{actual} de {limiteOcultar}</span>
          </div>
          <div style={{ width: '100%', height: '7px', backgroundColor: cfg.barraBg, borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${porcentaje}%`,
                height: '100%',
                backgroundColor: cfg.colorAcento,
                borderRadius: '999px',
                transition: 'width 0.35s ease'
              }}
            />
          </div>
        </div>
      )}

      {/* Mensaje motivador */}
      <p
        style={{
          margin: 0,
          fontSize: '13px',
          color: '#334155',
          lineHeight: '1.48',
          fontWeight: '600'
        }}
      >
        {cfg.mensaje}
      </p>

      {/* Botón para ver la vista previa del mensaje */}
      <button
        type="button"
        onClick={() => setVerPreview((prev) => !prev)}
        style={{
          alignSelf: 'flex-start',
          background: 'transparent',
          border: 'none',
          padding: 0,
          color: cfg.colorAcento,
          fontSize: '12px',
          fontWeight: '800',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px'
        }}
      >
        {verPreview ? <EyeOff size={13} /> : <Eye size={13} />}
        <span>{verPreview ? 'Ocultar mensaje' : 'Ver mensaje que se enviará'}</span>
      </button>

      {verPreview && (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: `1px dashed ${cfg.bordeColor}`,
            borderRadius: '12px',
            padding: '10px 11px',
            fontSize: '12px',
            color: '#334155',
            whiteSpace: 'pre-line',
            lineHeight: '1.45',
            maxHeight: '160px',
            overflowY: 'auto'
          }}
        >
          {textoWaFinal}
        </div>
      )}

      {/* Fila de acciones: WhatsApp principal (con video) + Copiar */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
        <button
          type="button"
          onClick={compartirNativo}
          disabled={cargandoVideo}
          style={{
            flex: 1,
            backgroundColor: '#25D366',
            color: '#ffffff',
            border: 'none',
            borderRadius: '12px',
            padding: '11px 12px',
            fontSize: '13.5px',
            fontWeight: '900',
            cursor: cargandoVideo ? 'wait' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '7px',
            boxShadow: '0 4px 12px rgba(37, 211, 102, 0.32)'
          }}
        >
          <Share2 size={16} strokeWidth={2.5} />
          <span>{cargandoVideo ? 'Preparando video...' : cfg.textoBoton}</span>
        </button>

        <button
          type="button"
          onClick={copiarMensaje}
          title="Copiar mensaje e invitación"
          style={{
            backgroundColor: copiado ? '#0f172a' : '#ffffff',
            color: copiado ? '#ffffff' : '#0f172a',
            border: `1.5px solid ${copiado ? '#0f172a' : cfg.bordeColor}`,
            borderRadius: '12px',
            padding: '0 13px',
            fontSize: '12.5px',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            flexShrink: 0,
            transition: 'all 0.2s ease'
          }}
        >
          {copiado ? <Check size={15} strokeWidth={2.6} /> : <Copy size={15} strokeWidth={2.4} />}
          <span>{copiado ? '¡Copiado!' : 'Copiar'}</span>
        </button>
      </div>
    </div>
  )
}