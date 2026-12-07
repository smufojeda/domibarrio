export function verificarBloqueoDireccion(fechaUltimoCambio) {
  if (!fechaUltimoCambio) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null }
  }

  const ultimo = new Date(fechaUltimoCambio).getTime()
  const ahora = Date.now()
  const ms30Dias = 30 * 24 * 60 * 60 * 1000
  const diferencia = ahora - ultimo

  if (diferencia >= ms30Dias) {
    return { bloqueado: false, diasRestantes: 0, fechaDisponible: null }
  }

  const diasRestantes = Math.ceil((ms30Dias - diferencia) / (24 * 60 * 60 * 1000))
  const fechaDisponible = new Date(ultimo + ms30Dias).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })

  return { bloqueado: true, diasRestantes, fechaDisponible }
}