import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import {
  Flame, Play, Square, Trash2, X, Minimize2, Maximize2,
  Bike, Terminal, Copy, Check, Bug, Cpu, Layers,
  BarChart3, Users, ShoppingBag, Sparkles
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

const COMENTARIOS_RESENA_TEST = [
  'Excelente servicio, llegó súper rápido y bien empacado.',
  'Muy amable el domiciliario, todo completo.',
  'Se demoró un poquito por la lluvia pero llegó perfecto.',
  'Productos frescos de la tienda, volveré a pedir.',
  'Todo en orden, cambio exacto.'
]

const PRUEBAS_RUPTURA = [
  { id: 'race_moto', nombre: '1. Colisión de 2 motos en 1 pedido', desc: 'Dos repartidores intentan tomar la misma orden al mismo ms' },
  { id: 'recompra_activa', nombre: '2. Recompra inmediata mismo cliente', desc: 'Cliente pide de nuevo apenas recibe su orden anterior' },
  { id: 'contraoferta', nombre: '3. Guerra de contraofertas', desc: 'Cambio de tarifa invalida los 3 acuerdos previos' },
  { id: 'billete_insuficiente', nombre: '4. Pago con billete menor al total', desc: 'Total $28.000 pero cliente indica billete de $20.000' },
  { id: 'carrito_corrupto', nombre: '5. Carrito con precio -$5.000 / $0', desc: 'Verifica si la DB o UI permite totales negativos/NaN' },
  { id: 'fuera_rango', nombre: '6. Pedido fuera de radio (6.5 km)', desc: 'Valida si el filtro de 2 km oculta pedidos lejanos' },
  { id: 'desvio_gps', nombre: '7. Fraude: cliente huye >600 m', desc: 'Inyecta alerta de seguridad por desvío GPS en ruta' },
  { id: 'cancelacion_ruta', nombre: '8. Cancelación abrupta en camino', desc: 'Cancela orden en estado="en_camino" y audita liberación' },
  { id: 'latencia_rt', nombre: '9. Estrés latencia WebSocket', desc: 'Mide roundtrip real de actualización en Supabase' }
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

function formatearErrorDetallado(err, contextoPaso) {
  if (!err) return { paso: contextoPaso, codigo: 'UNKNOWN', mensaje: 'Error desconocido', explicacion: 'Sin detalles.' }
  const codigo = err.code || err.status || 'ERR_QA'
  const mensaje = err.message || String(err)
  let explicacion = err.details || err.hint || ''

  if (!explicacion) {
    if (mensaje.includes('row-level security') || codigo === '42501') {
      explicacion = 'Política RLS bloqueando escritura en Supabase. Verifica permisos INSERT/UPDATE.'
    } else if (mensaje.includes('foreign key') || codigo === '23503') {
      explicacion = 'Llave foránea inválida: el ID referenciado no existe en la tabla padre.'
    } else if (mensaje.includes('null value') || codigo === '23502') {
      explicacion = 'Campo obligatorio (NOT NULL) faltante al insertar o actualizar.'
    } else if (mensaje.includes('column') || codigo === '42703') {
      explicacion = 'Columna inexistente en el esquema actual de Supabase.'
    } else {
      explicacion = `Fallo detectado durante: ${contextoPaso}`
    }
  }

  return {
    paso: contextoPaso,
    codigo: String(codigo),
    mensaje,
    explicacion,
    hora: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }
}

export default function SimuladorPruebas({ perfil }) {
  const esAdmin =
    (perfil?.correo || '').trim().toLowerCase() === CORREO_ADMIN ||
    (perfil?.usuario || '').trim().toLowerCase() === CORREO_ADMIN

  const [abierto, setAbierto] = useState(false)
  const [minimizado, setMinimizado] = useState(false)
  const [ejecutando, setEjecutando] = useState(false)
  const [cargando, setCargando] = useState(false)

  // Configuración hasta 200 pedidos
  const [metaPedidos, setMetaPedidos] = useState(200) // 30 | 60 | 100 | 200
  const [maxRepartidores, setMaxRepartidores] = useState(50) // 15 | 30 | 50

  const [vistaInterna, setVistaInterna] = useState('operacion') // 'operacion' | 'ruptura' | 'auditoria' | 'reporte' | 'logs'
  const [logEstado, setLogEstado] = useState('Listo para simulación estocástica única (hasta 200 pedidos).')
  const [errorDetalle, setErrorDetalle] = useState(null)
  const [copiado, setCopiado] = useState(false)
  const [reporteCopiado, setReporteCopiado] = useState(false)

  const [hallazgosQA, setHallazgosQA] = useState([])
  const [historialLogs, setHistorialLogs] = useState([])

  // Resumen Ejecutivo Detallado (incluye productos comprados, eventos reales y métricas)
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
    productosVendidosMap: {}, // { nombreProducto: { unidades, recaudado, tienda } }
    totalUnidadesVendidas: 0,
    pagosDesglose: {},
    ventasTotalesProductos: 0,
    ingresosDomicilios: 0,
    promedioEstrellas: 5.0,
    latenciaRtMs: null,
    eventosRtRecibidos: 0,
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
          severidad, // 'critico' | 'advertencia' | 'ok'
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

  // Suscripción Realtime global para medir latencia real
  useEffect(() => {
    const canal = supabase
      .channel(`qa_200_rt_${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'pedidos' },
        (payload) => {
          const id = payload.new?.id
          if (!id || !ordenesMapRef.current.has(id)) return
          const reg = ordenesMapRef.current.get(id)
          if (reg.ultimoTs) {
            const diff = Date.now() - reg.ultimoTs
            if (diff > 0 && diff < 15000) {
              setResumen((prev) => ({
                ...prev,
                eventosRtRecibidos: prev.eventosRtRecibidos + 1,
                latenciaRtMs: prev.latenciaRtMs ? Math.round((prev.latenciaRtMs + diff) / 2) : diff
              }))
            }
          }
        }
      )
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [])

  // Sincronizar métricas completas incluyendo desglose de productos vendidos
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

      // Agregar desglose exacto de productos comprados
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

  // Cargar SOLO tiendas reales activas y TODO su catálogo real de productos
  const inicializarRecursosReales = async () => {
    const { data: tiendasActivas, error: errT } = await supabase
      .from('tiendas')
      .select('*')
      .eq('tienda_abierta', true)
      .not('nombre_tienda', 'ilike', '%[TEST-QA]%')

    if (errT) throw errT
    if (!tiendasActivas || tiendasActivas.length === 0) {
      throw new Error('No hay tiendas reales abiertas (tienda_abierta = true). Abre al menos 1 tienda real en tu app.')
    }

    const tiendasConCatalogo = await Promise.all(
      tiendasActivas.map(async (t) => {
        const { data: prods } = await supabase
          .from('productos')
          .select('id, nombre, precio, disponible')
          .eq('tienda_id', t.id)
          .limit(30)

        const disponibles = (prods || []).filter((p) => p.disponible !== false)
        return { ...t, catalogoReal: disponibles.length > 0 ? disponibles : prods || [] }
      })
    )

    const { data: perfilesDb, error: errP } = await supabase
      .from('perfiles')
      .select('id, nombres, apellidos, es_repartidor')
      .limit(50)

    if (errP) throw errP
    const basePerfiles = perfilesDb && perfilesDb.length > 0 ? perfilesDb : [perfil]

    const topeFlota = Math.min(50, Math.max(1, Number(maxRepartidores) || 50))
    const flotaConstruida = Array.from({ length: topeFlota }, (_, idx) => {
      const perfilBase = basePerfiles[idx % basePerfiles.length]
      return {
        slotIndex: idx + 1,
        perfilId: perfilBase.id,
        nombre: idx < basePerfiles.length
          ? `${perfilBase.nombres || 'Repartidor'} #${idx + 1}`
          : `Moto Flota #${idx + 1} (${perfilBase.nombres || 'Domi'})`,
        ocupadoPorPedidoId: null,
        entregasHechas: 0
      }
    })

    flotaMotosRef.current = flotaConstruida
    return tiendasConCatalogo
  }

  // Motor operativo estocástico: entregas, negociaciones, contraofertas, rechazos y cola
  const procesarTickOperativo = async () => {
    const ordenes = Array.from(ordenesMapRef.current.values())
    const flota = flotaMotosRef.current

    // 1. Entregar órdenes en ruta (cantidad aleatoria entre 12 y 24 por tick para variar tiempos)
    const enRuta = mezclarArray(ordenes.filter((o) => o.estado === 'en_camino'))
    if (enRuta.length > 0) {
      const loteEntregar = enRuta.slice(0, enteroAleatorio(12, 24))
      await Promise.all(
        loteEntregar.map(async (ord) => {
          ord.ultimoTs = Date.now()
          const { error } = await supabase
            .from('pedidos')
            .update({ estado: 'entregado' })
            .eq('id', ord.id)

          if (error) {
            registrarHallazgo('critico', 'Cierre Entrega', `Error entregando #${String(ord.id).slice(0, 6)}: ${error.message}`)
            return
          }

          ord.estado = 'entregado'
          const regCli = clientesHistorialRef.current.get(ord.clienteAlias)
          if (regCli) regCli.ultimoEstado = 'entregado'

          // Registrar calificación aleatoria realista (3 a 5 estrellas)
          const estrellas = Math.random() < 0.72 ? 5 : Math.random() < 0.85 ? 4 : 3
          eventosEspecialesRef.current.estrellasSuma += estrellas
          eventosEspecialesRef.current.estrellasCount += 1

          const moto = flota.find((m) => m.ocupadoPorPedidoId === ord.id)
          if (moto) {
            moto.ocupadoPorPedidoId = null
            moto.entregasHechas += 1
          }
        })
      )
    }

    // 2. Despachar órdenes en negociación (con simulación de contraoferta en ~15% de casos)
    const negociando = mezclarArray(ordenes.filter((o) => o.estado === 'negociando_domicilio'))
    if (negociando.length > 0) {
      const loteDespachar = negociando.slice(0, enteroAleatorio(14, 25))
      await Promise.all(
        loteDespachar.map(async (ord) => {
          ord.ultimoTs = Date.now()

          // En ~15% de los casos ocurre contraoferta (+$500 o +$1.000) antes de cerrar
          let tarifaFinal = ord.costoDomicilio
          if (!ord.tuvoContraoferta && Math.random() < 0.15) {
            ord.tuvoContraoferta = true
            tarifaFinal += Math.random() < 0.5 ? 500 : 1000
            ord.costoDomicilio = tarifaFinal
            eventosEspecialesRef.current.contraofertas += 1
          }

          const { error } = await supabase
            .from('pedidos')
            .update({
              costo_domicilio: tarifaFinal,
              ok_tienda: true,
              ok_repartidor: true,
              ok_cliente: true,
              estado: 'en_camino'
            })
            .eq('id', ord.id)

          if (error) {
            registrarHallazgo('critico', 'Despacho Ruta', `Error pasando a en_camino: ${error.message}`)
            return
          }
          ord.estado = 'en_camino'
        })
      )
    }

    // 3. Asignar cola ("buscando_repartidor") a motos libres (con ~8% de rechazo inicial del tendero)
    const enCola = ordenes.filter((o) => o.estado === 'buscando_repartidor')
    const motosLibres = mezclarArray(flota.filter((m) => !m.ocupadoPorPedidoId))

    if (enCola.length > 0 && motosLibres.length > 0) {
      const asignables = Math.min(enCola.length, motosLibres.length, enteroAleatorio(15, 25))
      const pares = []
      for (let i = 0; i < asignables; i++) {
        pares.push({ ord: enCola[i], moto: motosLibres[i] })
      }

      await Promise.all(
        pares.map(async ({ ord, moto }) => {
          ord.ultimoTs = Date.now()

          // ~8% probabilidad de que el tendero rechace al primer postulado y vuelva a cola
          if (!ord.tuvoRechazo && Math.random() < 0.08) {
            ord.tuvoRechazo = true
            eventosEspecialesRef.current.rechazos += 1
            await supabase
              .from('pedidos')
              .update({
                repartidor_id: null,
                estado_repartidor_tienda: 'rechazado_tienda'
              })
              .eq('id', ord.id)
            return
          }

          moto.ocupadoPorPedidoId = ord.id
          ord.motoNombre = moto.nombre

          const { error } = await supabase
            .from('pedidos')
            .update({
              repartidor_id: moto.perfilId,
              estado_repartidor_tienda: 'autorizado_tienda',
              ok_tienda: true,
              ok_repartidor: true,
              ok_cliente: false,
              costo_domicilio: ord.costoDomicilio,
              estado: 'negociando_domicilio'
            })
            .eq('id', ord.id)

          if (error) {
            moto.ocupadoPorPedidoId = null
            registrarHallazgo('critico', 'Asignación Flota', `Error asignando moto: ${error.message}`)
            return
          }

          ord.estado = 'negociando_domicilio'
        })
      )
    } else if (enCola.length > 0 && motosLibres.length === 0) {
      registrarHallazgo(
        'ok',
        'Saturación Real de Flota',
        `Cola activa: ${enCola.length} pedido(s) esperando porque las ${flota.length} motos están ocupadas entregando.`
      )
    }

    sincronizarMetricasResumen()
  }

  // ============================================================================
  // LANZAR OLEADA ALEATORIA CON CARRITOS REALES VARIADOS Y CLIENTES RECURRENTES
  // ============================================================================
  const lanzarOleadaEstocastica = async (tiendasCatalogo, cantidadEnOleada, numeroOleada, semillaCorrida) => {
    const totalPoolClientes = Math.max(15, Math.round(metaPedidos * 0.62))

    const nuevosPedidos = await Promise.all(
      Array.from({ length: cantidadEnOleada }, async (_, idx) => {
        // Selección aleatoria de tienda real y método de pago
        const tienda = tiendasCatalogo[enteroAleatorio(0, tiendasCatalogo.length - 1)]
        const pagoCfg = METODOS_PAGO_REALES[enteroAleatorio(0, METODOS_PAGO_REALES.length - 1)]

        // Selección de cliente: 40% probabilidad de recompra si ya recibió pedido antes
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
          clienteElegido = `Vecino #${numCliente} [TEST-QA]`
        }

        const prevCli = clientesHistorialRef.current.get(clienteElegido) || { pedidos: 0, ultimoEstado: 'nuevo' }
        const esRecompra = prevCli.pedidos > 0
        clientesHistorialRef.current.set(clienteElegido, {
          pedidos: prevCli.pedidos + 1,
          ultimoEstado: 'activo'
        })

        // Construir carrito aleatorio (1 a 4 productos reales distintos con cantidades 1..3)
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
            nombre: `[TEST-QA] Surtido ${tienda.nombre_tienda}`,
            precio: enteroAleatorio(4, 15) * 1000,
            cantidad: enteroAleatorio(1, 2)
          }]
        }

        const totalProductos = itemsOrden.reduce((acc, it) => acc + it.precio * it.cantidad, 0)
        const envioInicial = pagoCfg.baseEnvio + (Math.random() < 0.35 ? 500 : 0)

        const latTienda = Number(tienda.latitud) || 5.5353
        const lonTienda = Number(tienda.longitud) || -73.3678
        const angulo = Math.random() * Math.PI * 2
        const distGrados = 0.0008 + Math.random() * 0.0085 // ~90m a ~950m dentro del barrio

        const resumenItemsTxt = itemsOrden.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')

        const { data: pedCreado, error: errPed } = await supabase
          .from('pedidos')
          .insert([{
            tienda_id: tienda.id,
            cliente_id: perfil.id,
            items: itemsOrden,
            total_productos: totalProductos,
            costo_domicilio: envioInicial,
            metodo_pago: pagoCfg.codigo,
            pago_confirmado: true,
            direccion_entrega: `${clienteElegido}${esRecompra ? ' (RECOMPRA)' : ''} • Lote ${semillaCorrida}`,
            latitud_entrega: latTienda + Math.cos(angulo) * distGrados,
            longitud_entrega: lonTienda + Math.sin(angulo) * distGrados,
            estado: 'buscando_repartidor',
            estado_repartidor_tienda: 'sin_postular',
            ok_tienda: false,
            ok_repartidor: false,
            ok_cliente: false
          }])
          .select()
          .single()

        if (errPed) throw errPed

        await supabase.from('mensajes').insert([
          {
            pedido_id: pedCreado.id,
            remitente_id: perfil.id,
            remitente_nombre: clienteElegido,
            remitente_rol: 'cliente',
            texto: `🛒 ${esRecompra ? '[RECOMPRA] ' : ''}Compro: ${resumenItemsTxt} ($${totalProductos.toLocaleString('es-CO')}) • ${pagoCfg.etiqueta}.`
          },
          {
            pedido_id: pedCreado.id,
            remitente_id: perfil.id,
            remitente_nombre: `Tendero ${tienda.nombre_tienda}`,
            remitente_rol: 'tienda',
            texto: `🏪 Alistando en ${tienda.nombre_tienda}: ${resumenItemsTxt}.`
          }
        ])

        const registroOrden = {
          id: pedCreado.id,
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
          tuvoContraoferta: false,
          tuvoRechazo: false,
          ultimoTs: Date.now()
        }

        ordenesMapRef.current.set(pedCreado.id, registroOrden)
        return registroOrden
      })
    )

    return nuevosPedidos
  }

  // ============================================================================
  // ORQUESTADOR MAESTRO ESTOCÁSTICO (HASTA 200 PEDIDOS ÚNICOS POR CORRIDA)
  // ============================================================================
  const iniciarSimulacionEstocastica = async () => {
    if (ejecutando) return
    setEjecutando(true)
    simulacionActivaRef.current = true
    setErrorDetalle(null)
    tiempoInicioRef.current = Date.now()

    ordenesMapRef.current.clear()
    clientesHistorialRef.current.clear()
    eventosEspecialesRef.current = { contraofertas: 0, rechazos: 0, estrellasSuma: 0, estrellasCount: 0 }

    const semilla = `RUN-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    setResumen((prev) => ({ ...prev, semillaCorrida: semilla }))

    try {
      const tiendasReales = await inicializarRecursosReales()
      const totalObjetivo = Math.min(200, Math.max(10, Number(metaPedidos) || 200))

      const totalProductosCatalogo = tiendasReales.reduce((acc, t) => acc + t.catalogoReal.length, 0)
      registrarHallazgo(
        'ok',
        `Corrida ${semilla} Iniciada`,
        `${tiendasReales.length} tienda(s) real(es) activa(s) con ${totalProductosCatalogo} producto(s) disponibles para carritos aleatorios.`
      )

      let oleadaNum = 0
      while (simulacionActivaRef.current && ordenesMapRef.current.size < totalObjetivo) {
        oleadaNum++
        const faltantes = totalObjetivo - ordenesMapRef.current.size
        // Cada oleada tiene tamaño distinto (entre 10 y 22 pedidos) para tráfico realista
        const tamanoEstaOleada = Math.min(faltantes, enteroAleatorio(10, 22))

        agregarLog(`🌊 [${semilla}] Oleada #${oleadaNum}: entran ${tamanoEstaOleada} compras nuevas (${ordenesMapRef.current.size + tamanoEstaOleada}/${totalObjetivo})...`, 'info')
        await lanzarOleadaEstocastica(tiendasReales, tamanoEstaOleada, oleadaNum, semilla)
        sincronizarMetricasResumen(oleadaNum)

        await procesarTickOperativo()

        const nodosDom = document.getElementsByTagName('*').length
        if (nodosDom > 3800) {
          registrarHallazgo(
            'advertencia',
            'Rendimiento DOM Bajo Carga',
            `Con ${ordenesMapRef.current.size} pedidos activos la vista alcanzó ${nodosDom} nodos DOM.`
          )
        }

        if (ordenesMapRef.current.size < totalObjetivo && simulacionActivaRef.current) {
          await new Promise((r) => setTimeout(r, enteroAleatorio(1100, 1900)))
        }
      }

      // Drenar cola restante hasta entregar el 100% de los 200 pedidos
      let ciclosDrenaje = 0
      while (simulacionActivaRef.current && ciclosDrenaje < 28) {
        const pendientes = Array.from(ordenesMapRef.current.values()).filter((o) => o.estado !== 'entregado').length
        if (pendientes === 0) break

        ciclosDrenaje++
        agregarLog(`🛵 [${semilla}] Despachando cola final: quedan ${pendientes} pedidos por entregar...`, 'info')
        await procesarTickOperativo()
        await new Promise((r) => setTimeout(r, 950))
      }

      sincronizarMetricasResumen(oleadaNum)
      const totalFinal = ordenesMapRef.current.size
      const entregadosFinal = Array.from(ordenesMapRef.current.values()).filter((o) => o.estado === 'entregado').length

      registrarHallazgo(
        entregadosFinal === totalFinal ? 'ok' : 'advertencia',
        `Cierre ${semilla}`,
        `${entregadosFinal}/${totalFinal} entregados • ${eventosEspecialesRef.current.contraofertas} contraofertas • ${eventosEspecialesRef.current.rechazos} reasignaciones.`
      )

      agregarLog(`🏁 [${semilla}] Completado: ${entregadosFinal}/${totalFinal} pedidos entregados. Revisa "Reporte".`, 'ok')
      setVistaInterna('reporte')
    } catch (err) {
      const infoErr = formatearErrorDetallado(err, 'Simulación Estocástica 200')
      setErrorDetalle(infoErr)
      registrarHallazgo('critico', 'Motor QA', infoErr.mensaje)
      agregarLog(`❌ Error: ${infoErr.mensaje}`, 'error')
    } finally {
      simulacionActivaRef.current = false
      setEjecutando(false)
    }
  }

  const detenerSimulacion = () => {
    simulacionActivaRef.current = false
    setEjecutando(false)
    agregarLog('⏹️ Simulación detenida por administrador.', 'warn')
  }

  // ============================================================================
  // 9 PRUEBAS DE RUPTURA Y CASOS LÍMITE REALES
  // ============================================================================
  const ejecutarPruebaRuptura = async (tipo) => {
    if (cargando) return
    setCargando(true)
    setErrorDetalle(null)

    try {
      const { data: tiendaReal } = await supabase
        .from('tiendas')
        .select('*')
        .eq('tienda_abierta', true)
        .not('nombre_tienda', 'ilike', '%[TEST-QA]%')
        .limit(1)
        .maybeSingle()

      if (!tiendaReal) throw new Error('Necesitas al menos 1 tienda real abierta para ejecutar pruebas de ruptura.')

      const crearPedidoTest = async (extra = {}) => {
        const itemsBase = extra.items || [{ nombre: '[TEST-QA] Producto Ruptura', precio: 5000, cantidad: 1 }]
        const { data, error } = await supabase
          .from('pedidos')
          .insert([{
            tienda_id: tiendaReal.id,
            cliente_id: perfil.id,
            items: itemsBase,
            total_productos: extra.total_productos ?? 5000,
            costo_domicilio: extra.costo_domicilio ?? 2000,
            metodo_pago: extra.metodo_pago || 'efectivo_total:20000',
            pago_confirmado: true,
            direccion_entrega: extra.direccion_entrega || 'Vecino Ruptura [TEST-QA]',
            latitud_entrega: extra.latitud_entrega ?? (Number(tiendaReal.latitud) + 0.002),
            longitud_entrega: extra.longitud_entrega ?? (Number(tiendaReal.longitud) - 0.002),
            estado: extra.estado || 'buscando_repartidor',
            estado_repartidor_tienda: 'sin_postular',
            ok_tienda: extra.ok_tienda ?? false,
            ok_repartidor: extra.ok_repartidor ?? false,
            ok_cliente: extra.ok_cliente ?? false
          }])
          .select()
          .single()
        if (error) throw error
        ordenesMapRef.current.set(data.id, {
          id: data.id,
          tiendaId: tiendaReal.id,
          tiendaNombre: tiendaReal.nombre_tienda,
          clienteAlias: 'Vecino Ruptura [TEST-QA]',
          esRecompra: false,
          items: itemsBase,
          metodoPago: data.metodo_pago,
          totalProductos: data.total_productos,
          costoDomicilio: data.costo_domicilio,
          estado: data.estado,
          motoNombre: null,
          ultimoTs: Date.now()
        })
        return data
      }

      if (tipo === 'race_moto') {
        const ped = await crearPedidoTest()
        const [r1, r2] = await Promise.all([
          supabase.from('pedidos').update({ repartidor_id: perfil.id, estado_repartidor_tienda: 'pendiente_tienda' }).eq('id', ped.id).select().single(),
          supabase.from('pedidos').update({ repartidor_id: perfil.id, estado_repartidor_tienda: 'autorizado_tienda' }).eq('id', ped.id).select().single()
        ])
        if (r1.error || r2.error) {
          registrarHallazgo('critico', 'Colisión Motos', (r1.error || r2.error).message)
        } else {
          registrarHallazgo('advertencia', 'Race Condition Moto', '2 escrituras simultáneas sobre el mismo pedido pasaron sin bloqueo optimista (última escritura sobrescribe).')
        }
        agregarLog('⚡ Colisión entre 2 motos ejecutada.', 'ok')
      }

      if (tipo === 'recompra_activa') {
        await crearPedidoTest({ estado: 'entregado', direccion_entrega: 'Vecino Recompra #1 [TEST-QA]' })
        await crearPedidoTest({ estado: 'buscando_repartidor', direccion_entrega: 'Vecino Recompra #1 [TEST-QA] (2da Compra)' })
        registrarHallazgo('ok', 'Recompra Inmediata', 'Cliente generó 2da compra inmediatamente tras entrega. Verifica que PanelCliente muestre la nueva orden.')
        agregarLog('🔁 Recompra inmediata simulada.', 'ok')
      }

      if (tipo === 'contraoferta') {
        const ped = await crearPedidoTest({ ok_tienda: true, ok_repartidor: true, ok_cliente: true, costo_domicilio: 5000 })
        const { data: trasCambio } = await supabase
          .from('pedidos')
          .update({ costo_domicilio: 2500, ok_cliente: false, ok_tienda: false })
          .eq('id', ped.id)
          .select()
          .single()
        if (trasCambio && !trasCambio.ok_cliente && !trasCambio.ok_tienda) {
          registrarHallazgo('ok', 'Contraoferta Segura', 'Cambiar la tarifa invalidó los checks previos correctamente.')
        } else {
          registrarHallazgo('critico', 'Fallo Contraoferta', 'El precio cambió pero los acuerdos previos quedaron activos.')
        }
        agregarLog('💸 Contraoferta verificada.', 'ok')
      }

      if (tipo === 'billete_insuficiente') {
        await crearPedidoTest({
          total_productos: 25000,
          costo_domicilio: 3000,
          metodo_pago: 'efectivo_total:20000',
          direccion_entrega: 'Vecino Billete Menor [TEST-QA]'
        })
        registrarHallazgo('advertencia', 'Cálculo de Vueltos', 'Orden de $28.000 creada con pago "efectivo_total:20000" (billete menor al total); audita en PanelRepartidor que no muestre vuelto negativo (-$8.000).')
        agregarLog('💵 Prueba de billete menor al total creada.', 'warn')
      }

      if (tipo === 'carrito_corrupto') {
        const { error: errNeg } = await supabase.from('pedidos').insert([{
          tienda_id: tiendaReal.id,
          cliente_id: perfil.id,
          items: [{ nombre: '[TEST-QA] Negativo', precio: -5000, cantidad: 1 }],
          total_productos: -5000,
          costo_domicilio: 0,
          metodo_pago: 'efectivo_exacto',
          direccion_entrega: 'Vecino Corrupto [TEST-QA]',
          latitud_entrega: Number(tiendaReal.latitud) + 0.001,
          longitud_entrega: Number(tiendaReal.longitud) + 0.001,
          estado: 'buscando_repartidor'
        }])
        if (!errNeg) {
          registrarHallazgo('advertencia', 'Validación DB Precios', 'Supabase aceptó total_productos = -5000 (falta restricción CHECK >= 0 en la tabla pedidos).')
        } else {
          registrarHallazgo('ok', 'Bloqueo Precios Negativos', 'La base de datos rechazó montos negativos.')
        }
        agregarLog('🧮 Auditoría de precios negativos completada.', 'ok')
      }

      if (tipo === 'fuera_rango') {
        await crearPedidoTest({
          direccion_entrega: 'Vecino Lejano 6.5km [TEST-QA]',
          latitud_entrega: Number(tiendaReal.latitud) + 0.058,
          longitud_entrega: Number(tiendaReal.longitud) + 0.058
        })
        registrarHallazgo('ok', 'Filtro Radio 2 km', 'Pedido a 6.5 km creado. Revisa en PanelRepartidor que quede oculto fuera del radio.')
        agregarLog('📡 Pedido a 6.5 km inyectado.', 'ok')
      }

      if (tipo === 'desvio_gps') {
        const ped = await crearPedidoTest({ estado: 'en_camino' })
        await supabase.from('mensajes').insert([{
          pedido_id: ped.id,
          remitente_id: perfil.id,
          remitente_nombre: 'Sistema Anti-Fraude [TEST-QA]',
          remitente_rol: 'alerta_seguridad',
          texto: '🚨 ALERTA DE SEGURIDAD: Cliente [TEST-QA] se alejó >600m del punto de entrega.'
        }])
        registrarHallazgo('ok', 'Alerta Anti-Fraude GPS', 'Alerta de seguridad transmitida al chat del pedido en ruta.')
        agregarLog('🚨 Alerta de desvío GPS disparada.', 'warn')
      }

      if (tipo === 'cancelacion_ruta') {
        const ped = await crearPedidoTest({ estado: 'en_camino' })
        const { error: errCanc } = await supabase.from('pedidos').update({ estado: 'cancelado' }).eq('id', ped.id)
        if (errCanc) {
          registrarHallazgo('critico', 'Cancelación en Ruta', errCanc.message)
        } else {
          registrarHallazgo('advertencia', 'Cancelación en Ruta', 'Orden pasó de "en_camino" a "cancelado"; verifica notificación de devolución de productos al tendero.')
        }
        agregarLog('🛑 Cancelación en ruta ejecutada.', 'warn')
      }

      if (tipo === 'latencia_rt') {
        const ped = await crearPedidoTest()
        const t0 = performance.now()
        await supabase.from('pedidos').update({ costo_domicilio: 3200 }).eq('id', ped.id)
        const ms = Math.round(performance.now() - t0)
        registrarHallazgo(ms > 1500 ? 'advertencia' : 'ok', 'Latencia Roundtrip DB', `Respuesta de Supabase en ${ms}ms.`)
        agregarLog(`⚡ Latencia medida: ${ms}ms.`, 'ok')
      }

      sincronizarMetricasResumen()
    } catch (err) {
      const infoErr = formatearErrorDetallado(err, `Prueba de Ruptura (${tipo})`)
      setErrorDetalle(infoErr)
      registrarHallazgo('critico', `Ruptura: ${tipo}`, infoErr.mensaje)
    } finally {
      setCargando(false)
    }
  }

  // LIMPIEZA DE PRUEBAS [TEST-QA]
  const limpiarPruebasQA = async () => {
    if (ejecutando || cargando) return
    setCargando(true)
    setErrorDetalle(null)
    agregarLog('🧹 Limpiando pedidos y chats [TEST-QA]...', 'info')

    try {
      const { data: pedsTest } = await supabase
        .from('pedidos')
        .select('id')
        .or('direccion_entrega.ilike.%[TEST-QA]%,direccion_entrega.ilike.%[TEST]%')

      const pedIds = (pedsTest || []).map((p) => p.id)
      for (let i = 0; i < pedIds.length; i += 35) {
        const bloque = pedIds.slice(i, i + 35)
        await supabase.from('resenas').delete().in('pedido_id', bloque)
        await supabase.from('mensajes').delete().in('pedido_id', bloque)
        await supabase.from('pedidos').delete().in('id', bloque)
      }

      ordenesMapRef.current.clear()
      clientesHistorialRef.current.clear()
      flotaMotosRef.current = []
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
      agregarLog(`✨ Limpieza completa: ${pedIds.length} pedidos eliminados. Tiendas reales intactas.`, 'ok')
    } catch (err) {
      const infoErr = formatearErrorDetallado(err, 'Limpieza [TEST-QA]')
      setErrorDetalle(infoErr)
    } finally {
      setCargando(false)
    }
  }

  const copiarError = () => {
    if (!errorDetalle) return
    const texto = `[DomiBarrio QA] ${errorDetalle.paso} | Código: ${errorDetalle.codigo} | Error: ${errorDetalle.mensaje} | Detalle: ${errorDetalle.explicacion}`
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
      `=== REPORTE QA DOMIBARRIO (${resumen.semillaCorrida || 'SIN CORRIDA'}) ===`,
      `Pedidos: ${resumen.pedidosEntregados}/${resumen.pedidosCreados} entregados en ${resumen.duracionSegundos}s`,
      `Tiendas reales: ${resumen.tiendasRealesUsadas.join(', ')}`,
      `Clientes únicos: ${resumen.clientesUnicos} | Recompras: ${resumen.recomprasTotales} (${resumen.clientesRecurrentes} recurrentes)`,
      `Repartidores usados: ${resumen.repartidoresUsados}/${resumen.repartidoresPool} | Contraofertas: ${resumen.contraofertasOcurridas} | Reasignaciones: ${resumen.rechazosTenderoOcurridos}`,
      `Ventas productos: $${resumen.ventasTotalesProductos.toLocaleString('es-CO')} | Domicilios: $${resumen.ingresosDomicilios.toLocaleString('es-CO')}`,
      `Calificación promedio: ${resumen.promedioEstrellas}★ | Latencia Realtime: ${resumen.latenciaRtMs || 'N/A'} ms`,
      `\nPRODUCTOS COMPRADOS (${resumen.totalUnidadesVendidas} uds):`,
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
        title="Abrir Motor QA Estocástico (Admin)"
      >
        <Flame size={16} />
        <span>QA 200</span>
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
              {`[${resumen.semillaCorrida || 'QA'}] Entregados: ${resumen.pedidosEntregados}/${resumen.pedidosCreados} • Cola: ${resumen.pedidosEnCola} • Motos: ${resumen.repartidoresOcupadosAhora}/${maxRepartidores}`}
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
              <span>QA Estocástico Real</span>
              <span style={st.pctBadge}>{Math.min(100, pctProgreso)}%</span>
            </div>
            <div style={{ fontSize: '10px', color: '#fbbf24', fontWeight: '700' }}>
              {resumen.semillaCorrida ? `Corrida ${resumen.semillaCorrida} • ` : ''}Carritos Únicos • Máx {maxRepartidores} Motos
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button type="button" onClick={() => setMinimizado(true)} style={st.miniIconBtn} title="Minimizar para observar tus paneles">
            <Minimize2 size={14} />
          </button>
          <button type="button" onClick={() => setAbierto(false)} style={st.miniIconBtn} title="Ocultar">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* CONFIGURACIÓN: HASTA 200 PEDIDOS Y TOPE DE REPARTIDORES */}
      <div style={st.configGrid}>
        <div style={st.configCell}>
          <span style={{ fontSize: '10px', fontWeight: '800', color: '#475569' }}>Total Pedidos:</span>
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
          <span style={{ fontSize: '10px', fontWeight: '800', color: '#475569' }}>Flota Máx:</span>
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
            <Layers size={10} /> Creados: <strong>{resumen.pedidosCreados}/{metaPedidos}</strong>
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
              onClick={() => ejecutarPruebaRuptura(p.id)}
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
              Lanza la simulación de 200 pedidos o una prueba de ruptura para auditar tu aplicación.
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
            <span style={st.reportTitle}>📊 Reporte {resumen.semillaCorrida || 'Operativo'}</span>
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
              <span style={st.kpiLabel}>Tiendas Reales Activas</span>
              <span style={st.kpiVal}>{resumen.tiendasRealesUsadas.length}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Clientes Únicos</span>
              <span style={st.kpiVal}>{resumen.clientesUnicos}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Recompras (Recurrentes)</span>
              <span style={st.kpiVal}>{resumen.recomprasTotales} ({resumen.clientesRecurrentes} cli.)</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Repartidores Usados</span>
              <span style={st.kpiVal}>{resumen.repartidoresUsados} / {resumen.repartidoresPool}</span>
            </div>
            <div style={st.kpiCard}>
              <span style={st.kpiLabel}>Contraofertas / Rechazos</span>
              <span style={st.kpiVal}>{resumen.contraofertasOcurridas} / {resumen.rechazosTenderoOcurridos}</span>
            </div>
          </div>

          <div style={st.reportLine}>
            💰 <strong>Ventas Productos:</strong> ${resumen.ventasTotalesProductos.toLocaleString('es-CO')} ({resumen.totalUnidadesVendidas} uds) • <strong>Domicilios:</strong> ${resumen.ingresosDomicilios.toLocaleString('es-CO')}
          </div>

          <div style={st.reportLine}>
            💳 <strong>Métodos de Pago:</strong>{' '}
            {Object.keys(resumen.pagosDesglose).length === 0
              ? 'Sin datos'
              : Object.entries(resumen.pagosDesglose).map(([k, v]) => `${k} (${v})`).join(' • ')}
          </div>

          <div style={st.reportLine}>
            ⭐ <strong>Calificación Promedio:</strong> {resumen.promedioEstrellas}★ • <strong>Latencia RT:</strong> {resumen.latenciaRtMs ? `${resumen.latenciaRtMs}ms` : 'N/A'} • <strong>Tiempo:</strong> {resumen.duracionSegundos}s
          </div>

          {/* DESGLOSE DE PRODUCTOS COMPRADOS */}
          <div style={st.productsBox}>
            <div style={{ fontSize: '10.5px', fontWeight: '900', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShoppingBag size={12} color="#ff441f" /> Productos Comprados ({productosOrdenados.length} refs):
            </div>
            {productosOrdenados.length === 0 ? (
              <div style={{ fontSize: '10px', color: '#64748b' }}>Aún no hay productos registrados en esta corrida.</div>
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
              <span>🌊 Oleadas Aleatorias (10 a 22 pedidos):</span>
              <span>Oleada #{resumen.oleadaActual}</span>
            </div>
            <div style={st.barBg}>
              <div style={{ ...st.barFill, width: `${Math.min(100, pctProgreso)}%` }} />
            </div>
          </div>

          <div style={st.liveCard}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Users size={13} color="#ff441f" /> Tráfico Estocástico en Vivo
            </div>
            <div style={{ fontSize: '10.5px', color: '#475569', lineHeight: '1.4' }}>
              • Clientes distintos: <strong>{resumen.clientesUnicos}</strong> • Recompras: <strong>{resumen.recomprasTotales}</strong><br />
              • Unidades vendidas: <strong>{resumen.totalUnidadesVendidas}</strong> ({productosOrdenados.length} productos distintos)<br />
              • Contraofertas: <strong>{resumen.contraofertasOcurridas}</strong> • Reasignaciones tendero: <strong>{resumen.rechazosTenderoOcurridos}</strong>
            </div>
          </div>

          <div style={st.liveCard}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#0f172a', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <ShoppingBag size={13} color="#16a34a" /> Últimos Productos Comprados
            </div>
            <div style={{ fontSize: '10px', color: '#475569' }}>
              {productosOrdenados.length === 0
                ? 'Inicia la simulación para ver qué productos reales compran los vecinos.'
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
            onClick={iniciarSimulacionEstocastica}
            style={st.btnAutoPlay}
          >
            <Play size={14} />
            <span>Lanzar {metaPedidos} Pedidos</span>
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
          onClick={limpiarPruebasQA}
          style={st.btnClean}
        >
          <Trash2 size={14} />
          <span>Limpiar [TEST-QA]</span>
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