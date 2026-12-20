import { useState, useEffect, useRef } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  CheckCircle2,
  MapPin,
  Store,
  Banknote,
  Bell,
  Package,
  Handshake
} from 'lucide-react'

// v4 para que vuelva a aparecer automáticamente tras actualizar
const STORAGE_PREFIX = 'domibarrio_tutorial_v4_visto_'

// Micro-feedback nativo (vibración + sonido sutil sin dependencias externas)
function feedbackTactil(tipo = 'tap') {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(tipo === 'exito' ? [18, 30, 18] : 12)
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime
    osc.type = tipo === 'exito' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(tipo === 'exito' ? 580 : 520, now)
    osc.frequency.exponentialRampToValueAtTime(tipo === 'exito' ? 880 : 390, now + 0.06)
    gain.gain.setValueAtTime(0.05, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.08)
  } catch {}
}

// Mini CapiBarrio SVG para mantener la identidad de la app
function MiniCapi({ gesto = 'normal', size = 46 }) {
  const feliz = gesto === 'feliz'
  const guino = gesto === 'guino'
  const estrella = gesto === 'estrella'

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" style={{ flexShrink: 0 }}>
      <ellipse cx="50" cy="92" rx="26" ry="5" fill="rgba(124,45,18,0.22)" />
      <ellipse cx="23" cy="34" rx="7" ry="9" transform="rotate(-24 23 34)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.5" />
      <ellipse cx="77" cy="34" rx="7" ry="9" transform="rotate(24 77 34)" fill="#8c4a19" stroke="#451a03" strokeWidth="2.5" />
      <rect x="18" y="25" width="64" height="52" rx="26" fill="#c97732" stroke="#451a03" strokeWidth="2.8" />
      <path d="M22 30C22 16.5 34 11 50 11C66 11 78 16.5 78 30H22Z" fill="#ff441f" stroke="#451a03" strokeWidth="2.5" />
      <path d="M18 29.5H82L76.5 35.2H23.5L18 29.5Z" fill="#facc15" stroke="#451a03" strokeWidth="2.2" />
      {feliz ? (
        <g>
          <path d="M31 46.5C33.5 43 38.5 43 41 46.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M59 46.5C61.5 43 66.5 43 69 46.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      ) : estrella ? (
        <g>
          <path d="M36 41L37.4 44.2L41 44.6L38.2 47L39 50.5L36 48.6L33 50.5L33.8 47L31 44.6L34.6 44.2Z" fill="#facc15" stroke="#451a03" strokeWidth="1.2" />
          <path d="M64 41L65.4 44.2L69 44.6L66.2 47L67 50.5L64 48.6L61 50.5L61.8 47L59 44.6L62.6 44.2Z" fill="#facc15" stroke="#451a03" strokeWidth="1.2" />
        </g>
      ) : (
        <g>
          <ellipse cx="36" cy="46" rx="4.2" ry="4.7" fill="#0f172a" />
          <circle cx="37.4" cy="44.3" r="1.6" fill="#fff" />
          {guino ? (
            <path d="M59 46.2C61.5 43.2 66.5 43.2 69 46.2" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          ) : (
            <>
              <ellipse cx="64" cy="46" rx="4.2" ry="4.7" fill="#0f172a" />
              <circle cx="65.4" cy="44.3" r="1.6" fill="#fff" />
            </>
          )}
        </g>
      )}
      <ellipse cx="27.5" cy="53" rx="4.2" ry="2.2" fill="#fb7185" opacity="0.65" />
      <ellipse cx="72.5" cy="53" rx="4.2" ry="2.2" fill="#fb7185" opacity="0.65" />
      <ellipse cx="50" cy="59.5" rx="15.5" ry="10.8" fill="#eab372" stroke="#451a03" strokeWidth="2.2" />
      <ellipse cx="44" cy="55.3" rx="2.1" ry="1.5" fill="#3b1604" />
      <ellipse cx="56" cy="55.3" rx="2.1" ry="1.5" fill="#3b1604" />
      <path d="M50 58.8V63" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
      <path d="M43 63.5C45.8 66.8 54.2 66.8 57 63.5" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

// Mini-previews interactivos que el usuario puede tocar y probar
function MiniPreview({ tipo }) {
  const [ofertaDemo, setOfertaDemo] = useState(2000)
  const [acordado, setAcordado] = useState(false)
  const [respuestaRepartidor, setRespuestaRepartidor] = useState(null)
  const [tiendaOn, setTiendaOn] = useState(true)

  const formatoPeso = (n) => `$${Number(n).toLocaleString('es-CO')}`

  if (tipo === 'vecino_radio') {
    return (
      <div style={mp.box}>
        <div style={mp.rowBetween}>
          <span style={mp.pillOrange}><MapPin size={12} /> Radio 2 km activo</span>
          <span style={mp.pillGreen}>● 4 tiendas cerca</span>
        </div>
        <div style={mp.storeRow}>
          <div style={mp.storeIcon}><Store size={15} color="#ff441f" /></div>
          <div style={{ flex: 1 }}>
            <div style={mp.storeName}>Panadería La Esquina</div>
            <div style={mp.storeSub}>A 350 m • Efectivo / Nequi</div>
          </div>
          <span style={mp.badgeOpen}>Abierta</span>
        </div>
      </div>
    )
  }

  if (tipo === 'acuerdo_3_bandas') {
    return (
      <div style={mp.box}>
        <div style={mp.rowCenter}>
          <span style={mp.nodeChip}>🛒 Vecino</span>
          <span style={mp.lineDashed} />
          <span
            style={{
              ...mp.nodeChip,
              borderColor: acordado ? '#16a34a' : '#ff441f',
              color: acordado ? '#15803d' : '#ff441f',
              background: acordado ? '#f0fdf4' : '#fff5f2'
            }}
          >
            <Handshake size={12} /> {formatoPeso(ofertaDemo)}
          </span>
          <span style={mp.lineDashed} />
          <span style={mp.nodeChip}>🛵 Repartidor</span>
        </div>

        <input
          type="range"
          min={1000}
          max={4000}
          step={500}
          value={ofertaDemo}
          onChange={(e) => {
            setAcordado(false)
            setOfertaDemo(Number(e.target.value))
            feedbackTactil('tap')
          }}
          style={{ width: '100%', accentColor: acordado ? '#16a34a' : '#ff441f', cursor: 'pointer', margin: '2px 0' }}
        />

        <div style={mp.offerBar}>
          <span>{acordado ? '✅ ¡Trato hecho!' : 'Mueve y prueba:'} <strong>{formatoPeso(ofertaDemo)}</strong></span>
          <button
            type="button"
            onClick={() => {
              setAcordado((prev) => !prev)
              feedbackTactil('exito')
            }}
            style={{
              ...mp.offerBtnFake,
              backgroundColor: acordado ? '#16a34a' : '#ff441f',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            {acordado ? 'Acordado ✓' : 'Acordar'}
          </button>
        </div>
      </div>
    )
  }

  if (tipo === 'chat_desbloqueado') {
    return (
      <div style={mp.box}>
        <div style={mp.bubbleLeft}>¡Listo! Ya voy saliendo con tu pedido 🛵</div>
        <div style={mp.bubbleRight}>Perfecto, pago con efectivo al llegar 👍</div>
        <div style={mp.unlockTag}>🔓 Datos de pago y chat desbloqueados tras el acuerdo</div>
      </div>
    )
  }

  if (tipo === 'repartidor_alerta') {
    return (
      <div style={mp.box}>
        <div style={mp.alertTop}>
          <Bell size={14} color="#d97706" />
          <strong>Nuevo domicilio a 400 m</strong>
          <span style={mp.badgeLive}>AHORA</span>
        </div>
        <div style={mp.rowBetween}>
          <span style={{ fontSize: '12px', color: '#475569', fontWeight: '700' }}>
            {respuestaRepartidor === 'aceptado'
              ? '✅ ¡Aceptaste el viaje!'
              : respuestaRepartidor === 'contra'
                ? '💬 Contraoferta enviada ($3.500)'
                : 'Oferta del vecino:'}
          </span>
          <strong style={{ fontSize: '15px', color: '#16a34a' }}>
            {respuestaRepartidor === 'contra' ? '$3.500' : '$3.000'}
          </strong>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => {
              setRespuestaRepartidor('aceptado')
              feedbackTactil('exito')
            }}
            style={{
              ...mp.btnFakeGreen,
              border: 'none',
              cursor: 'pointer',
              opacity: respuestaRepartidor === 'contra' ? 0.65 : 1
            }}
          >
            {respuestaRepartidor === 'aceptado' ? 'Aceptado ✓' : 'Aceptar'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRespuestaRepartidor('contra')
              feedbackTactil('tap')
            }}
            style={{
              ...mp.btnFakeGray,
              border: '1px solid #cbd5e1',
              cursor: 'pointer'
            }}
          >
            Contraofertar
          </button>
        </div>
      </div>
    )
  }

  if (tipo === 'repartidor_cobro') {
    return (
      <div style={mp.box}>
        <div style={mp.rowBetween}>
          <span style={mp.pillGreen}><Banknote size={12} /> Pago 100% directo a ti</span>
          <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b' }}>Sin comisiones</span>
        </div>
        <div style={mp.payRow}>
          <span style={mp.payChip}>💵 Efectivo</span>
          <span style={mp.payChip}>📱 Nequi</span>
          <span style={mp.payChip}>🔴 Daviplata</span>
        </div>
      </div>
    )
  }

  if (tipo === 'tendero_switch') {
    return (
      <div style={mp.box}>
        <div style={mp.rowBetween}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={mp.storeIcon}><Store size={15} color={tiendaOn ? '#ff441f' : '#64748b'} /></div>
            <strong style={{ fontSize: '13px', color: '#0f172a' }}>
              Tu Tienda {tiendaOn ? '(Visible)' : '(Pausada)'}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => {
              setTiendaOn((v) => !v)
              feedbackTactil('tap')
            }}
            style={{
              ...mp.switchBase,
              backgroundColor: tiendaOn ? '#16a34a' : '#94a3b8'
            }}
            title="Toca para probar"
          >
            <span
              style={{
                fontSize: '10px',
                fontWeight: '900',
                color: '#fff',
                marginLeft: tiendaOn ? '6px' : '0px',
                marginRight: tiendaOn ? '0px' : '6px',
                order: tiendaOn ? 0 : 1
              }}
            >
              {tiendaOn ? 'ON' : 'OFF'}
            </span>
            <span style={mp.switchKnob} />
          </button>
        </div>
        <div style={mp.unlockTag}>
          {tiendaOn ? '✨ Toca el switch • Destacada 24h a 2 km' : '😴 Toca el switch para volver a recibir pedidos'}
        </div>
      </div>
    )
  }

  return (
    <div style={mp.box}>
      <div style={mp.storeRow}>
        <div style={{ ...mp.storeIcon, background: '#eff6ff' }}><Package size={15} color="#2563eb" /></div>
        <div style={{ flex: 1 }}>
          <div style={mp.storeName}>Combo Pan + Queso</div>
          <div style={mp.storeSub}>Visible al instante en tu barrio</div>
        </div>
        <strong style={{ fontSize: '13px', color: '#16a34a' }}>$8.500</strong>
      </div>
    </div>
  )
}

const PASOS_POR_ROL = {
  cliente: [
    {
      titulo: '¡Bienvenido a DomiBarrio!',
      subtitulo: 'Tiendas cercanas a menos de 2 km',
      badge: 'Modo Vecino • 1/3',
      gestoCapi: 'guino',
      color: '#ff441f',
      colorSecundario: '#ff8a5b',
      fondo: 'radial-gradient(circle at 20% 20%, #fff1eb 0%, #ffe0d2 50%, #ffd2bf 100%)',
      preview: 'vecino_radio',
      puntos: [
        'Explora negocios reales de tu barrio en tiempo real.',
        'En Modo Demo no tienes límite de 2 km para probar.'
      ]
    },
    {
      titulo: 'Acuerdo a 3 bandas antes de pedir',
      subtitulo: 'Vecino + Tienda + Repartidor',
      badge: 'Diferencial • 2/3',
      gestoCapi: 'estrella',
      color: '#ea580c',
      colorSecundario: '#fb923c',
      fondo: 'radial-gradient(circle at 20% 20%, #fff7ed 0%, #ffedd5 55%, #fed7aa 100%)',
      preview: 'acuerdo_3_bandas',
      puntos: [
        'Mueve la barra arriba y prueba cómo ofreces tu envío.',
        'El pedido oficial se crea solo cuando todos acuerdan.'
      ]
    },
    {
      titulo: 'Chat y pago directo al recibir',
      subtitulo: 'Sin comisiones ocultas',
      badge: 'Listo • 3/3',
      gestoCapi: 'feliz',
      color: '#16a34a',
      colorSecundario: '#4ade80',
      fondo: 'radial-gradient(circle at 20% 20%, #f0fdf4 0%, #dcfce7 55%, #bbf7d0 100%)',
      preview: 'chat_desbloqueado',
      puntos: [
        'Tras el acuerdo se desbloquean los datos de pago y el chat.',
        'Sigue el recorrido y paga directo al repartidor o tienda.'
      ]
    }
  ],
  repartidor: [
    {
      titulo: '¡Gana en tu propio barrio!',
      subtitulo: 'Entregas cortas cerca de casa',
      badge: 'Modo Repartidor • 1/3',
      gestoCapi: 'guino',
      color: '#ff441f',
      colorSecundario: '#ff8a5b',
      fondo: 'radial-gradient(circle at 20% 20%, #fff1eb 0%, #ffe0d2 50%, #ffd2bf 100%)',
      preview: 'vecino_radio',
      puntos: [
        'Con el GPS activo recibes prioridad en pedidos cercanos.',
        'Puedes cambiar arriba entre Pedir, Repartir y Tienda.'
      ]
    },
    {
      titulo: 'Alertas en vivo y contraoferta',
      subtitulo: 'Tú decides cuánto cobrar',
      badge: 'Negociación • 2/3',
      gestoCapi: 'estrella',
      color: '#d97706',
      colorSecundario: '#fbbf24',
      fondo: 'radial-gradient(circle at 20% 20%, #fffbeb 0%, #fef3c7 55%, #fde68a 100%)',
      preview: 'repartidor_alerta',
      puntos: [
        'Prueba tocar "Aceptar" o "Contraofertar" arriba.',
        'Suena una alerta cada vez que un vecino pide domicilio.'
      ]
    },
    {
      titulo: 'El pago va directo a ti',
      subtitulo: 'Efectivo o billetera digital',
      badge: 'Listo • 3/3',
      gestoCapi: 'feliz',
      color: '#16a34a',
      colorSecundario: '#4ade80',
      fondo: 'radial-gradient(circle at 20% 20%, #f0fdf4 0%, #dcfce7 55%, #bbf7d0 100%)',
      preview: 'repartidor_cobro',
      puntos: [
        'Tras el acuerdo a 3 bandas se habilita el chat con el vecino.',
        'Cobra el domicilio directo sin intermediarios.'
      ]
    }
  ],
  tendero: [
    {
      titulo: '¡Tu tienda visible a 2 km!',
      subtitulo: 'Llega a tus vecinos hoy',
      badge: 'Modo Tendero • 1/3',
      gestoCapi: 'guino',
      color: '#ff441f',
      colorSecundario: '#ff8a5b',
      fondo: 'radial-gradient(circle at 20% 20%, #fff1eb 0%, #ffe0d2 50%, #ffd2bf 100%)',
      preview: 'tendero_switch',
      puntos: [
        'Prueba el switch de tienda abierta arriba.',
        'Las tiendas nuevas salen destacadas por 24 horas.'
      ]
    },
    {
      titulo: 'Publica tu catálogo en segundos',
      subtitulo: 'Con foto y moneda local',
      badge: 'Catálogo • 2/3',
      gestoCapi: 'estrella',
      color: '#2563eb',
      colorSecundario: '#60a5fa',
      fondo: 'radial-gradient(circle at 20% 20%, #eff6ff 0%, #dbeafe 55%, #bfdbfe 100%)',
      preview: 'tendero_catalogo',
      puntos: [
        'Sube productos con foto y precio; se ven al instante.',
        'Tu moneda se detecta automáticamente por tu GPS.'
      ]
    },
    {
      titulo: 'Acuerda y despacha rápido',
      subtitulo: 'Todo desde un solo chat',
      badge: 'Listo • 3/3',
      gestoCapi: 'feliz',
      color: '#16a34a',
      colorSecundario: '#4ade80',
      fondo: 'radial-gradient(circle at 20% 20%, #f0fdf4 0%, #dcfce7 55%, #bbf7d0 100%)',
      preview: 'chat_desbloqueado',
      puntos: [
        'Filtras repartidores según el método de pago del cliente.',
        'Solo tras el acuerdo se liberan los datos de pago y el chat.'
      ]
    }
  ]
}

const ANIMACIONES_CSS = `
@keyframes tutoFadeBg {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes tutoPopCard {
  0% { opacity: 0; transform: translateY(24px) scale(0.94); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes tutoPasoIn {
  0% { opacity: 0; transform: translateX(16px); }
  100% { opacity: 1; transform: translateX(0); }
}
@keyframes tutoItemIn {
  0% { opacity: 0; transform: translateY(8px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes tutoFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
}
@keyframes tutoShine {
  0% { left: -80%; }
  100% { left: 130%; }
}
`

export default function TutorialPrimeraVez({ rol = 'cliente', forzarAbrir = false, onCerrar }) {
  const rolNormalizado = PASOS_POR_ROL[rol] ? rol : 'cliente'
  const pasos = PASOS_POR_ROL[rolNormalizado]
  const storageKey = `${STORAGE_PREFIX}${rolNormalizado}`

  const [visible, setVisible] = useState(false)
  const [pasoActual, setPasoActual] = useState(0)
  const [noVolverAMostrar, setNoVolverAMostrar] = useState(true)
  const touchStartX = useRef(null)

  useEffect(() => {
    setPasoActual(0)
    if (forzarAbrir) {
      setVisible(true)
      return
    }
    try {
      const yaVisto = localStorage.getItem(storageKey)
      setVisible(!yaVisto)
    } catch {
      setVisible(false)
    }
  }, [rolNormalizado, forzarAbrir, storageKey])

  // Cerrar con botón Atrás de Android
  useEffect(() => {
    if (!visible) return
    try {
      window.history.pushState({ modalTutorial: true }, '')
    } catch {}
    const onPopState = () => {
      cerrarTutorial(noVolverAMostrar, false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, noVolverAMostrar])

  const cerrarTutorial = (guardarVisto = true, limpiarHistory = true) => {
    if (guardarVisto) {
      try {
        localStorage.setItem(storageKey, 'true')
      } catch {}
    }
    setVisible(false)
    setPasoActual(0)
    if (limpiarHistory && window.history.state?.modalTutorial) {
      window.history.back()
    }
    onCerrar?.()
  }

  const cambiarPaso = (nuevoIndice) => {
    feedbackTactil('tap')
    setPasoActual(nuevoIndice)
  }

  // Swipe táctil izquierda/derecha
  const onTouchStart = (e) => {
    if (e.target.tagName === 'INPUT') return // No interferir con el slider
    touchStartX.current = e.touches[0].clientX
  }
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return
    const delta = e.changedTouches[0].clientX - touchStartX.current
    if (delta < -50 && pasoActual < pasos.length - 1) {
      cambiarPaso(pasoActual + 1)
    } else if (delta > 50 && pasoActual > 0) {
      cambiarPaso(pasoActual - 1)
    }
    touchStartX.current = null
  }

  if (!visible) return null

  const paso = pasos[pasoActual]
  const esUltimo = pasoActual === pasos.length - 1
  const progresoPct = ((pasoActual + 1) / pasos.length) * 100

  return (
    <div
      style={st.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial de DomiBarrio"
      onClick={() => cerrarTutorial(noVolverAMostrar)}
    >
      <style>{ANIMACIONES_CSS}</style>

      <div
        style={st.card}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Barra superior de progreso */}
        <div style={st.progressTrack}>
          <div
            style={{
              ...st.progressFill,
              width: `${progresoPct}%`,
              background: `linear-gradient(90deg, ${paso.color}, ${paso.colorSecundario})`
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => cerrarTutorial(noVolverAMostrar)}
          style={st.btnCerrar}
          title="Cerrar tutorial"
        >
          <X size={16} color="#475569" strokeWidth={2.5} />
        </button>

        {/* Contenido animado */}
        <div key={`${rolNormalizado}_${pasoActual}`} style={{ animation: 'tutoPasoIn 0.3s ease' }}>
          {/* Cabecera con CapiBarrio + Mini-Preview interactivo */}
          <div style={{ ...st.hero, background: paso.fondo }}>
            <div style={st.heroHeaderRow}>
              <span style={{ ...st.badge, color: paso.color }}>
                <Sparkles size={12} /> {paso.badge}
              </span>
              <div style={{ animation: 'tutoFloat 2.8s ease-in-out infinite' }}>
                <MiniCapi gesto={paso.gestoCapi} size={44} />
              </div>
            </div>

            <MiniPreview tipo={paso.preview} />
          </div>

          {/* Cuerpo */}
          <div style={st.body}>
            <h3 style={st.titulo}>{paso.titulo}</h3>
            <p style={{ ...st.subtitulo, color: paso.color }}>{paso.subtitulo}</p>

            <div style={st.puntosList}>
              {paso.puntos.map((texto, idx) => (
                <div
                  key={idx}
                  style={{
                    ...st.puntoItem,
                    animation: `tutoItemIn 0.32s ease ${idx * 0.09}s both`
                  }}
                >
                  <CheckCircle2 size={15} color={paso.color} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span style={st.puntoTexto}>{texto}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={st.footer}>
          <div style={st.dotsRow}>
            {pasos.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => cambiarPaso(idx)}
                style={{
                  ...st.dot,
                  width: idx === pasoActual ? '26px' : '9px',
                  backgroundColor: idx === pasoActual ? paso.color : '#cbd5e1',
                  boxShadow: idx === pasoActual ? `0 2px 8px ${paso.color}66` : 'none'
                }}
                aria-label={`Ir al paso ${idx + 1}`}
              />
            ))}
          </div>

          <div style={st.actionsRow}>
            {pasoActual > 0 ? (
              <button
                type="button"
                onClick={() => cambiarPaso(pasoActual - 1)}
                style={st.btnSecundario}
              >
                <ChevronLeft size={17} /> Anterior
              </button>
            ) : (
              <button
                type="button"
                onClick={() => cerrarTutorial(noVolverAMostrar)}
                style={st.btnSaltar}
              >
                Ver luego
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (esUltimo) {
                  feedbackTactil('exito')
                  cerrarTutorial(noVolverAMostrar)
                } else {
                  cambiarPaso(pasoActual + 1)
                }
              }}
              style={{
                ...st.btnPrimario,
                background: `linear-gradient(135deg, ${paso.color} 0%, ${paso.colorSecundario} 100%)`,
                boxShadow: `0 10px 24px ${paso.color}4d`
              }}
            >
              <span style={st.btnShine} />
              <span>{esUltimo ? '¡Entendido!' : 'Siguiente'}</span>
              {!esUltimo && <ChevronRight size={18} />}
            </button>
          </div>

          <label style={st.checkRow}>
            <input
              type="checkbox"
              checked={noVolverAMostrar}
              onChange={(e) => setNoVolverAMostrar(e.target.checked)}
              style={{ accentColor: paso.color, cursor: 'pointer' }}
            />
            <span>No volver a mostrar (siempre en ☰ → Ver tutorial)</span>
          </label>
        </div>
      </div>
    </div>
  )
}

const mp = {
  box: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: '18px',
    padding: '12px',
    boxSizing: 'border-box',
    boxShadow: '0 10px 26px rgba(15, 23, 42, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.9)',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    textAlign: 'left'
  },
  rowBetween: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px'
  },
  rowCenter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '4px'
  },
  pillOrange: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: '800',
    color: '#c2410c',
    backgroundColor: '#ffedd5',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  pillGreen: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: '800',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  storeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px'
  },
  storeIcon: {
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    backgroundColor: '#fff1ee',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  storeName: {
    fontSize: '12.5px',
    fontWeight: '900',
    color: '#0f172a',
    lineHeight: '1.2'
  },
  storeSub: {
    fontSize: '11px',
    fontWeight: '600',
    color: '#64748b'
  },
  badgeOpen: {
    fontSize: '10.5px',
    fontWeight: '900',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  nodeChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    fontSize: '11px',
    fontWeight: '800',
    color: '#334155',
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    padding: '5px 8px',
    borderRadius: '10px',
    whiteSpace: 'nowrap'
  },
  lineDashed: {
    flex: 1,
    borderTop: '2px dashed #fdba74'
  },
  offerBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: '7px 10px',
    borderRadius: '10px',
    fontSize: '12px',
    color: '#334155'
  },
  offerBtnFake: {
    color: '#fff',
    fontSize: '11px',
    fontWeight: '900',
    padding: '5px 11px',
    borderRadius: '8px'
  },
  bubbleLeft: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    color: '#0f172a',
    fontSize: '11.5px',
    fontWeight: '700',
    padding: '6px 10px',
    borderRadius: '12px 12px 12px 4px',
    maxWidth: '88%'
  },
  bubbleRight: {
    alignSelf: 'flex-end',
    backgroundColor: '#dcfce7',
    color: '#14532d',
    fontSize: '11.5px',
    fontWeight: '700',
    padding: '6px 10px',
    borderRadius: '12px 12px 4px 12px',
    maxWidth: '88%'
  },
  unlockTag: {
    textAlign: 'center',
    fontSize: '10.5px',
    fontWeight: '800',
    color: '#15803d',
    backgroundColor: '#f0fdf4',
    padding: '4px 8px',
    borderRadius: '8px'
  },
  alertTop: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    color: '#92400e'
  },
  badgeLive: {
    marginLeft: 'auto',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  btnFakeGreen: {
    flex: 1,
    textAlign: 'center',
    backgroundColor: '#16a34a',
    color: '#fff',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '7px',
    borderRadius: '9px'
  },
  btnFakeGray: {
    flex: 1,
    textAlign: 'center',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    fontSize: '11.5px',
    fontWeight: '800',
    padding: '7px',
    borderRadius: '9px'
  },
  payRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '6px'
  },
  payChip: {
    flex: 1,
    textAlign: 'center',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '9px',
    padding: '6px 4px',
    fontSize: '11px',
    fontWeight: '800',
    color: '#334155'
  },
  switchBase: {
    width: '54px',
    height: '26px',
    borderRadius: '999px',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '3px',
    boxSizing: 'border-box',
    cursor: 'pointer',
    transition: 'background-color 0.2s ease'
  },
  switchKnob: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
  }
}

const st = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 3000,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    animation: 'tutoFadeBg 0.25s ease'
  },
  card: {
    position: 'relative',
    width: '100%',
    maxWidth: '405px',
    backgroundColor: '#ffffff',
    borderRadius: '30px',
    overflow: 'hidden',
    boxShadow: '0 28px 70px rgba(0, 0, 0, 0.38)',
    border: '1.5px solid rgba(255, 214, 204, 0.9)',
    animation: 'tutoPopCard 0.36s cubic-bezier(0.22, 1, 0.36, 1)'
  },
  progressTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '5px',
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    zIndex: 5
  },
  progressFill: {
    height: '100%',
    borderRadius: '0 999px 999px 0',
    transition: 'width 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
  },
  btnCerrar: {
    position: 'absolute',
    top: '12px',
    right: '12px',
    zIndex: 6,
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    border: '1px solid rgba(15, 23, 42, 0.06)',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)'
  },
  hero: {
    padding: '22px 20px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    borderBottom: '1px solid rgba(15, 23, 42, 0.04)'
  },
  heroHeaderRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: '34px'
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '6px 12px',
    borderRadius: '999px',
    boxShadow: '0 5px 14px rgba(15, 23, 42, 0.07)'
  },
  body: {
    padding: '18px 22px 6px',
    textAlign: 'center'
  },
  titulo: {
    margin: '0 0 4px',
    fontSize: '20px',
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: '-0.4px',
    lineHeight: '1.2'
  },
  subtitulo: {
    margin: '0 0 14px',
    fontSize: '13px',
    fontWeight: '800'
  },
  puntosList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    textAlign: 'left'
  },
  puntoItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '9px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '9px 11px',
    borderRadius: '14px'
  },
  puntoTexto: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#334155',
    lineHeight: '1.38'
  },
  footer: {
    padding: '14px 22px 18px'
  },
  dotsRow: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '7px',
    marginBottom: '14px'
  },
  dot: {
    height: '9px',
    borderRadius: '999px',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    transition: 'all 0.25s cubic-bezier(0.22, 1, 0.36, 1)'
  },
  actionsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px'
  },
  btnSaltar: {
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: '13px',
    fontWeight: '800',
    padding: '12px 15px',
    borderRadius: '999px',
    cursor: 'pointer'
  },
  btnSecundario: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    borderRadius: '999px',
    padding: '12px 15px',
    fontSize: '13px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnPrimario: {
    position: 'relative',
    overflow: 'hidden',
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    border: 'none',
    color: '#ffffff',
    borderRadius: '999px',
    padding: '13px 16px',
    fontSize: '14px',
    fontWeight: '900',
    cursor: 'pointer'
  },
  btnShine: {
    position: 'absolute',
    top: 0,
    width: '38%',
    height: '100%',
    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.34), transparent)',
    transform: 'skewX(-20deg)',
    animation: 'tutoShine 2.6s ease-in-out infinite',
    pointerEvents: 'none'
  },
  checkRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    marginTop: '12px',
    fontSize: '11px',
    fontWeight: '700',
    color: '#64748b',
    cursor: 'pointer',
    userSelect: 'none'
  }
}