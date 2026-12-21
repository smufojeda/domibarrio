// src/components/TarjetaImpulsoBarrio.jsx
import { useState } from 'react'
import {
  Store,
  Bike,
  Users,
  Share2,
  Sparkles,
  Copy,
  Check,
  Eye,
  EyeOff,
  MessageCircle,
  X
} from 'lucide-react'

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
  ? `\n\n📲 *Cómo instalarla en 2 pasos:*\n\n*1️⃣ Únete al grupo de testers:*\n${URL_GRUPO_TESTERS}\n_Espera unos 8 minutos mientras Google activa tu acceso._\n\n*2️⃣ Descárgala en Google Play:*\n${URL_PLAY_STORE}`
  : `\n\n📲 *Descárgala gratis en Google Play:*\n${URL_PLAY_STORE}`

const CONFIG_POR_ROL = {
  cliente: {
    Icono: Store,
    badge: 'Haz crecer tu barrio',
    tituloVacio: '¿Aún no hay tiendas en tu zona?',
    tituloPocas: '¡Hagamos que lleguen más tiendas!',
    mensaje: 'Invita a una tienda o a un vecino para activar DomiBarrio en tu sector.',
    textoBoton: 'Enviar con video',
    textoCompacto: 'Invitar tienda o vecino',
    colorAcento: '#ea580c',
    colorSoft: '#fff7ed',
    bordeColor: '#fed7aa',
    iconoBg: 'linear-gradient(135deg, #ff6b35 0%, #ea580c 100%)',
    barraBg: '#ffedd5',
    destinos: [
      {
        id: 'tienda',
        label: '🏪 Una tienda',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const fraseCantidad =
            cantidad === 0
              ? 'estamos activando la app en el barrio'
              : cantidad === 1
                ? 'ya hay *1 tienda* en mi barrio'
                : `actualmente hay *${cantidad} tiendas* en mi barrio`
          return `¡Hola! 👋 Soy cliente de *DomiBarrio* y ${fraseCantidad}. Te recomiendo registrar tu negocio en la app para poder pedirte a domicilio en minutos y _sin comisiones exageradas_.${TEXTO_DESCARGA}`
        }
      },
      {
        id: 'vecino',
        label: '🏠 Un vecino',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const fraseCantidad =
            cantidad === 0
              ? 'Ya estamos usando la app'
              : cantidad === 1
                ? 'Ya hay *1 tienda* en mi barrio dentro de la app'
                : `Actualmente hay *${cantidad} tiendas* en mi barrio dentro de la app`
          return `¡Hola! 👋 Soy cliente de *DomiBarrio* aquí en el barrio. ${fraseCantidad} para pedir en minutos y acordar el envío directo con repartidores de confianza.${TEXTO_DESCARGA}`
        }
      }
    ]
  },
  tendero: {
    Icono: Users,
    badge: 'Arma tu equipo',
    tituloVacio: '¿Conoces vecinos para repartir?',
    tituloPocas: 'Suma más repartidores de confianza',
    mensaje: 'Invita a un repartidor a tu equipo o avísale a un cliente frecuente.',
    textoBoton: 'Invitar con video',
    textoCompacto: 'Invitar repartidor o cliente',
    colorAcento: '#d97706',
    colorSoft: '#fffbeb',
    bordeColor: '#fde68a',
    iconoBg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    barraBg: '#fef3c7',
    destinos: [
      {
        id: 'repartidor',
        label: '🛵 Un repartidor',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const tienda = nombreTienda ? `*"${nombreTienda}"*` : 'mi negocio'
          const fraseCantidad =
            cantidad === 0
              ? ''
              : cantidad === 1
                ? ' Actualmente ya contamos con *1 domiciliario* y queremos sumar más.'
                : ` Actualmente tenemos *${cantidad} domiciliarios* y queremos sumar más.`
          return `¡Hola! 👋 ${tienda} ya está en *DomiBarrio*.${fraseCantidad} Si quieres *ganar haciendo domicilios* en el barrio, regístrate como repartidor y yo te autorizo en mi tienda.${TEXTO_DESCARGA}`
        }
      },
      {
        id: 'cliente',
        label: '🏠 Un cliente',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const tienda = nombreTienda ? `*"${nombreTienda}"*` : 'mi negocio'
          const fraseRepartidores =
            cantidad === 0
              ? 'con repartidores verificados por mí'
              : cantidad === 1
                ? 'con *1 domiciliario verificado* por mí'
                : `con *${cantidad} domiciliarios verificados* por mí`
          return `¡Hola! 👋 Te cuento que ${tienda} ya está en *DomiBarrio*. Ya puedes pedirme tus productos a casa en minutos y ${fraseRepartidores}.${TEXTO_DESCARGA}`
        }
      }
    ]
  },
  repartidor: {
    Icono: Bike,
    badge: 'Consigue más carreras',
    tituloVacio: '¿Aún no hay tiendas activas?',
    tituloPocas: 'Consigue más tiendas para repartir',
    mensaje: 'Elige a quién invitar y el mensaje se adapta automáticamente.',
    textoBoton: 'Enviar con video',
    textoCompacto: 'Invitar tienda o cliente',
    colorAcento: '#16a34a',
    colorSoft: '#f0fdf4',
    bordeColor: '#bbf7d0',
    iconoBg: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
    barraBg: '#dcfce7',
    destinos: [
      {
        id: 'tienda',
        label: '🏪 Una tienda',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const fraseCantidad =
            cantidad === 0
              ? ''
              : cantidad === 1
                ? ' Actualmente ya trabajo con *1 tienda* del barrio.'
                : ` Actualmente trabajo con *${cantidad} tiendas* del barrio.`
          return `¡Hola! 👋 Soy repartidor de *DomiBarrio*.${fraseCantidad} Quiero ofrecerte mis servicios para hacer tus domicilios en el barrio, ayudarte a conseguir más clientes y aumentar tus ventas. _Crea tu tienda gratis._${TEXTO_DESCARGA}`
        }
      },
      {
        id: 'cliente',
        label: '🏠 Un cliente',
        mensajeWhatsapp: (nombreTienda, cantidad) => {
          const fraseCantidad =
            cantidad === 0
              ? 'Cuando necesites pedir algo de la tienda, búscame en la app y acordamos el envío directo en minutos.'
              : cantidad === 1
                ? 'Actualmente trabajo con *1 tienda* del barrio; si deseas hacer un pedido en ella, búscame en la app y te recomiendo o acordamos el envío directo en minutos.'
                : `Actualmente trabajo con *${cantidad} tiendas* del barrio; por si deseas hacer pedido en alguna de ellas, búscame en la app y acordamos el envío directo en minutos.`
          return `¡Hola! 👋 Soy repartidor de *DomiBarrio* aquí en el barrio. ${fraseCantidad}${TEXTO_DESCARGA}`
        }
      }
    ]
  }
}

export default function TarjetaImpulsoBarrio({
  rol = 'cliente',
  cantidadActual = 0,
  limiteOcultar = 3,
  nombreTienda = ''
}) {
  const cfg = CONFIG_POR_ROL[rol] || CONFIG_POR_ROL.cliente
  const [destinoId, setDestinoId] = useState(cfg.destinos[0].id)
  const [copiado, setCopiado] = useState(false)
  const [verPreview, setVerPreview] = useState(false)
  const [cargandoVideo, setCargandoVideo] = useState(false)
  const [avisoPegar, setAvisoPegar] = useState(false)
  const [expandidoManual, setExpandidoManual] = useState(false)

  const actual = Number(cantidadActual) || 0
  const metaCumplida = actual >= limiteOcultar

  // Si ya cumplió la meta de 3 y el usuario no lo abrió manualmente,
  // mostramos solo un botón pequeñito y elegante para seguir invitando.
if (metaCumplida && !expandidoManual) {
    return (
      <button
        type="button"
        onClick={() => setExpandidoManual(true)}
        style={{
          width: '100%',
          margin: '10px 0 4px',
          padding: '10px 14px',
          background: `linear-gradient(90deg, ${cfg.colorSoft} 0%, #ffffff 100%)`,
          border: `1.5px solid ${cfg.bordeColor}`,
          borderRadius: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          cursor: 'pointer',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
          boxSizing: 'border-box'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '9px',
              background: cfg.iconoBg,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Share2 size={14} strokeWidth={2.5} />
          </div>
          <span
            style={{
              fontSize: '13px',
              fontWeight: '800',
              color: '#0f172a',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {cfg.textoCompacto}
          </span>
        </div>

        <span
          style={{
            fontSize: '11.5px',
            fontWeight: '800',
            color: cfg.colorAcento,
            backgroundColor: '#ffffff',
            border: `1px solid ${cfg.bordeColor}`,
            padding: '4px 10px',
            borderRadius: '999px',
            flexShrink: 0
          }}
        >
          Invitar
        </span>
      </button>
    )
  }
  const Icono = cfg.Icono
  const esVacio = actual === 0
  const porcentaje = Math.min(100, Math.round((actual / limiteOcultar) * 100))

  const destinoActivo =
    cfg.destinos.find((d) => d.id === destinoId) || cfg.destinos[0]

  const textoWaFinal = destinoActivo.mensajeWhatsapp(nombreTienda.trim(), actual)

  const copiarAlPortapapeles = async (mostrarAviso = false) => {
    try {
      await navigator.clipboard.writeText(textoWaFinal)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = textoWaFinal
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiado(true)
    if (mostrarAviso) setAvisoPegar(true)
    setTimeout(() => {
      setCopiado(false)
      setAvisoPegar(false)
    }, 4500)
  }

  const abrirWhatsAppSoloTexto = () => {
    const textoConVideo = `${textoWaFinal}\n\n🎥 *Mira el video:*\n${URL_VIDEO}`
    const url = `https://wa.me/?text=${encodeURIComponent(textoConVideo)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const compartirConVideo = async () => {
    if (navigator.share) {
      try {
        setCargandoVideo(true)
        await copiarAlPortapapeles(true)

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

        await navigator.share({
          title: 'DomiBarrio',
          text: `${textoWaFinal}\n\n🎥 *Mira el video:*\n${URL_VIDEO}`
        })
        return
      } catch {
        return
      } finally {
        setCargandoVideo(false)
      }
    }

    abrirWhatsAppSoloTexto()
  }

  return (
    <div
      style={{
        background: `linear-gradient(180deg, #ffffff 0%, ${cfg.colorSoft} 100%)`,
        border: `1.5px solid ${cfg.bordeColor}`,
        borderRadius: '22px',
        padding: '16px',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        margin: '12px 0'
      }}
    >
      {/* Cabecera limpia */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '14px',
            background: cfg.iconoBg,
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 6px 14px rgba(0, 0, 0, 0.14)'
          }}
        >
          <Icono size={21} strokeWidth={2.3} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
              marginBottom: '2px'
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '10px',
                fontWeight: '900',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                color: cfg.colorAcento
              }}
            >
              <Sparkles size={11} /> {cfg.badge}
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {MODO_TESTER && (
                <span
                  style={{
                    fontSize: '9px',
                    fontWeight: '800',
                    backgroundColor: '#18181b',
                    color: '#fbbf24',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    letterSpacing: '0.4px'
                  }}
                >
                  BETA
                </span>
              )}

              {metaCumplida && (
                <button
                  type="button"
                  onClick={() => setExpandidoManual(false)}
                  title="Minimizar"
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '999px',
                    border: `1px solid ${cfg.bordeColor}`,
                    backgroundColor: '#ffffff',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <h4
            style={{
              margin: 0,
              fontSize: '15px',
              fontWeight: '900',
              color: '#0f172a',
              lineHeight: '1.2'
            }}
          >
            {metaCumplida
              ? '¡Sigue haciendo crecer tu zona!'
              : esVacio
                ? cfg.tituloVacio
                : cfg.tituloPocas}
          </h4>
        </div>
      </div>

      {/* Barra de progreso compacta (solo antes de llegar al límite) */}
      {!esVacio && !metaCumplida && (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: `1px solid ${cfg.bordeColor}`,
            padding: '8px 12px',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '5px'
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11px',
              fontWeight: '800',
              color: cfg.colorAcento
            }}
          >
            <span>Progreso de tu zona</span>
            <span>{actual} de {limiteOcultar}</span>
          </div>
          <div
            style={{
              width: '100%',
              height: '6px',
              backgroundColor: cfg.barraBg,
              borderRadius: '999px',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${porcentaje}%`,
                height: '100%',
                backgroundColor: cfg.colorAcento,
                borderRadius: '999px',
                transition: 'width 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
              }}
            />
          </div>
        </div>
      )}

      {/* Descripción corta */}
      <p
        style={{
          margin: 0,
          fontSize: '13px',
          color: '#475569',
          lineHeight: '1.45',
          fontWeight: '500'
        }}
      >
        {cfg.mensaje}
      </p>

      {/* Selector segmentado tipo iOS + link de vista previa en la misma fila */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#334155' }}>
            ¿A quién invitas?
          </span>

          <button
            type="button"
            onClick={() => setVerPreview((prev) => !prev)}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: cfg.colorAcento,
              fontSize: '11.5px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {verPreview ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{verPreview ? 'Ocultar' : 'Ver mensaje'}</span>
          </button>
        </div>

        {/* Cápsula segmentada */}
        <div
          style={{
            display: 'flex',
            backgroundColor: '#f1f5f9',
            padding: '4px',
            borderRadius: '999px',
            gap: '4px'
          }}
        >
          {cfg.destinos.map((dest) => {
            const activo = dest.id === destinoActivo.id
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => setDestinoId(dest.id)}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: '999px',
                  border: 'none',
                  backgroundColor: activo ? '#ffffff' : 'transparent',
                  color: activo ? cfg.colorAcento : '#64748b',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  boxShadow: activo ? '0 2px 8px rgba(15, 23, 42, 0.1)' : 'none',
                  transition: 'all 0.2s ease'
                }}
              >
                {dest.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Vista previa estilo globo de WhatsApp */}
      {verPreview && (
        <div
          style={{
            backgroundColor: '#e7ffdb',
            border: '1px solid #b6e3a8',
            borderRadius: '16px 16px 16px 4px',
            padding: '10px 12px',
            fontSize: '12px',
            color: '#111b21',
            whiteSpace: 'pre-line',
            lineHeight: '1.45',
            maxHeight: '170px',
            overflowY: 'auto'
          }}
        >
          {textoWaFinal}
        </div>
      )}

      {/* Aviso automático cuando se copia el texto */}
      {avisoPegar && (
        <div
          style={{
            backgroundColor: '#0f172a',
            color: '#f8fafc',
            borderRadius: '12px',
            padding: '8px 12px',
            fontSize: '12px',
            fontWeight: '700',
            textAlign: 'center',
            lineHeight: '1.35'
          }}
        >
          ✅ Texto copiado. En WhatsApp dale <span style={{ color: '#fbbf24' }}>Pegar</span> debajo del video.
        </div>
      )}

      {/* Botones agrupados de forma limpia */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '2px' }}>
        <button
          type="button"
          onClick={compartirConVideo}
          disabled={cargandoVideo}
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, #25D366 0%, #16a34a 100%)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '999px',
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: '900',
            cursor: cargandoVideo ? 'wait' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 6px 16px rgba(22, 163, 74, 0.28)'
          }}
        >
          <Share2 size={16} strokeWidth={2.5} />
          <span>{cargandoVideo ? 'Preparando video...' : cfg.textoBoton}</span>
        </button>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={abrirWhatsAppSoloTexto}
            style={{
              flex: 1,
              backgroundColor: '#ffffff',
              color: '#15803d',
              border: '1px solid #bbf7d0',
              borderRadius: '999px',
              padding: '9px 12px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px'
            }}
          >
            <MessageCircle size={14} strokeWidth={2.4} />
            <span>Solo texto</span>
          </button>

          <button
            type="button"
            onClick={() => copiarAlPortapapeles(false)}
            style={{
              flex: 1,
              backgroundColor: copiado ? '#0f172a' : '#ffffff',
              color: copiado ? '#ffffff' : '#334155',
              border: `1px solid ${copiado ? '#0f172a' : '#e2e8f0'}`,
              borderRadius: '999px',
              padding: '9px 12px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              transition: 'all 0.2s ease'
            }}
          >
            {copiado ? <Check size={14} strokeWidth={2.6} /> : <Copy size={14} strokeWidth={2.4} />}
            <span>{copiado ? '¡Copiado!' : 'Copiar'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}