// src/utils/monedasLatam.js

export const PAISES_LATAM = {
  CO: {
    pais: 'Colombia',
    bandera: '🇨🇴',
    moneda: 'COP',
    simbolo: '$',
    locale: 'es-CO',
    decimales: 0,
    domiBase: 1000,   // Base $1.000 COP
    domiMax: 15000,   // Tope $15.000 COP
    step: 100,
    billetes: [10000, 20000, 50000, 100000],
    billetera1: { id: 'nequi', label: '📱 Nequi' },
    billetera2: { id: 'daviplata', label: '🔴 Daviplata' }
  },
  MX: {
    pais: 'México',
    bandera: '🇲🇽',
    moneda: 'MXN',
    simbolo: '$',
    locale: 'es-MX',
    decimales: 0,
    domiBase: 5,      // ~1.000 COP
    domiMax: 75,
    step: 1,
    billetes: [50, 100, 200, 500],
    billetera1: { id: 'nequi', label: '📲 SPEI / Transferencia' },
    billetera2: { id: 'daviplata', label: '💙 Mercado Pago' }
  },
  AR: {
    pais: 'Argentina',
    bandera: '🇦🇷',
    moneda: 'ARS',
    simbolo: '$',
    locale: 'es-AR',
    decimales: 0,
    domiBase: 300,    // ~1.000 COP
    domiMax: 4500,
    step: 50,
    billetes: [2000, 5000, 10000, 20000],
    billetera1: { id: 'nequi', label: '💙 Mercado Pago' },
    billetera2: { id: 'daviplata', label: '🏦 Alias / CBU' }
  },
  VE: {
    pais: 'Venezuela',
    bandera: '🇻🇪',
    moneda: 'VES',
    simbolo: 'Bs.',
    locale: 'es-VE',
    decimales: 2,
    domiBase: 15,     // ~1.000 COP
    domiMax: 225,
    step: 5,
    billetes: [50, 100, 200, 500],
    billetera1: { id: 'nequi', label: '📲 Pago Móvil' },
    billetera2: { id: 'daviplata', label: '💵 Zelle / Binance' }
  },
  PE: {
    pais: 'Perú',
    bandera: '🇵🇪',
    moneda: 'PEN',
    simbolo: 'S/',
    locale: 'es-PE',
    decimales: 2,
    domiBase: 1,
    domiMax: 15,
    step: 0.5,
    billetes: [10, 20, 50, 100],
    billetera1: { id: 'nequi', label: '🟣 Yape' },
    billetera2: { id: 'daviplata', label: '🩵 Plin' }
  },
  CL: {
    pais: 'Chile',
    bandera: '🇨🇱',
    moneda: 'CLP',
    simbolo: '$',
    locale: 'es-CL',
    decimales: 0,
    domiBase: 250,
    domiMax: 3750,
    step: 50,
    billetes: [5000, 10000, 20000],
    billetera1: { id: 'nequi', label: '🏦 Transferencia' },
    billetera2: { id: 'daviplata', label: '💙 Mercado Pago' }
  },
  EC: {
    pais: 'Ecuador',
    bandera: '🇪🇨',
    moneda: 'USD',
    simbolo: '$',
    locale: 'es-EC',
    decimales: 2,
    domiBase: 0.25,
    domiMax: 4,
    step: 0.25,
    billetes: [5, 10, 20, 50],
    billetera1: { id: 'nequi', label: '🏦 Deuna! / Transferencia' },
    billetera2: { id: 'daviplata', label: '📲 Banca Móvil' }
  },
  PA: {
    pais: 'Panamá',
    bandera: '🇵🇦',
    moneda: 'USD',
    simbolo: '$',
    locale: 'es-PA',
    decimales: 2,
    domiBase: 0.25,
    domiMax: 4,
    step: 0.25,
    billetes: [5, 10, 20, 50],
    billetera1: { id: 'nequi', label: '🟠 Yappy' },
    billetera2: { id: 'daviplata', label: '🏦 ACH / Transferencia' }
  },
  SV: {
    pais: 'El Salvador',
    bandera: '🇸🇻',
    moneda: 'USD',
    simbolo: '$',
    locale: 'es-SV',
    decimales: 2,
    domiBase: 0.25,
    domiMax: 4,
    step: 0.25,
    billetes: [5, 10, 20, 50],
    billetera1: { id: 'nequi', label: '🏦 Transfer365' },
    billetera2: { id: 'daviplata', label: '📲 Chivo / Billetera' }
  },
  BR: {
    pais: 'Brasil',
    bandera: '🇧🇷',
    moneda: 'BRL',
    simbolo: 'R$',
    locale: 'pt-BR',
    decimales: 2,
    domiBase: 1.5,
    domiMax: 22.5,
    step: 0.5,
    billetes: [10, 20, 50, 100],
    billetera1: { id: 'nequi', label: '💠 PIX' },
    billetera2: { id: 'daviplata', label: '💚 PicPay' }
  },
  DO: {
    pais: 'Rep. Dominicana',
    bandera: '🇩🇴',
    moneda: 'DOP',
    simbolo: 'RD$',
    locale: 'es-DO',
    decimales: 0,
    domiBase: 15,
    domiMax: 225,
    step: 5,
    billetes: [200, 500, 1000, 2000],
    billetera1: { id: 'nequi', label: '🏦 Transferencia' },
    billetera2: { id: 'daviplata', label: '📲 Pago Móvil' }
  },
  CR: {
    pais: 'Costa Rica',
    bandera: '🇨🇷',
    moneda: 'CRC',
    simbolo: '₡',
    locale: 'es-CR',
    decimales: 0,
    domiBase: 130,
    domiMax: 1950,
    step: 10,
    billetes: [2000, 5000, 10000, 20000],
    billetera1: { id: 'nequi', label: '📲 SINPE Móvil' },
    billetera2: { id: 'daviplata', label: '🏦 Transferencia' }
  },
  GT: {
    pais: 'Guatemala',
    bandera: '🇬🇹',
    moneda: 'GTQ',
    simbolo: 'Q',
    locale: 'es-GT',
    decimales: 2,
    domiBase: 2,
    domiMax: 30,
    step: 0.5,
    billetes: [20, 50, 100, 200],
    billetera1: { id: 'nequi', label: '🏦 Transferencia' },
    billetera2: { id: 'daviplata', label: '📲 Billetera Digital' }
  },
  BO: {
    pais: 'Bolivia',
    bandera: '🇧🇴',
    moneda: 'BOB',
    simbolo: 'Bs',
    locale: 'es-BO',
    decimales: 2,
    domiBase: 2,
    domiMax: 30,
    step: 0.5,
    billetes: [20, 50, 100, 200],
    billetera1: { id: 'nequi', label: '📲 Pago QR Simple' },
    billetera2: { id: 'daviplata', label: '🏦 Transferencia' }
  },
  PY: {
    pais: 'Paraguay',
    bandera: '🇵🇾',
    moneda: 'PYG',
    simbolo: '₲',
    locale: 'es-PY',
    decimales: 0,
    domiBase: 2000,
    domiMax: 30000,
    step: 500,
    billetes: [20000, 50000, 100000],
    billetera1: { id: 'nequi', label: '📲 Giros Tigo / Billetera' },
    billetera2: { id: 'daviplata', label: '🏦 SIPAP Transferencia' }
  },
  UY: {
    pais: 'Uruguay',
    bandera: '🇺🇾',
    moneda: 'UYU',
    simbolo: '$U',
    locale: 'es-UY',
    decimales: 0,
    domiBase: 10,
    domiMax: 150,
    step: 5,
    billetes: [200, 500, 1000, 2000],
    billetera1: { id: 'nequi', label: '🏦 Transferencia' },
    billetera2: { id: 'daviplata', label: '💙 Mercado Pago' }
  }
}

export function obtenerConfigMoneda(paisCodigo = 'CO') {
  const code = String(paisCodigo || 'CO').toUpperCase()
  return {
    paisCodigo: PAISES_LATAM[code] ? code : 'CO',
    ...(PAISES_LATAM[code] || PAISES_LATAM.CO)
  }
}

export function formatearMoneda(valor, paisCodigo = 'CO') {
  const cfg = obtenerConfigMoneda(paisCodigo)
  const num = Number(valor || 0)
  const formatted = num.toLocaleString(cfg.locale, {
    minimumFractionDigits: cfg.decimales,
    maximumFractionDigits: cfg.decimales
  })
  return `${cfg.simbolo}${formatted}`
}

export function generarOpcionesOfertaDomi(paisCodigo = 'CO') {
  const { domiBase, decimales } = obtenerConfigMoneda(paisCodigo)
  const multiplicadores = [1, 1.5, 2, 2.5, 3]
  return multiplicadores.map((m) => {
    const val = domiBase * m
    return decimales === 0 ? Math.round(val) : Number(val.toFixed(2))
  })
}

export function detectarPaisPorDispositivo() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    if (tz.includes('Mexico') || tz.includes('Monterrey') || tz.includes('Tijuana') || tz.includes('Cancun')) return 'MX'
    if (tz.includes('Argentina') || tz.includes('Buenos_Aires') || tz.includes('Cordoba')) return 'AR'
    if (tz.includes('Caracas')) return 'VE'
    if (tz.includes('Lima')) return 'PE'
    if (tz.includes('Santiago')) return 'CL'
    if (tz.includes('Guayaquil')) return 'EC'
    if (tz.includes('Panama')) return 'PA'
    if (tz.includes('El_Salvador')) return 'SV'
    if (tz.includes('Sao_Paulo') || tz.includes('Fortaleza') || tz.includes('Manaus')) return 'BR'
    if (tz.includes('Santo_Domingo')) return 'DO'
    if (tz.includes('Costa_Rica')) return 'CR'
    if (tz.includes('Guatemala')) return 'GT'
    if (tz.includes('La_Paz')) return 'BO'
    if (tz.includes('Asuncion')) return 'PY'
    if (tz.includes('Montevideo')) return 'UY'
    if (tz.includes('Bogota')) return 'CO'

    const lang = (navigator.language || '').toUpperCase()
    const match = lang.split('-')[1]
    if (match && PAISES_LATAM[match]) return match
  } catch (e) {}
  return 'CO'
}

export async function detectarPaisPorGps(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return detectarPaisPorDispositivo()
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=3&addressdetails=1`,
      { headers: { 'Accept-Language': 'es' } }
    )
    const data = await res.json()
    const iso = data?.address?.country_code?.toUpperCase()
    if (iso && PAISES_LATAM[iso]) return iso
  } catch (e) {}
  return detectarPaisPorDispositivo()
}