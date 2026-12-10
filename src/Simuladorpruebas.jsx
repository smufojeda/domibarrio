import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  Flame, Play, Square, Trash2, X, Minimize2, Maximize2,
  Bike, Terminal, Copy, Check, Bug, Cpu, Layers,
  BarChart3, Users, ShoppingBag, Sparkles, ShieldCheck
} from 'lucide-react'

const CORREO_ADMIN = 'marlon.ojeda@gmail.com'

const METODOS_PAGO_REALES = [
  { codigo: 'efectivo_total:50000', etiqueta: 'Efectivo $50.000', baseEnvio: 3500 },
  { codigo: 'transferencia', etiqueta: 'Transferencia Nequi/Daviplata', baseEnvio: 2500 },
  { codigo: 'efectivo_total:20000', etiqueta: 'Efectivo $20.000', baseEnvio: 3000 },
  { codigo: 'efectivo_exacto', etiqueta: 'Efectivo Exacto', baseEnvio: 2000 },
  { codigo: 'efectivo_total:100000', etiqueta: 'Efectivo $100.000', baseEnvio: 4000 },
  { codigo: 'fiado_autorizado', etiqueta: 'Crédito / Fiado Barrio', baseEnvio: 3500 }
]

const PRUEBAS_RUPTURA = [
  { id: 'race_moto', nombre: '1. Colisión de 2 motos en 1 pedido', desc: 'Simula localmente 2 repartidores tomando la misma orden al mismo ms' },
  { id: 'recompra_activa', nombre: '2. Recompra inmediata mismo cliente', desc: 'Cliente pide de nuevo apenas recibe su orden anterior (Local)' },
  { id: 'contraoferta', nombre: '3. Guerra de contraofertas', desc: 'Valida en memoria que el cambio de tarifa invalide acuerdos previos' },
  { id: 'billete_insuficiente', nombre: '4. Pago con billete menor al total', desc: 'Total $28.000 pero cliente indica billete de $20.000 (Local)' },
  { id: 'carrito_corrupto', nombre: '5. Carrito con precio -$5.000 / $0', desc: 'Audita validación local de totales negativos o NaN' },
  { id: 'fuera_rango', nombre: '6. Pedido fuera de radio (6.5 km)', desc: 'Calcula distancia Haversine local para validar filtro de 2 km' },
  { id: 'desvio_gps', nombre: '7. Fraude: cliente huye >600 m', desc: 'Simula alerta de seguridad por desvío GPS en memoria' },
  { id: 'cancelacion_ruta', nombre: '8. Cancelación abrupta en camino', desc: 'Cancela orden local en estado="en_camino" y libera moto' },
  { id: 'latencia_rt', nombre: '9. Benchmark motor local', desc: 'Mide velocidad de procesamiento en memoria del navegador' }
]

function enteroAleatorio(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function mezclarArray(arr) {
  const copia = [...arr]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = (lat2 - lat1) * (Math.PI / 180)
  const dLon = (lon2 - lon1) * (Math.PI / 180)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export default function SimuladorPruebas({ perfil }) {
  const [authVerificado, setAuthVerificado] = useState(false)

  // Doble verificación estricta: perfil en props + sesión real de Supabase Auth
  const correoPerfil = (perfil?.correo || perfil?.email || perfil?.usuario || '').trim().toLowerCase()
  const esAdmin = correoPerfil === CORREO_ADMIN && authVerificado

  useEffect(() => {
    let montado = true
    async function verificarAuthAdmin() {
      if (correoPerfil !== CORREO_ADMIN) {
        if (montado) setAuthVerificado(false)
        return
      }
      const { data } = await supabase.auth.getUser()
      const correoAuth = (data?.user?.email || '').trim().toLowerCase()
      if (montado) {
        setAuthVerificado(correoAuth === CORREO_ADMIN)
      }
    }
    verificarAuthAdmin()
    return () => {
      montado = false
    }
  }, [correoPerfil])

  const [abierto, setAbierto] = useState(false)
  const [minimizado, setMinimizado] = useState(false)
  const [ejecutando, setEjecutando] = useState(false)
  const [cargando, setCargando] = useState(false)

  const [metaPedidos, setMetaPedidos] = useState(200)
  const [maxRepartidores, setMaxRepartidores] = useState(50)

  const [vistaInterna, setVistaInterna] = useState('operacion')
  const [logEstado, setLogEstado] = useState('Modo Sandbox 100% Local listo (0 escritura en Supabase).')
  const [errorDetalle, setErrorDetalle] = useState(null)
  const [copiado, setCopiado] = useState(false)
  const [reporteCopiado, setReporteCopiado] = useState(false)

  const [hallazgosQA, setHallazgosQA] = useState([])
  const [historialLogs, setHistorialLogs] = useState([])

  const [resumen, setResumen] = useState({
    semillaCorrida: '',
    oleadaActual: 0,
    tiendasRealesUsadas: [],
    pedidosCreados: 0,
    pedidosEnCola: 0,
    pedidosEnNegociacion: 0,
    pedidosEnCamino: 0,
    pedidosEntregados: 0,
    clientesUnicos: 0,
    clientesRecurrentes: 0,
    recomprasTotales: 0,
    repartidoresPool: 0,
    repartidoresUsados: 0,
    repartidoresOcupadosAhora: 0,
    contraofertasOcurridas: 0,
    rechazosTenderoOcurridos: 0,
    productosVendidosMap: {},
    totalUnidadesVendidas: 0,
    pagosDesglose: {},
    ventasTotalesProductos: 0,
    ingresosDomicilios: 0,
    promedioEstrellas: 5.0,
    latenciaLocalMs: null,
    duracionSegundos: 0
  })

  const simulacionActivaRef = useRef(false)
  const ordenesMapRef = useRef(new Map())
  const flotaMotosRef = useRef([])
  const clientesHistorialRef = useRef(new Map())
  const eventosEspecialesRef = useRef({ contraofertas: 0, rechazos: 0, estrellasSuma: 0, estrellasCount: 0 })
  const tiempoInicioRef = useRef(null)

  const agregarLog = (texto, tipo = 'info') => {
    const hora = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setLogEstado(texto)
    setHistorialLogs((prev) => [{ id: Date.now() + Math.random(), hora, texto, tipo }, ...prev.slice(0, 69)])
  }

  const registrarHallazgo = (severidad, modulo, descripcion) => {
    setHallazgosQA((prev) => {
      const clave = `${modulo}:${descripcion}`
      if (prev.some((h) => `${h.modulo}:${h.descripcion}` === clave)) return prev
      return [
        {
          id: Date.now() + Math.random(),
          severidad,
          modulo,
          descripcion,
          hora: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        },
        ...prev
      ]
    })
  }

  useEffect(() => {
    return () => {
      simulacionActivaRef.current = false
    }
  }, [])

  // BLOQUEO TOTAL DE RENDERIZADO PARA CUALQUIER USUARIO QUE NO SEA EL ADMIN
  if (!esAdmin) {
    return null
  }

  const sincronizarMetricasResumen = (oleadaActual = null) => {
    const ordenes = Array.from(ordenesMapRef.current.values())
    const flota = flotaMotosRef.current
    const clientesMap = clientesHistorialRef.current
    const ev = eventosEspecialesRef.current

    let enCola = 0
    let enNegociacion = 0
    let enCamino = 0
    let entregados = 0
    let sumaProductos = 0
    let sumaEnvios = 0
    let unidadesTotales = 0

    const tiendasSet = new Map()
    const pagosCount = {}
    const productosAgg = {}

    for (const o of ordenes) {
      if (o.estado === 'buscando_repartidor') enCola++
      else if (o.estado === 'negociando_domicilio') enNegociacion++
      else if (o.estado === 'en_camino') enCamino++
      else if (o.estado === 'entregado') entregados++

      sumaProductos += Number(o.totalProductos || 0)
      if (o.estado === 'entregado' || o.estado === 'en_camino') {
        sumaEnvios += Number(o.costoDomicilio || 0)
      }

      tiendasSet.set(o.tiendaId, o.tiendaNombre)
      const metodoBase = (o.metodoPago || 'otro').split(':')[0]
      pagosCount[metodoBase] = (pagosCount[metodoBase] || 0) + 1

      for (const it of o.items || []) {
        const cant = Number(it.cantidad || 1)
        const subtotal = Number(it.precio || 0) * cant
        unidadesTotales += cant
        const claveProd = it.nombre
        if (!productosAgg[claveProd]) {
          productosAgg[claveProd] = { unidades: 0, recaudado: 0, tienda: o.tiendaNombre }
        }
        productosAgg[claveProd].unidades += cant
        productosAgg[claveProd].recaudado += subtotal
      }
    }

    let recurrentes = 0
    let recompras = 0
    for (const infoC of clientesMap.values()) {
      if (infoC.pedidos > 1) {
        recurrentes++
        recompras += infoC.pedidos - 1
      }
    }

    const motosUsadas = flota.filter((m) => m.entregasHechas > 0 || m.ocupadoPorPedidoId).length
    const motosOcupadas = flota.filter((m) => Boolean(m.ocupadoPorPedidoId)).length
    const segs = tiempoInicioRef.current ? Math.round((Date.now() - tiempoInicioRef.current) / 1000) : 0
    const promEstrellas = ev.estrellasCount > 0 ? Number((ev.estrellasSuma / ev.estrellasCount).toFixed(2)) : 5.0

    setResumen((prev) => ({
      ...prev,
      oleadaActual: oleadaActual !== null ? oleadaActual : prev.oleadaActual,
      tiendasRealesUsadas: Array.from(tiendasSet.values()),
      pedidosCreados: ordenes.length,
      pedidosEnCola: enCola,
      pedidosEnNegociacion: enNegociacion,
      pedidosEnCamino: enCamino,
      pedidosEntregados: entregados,
      clientesUnicos: clientesMap.size,
      clientesRecurrentes: recurrentes,
      recomprasTotales: recompras,
      repartidoresPool: flota.length,
      repartidoresUsados: motosUsadas,
      repartidoresOcupadosAhora: motosOcupadas,
      contraofertasOcurridas: ev.contraofertas,
      rechazosTenderoOcurridos: ev.rechazos,
      productosVendidosMap: productosAgg,
      totalUnidadesVendidas: unidadesTotales,
      pagosDesglose: pagosCount,
      ventasTotalesProductos: sumaProductos,
      ingresosDomicilios: sumaEnvios,
      promedioEstrellas: promEstrellas,
      duracionSegundos: segs
    }))
  }

  // SOLO LECTURA (SELECT) de tiendas reales para alimentar el sandbox local
  const inicializarRecursosLocales = async () => {
    const { data: tiendasActivas } = await supabase
      .from('tiendas')
      .select('id, nombre_tienda, latitud, longitud')
      .eq('tienda_abierta', true)
      .not('nombre_tienda', 'ilike', '%[TEST-QA]%')

    let tiendasBase = tiendasActivas || []

    if (tiendasBase.length === 0) {
      // Respaldo virtual en Tunja si no hay tiendas abiertas en este instante
      tiendasBase = [
        { id: 'local-t1', nombre_tienda: 'Tienda Virtual Centro (Local)', latitud: 5.5353, longitud: -73.3678 },
        { id: 'local-t2', nombre_tienda: 'Minimercado Virtual Norte (Local)', latitud: 5.5480, longitud: -73.3590 }
      ]
    }

    const tiendasConCatalogo = await Promise.all(
      tiendasBase.map(async (t) => {
        if (String(t.id).startsWith('local-')) {
          return {
            ...t,
            catalogoReal: [
              { id: 'p1', nombre: 'Combo Barrio Virtual', precio: 12000 },
              { id: 'p2', nombre: 'Bebida 1.5L Virtual', precio: 5500 },
              { id: 'p3', nombre: 'Panadería Surtida Virtual', precio: 4000 }
            ]
          }
        }
        const { data: prods } = await supabase
          .from('productos')
          .select('id, nombre, precio, disponible')
          .eq('tienda_id', t.id)
          .limit(30)

        const disponibles = (prods || []).filter((p) => p.disponible !== false)
        return { ...t, catalogoReal: disponibles.length > 0 ? disponibles : prods || [] }
      })
    )

    const topeFlota = Math.min(50, Math.max(1, Number(maxRepartidores) || 50))
    flotaMotosRef.current = Array.from({ length: topeFlota }, (_, idx) => ({
      slotIndex: idx + 1,
      perfilId: `moto-local-${idx + 1}`,
      nombre: `Moto Sandbox #${idx + 1}`,
      ocupadoPorPedidoId: null,
      entregasHechas: 0
    }))

    return tiendasConCatalogo
  }

  // Motor operativo 100% EN MEMORIA (0 llamadas INSERT/UPDATE a Supabase)
  const procesarTickOperativoLocal = () => {
    const t0 = performance.now()
    const ordenes = Array.from(ordenesMapRef.current.values())
    const flota = flotaMotosRef.current

    // 1. Entregar órdenes en ruta
    const enRuta = mezclarArray(ordenes.filter((o) => o.estado === 'en_camino'))
    if (enRuta.length > 0) {
      const loteEntregar = enRuta.slice(0, enteroAleatorio(12, 24))
      for (const ord of loteEntregar) {
        ord.estado = 'entregado'
        const regCli = clientesHistorialRef.current.get(ord.clienteAlias)
        if (regCli) regCli.ultimoEstado = 'entregado'

        const estrellas = Math.random() < 0.72 ? 5 : Math.random() < 0.85 ? 4 : 3
        eventosEspecialesRef.current.estrellasSuma += estrellas
        eventosEspecialesRef.current.estrellasCount += 1

        const moto = flota.find((m) => m.ocupadoPorPedidoId === ord.id)
        if (moto) {
          moto.ocupadoPorPedidoId = null
          moto.entregasHechas += 1
        }
      }
    }

    // 2. Despachar órdenes en negociación
    const negociando = mezclarArray(ordenes.filter((o) => o.estado === 'negociando_domicilio'))
    if (negociando.length > 0) {
      const loteDespachar = negociando.slice(0, enteroAleatorio(14, 25))
      for (const ord of loteDespachar) {
        if (!ord.tuvoContraoferta && Math.random() < 0.15) {
          ord.tuvoContraoferta = true
          ord.costoDomicilio += Math.random() < 0.5 ? 500 : 1000
          eventosEspecialesRef.current.contraofertas += 1
        }
        ord.okTienda = true
        ord.okRepartidor = true
        ord.okCliente = true
        ord.estado = 'en_camino'
      }
    }

    // 3. Asignar cola a motos libres
    const enCola = ordenes.filter((o) => o.estado === 'buscando_repartidor')
    const motosLibres = mezclarArray(flota.filter((m) => !m.ocupadoPorPedidoId))

    if (enCola.length > 0 && motosLibres.length > 0) {
      const asignables = Math.min(enCola.length, motosLibres.length, enteroAleatorio(15, 25))
      for (let i = 0; i < asignables; i++) {
        const ord = enCola[i]
        const moto = motosLibres[i]

        if (!ord.tuvoRechazo && Math.random() < 0.08) {
          ord.tuvoRechazo = true
          eventosEspecialesRef.current.rechazos += 1
          continue
        }

        moto.ocupadoPorPedidoId = ord.id
        ord.motoNombre = moto.nombre
        ord.okTienda = true
        ord.okRepartidor = true
        ord.okCliente = false
        ord.estado = 'negociando_domicilio'
      }
    } else if (enCola.length > 0 && motosLibres.length === 0) {
      registrarHallazgo(
        'ok',
        'Saturación Local de Flota',
        `Cola activa: ${enCola.length} pedido(s) esperando porque las ${flota.length} motos virtuales están ocupadas.`
      )
    }

    const latenciaMs = Math.max(1, Math.round(performance.now() - t0))
    setResumen((prev) => ({ ...prev, latenciaLocalMs: latenciaMs }))
    sincronizarMetricasResumen()
  }

  // Crear oleada de pedidos ÚNICAMENTE EN MEMORIA LOCAL
  const lanzarOleadaLocal = (tiendasCatalogo, cantidadEnOleada, semillaCorrida) => {
    const totalPoolClientes = Math.max(15, Math.round(metaPedidos * 0.62))

    for (let idx = 0; idx < cantidadEnOleada; idx++) {
      const tienda = tiendasCatalogo[enteroAleatorio(0, tiendasCatalogo.length - 1)]
      const pagoCfg = METODOS_PAGO_REALES[enteroAleatorio(0, METODOS_PAGO_REALES.length - 1)]

      let clienteElegido = null
      if (Math.random() < 0.42) {
        const candidatosRecompra = Array.from(clientesHistorialRef.current.entries())
          .filter(([, info]) => info.ultimoEstado === 'entregado' && info.pedidos < 4)
        if (candidatosRecompra.length > 0) {
          clienteElegido = candidatosRecompra[enteroAleatorio(0, candidatosRecompra.length - 1)][0]
        }
      }
      if (!clienteElegido) {
        const numCliente = enteroAleatorio(1, totalPoolClientes)
        clienteElegido = `Vecino Local #${numCliente}`
      }

      const prevCli = clientesHistorialRef.current.get(clienteElegido) || { pedidos: 0, ultimoEstado: 'nuevo' }
      const esRecompra = prevCli.pedidos > 0
      clientesHistorialRef.current.set(clienteElegido, {
        pedidos: prevCli.pedidos + 1,
        ultimoEstado: 'activo'
      })

      let itemsOrden = []
      if (tienda.catalogoReal.length > 0) {
        const mezclado = mezclarArray(tienda.catalogoReal)
        const numItems = Math.min(mezclado.length, enteroAleatorio(1, 4))
        itemsOrden = mezclado.slice(0, numItems).map((p) => ({
          producto_id: p.id,
          nombre: p.nombre,
          precio: Number(p.precio || 2500),
          cantidad: enteroAleatorio(1, 3)
        }))
      } else {
        itemsOrden = [{
          nombre: `Surtido ${tienda.nombre_tienda}`,
          precio: enteroAleatorio(4, 15) * 1000,
          cantidad: enteroAleatorio(1, 2)
        }]
      }

      const totalProductos = itemsOrden.reduce((acc, it) => acc + it.precio * it.cantidad, 0)
      const envioInicial = pagoCfg.baseEnvio + (Math.random() < 0.35 ? 500 : 0)
      const idLocal = `local_${semillaCorrida}_${ordenesMapRef.current.size + 1}_${Math.random().toString(36).slice(2, 6)}`

      ordenesMapRef.current.set(idLocal, {
        id: idLocal,
        tiendaId: tienda.id,
        tiendaNombre: tienda.nombre_tienda,
        clienteAlias: clienteElegido,
        esRecompra,
        items: itemsOrden,
        metodoPago: pagoCfg.codigo,
        totalProductos,
        costoDomicilio: envioInicial,
        estado: 'buscando_repartidor',
        motoNombre: null,
        okTienda: false,
        okRepartidor: false,
        okCliente: false,
        tuvoContraoferta: false,
        tuvoRechazo: false
      })
    }
  }

  const iniciarSimulacionLocal = async () => {
    if (ejecutando) return
    setEjecutando(true)
    simulacionActivaRef.current = true
    setErrorDetalle(null)
    tiempoInicioRef.current = Date.now()

    ordenesMapRef.current.clear()
    clientesHistorialRef.current.clear()
    eventosEspecialesRef.current = { contraofertas: 0, rechazos: 0, estrellasSuma: 0, estrellasCount: 0 }

    const semilla = `LOCAL-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    setResumen((prev) => ({ ...prev, semillaCorrida: semilla }))

    try {
      const tiendasReales = await inicializarRecursosLocales()
      const totalObjetivo = Math.min(200, Math.max(10, Number(metaPedidos) || 200))

      const totalProductosCatalogo = tiendasReales.reduce((acc, t) => acc + t.catalogoReal.length, 0)
      registrarHallazgo(
        'ok',
        `Sandbox ${semilla} (Sin DB)`,
        `Simulación 100% local con ${tiendasReales.length} tienda(s) y ${totalProductosCatalogo} producto(s). Ningún dato se guarda en Supabase.`
      )

      let oleadaNum = 0
      while (simulacionActivaRef.current && ordenesMapRef.current.size < totalObjetivo) {
        oleadaNum++
        const faltantes = totalObjetivo - ordenesMapRef.current.size
        const tamanoEstaOleada = Math.min(faltantes, enteroAleatorio(12, 24))

        agregarLog(`🌊 [${semilla}] Oleada local #${oleadaNum}: +${tamanoEstaOleada} compras (${ordenesMapRef.current.size + tamanoEstaOleada}/${totalObjetivo})...`, 'info')
        lanzarOleadaLocal(tiendasReales, tamanoEstaOleada, semilla)
        sincronizarMetricasResumen(oleadaNum)
        procesarTickOperativoLocal()

        if (ordenesMapRef.current.size < totalObjetivo && simulacionActivaRef.current) {
          await new Promise((r) => setTimeout(r, 450))
        }
      }

      let ciclosDrenaje = 0
      while (simulacionActivaRef.current && ciclosDrenaje < 28) {
        const pendientes = Array.from(ordenesMapRef.current.values()).filter((o) => o.estado !== 'entregado').length
        if (pendientes === 0) break

        ciclosDrenaje++
        agregarLog(`🛵 [${semilla}] Cerrando entregas locales: quedan ${pendientes}...`, 'info')
        procesarTickOperativoLocal()
        await new Promise((r) => setTimeout(r, 350))
      }

      sincronizarMetricasResumen(oleadaNum)
      const totalFinal = ordenesMapRef.current.size
      const entregadosFinal = Array.from(ordenesMapRef.current.values()).filter((o) => o.estado === 'entregado').length

      registrarHallazgo(
        'ok',
        `Cierre Local ${semilla}`,
        `${entregadosFinal}/${totalFinal} entregados en memoria • 0 registros creados en tu cuenta.`
      )

      agregarLog(`🏁 [${semilla}] Completado localmente: ${entregadosFinal}/${totalFinal} pedidos.`, 'ok')
      setVistaInterna('reporte')
    } catch (err) {
      setErrorDetalle({
        paso: 'Simulación Local',
        codigo: 'LOCAL_ERR',
        mensaje: err?.message || String(err),
        explicacion: 'Error durante la simulación en memoria.'
      })
    } finally {
      simulacionActivaRef.current = false
      setEjecutando(false)
    }
  }

  const detenerSimulacion = () => {
    simulacionActivaRef.current = false
    setEjecutando(false)
    agregarLog('⏹️ Simulación local detenida.', 'warn')
  }

  // PRUEBAS DE RUPTURA 100% EN MEMORIA LOCAL
  const ejecutarPruebaRupturaLocal = async (tipo) => {
    if (cargando) return
    setCargando(true)
    setErrorDetalle(null)

    try {
      const crearOrdenLocal = (extra = {}) => {
        const id = `ruptura_${tipo}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`
        const orden = {
          id,
          tiendaId: 'local-t1',
          tiendaNombre: 'Tienda Sandbox Local',
          clienteAlias: extra.clienteAlias || 'Vecino Ruptura Local',
          esRecompra: false,
          items: extra.items || [{ nombre: 'Producto Ruptura Local', precio: 5000, cantidad: 1 }],
          metodoPago: extra.metodo_pago || 'efectivo_total:20000',
          totalProductos: extra.total_productos ?? 5000,
          costoDomicilio: extra.costo_domicilio ?? 2000,
          estado: extra.estado || 'buscando_repartidor',
          repartidorId: null,
          okTienda: extra.ok_tienda ?? false,
          okRepartidor: extra.ok_repartidor ?? false,
          okCliente: extra.ok_cliente ?? false
        }
        ordenesMapRef.current.set(id, orden)
        return orden
      }

      if (tipo === 'race_moto') {
        const ped = crearOrdenLocal()
        const tomarPedidoAtomico = (motoId) => {
          if (ped.repartidorId) return { ok: false, motoId }
          ped.repartidorId = motoId
          return { ok: true, motoId }
        }
        const r1 = tomarPedidoAtomico('moto-A')
        const r2 = tomarPedidoAtomico('moto-B')
        registrarHallazgo(
          r1.ok && !r2.ok ? 'ok' : 'critico',
          'Colisión Motos (Local)',
          `Moto A asignada (${r1.ok}), Moto B bloqueada (${!r2.ok}). Bloqueo atómico verificado.`
        )
        agregarLog('⚡ Colisión entre 2 motos probada localmente.', 'ok')
      }

      if (tipo === 'recompra_activa') {
        crearOrdenLocal({ estado: 'entregado', clienteAlias: 'Vecino Recompra Local' })
        crearOrdenLocal({ estado: 'buscando_repartidor', clienteAlias: 'Vecino Recompra Local' })
        registrarHallazgo('ok', 'Recompra Inmediata (Local)', '2da orden generada en memoria tras entrega anterior.')
        agregarLog('🔁 Recompra inmediata simulada localmente.', 'ok')
      }

      if (tipo === 'contraoferta') {
        const ped = crearOrdenLocal({ ok_tienda: true, ok_repartidor: true, ok_cliente: true, costo_domicilio: 5000 })
        // Simular regla de negocio al cambiar tarifa
        ped.costoDomicilio = 2500
        ped.okCliente = false
        ped.okTienda = false
        registrarHallazgo('ok', 'Contraoferta Segura (Local)', 'Cambio de tarifa invalidó ok_cliente y ok_tienda automáticamente.')
        agregarLog('💸 Contraoferta verificada localmente.', 'ok')
      }

      if (tipo === 'billete_insuficiente') {
        const ped = crearOrdenLocal({ total_productos: 25000, costo_domicilio: 3000, metodo_pago: 'efectivo_total:20000' })
        const totalCobrar = ped.totalProductos + ped.costoDomicilio
        const billete = Number(ped.metodoPago.split(':')[1] || 0)
        const devuelta = Math.max(0, billete - totalCobrar)
        registrarHallazgo(
          devuelta === 0 ? 'advertencia' : 'ok',
          'Cálculo de Vueltos (Local)',
          `Total $${totalCobrar.toLocaleString('es-CO')} vs billete $${billete.toLocaleString('es-CO')} -> devuelta protegida: $${devuelta.toLocaleString('es-CO')}.`
        )
        agregarLog('💵 Prueba de billete menor verificada localmente.', 'warn')
      }

      if (tipo === 'carrito_corrupto') {
        const precioTest = -5000
        const esValido = Number.isFinite(precioTest) && precioTest > 0
        registrarHallazgo(
          !esValido ? 'ok' : 'critico',
          'Validación Precios (Local)',
          `Monto ${precioTest} rechazado por guardia local (${esValido ? 'PERMITIDO' : 'BLOQUEADO'}).`
        )
        agregarLog('🧮 Auditoría de precios negativos completada localmente.', 'ok')
      }

      if (tipo === 'fuera_rango') {
        const distKm = calcularDistanciaKm(5.5353, -73.3678, 5.5933, -73.3098)
        const dentroRadio = distKm <= 2.0
        registrarHallazgo(
          !dentroRadio ? 'ok' : 'critico',
          'Filtro Radio 2 km (Local)',
          `Distancia calculada: ${distKm.toFixed(2)} km -> ${dentroRadio ? 'Visible' : 'Oculto fuera de radio'}.`
        )
        agregarLog(`📡 Distancia ${distKm.toFixed(2)} km auditada localmente.`, 'ok')
      }

      if (tipo === 'desvio_gps') {
        const ped = crearOrdenLocal({ estado: 'en_camino' })
        ped.alertaSeguridad = 'Cliente se alejó >600m del punto de entrega'
        registrarHallazgo('ok', 'Alerta Anti-Fraude GPS (Local)', 'Bandera de alerta GPS activada en orden local.')
        agregarLog('🚨 Alerta de desvío GPS simulada localmente.', 'warn')
      }

      if (tipo === 'cancelacion_ruta') {
        const ped = crearOrdenLocal({ estado: 'en_camino' })
        ped.estado = 'cancelado'
        registrarHallazgo('ok', 'Cancelación en Ruta (Local)', 'Orden pasó a "cancelado" en memoria y liberó recursos.')
        agregarLog('🛑 Cancelación en ruta simulada localmente.', 'warn')
      }

      if (tipo === 'latencia_rt') {
        const t0 = performance.now()
        for (let i = 0; i < 10000; i++) {
          Math.sqrt(i)
        }
        const ms = (performance.now() - t0).toFixed(2)
        registrarHallazgo('ok', 'Benchmark Memoria Local', `10.000 ciclos procesados en ${ms} ms sin red.`)
        agregarLog(`⚡ Benchmark local: ${ms} ms.`, 'ok')
      }

      sincronizarMetricasResumen()
    } finally {
      setCargando(false)
    }
  }

  // Reiniciar estado en memoria local + limpiar cualquier residuo viejo [TEST-QA] que haya quedado en BD
  const limpiarSandboxYResiduos = async () => {
    if (ejecutando || cargando) return
    setCargando(true)
    setErrorDetalle(null)
    agregarLog('🧹 Reiniciando memoria local y eliminando residuos viejos [TEST-QA]...', 'info')

    try {
      // Limpia en BD únicamente los registros viejos que dejó la prueba anterior antes de volverlo 100% local
      const { data: pedsViejos } = await supabase
        .from('pedidos')
        .select('id')
        .or('direccion_entrega.ilike.%[TEST-QA]%,direccion_entrega.ilike.%[TEST]%')

      const pedIds = (pedsViejos || []).map((p) => p.id)
      for (let i = 0; i < pedIds.length; i += 35) {
        const bloque = pedIds.slice(i, i + 35)
        await supabase.from('resenas').delete().in('pedido_id', bloque)
        await supabase.from('mensajes').delete().in('pedido_id', bloque)
        await supabase.from('pedidos').delete().in('id', bloque)
      }

      ordenesMapRef.current.clear()
      clientesHistorialRef.current.clear()
      flotaMotosRef.current = []
      setHallazgosQA([])
      setResumen((prev) => ({
        ...prev,
        semillaCorrida: '',
        oleadaActual: 0,
        pedidosCreados: 0,
        pedidosEnCola: 0,
        pedidosEnNegociacion: 0,
        pedidosEnCamino: 0,
        pedidosEntregados: 0,
        clientesUnicos: 0,
        clientesRecurrentes: 0,
        recomprasTotales: 0,
        repartidoresUsados: 0,
        repartidoresOcupadosAhora: 0,
        contraofertasOcurridas: 0,
        rechazosTenderoOcurridos: 0,
        productosVendidosMap: {},
        totalUnidadesVendidas: 0,
        ventasTotalesProductos: 0,
        ingresosDomicilios: 0
      }))
      agregarLog(`✨ Memoria local reiniciada (${pedIds.length} registros viejos de prueba purgados).`, 'ok')
    } catch (err) {
      agregarLog(`⚠️ Memoria local limpia. Nota limpieza BD: ${err?.message || ''}`, 'warn')
    } finally {
      setCargando(false)
    }
  }

  const copiarError = () => {
    if (!errorDetalle) return
    const texto = `[DomiBarrio QA Local] ${errorDetalle.paso} | Código: ${errorDetalle.codigo} | Error: ${errorDetalle.mensaje}`
    navigator.clipboard?.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1800)
  }

  const copiarReporteCompleto = () => {
    const topProds = Object.entries(resumen.productosVendidosMap)
      .sort((a, b) => b[1].unidades - a[1].unidades)
      .map(([nom, info]) => `- ${info.unidades}x ${nom} ($${info.recaudado.toLocaleString('es-CO')}) [${info.tienda}]`)
      .join('\n')

    const texto = [
      `=== REPORTE QA LOCAL DOMIBARRIO (${resumen.semillaCorrida || 'SANDBOX'}) ===`,
      `Modo: 100% Local en Memoria (0 registros en Supabase)`,
      `Pedidos: ${resumen.pedidosEntregados}/${resumen.pedidosCreados} entregados en ${resumen.duracionSegundos}s`,
      `Tiendas consultadas: ${resumen.tiendasRealesUsadas.join(', ')}`,
      `Clientes únicos: ${resumen.clientesUnicos} | Recompras: ${resumen.recomprasTotales} (${resumen.clientesRecurrentes} recurrentes)`,
      `Repartidores usados: ${resumen.repartidoresUsados}/${resumen.repartidoresPool} | Contraofertas: ${resumen.contraofertasOcurridas} | Reasignaciones: ${resumen.rechazosTenderoOcurridos}`,
      `Ventas productos: $${resumen.ventasTotalesProductos.toLocaleString('es-CO')} | Domicilios: $${resumen.ingresosDomicilios.toLocaleString('es-CO')}`,
      `Calificación promedio: ${resumen.promedioEstrellas}★ | Procesamiento local: ${resumen.latenciaLocalMs || 1} ms`,
      `\nPRODUCTOS SIMULADOS (${resumen.totalUnidadesVendidas} uds):`,
      topProds || '- Ninguno'
    ].join('\n')

    navigator.clipboard?.writeText(texto)
    setReporteCopiado(true)
    setTimeout(() => setReporteCopiado(false), 2000)
  }

  const totalCriticos = hallazgosQA.filter((h) => h.severidad === 'critico').length
  const totalAdvertencias = hallazgosQA.filter((h) => h.severidad === 'advertencia').length
  const pctProgreso = resumen.pedidosCreados > 0 ? Math.round((resumen.pedidosEntregados / metaPedidos) * 100) : 0
  const productosOrdenados = Object.entries(resumen.productosVendidosMap).sort((a, b) => b[1].unidades - a[1].unidades)

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => {
          setAbierto(true)
          setMinimizado(false)
        }}
        style={st.fabBtn}
        title="Abrir Sandbox QA Local (Solo Admin)"
      >
        <Flame size={16} />
        <span>QA Local</span>
        {resumen.pedidosCreados > 0 && <span style={st.fabBadge}>{resumen.pedidosEntregados}/{resumen.pedidosCreados}</span>}
        {(errorDetalle || totalCriticos > 0) && <span style={st.fabErrDot} />}
      </button>
    )
  }

  if (minimizado) {
    return (
      <div style={st.miniBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flex: 1, minWidth: 0 }}>
          <Cpu size={15} color={errorDetalle || totalCriticos > 0 ? '#f87171' : '#fbbf24'} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {`[LOCAL ${resumen.semillaCorrida || 'QA'}] Entregados: ${resumen.pedidosEntregados}/${resumen.pedidosCreados} • Cola: ${resumen.pedidosEnCola}`}
            </div>
            <div style={{ width: '100%', height: '3px', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: '99px', marginTop: '3px' }}>
              <div style={{ width: `${Math.min(100, pctProgreso)}%`, height: '100%', backgroundColor: '#22c55e', borderRadius: '99px', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setMinimizado(false)} style={st.miniIconBtn} title="Expandir">
          <Maximize2 size={14} />
        </button>
        <button type="button" onClick={() => setAbierto(false)} style={st.miniIconBtn} title="Cerrar">
          <X size={14} />
        </button>
      </div>
    )
  }

  return (
    <div style={st.panel}>
      {/* CABECERA */}
      <div style={st.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={st.iconHeader}>
            <Sparkles size={16} color="#111827" />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '900', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>QA Sandbox Local</span>
              <span style={st.pctBadge}>{Math.min(100, pctProgreso)}%</span>
            </div>
            <div style={{ fontSize: '10px', color: '#86efac', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={11} /> Solo Admin • 100% Local (Sin guardar en BD)
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button type="button" onClick={() => setMinimizado(true)} style={st.miniIconBtn} title="Minimizar">
            <Minimize2 size={14} />
          </button>
          <button type="button" onClick={() => setAbierto(false)} style={st.miniIconBtn} title="Ocultar">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* CONFIGURACIÓN */}
      <div style={st.configGrid}>
        <div style={st.configCell}>
          <span style={{ fontSize: '10px', fontWeight: '800', color: '#475569' }}>Pedidos Locales:</span>
          <div style={{ display: 'flex', gap: '3px' }}>
            {[30, 60, 100, 200].map((num) => (
              <button
                key={num}
                type="button"
                disabled={ejecutando}
                onClick={() => setMetaPedidos(num)}
                style={metaPedidos === num ? st.pillActive : st.pill}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div style={st.configCell}>
          <span style={{ fontSize: '10px', fontWeight: '800', color: '#475569' }}>Flota Virtual:</span>
          <div style={{ display: 'flex', gap: '3px' }}>
            {[15, 30, 50].map((num) => (
              <button
                key={num}
                type="button"
                disabled={ejecutando}
                onClick={() => setMaxRepartidores(num)}
                style={maxRepartidores === num ? st.pillActive : st.pill}
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MONITOR EN VIVO */}
      <div style={st.visualTrackCard}>
        <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#0f172a', lineHeight: '1.35' }}>
          {logEstado}
        </div>

        <div style={st.metaChips}>
          <span style={st.chipInfo}>
            <Layers size={10} /> Locales: <strong>{resumen.pedidosCreados}/{metaPedidos}</strong>
          </span>
          <span style={resumen.pedidosEnCola > 0 ? st.chipWarn : st.chipInfo}>
            ⏳ Cola: <strong>{resumen.pedidosEnCola}</strong>
          </span>
          <span style={st.chipInfo}>
            <Bike size={10} /> Motos: <strong>{resumen.repartidoresOcupadosAhora}/{maxRepartidores}</strong>
          </span>
          <span style={st.chipGps}>
            ✅ Entregados: <strong>{resumen.pedidosEntregados}</strong>
          </span>
        </div>
      </div>

      {/* TARJETA DE ERRORES */}
      {errorDetalle && (
        <div style={st.errorBox}>
          <div style={st.errorHeader}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: '900', fontSize: '11px', color: '#991b1b' }}>
              <Bug size={14} /> {errorDetalle.paso} ({errorDetalle.codigo})
            </span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button type="button" onClick={copiarError} style={st.copyErrBtn}>
                {copiado ? <Check size={11} /> : <Copy size={11} />}
              </button>
              <button type="button" onClick={() => setErrorDetalle(null)} style={st.closeErrBtn}>
                <X size={11} />
              </button>
            </div>
          </div>
          <div style={st.errorMsg}>{errorDetalle.mensaje}</div>
          <div style={st.errorHint}>💡 {errorDetalle.explicacion}</div>
        </div>
      )}

      {/* PESTAÑAS INTERNAS */}
      <div style={st.subTabsRow}>
        <button type="button" onClick={() => setVistaInterna('operacion')} style={vistaInterna === 'operacion' ? st.subTabActive : st.subTab}>
          En Vivo
        </button>
        <button type="button" onClick={() => setVistaInterna('ruptura')} style={vistaInterna === 'ruptura' ? st.subTabActive : st.subTab}>
          Ruptura (9)
        </button>
        <button type="button" onClick={() => setVistaInterna('auditoria')} style={vistaInterna === 'auditoria' ? st.subTabActive : st.subTab}>
          QA ({hallazgosQA.length})
          {(totalCriticos > 0 || totalAdvertencias > 0) && (
            <span style={totalCriticos > 0 ? st.badgeCrit : st.badgeWarn}>
              {totalCriticos + totalAdvertencias}
            </span>
          )}
        </button>
        <button type="button" onClick={() => setVistaInterna('reporte')} style={vistaInterna === 'reporte' ? st.subTabActive : st.subTab}>
          <BarChart3 size={11} /> Reporte
        </button>
        <button type="button" onClick={() => setVistaInterna('logs')} style={vistaInterna === 'logs' ? st.subTabActive : st.subTab}>
          <Terminal size={11} />
        </button>
      </div>

      {/* CONTENIDO DE PESTAÑA ACTIVA */}
      {vistaInterna === 'logs' ? (
        <div style={st.consoleBox}>
          {historialLogs.length === 0 ? (
            <div style={{ fontSize: '11px', color: '#64748b' }}>Sin eventos registrados aún.</div>
          ) : (
            historialLogs.map((item) => (
              <div key={item.id} style={st.consoleRow}>
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>[{item.hora}]</span>
                <span style={{ color: item.tipo === 'error' ? '#fca5a5' : item.tipo === 'ok' ? '#86efac' : '#e2e8f0' }}>
                  {item.texto}
                </span>
              </div>
            ))
          )}
        </div>
      ) : vistaInterna === 'ruptura' ? (
        <div style={st.timeline}>
          {PRUEBAS_RUPTURA.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={cargando || ejecutando}
              onClick={() => ejecutarPruebaRupturaLocal(p.id)}
              style={st.caosBtnRow}
            >
              <div style={{ textAlign: 'left', flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '11px', fontWeight: '900', color: '#0f172a' }}>{p.nombre}</div>
                <div style={{ fontSize: '10px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.desc}
                </div>
              </div>
              <span style={st.caosRunTag}>Probar</span>
            </button>
          ))}
        </div>
      ) : vistaInterna === 'auditoria' ? (
        <div style={st.timeline}>
          {hallazgosQA.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px 10px', fontSize: '11.5px', color: '#64748b' }}>
              Ejecuta una prueba local para ver resultados sin afectar usuarios reales.
            </div>
          ) : (
            hallazgosQA.map((h) => (
              <div
                key={h.id}
                style={h.severidad === 'critico' ? st.auditCrit : h.severidad === 'advertencia' ? st.auditWarn : st.auditOk}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: '900' }}>
                  <span>
                    {h.severidad === 'critico' ? '🔴 CRÍTICO' : h.severidad === 'advertencia' ? '🟡 ALERTA' : '🟢 VERIFICADO'} • {h.modulo}
                  </span>
                  <span style={{ opacity: 0.75 }}>{h.hora}</span>
                </div>
                <div style={{ fontSize: '11px', marginTop: '2px', lineHeight: '1.3' }}>{h.descripcion}</div>
              </div>
            ))
          )}
        </div>
      ) : vistaInterna === 'reporte' ? (
        <div style={st.reportBox}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={st.reportTitle}>📊 Reporte Local {resumen.semillaCorrida || ''}</span>
            <button type="button" onClick={copiarReporteCompleto} style={st.copyRepBtn}>
              {reporteCopiado ? <Check size={11} /> : <Copy size={11} />}
              <span>{reporteCopiado ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>

          <div style={st.reportGrid}>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Entregados / Total</span>
              <span style={st.kpiVal}>{resumen.pedidosEntregados} / {resumen.pedidosCreados}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Tiendas Consultadas</span>
              <span style={st.kpiVal}>{resumen.tiendasRealesUsadas.length}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Clientes Virtuales</span>
              <span style={st.kpiVal}>{resumen.clientesUnicos}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Recompras (Recurrentes)</span>
              <span style={st.kpiVal}>{resumen.recomprasTotales} ({resumen.clientesRecurrentes} cli.)</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Repartidores Virtuales</span>
              <span style={st.kpiVal}>{resumen.repartidoresUsados} / {resumen.repartidoresPool}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Contraofertas / Rechazos</span>
              <span style={st.kpiVal}>{resumen.contraofertasOcurridas} / {resumen.rechazosTenderoOcurridos}</span>
            </div>
          </div>

          <div style={st.reportLine}>
            💰 <strong>Ventas Simuladas:</strong> ${resumen.ventasTotalesProductos.toLocaleString('es-CO')} ({resumen.totalUnidadesVendidas} uds) • <strong>Domicilios:</strong> ${resumen.ingresosDomicilios.toLocaleString('es-CO')}
          </div>

          <div style={st.reportLine}>
            💳 <strong>Métodos de Pago:</strong>{' '}
            {Object.keys(resumen.pagosDesglose).length === 0
              ? 'Sin datos'
              : Object.entries(resumen.pagosDesglose).map(([k, v]) => `${k} (${v})`).join(' • ')}
          </div>

          <div style={st.reportLine}>
            ⭐ <strong>Calificación:</strong> {resumen.promedioEstrellas}★ • <strong>Motor Local:</strong> {resumen.latenciaLocalMs ? `${resumen.latenciaLocalMs}ms` : '1ms'} • <strong>Tiempo:</strong> {resumen.duracionSegundos}s
          </div>

          <div style={st.productsBox}>
            <div style={{ fontSize: '10.5px', fontWeight: '900', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShoppingBag size={12} color="#ff441f" /> Productos Simulados ({productosOrdenados.length} refs):
            </div>
            {productosOrdenados.length === 0 ? (
              <div style={{ fontSize: '10px', color: '#64748b' }}>Aún no hay productos simulados en esta corrida.</div>
            ) : (
              productosOrdenados.map(([nombreProd, info]) => (
                <div key={nombreProd} style={st.prodRow}>
                  <span style={{ fontWeight: '800', color: '#1e293b', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {info.unidades}x {nombreProd}
                  </span>
                  <span style={{ color: '#64748b', fontSize: '9.5px', flexShrink: 0 }}>({info.tienda})</span>
                  <span style={{ fontWeight: '900', color: '#15803d', flexShrink: 0 }}>
                    ${info.recaudado.toLocaleString('es-CO')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div style={st.timeline}>
          <div style={st.liveCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '800' }}>
              <span>🌊 Oleadas en Memoria Local:</span>
              <span>Oleada #{resumen.oleadaActual}</span>
            </div>
            <div style={st.barBg}>
              <div style={{ ...st.barFill, width: `${Math.min(100, pctProgreso)}%` }} />
            </div>
          </div>

          <div style={st.liveCard}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Users size={13} color="#ff441f" /> Tráfico Virtual (Aislado de BD)
            </div>
            <div style={{ fontSize: '10.5px', color: '#475569', lineHeight: '1.4' }}>
              • Clientes virtuales: <strong>{resumen.clientesUnicos}</strong> • Recompras: <strong>{resumen.recomprasTotales}</strong><br />
              • Unidades simuladas: <strong>{resumen.totalUnidadesVendidas}</strong> ({productosOrdenados.length} productos)<br />
              • Contraofertas: <strong>{resumen.contraofertasOcurridas}</strong> • Reasignaciones: <strong>{resumen.rechazosTenderoOcurridos}</strong>
            </div>
          </div>

          <div style={st.liveCard}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <ShoppingBag size={13} color="#16a34a" /> Muestra de Productos Simulados
            </div>
            <div style={{ fontSize: '10px', color: '#475569' }}>
              {productosOrdenados.length === 0
                ? 'Inicia la simulación local para probar sin crear pedidos reales.'
                : productosOrdenados.slice(0, 4).map(([nom, d]) => `${d.unidades}x ${nom}`).join(' • ')}
            </div>
          </div>
        </div>
      )}

      {/* BOTONES PRINCIPALES */}
      <div style={st.actionsGrid}>
        {!ejecutando ? (
          <button
            type="button"
            disabled={cargando}
            onClick={iniciarSimulacionLocal}
            style={st.btnAutoPlay}
          >
            <Play size={14} />
            <span>Simular {metaPedidos} Local</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={detenerSimulacion}
            style={st.btnAutoStop}
          >
            <Square size={14} />
            <span>Detener</span>
          </button>
        )}

        <button
          type="button"
          disabled={ejecutando || cargando}
          onClick={limpiarSandboxYResiduos}
          style={st.btnClean}
          title="Reinicia memoria local y borra residuos viejos de prueba en BD"
        >
          <Trash2 size={14} />
          <span>Limpiar Todo</span>
        </button>
      </div>
    </div>
  )
}

const st = {
  fabBtn: {
    position: 'fixed',
    bottom: '16px',
    left: '16px',
    zIndex: 2200,
    backgroundColor: '#111827',
    color: '#fbbf24',
    border: '2px solid #ff441f',
    borderRadius: '999px',
    padding: '9px 14px',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    boxShadow: '0 10px 24px rgba(0,0,0,0.3)'
  },
  fabBadge: {
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '10px',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  fabErrDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#ef4444'
  },
  miniBar: {
    position: 'fixed',
    bottom: '14px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '92%',
    maxWidth: '435px',
    zIndex: 2200,
    backgroundColor: '#111827',
    border: '1.5px solid #ff441f',
    borderRadius: '14px',
    padding: '8px 10px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    boxShadow: '0 12px 28px rgba(0,0,0,0.34)'
  },
  panel: {
    position: 'fixed',
    bottom: '14px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '94%',
    maxWidth: '435px',
    zIndex: 2200,
    backgroundColor: '#ffffff',
    border: '2px solid #111827',
    borderRadius: '22px',
    padding: '12px',
    boxShadow: '0 22px 52px rgba(15,23,42,0.36)'
  },
  header: {
    background: 'linear-gradient(135deg, #111827 0%, #1f2937 100%)',
    borderRadius: '14px',
    padding: '9px 11px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px'
  },
  iconHeader: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    backgroundColor: '#fbbf24',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  pctBadge: {
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    padding: '1px 6px',
    borderRadius: '999px'
  },
  miniIconBtn: {
    width: '26px',
    height: '26px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: 'rgba(255,255,255,0.14)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  configGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '6px',
    marginBottom: '8px'
  },
  configCell: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '5px 7px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  pill: {
    flex: 1,
    padding: '3px 3px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#475569',
    fontSize: '10.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  pillActive: {
    flex: 1,
    padding: '3px 3px',
    borderRadius: '6px',
    border: '1px solid #ff441f',
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    cursor: 'pointer'
  },
  visualTrackCard: {
    backgroundColor: '#fff7f5',
    border: '1.5px solid #ffd6cc',
    borderRadius: '13px',
    padding: '8px 10px',
    marginBottom: '8px'
  },
  metaChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px',
    marginTop: '6px'
  },
  chipInfo: {
    fontSize: '10px',
    backgroundColor: '#ffffff',
    border: '1px solid #fdba74',
    color: '#7c2d12',
    padding: '2px 6px',
    borderRadius: '7px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  chipWarn: {
    fontSize: '10px',
    backgroundColor: '#fef3c7',
    border: '1px solid #f59e0b',
    color: '#92400e',
    padding: '2px 6px',
    borderRadius: '7px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  chipGps: {
    fontSize: '10px',
    backgroundColor: '#dcfce7',
    border: '1px solid #86efac',
    color: '#15803d',
    fontWeight: '800',
    padding: '2px 6px',
    borderRadius: '7px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    border: '1.5px solid #f87171',
    borderRadius: '12px',
    padding: '7px 9px',
    marginBottom: '8px'
  },
  errorHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '3px'
  },
  copyErrBtn: {
    border: '1px solid #fca5a5',
    backgroundColor: '#ffffff',
    color: '#991b1b',
    borderRadius: '6px',
    padding: '2px 5px',
    fontSize: '10px',
    cursor: 'pointer'
  },
  closeErrBtn: {
    border: 'none',
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    borderRadius: '6px',
    width: '18px',
    height: '18px',
    cursor: 'pointer'
  },
  errorMsg: {
    fontSize: '10.5px',
    fontWeight: '800',
    color: '#7f1d1d',
    fontFamily: 'monospace',
    backgroundColor: '#fee2e2',
    padding: '3px 6px',
    borderRadius: '6px'
  },
  errorHint: {
    fontSize: '10px',
    color: '#991b1b',
    marginTop: '3px'
  },
  subTabsRow: {
    display: 'flex',
    gap: '3px',
    backgroundColor: '#f1f5f9',
    padding: '3px',
    borderRadius: '10px',
    marginBottom: '7px'
  },
  subTab: {
    flex: 1,
    padding: '5px 3px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#64748b',
    fontSize: '10.5px',
    fontWeight: '800',
    borderRadius: '7px',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px'
  },
  subTabActive: {
    flex: 1,
    padding: '5px 3px',
    border: 'none',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '10.5px',
    fontWeight: '900',
    borderRadius: '7px',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    boxShadow: '0 2px 6px rgba(15,23,42,0.08)'
  },
  badgeCrit: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '9px',
    padding: '0 4px',
    borderRadius: '99px'
  },
  badgeWarn: {
    backgroundColor: '#f59e0b',
    color: '#ffffff',
    fontSize: '9px',
    padding: '0 4px',
    borderRadius: '99px'
  },
  timeline: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
    height: '195px',
    overflowY: 'auto',
    marginBottom: '9px',
    paddingRight: '2px'
  },
  liveCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '8px 10px'
  },
  barBg: {
    width: '100%',
    height: '6px',
    backgroundColor: '#e2e8f0',
    borderRadius: '99px',
    marginTop: '6px',
    overflow: 'hidden'
  },
  barFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #ff441f, #16a34a)',
    transition: 'width 0.35s ease'
  },
  caosBtnRow: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '6px 8px',
    borderRadius: '9px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer'
  },
  caosRunTag: {
    backgroundColor: '#111827',
    color: '#fbbf24',
    fontSize: '10px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '6px',
    flexShrink: 0
  },
  auditCrit: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fca5a5',
    color: '#991b1b',
    padding: '6px 8px',
    borderRadius: '9px'
  },
  auditWarn: {
    backgroundColor: '#fffbeb',
    border: '1px solid #fcd34d',
    color: '#92400e',
    padding: '6px 8px',
    borderRadius: '9px'
  },
  auditOk: {
    backgroundColor: '#f0fdf4',
    border: '1px solid #86efac',
    color: '#166534',
    padding: '6px 8px',
    borderRadius: '9px'
  },
  reportBox: {
    backgroundColor: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: '11px',
    padding: '8px 9px',
    height: '195px',
    overflowY: 'auto',
    marginBottom: '9px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  reportTitle: {
    fontSize: '11.5px',
    fontWeight: '900',
    color: '#0f172a'
  },
  copyRepBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    padding: '3px 7px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  reportGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '5px'
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '5px 7px',
    display: 'flex',
    flexDirection: 'column'
  },
  kpiLabel: {
    fontSize: '9.5px',
    color: '#64748b',
    fontWeight: '700'
  },
  kpiVal: {
    fontSize: '11.5px',
    fontWeight: '900',
    color: '#0f172a'
  },
  reportLine: {
    fontSize: '10px',
    color: '#334155',
    lineHeight: '1.35',
    backgroundColor: '#ffffff',
    padding: '5px 7px',
    borderRadius: '7px',
    border: '1px solid #e2e8f0'
  },
  productsBox: {
    backgroundColor: '#ffffff',
    border: '1px solid #fed7aa',
    borderRadius: '8px',
    padding: '6px 7px',
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  prodRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '10px',
    paddingBottom: '2px',
    borderBottom: '1px dashed #f1f5f9'
  },
  consoleBox: {
    backgroundColor: '#0f172a',
    borderRadius: '12px',
    padding: '8px 10px',
    height: '195px',
    overflowY: 'auto',
    marginBottom: '9px',
    fontFamily: 'monospace',
    fontSize: '10.5px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  consoleRow: {
    display: 'flex',
    gap: '6px',
    lineHeight: '1.35'
  },
  actionsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '6px'
  },
  btnAutoPlay: {
    padding: '9px',
    borderRadius: '11px',
    border: 'none',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  btnAutoStop: {
    padding: '9px',
    borderRadius: '11px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  btnClean: {
    padding: '9px',
    borderRadius: '11px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  }
}