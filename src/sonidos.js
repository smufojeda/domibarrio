// Generador de efectos de sonido con Web Audio API (sin archivos externos)
function crearContextoConSalidaFuerte() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null

  const ctx = new AudioCtx()

  // Compresor evita saturación cuando subimos el volumen
  const compresor = ctx.createDynamicsCompressor()
  compresor.threshold.setValueAtTime(-12, ctx.currentTime)
  compresor.knee.setValueAtTime(18, ctx.currentTime)
  compresor.ratio.setValueAtTime(6, ctx.currentTime)
  compresor.attack.setValueAtTime(0.003, ctx.currentTime)
  compresor.release.setValueAtTime(0.15, ctx.currentTime)

  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(1.0, ctx.currentTime) // Volumen máximo limpio

  compresor.connect(masterGain)
  masterGain.connect(ctx.destination)

  return { ctx, destino: compresor }
}

// 1. Sonido alegre estilo "Awoo / Campanita de éxito" al entregar pedido
export function sonarPedidoEntregado() {
  try {
    const audio = crearContextoConSalidaFuerte()
    if (!audio) return
    const { ctx, destino } = audio

    const ahora = ctx.currentTime

    // Deslizamiento vocal tipo "a-woo!"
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

    // Campanita de cierre (Do6)
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(1046.5, ahora + 0.24)

    gain2.gain.setValueAtTime(0.001, ahora + 0.24)
    gain2.gain.exponentialRampToValueAtTime(0.85, ahora + 0.27)
    gain2.gain.exponentialRampToValueAtTime(0.001, ahora + 0.65)

    osc2.connect(gain2)
    gain2.connect(destino)
    osc2.start(ahora + 0.24)
    osc2.stop(ahora + 0.68)
  } catch (e) {
    // Ignorar si el navegador bloquea audio antes del primer toque
  }
}

// 2. Timbre doble rápido para pedido nuevo o contraoferta
export function sonarAlertaNueva() {
  try {
    const audio = crearContextoConSalidaFuerte()
    if (!audio) return
    const { ctx, destino } = audio

    const ahora = ctx.currentTime
    ;[587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const inicio = ahora + idx * 0.13

      osc.type = 'triangle' // 'triangle' se oye más presente en celulares que 'sine'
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