// Precarga del MP3 ubicado en public/correcaminos-bipbip.mp3
let audioCorrecaminos = null
if (typeof window !== 'undefined') {
  audioCorrecaminos = new Audio('/correcaminos-bipbip.mp3')
  audioCorrecaminos.preload = 'auto'
  audioCorrecaminos.volume = 1.0
}

// Generador de respaldo con Web Audio API (por si el navegador bloquea el MP3)
function crearContextoConSalidaFuerte() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null

  const ctx = new AudioCtx()

  const compresor = ctx.createDynamicsCompressor()
  compresor.threshold.setValueAtTime(-12, ctx.currentTime)
  compresor.knee.setValueAtTime(18, ctx.currentTime)
  compresor.ratio.setValueAtTime(6, ctx.currentTime)
  compresor.attack.setValueAtTime(0.003, ctx.currentTime)
  compresor.release.setValueAtTime(0.15, ctx.currentTime)

  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(1.0, ctx.currentTime)

  compresor.connect(masterGain)
  masterGain.connect(ctx.destination)

  return { ctx, destino: compresor }
}

function sonarRespaldoSintetizado() {
  try {
    const audio = crearContextoConSalidaFuerte()
    if (!audio) return
    const { ctx, destino } = audio

    const ahora = ctx.currentTime
    ;[587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const inicio = ahora + idx * 0.13

      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, inicio)

      gain.gain.setValueAtTime(0.001, inicio)
      gain.gain.exponentialRampToValueAtTime(0.85, inicio + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.22)

      osc.connect(gain)
      gain.connect(destino)
      osc.start(inicio)
      osc.stop(inicio + 0.24)
    })
  } catch (e) {}
}

function reproducirCorrecaminos(fallbackFn) {
  try {
    if (!audioCorrecaminos) {
      audioCorrecaminos = new Audio('/correcaminos-bipbip.mp3')
    }
    audioCorrecaminos.currentTime = 0
    audioCorrecaminos.volume = 1.0
    const promesa = audioCorrecaminos.play()
    if (promesa !== undefined) {
      promesa.catch(() => {
        if (fallbackFn) fallbackFn()
      })
    }
  } catch (e) {
    if (fallbackFn) fallbackFn()
  }
}

// 1. Sonido de entrega de pedido ("¡Bip-bip!" del Correcaminos + respaldo alegre)
export function sonarPedidoEntregado() {
  reproducirCorrecaminos(() => {
    try {
      const audio = crearContextoConSalidaFuerte()
      if (!audio) return
      const { ctx, destino } = audio
      const ahora = ctx.currentTime

      const osc1 = ctx.createOscillator()
      const gain1 = ctx.createGain()
      osc1.type = 'triangle'
      osc1.frequency.setValueAtTime(340, ahora)
      osc1.frequency.exponentialRampToValueAtTime(520, ahora + 0.14)
      osc1.frequency.exponentialRampToValueAtTime(780, ahora + 0.34)

      gain1.gain.setValueAtTime(0.001, ahora)
      gain1.gain.exponentialRampToValueAtTime(0.9, ahora + 0.05)
      gain1.gain.exponentialRampToValueAtTime(0.001, ahora + 0.42)

      osc1.connect(gain1)
      gain1.connect(destino)
      osc1.start(ahora)
      osc1.stop(ahora + 0.44)
    } catch (e) {}
  })
}

// 2. Sonido para pedido nuevo o contraoferta ("¡Bip-bip!" del Correcaminos)
export function sonarAlertaNueva() {
  reproducirCorrecaminos(sonarRespaldoSintetizado)
}