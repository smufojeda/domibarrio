// src/components/PanelFundador.jsx
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import {
  Crown, X, Check, Ban, RefreshCw, Bike, Store, Search,
  Sliders, Users, DollarSign, BarChart3, ShieldCheck,
  Sparkles, Wallet, RotateCcw, FlaskConical, CheckCircle2,
  Gift, ArrowLeft, PlusCircle, Award, Info, ExternalLink, Image as ImageIcon,
  Globe
} from 'lucide-react'
import {
  PAISES_LATAM,
  obtenerConfigMoneda,
  formatearMoneda,
  detectarPaisPorDispositivo
} from '../utils/monedasLatam'

const EMAIL_FUNDADOR = 'marlon.ojeda@gmail.com'

export function esCorreoFundador(email) {
  return String(email || '').trim().toLowerCase() === EMAIL_FUNDADOR
}

export function BotonCentroFundador({ userEmail, pendientesCount = 0, onAbrir }) {
  if (!esCorreoFundador(userEmail)) return null

  return (
    <button type="button" onClick={onAbrir} style={stBtn.fundador}>
      <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
        <Crown size={15} color="#111827" strokeWidth={2.5} />
        <span>Centro Fundador</span>
      </span>
      {pendientesCount > 0 ? (
        <span style={stBtn.badge}>{pendientesCount}</span>
      ) : (
        <span style={stBtn.proTag}>ADMIN</span>
      )}
    </button>
  )
}

const stBtn = {
  fundador: {
    width: '100%',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    color: '#111827',
    border: 'none',
    padding: '9px 11px',
    borderRadius: '11px',
    fontSize: '12.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '6px',
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)'
  },
  badge: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  proTag: {
    backgroundColor: 'rgba(17, 24, 39, 0.14)',
    color: '#111827',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 6px',
    borderRadius: '6px'
  }
}

export default function PanelFundador({ abierto, onCerrar, userEmail }) {
  const [emailVerificado, setEmailVerificado] = useState('')
  const [tabActiva, setTabActiva] = useState('control')
  const [cargando, setCargando] = useState(false)
  const [guardandoConfig, setGuardandoConfig] = useState(false)
  const [toast, setToast] = useState('')

  // País/Moneda seleccionado en el Centro de Mando
  const [paisEditor, setPaisEditor] = useState(() => {
    const det = detectarPaisPorDispositivo()
    return PAISES_LATAM[det] ? det : 'CO'
  })

  const cfgMoneda = obtenerConfigMoneda(paisEditor)
  const pasoMoneda = cfgMoneda.step || (cfgMoneda.decimales > 0 ? 0.01 : 1)
  const fmt = (valor, iso = cfgMoneda.paisCodigo) => formatearMoneda(valor, iso)
  const nombreBilletera1 = String(cfgMoneda.billetera1?.label || 'Billetera 1').replace(/^[^\p{L}\p{N}]+/u, '').trim()
  const nombreBilletera2 = String(cfgMoneda.billetera2?.label || 'Billetera 2').replace(/^[^\p{L}\p{N}]+/u, '').trim()

  // Configuración global (tabla: configuracion_app)
  const [modoSistema, setModoSistema] = useState('gratis_ilimitado')
  const [nequiRecargas, setNequiRecargas] = useState('')
  const [titularRecargas, setTitularRecargas] = useState('')
  const [recaudosPorPais, setRecaudosPorPais] = useState({})

  // Planes y paquetes (tabla: planes_config)
  const [planesConfig, setPlanesConfig] = useState([])

  // Listas de datos
  const [perfiles, setPerfiles] = useState([])
  const [pedidos, setPedidos] = useState([])
  const [busquedaLab, setBusquedaLab] = useState('')
  const [solicitudes, setSolicitudes] = useState([])
  const [filtroSolicitudes, setFiltroSolicitudes] = useState('pendiente')
  const [comprobanteModalUrl, setComprobanteModalUrl] = useState(null)

  // Flujo paso a paso "Dar Plan"
  const [modalDarPlanAbierto, setModalDarPlanAbierto] = useState(false)
  const [pasoDarPlan, setPasoDarPlan] = useState(1)
  const [rolDarPlan, setRolDarPlan] = useState('tienda')
  const [planElegidoDar, setPlanElegidoDar] = useState(null)
  const [busquedaDarPlan, setBusquedaDarPlan] = useState('')
  const [asignandoPlan, setAsignandoPlan] = useState(false)

  // Filtros en Cuentas y Planes
  const [filtroMetricas, setFiltroMetricas] = useState('todos')
  const [filtroPlanCodigo, setFiltroPlanCodigo] = useState('todos')
  const [busquedaMetricas, setBusquedaMetricas] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setEmailVerificado((session?.user?.email || userEmail || '').trim().toLowerCase())
    })
  }, [userEmail, abierto])

  const autorizado = esCorreoFundador(emailVerificado) && esCorreoFundador(userEmail)

  const mostrarAviso = (texto) => {
    setToast(texto)
    setTimeout(() => setToast(''), 3600)
  }

  const notificarCambioPerfil = (usuarioId) => {
    window.dispatchEvent(
      new CustomEvent('domibarrio:perfil-actualizado', { detail: { id: usuarioId } })
    )
  }

  const obtenerPrecioPlanEnPais = (plan, iso = paisEditor) => {
    const mapa = plan?.precios_pais && typeof plan.precios_pais === 'object' ? plan.precios_pais : {}
    if (mapa[iso] && mapa[iso].precio_actual !== undefined) {
      return Number(mapa[iso].precio_actual)
    }
    return Number(plan?.precio_actual ?? plan?.precio ?? 0)
  }

  const obtenerPrecioAnteriorPlanEnPais = (plan, iso = paisEditor) => {
    const mapa = plan?.precios_pais && typeof plan.precios_pais === 'object' ? plan.precios_pais : {}
    if (mapa[iso] && mapa[iso].precio_anterior !== undefined) {
      return Number(mapa[iso].precio_anterior)
    }
    if (iso === 'CO') {
      return Number(plan?.precio_anterior ?? 0)
    }
    return 0
  }

  const cargarTodo = useCallback(async () => {
    if (!autorizado) return
    setCargando(true)
    try {
      const [
        { data: cfg },
        { data: pls },
        { data: listaPerfiles },
        { data: listaSols },
        { data: listaPedidos }
      ] = await Promise.all([
        supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
        supabase.from('planes_config').select('*').order('orden', { ascending: true }),
        supabase.from('perfiles').select('*').order('creado_en', { ascending: false }).limit(500),
        supabase.from('solicitudes_planes').select('*').order('creado_en', { ascending: false }).limit(100),
        supabase.from('pedidos').select('*').order('creado_en', { ascending: false }).limit(2000)
      ])

      let pedidosData = listaPedidos
      if (!pedidosData) {
        const { data: fallbackPed } = await supabase.from('pedidos').select('*').limit(2000)
        pedidosData = fallbackPed || []
      }

      if (cfg) {
        setModoSistema(cfg.modo_sistema || 'gratis_ilimitado')
        const mapaRecaudos = cfg.recaudos_pais && typeof cfg.recaudos_pais === 'object' ? cfg.recaudos_pais : {}
        setRecaudosPorPais(mapaRecaudos)
        const recPaisActual = mapaRecaudos[paisEditor]
        setNequiRecargas(recPaisActual?.cuenta ?? (paisEditor === 'CO' ? cfg.nequi_recargas || '' : ''))
        setTitularRecargas(recPaisActual?.titular ?? (paisEditor === 'CO' ? cfg.titular_recargas || '' : ''))
      }
      setPlanesConfig(pls || [])
      setPerfiles(listaPerfiles || [])
      setSolicitudes(listaSols || [])
      setPedidos(pedidosData || [])
    } finally {
      setCargando(false)
    }
  }, [autorizado, paisEditor])

  useEffect(() => {
    if (abierto && autorizado) {
      cargarTodo()
    }
  }, [abierto, autorizado, cargarTodo])

  const cambiarPaisEditor = (nuevoIso) => {
    setPaisEditor(nuevoIso)
    const rec = recaudosPorPais[nuevoIso]
    if (rec) {
      setNequiRecargas(rec.cuenta || '')
      setTitularRecargas(rec.titular || '')
    } else if (nuevoIso !== 'CO') {
      setNequiRecargas('')
      setTitularRecargas('')
    }
  }

  if (!abierto || !autorizado) return null

  const cambiarModoGlobal = async (nuevoModo) => {
    setModoSistema(nuevoModo)
    const { error } = await supabase.from('configuracion_app').upsert([
      {
        id: 1,
        modo_sistema: nuevoModo,
        nequi_recargas: paisEditor === 'CO' ? nequiRecargas.trim() : (recaudosPorPais.CO?.cuenta || nequiRecargas.trim()),
        titular_recargas: paisEditor === 'CO' ? titularRecargas.trim() : (recaudosPorPais.CO?.titular || titularRecargas.trim())
      }
    ])
    if (error) {
      alert('Error cambiando modo: ' + error.message)
    } else {
      mostrarAviso(
        nuevoModo === 'cobro_oficial'
          ? '🚀 Cobro Oficial ACTIVADO en toda la plataforma'
          : '🟢 Modo Gratis Ilimitado ACTIVADO'
      )
    }
  }

  const guardarRecaudo = async (e) => {
    e.preventDefault()
    setGuardandoConfig(true)
    try {
      const nuevoMapaRecaudos = {
        ...recaudosPorPais,
        [paisEditor]: {
          cuenta: nequiRecargas.trim(),
          titular: titularRecargas.trim(),
          moneda: cfgMoneda.moneda
        }
      }

      const payload = {
        id: 1,
        modo_sistema: modoSistema,
        recaudos_pais: nuevoMapaRecaudos
      }

      if (paisEditor === 'CO') {
        payload.nequi_recargas = nequiRecargas.trim()
        payload.titular_recargas = titularRecargas.trim()
      }

      const { error } = await supabase.from('configuracion_app').upsert([payload])
      if (error) {
        const { error: errFallback } = await supabase.from('configuracion_app').upsert([
          {
            id: 1,
            modo_sistema: modoSistema,
            nequi_recargas: nequiRecargas.trim(),
            titular_recargas: titularRecargas.trim()
          }
        ])
        if (errFallback) throw errFallback
      } else {
        setRecaudosPorPais(nuevoMapaRecaudos)
      }

      mostrarAviso(`✅ Cuenta de recaudo (${cfgMoneda.bandera} ${cfgMoneda.moneda}) guardada`)
    } catch (err) {
      alert('Error guardando recaudo: ' + err.message)
    } finally {
      setGuardandoConfig(false)
    }
  }

  const actualizarCampoPlan = (codigo, campo, valor) => {
    setPlanesConfig((prev) =>
      prev.map((p) => {
        if (p.codigo !== codigo) return p

        if (campo === 'precio_actual' || campo === 'precio_anterior') {
          const mapaPrev = p.precios_pais && typeof p.precios_pais === 'object' ? p.precios_pais : {}
          const actualPais = mapaPrev[paisEditor] || {
            precio_actual: obtenerPrecioPlanEnPais(p, paisEditor),
            precio_anterior: obtenerPrecioAnteriorPlanEnPais(p, paisEditor),
            moneda: cfgMoneda.moneda
          }

          const nuevoMapaPais = {
            ...mapaPrev,
            [paisEditor]: {
              ...actualPais,
              [campo]: valor,
              moneda: cfgMoneda.moneda
            }
          }

          return {
            ...p,
            precios_pais: nuevoMapaPais,
            ...(paisEditor === 'CO' ? { [campo]: valor } : {})
          }
        }

        return { ...p, [campo]: valor }
      })
    )
  }

  const guardarPreciosPlanes = async (e) => {
    e.preventDefault()
    setGuardandoConfig(true)
    try {
      for (const p of planesConfig) {
        const precioEnPais = Number(obtenerPrecioPlanEnPais(p, paisEditor) || 0)
        const precioAntEnPais = Number(obtenerPrecioAnteriorPlanEnPais(p, paisEditor) || 0)

        const mapaActualizado = {
          ...(p.precios_pais && typeof p.precios_pais === 'object' ? p.precios_pais : {}),
          [paisEditor]: {
            precio_actual: precioEnPais,
            precio_anterior: precioAntEnPais,
            moneda: cfgMoneda.moneda
          }
        }

        const updatePayload = {
          nombre: p.nombre,
          limite_cantidad: Number(p.limite_cantidad) || 0,
          activo: Boolean(p.activo),
          precios_pais: mapaActualizado
        }

        if (paisEditor === 'CO') {
          updatePayload.precio_actual = precioEnPais
          updatePayload.precio = precioEnPais
          updatePayload.precio_anterior = precioAntEnPais
        }

        const { error } = await supabase
          .from('planes_config')
          .update(updatePayload)
          .eq('codigo', p.codigo)

        if (error) {
          const { error: errFallback } = await supabase
            .from('planes_config')
            .update({
              nombre: p.nombre,
              precio_actual: precioEnPais,
              precio: precioEnPais,
              precio_anterior: precioAntEnPais,
              limite_cantidad: Number(p.limite_cantidad) || 0,
              activo: Boolean(p.activo)
            })
            .eq('codigo', p.codigo)
          if (errFallback) throw errFallback
        }
      }
      mostrarAviso(`✅ Tarifas (${cfgMoneda.bandera} ${cfgMoneda.moneda}) y cupos actualizados en vivo`)
      cargarTodo()
    } catch (err) {
      alert('Error actualizando planes: ' + err.message)
    } finally {
      setGuardandoConfig(false)
    }
  }

  const alternarModoPruebaCuenta = async (usuario) => {
    const nuevoValor = !usuario.modo_prueba_activo
    const { error } = await supabase
      .from('perfiles')
      .update({ modo_prueba_activo: nuevoValor })
      .eq('id', usuario.id)

    if (error) {
      alert('Error actualizando modo prueba: ' + error.message)
      return
    }
    setPerfiles((prev) =>
      prev.map((p) => (p.id === usuario.id ? { ...p, modo_prueba_activo: nuevoValor } : p))
    )
    notificarCambioPerfil(usuario.id)
    mostrarAviso(
      nuevoValor
        ? `🧪 Modo Prueba activado en ${usuario.nombres}`
        : `✅ Modo Prueba desactivado en ${usuario.nombres}`
    )
  }

  const resetearDatosPrueba = async () => {
    if (!window.confirm('¿Reiniciar a 0 pedidos del mes, Plan Semilla y 10 tokens en todas las cuentas con Modo Prueba activo?')) return
    const enPrueba = perfiles.filter((p) => p.modo_prueba_activo)
    if (enPrueba.length === 0) {
      return mostrarAviso('No hay cuentas con Modo Prueba activo en este momento.')
    }
    for (const u of enPrueba) {
      await supabase
        .from('perfiles')
        .update({
          pedidos_mes_actual: 0,
          bono_pedidos_tienda: 0,
          tokens_repartidor: 10,
          plan_tienda: 'semilla'
        })
        .eq('id', u.id)
      notificarCambioPerfil(u.id)
    }
    mostrarAviso(`🧹 ${enPrueba.length} cuenta(s) en prueba reiniciadas`)
    cargarTodo()
  }

  // ============================================================================
  // DAR PLAN / REGALAR PEDIDOS O TOKENS DIRECTAMENTE A UN USUARIO
  // ============================================================================
  const abrirFlujoDarPlan = () => {
    setPasoDarPlan(1)
    setRolDarPlan('tienda')
    setPlanElegidoDar(null)
    setBusquedaDarPlan('')
    setModalDarPlanAbierto(true)
  }

  const asignarPlanAUsuario = async (usuario) => {
    if (!planElegidoDar) return
    setAsignandoPlan(true)
    try {
      if (rolDarPlan === 'tienda') {
        const { error } = await supabase
          .from('perfiles')
          .update({
            es_tendero: true,
            plan_tienda: planElegidoDar.codigo,
            pedidos_mes_actual: 0
          })
          .eq('id', usuario.id)
        if (error) throw error
        mostrarAviso(`🏪 Plan "${planElegidoDar.nombre}" activado en ${usuario.nombre_tienda || usuario.nombres}`)
      } else {
        const actuales = Number(usuario.tokens_repartidor ?? 0)
        const sumar = Number(planElegidoDar.limite_cantidad || 0)
        const { error } = await supabase
          .from('perfiles')
          .update({
            es_repartidor: true,
            plan_repartidor: planElegidoDar.codigo,
            tokens_repartidor: actuales + sumar
          })
          .eq('id', usuario.id)
        if (error) throw error
        mostrarAviso(`🛵 +${sumar} tokens entregados a ${usuario.nombres} (Nuevo saldo: ${actuales + sumar})`)
      }

      notificarCambioPerfil(usuario.id)
      setModalDarPlanAbierto(false)
      cargarTodo()
    } catch (err) {
      alert('Error asignando plan: ' + err.message)
    } finally {
      setAsignandoPlan(false)
    }
  }

  const darPedidosExtraTienda = async (usuario, cantidad) => {
    const actuales = Number(usuario.bono_pedidos_tienda ?? 0)
    const nuevoBono = actuales + cantidad
    const { error } = await supabase
      .from('perfiles')
      .update({
        es_tendero: true,
        bono_pedidos_tienda: nuevoBono
      })
      .eq('id', usuario.id)

    if (error) {
      alert('Error sumando pedidos extra: ' + error.message)
      return
    }
    setPerfiles((prev) =>
      prev.map((p) =>
        p.id === usuario.id ? { ...p, es_tendero: true, bono_pedidos_tienda: nuevoBono } : p
      )
    )
    notificarCambioPerfil(usuario.id)
    mostrarAviso(`🏪 +${cantidad} pedidos regalados a ${usuario.nombre_tienda || usuario.nombres}`)
  }

  const darTokensRapido = async (usuario, cantidad) => {
    const actuales = Number(usuario.tokens_repartidor ?? 0)
    const nuevoSaldo = actuales + cantidad
    const { error } = await supabase
      .from('perfiles')
      .update({
        es_repartidor: true,
        tokens_repartidor: nuevoSaldo
      })
      .eq('id', usuario.id)

    if (error) {
      alert('Error sumando tokens: ' + error.message)
      return
    }
    setPerfiles((prev) =>
      prev.map((p) =>
        p.id === usuario.id ? { ...p, es_repartidor: true, tokens_repartidor: nuevoSaldo } : p
      )
    )
    notificarCambioPerfil(usuario.id)
    mostrarAviso(`🎁 +${cantidad} tokens sumados a ${usuario.nombres} (Saldo: ${nuevoSaldo})`)
  }

  const gestionarSolicitud = async (sol, nuevoEstado) => {
    try {
      const { error } = await supabase
        .from('solicitudes_planes')
        .update({ estado: nuevoEstado })
        .eq('id', sol.id)
      if (error) throw error

      const rolSol = sol.rol || sol.rol_solicitado

      if (nuevoEstado === 'aprobado' && sol.usuario_id) {
        if (rolSol === 'repartidor') {
          const { data: perf } = await supabase
            .from('perfiles')
            .select('tokens_repartidor')
            .eq('id', sol.usuario_id)
            .maybeSingle()

          const planDb = planesConfig.find((p) => p.codigo === sol.plan_codigo)
          const actuales = Number(perf?.tokens_repartidor ?? 0)
          const sumar = Number(planDb?.limite_cantidad || sol.tokens_solicitados || 20)

          await supabase
            .from('perfiles')
            .update({
              es_repartidor: true,
              plan_repartidor: sol.plan_codigo || 'impulso',
              tokens_repartidor: actuales + sumar
            })
            .eq('id', sol.usuario_id)
        } else {
          await supabase
            .from('perfiles')
            .update({
              es_tendero: true,
              plan_tienda: sol.plan_codigo || 'vecino_pro',
              pedidos_mes_actual: 0
            })
            .eq('id', sol.usuario_id)
        }
        notificarCambioPerfil(sol.usuario_id)
      }

      mostrarAviso(
        nuevoEstado === 'aprobado'
          ? '✅ Solicitud aprobada y beneficios acreditados'
          : '❌ Solicitud rechazada'
      )
      cargarTodo()
    } catch (err) {
      alert('Error procesando solicitud: ' + err.message)
    }
  }

  const pendientesCount = solicitudes.filter((s) => s.estado === 'pendiente').length
  const planesTienda = planesConfig.filter((p) => p.rol === 'tienda')
  const planesRepartidor = planesConfig.filter((p) => p.rol === 'repartidor')

  const filtrarListaUsuarios = (texto) => {
    const q = texto.trim().toLowerCase()
    if (!q) return []
    return perfiles.filter((p) =>
      (p.nombres || '').toLowerCase().includes(q) ||
      (p.apellidos || '').toLowerCase().includes(q) ||
      (p.correo || '').toLowerCase().includes(q) ||
      (p.nombre_tienda || '').toLowerCase().includes(q) ||
      (p.cedula || '').toLowerCase().includes(q)
    )
  }

  const cuentasEnPruebaActivas = perfiles.filter((p) => Boolean(p.modo_prueba_activo))
  const resultadosBusquedaLab = filtrarListaUsuarios(busquedaLab).slice(0, 8)
  const listaLabMostrar = busquedaLab.trim() ? resultadosBusquedaLab : cuentasEnPruebaActivas

  const perfilesDarFiltrados = busquedaDarPlan.trim()
    ? filtrarListaUsuarios(busquedaDarPlan).slice(0, 8)
    : perfiles.slice(0, 5)

  const obtenerInfoPlanTienda = (codigo) => {
    const cod = codigo || 'semilla'
    const encontrado = planesTienda.find((p) => p.codigo === cod)
    if (encontrado) return encontrado
    const fallbackNombres = {
      semilla: { nombre: 'Plan Semilla', limite_cantidad: 20 },
      vecino_pro: { nombre: 'Vecino Pro', limite_cantidad: 70 },
      barrio: { nombre: 'Vecino Pro', limite_cantidad: 70 },
      lider_barrio: { nombre: 'Líder de Barrio', limite_cantidad: 999999 },
      super_pro: { nombre: 'Líder de Barrio', limite_cantidad: 999999 }
    }
    return fallbackNombres[cod] || { nombre: cod, limite_cantidad: 20 }
  }

  const obtenerInfoPlanRepartidor = (codigo) => {
    const cod = codigo || 'arranque'
    const encontrado = planesRepartidor.find((p) => p.codigo === cod)
    if (encontrado) return encontrado
    const fallbackNombres = {
      arranque: { nombre: 'Plan Arranque', limite_cantidad: 10 },
      impulso: { nombre: 'Plan Impulso', limite_cantidad: 25 },
      turbo: { nombre: 'Plan Turbo', limite_cantidad: 60 }
    }
    return fallbackNombres[cod] || { nombre: cod, limite_cantidad: 10 }
  }

  // ============================================================================
  // ESTADÍSTICAS DE FLUJO EN TIENDA Y DOMICILIOS COMPLETADOS
  // ============================================================================
  const ahora = new Date()
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const hace30Dias = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000)
  const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)

  const obtenerFechaPedido = (p) => {
    const raw = p?.creado_en || p?.created_at || p?.fecha
    if (!raw) return null
    const d = new Date(raw)
    return Number.isNaN(d.getTime()) ? null : d
  }

  const obtenerIdTiendaPedido = (p) =>
    p?.tienda_id || p?.tendero_id || p?.vendedor_id || p?.comercio_id || p?.negocio_id || p?.propietario_id

  const esPedidoCancelado = (p) => String(p?.estado || '').toLowerCase().includes('cancel')
  const esPedidoCompletado = (p) =>
    ['entregado', 'completado', 'finalizado'].includes(String(p?.estado || '').toLowerCase())

  const pedidosValidos = pedidos.filter((p) => !esPedidoCancelado(p))
  const pedidosCancelados = pedidos.filter((p) => esPedidoCancelado(p))
  const pedidosEnCurso = pedidosValidos.filter((p) => !esPedidoCompletado(p))
  const domiciliosCompletados = pedidos.filter((p) => esPedidoCompletado(p))

  const pedidosHoy = pedidosValidos.filter((p) => {
    const f = obtenerFechaPedido(p)
    return f && f >= inicioHoy
  })
  const pedidos30d = pedidosValidos.filter((p) => {
    const f = obtenerFechaPedido(p)
    return f && f >= hace30Dias
  })
  const pedidos7d = pedidosValidos.filter((p) => {
    const f = obtenerFechaPedido(p)
    return f && f >= hace7Dias
  })

  const completadosHoy = domiciliosCompletados.filter((p) => {
    const f = obtenerFechaPedido(p)
    return f && f >= inicioHoy
  })
  const completados30d = domiciliosCompletados.filter((p) => {
    const f = obtenerFechaPedido(p)
    return f && f >= hace30Dias
  })

  const completadosPorAppRider = domiciliosCompletados.filter((p) => Boolean(p.repartidor_id))
  const completadosPorTienda = domiciliosCompletados.filter((p) => !p.repartidor_id)

  const volumenVentasCompletadas = domiciliosCompletados.reduce(
    (acc, p) => acc + Number(p.total || p.valor_total || p.total_productos || 0),
    0
  )

  const conteoPedidosPorTiendaTotal = {}
  const conteoPedidosPorTienda30d = {}
  pedidosValidos.forEach((p) => {
    const tId = obtenerIdTiendaPedido(p)
    if (!tId) return
    conteoPedidosPorTiendaTotal[tId] = (conteoPedidosPorTiendaTotal[tId] || 0) + 1
    const f = obtenerFechaPedido(p)
    if (f && f >= hace30Dias) {
      conteoPedidosPorTienda30d[tId] = (conteoPedidosPorTienda30d[tId] || 0) + 1
    }
  })

  const conteoEntregasPorRiderTotal = {}
  const conteoEntregasPorRider30d = {}
  completadosPorAppRider.forEach((p) => {
    const rId = p.repartidor_id
    if (!rId) return
    conteoEntregasPorRiderTotal[rId] = (conteoEntregasPorRiderTotal[rId] || 0) + 1
    const f = obtenerFechaPedido(p)
    if (f && f >= hace30Dias) {
      conteoEntregasPorRider30d[rId] = (conteoEntregasPorRider30d[rId] || 0) + 1
    }
  })

  const tiendasLista = perfiles.filter((p) => p.es_tendero)
  const repartidoresLista = perfiles.filter((p) => p.es_repartidor)

  const tiendasSobreCupoGratis = tiendasLista.filter(
    (t) => Math.max(conteoPedidosPorTienda30d[t.id] || 0, Number(t.pedidos_mes_actual || 0)) >= 20
  )
  const ridersActivos30d = repartidoresLista.filter(
    (r) => (conteoEntregasPorRider30d[r.id] || 0) >= 10
  )

  const promedioDiario7d = (pedidos7d.length / 7).toFixed(1)

  const nivelFlujo =
    tiendasSobreCupoGratis.length >= 5 && completados30d.length >= 150
      ? 'listo'
      : tiendasSobreCupoGratis.length >= 2 || completados30d.length >= 40
        ? 'creciendo'
        : 'semilla'

  const topTiendas = [...tiendasLista]
    .map((t) => ({
      ...t,
      pedidos30: Math.max(conteoPedidosPorTienda30d[t.id] || 0, Number(t.pedidos_mes_actual || 0)),
      pedidosHist: Math.max(conteoPedidosPorTiendaTotal[t.id] || 0, Number(t.pedidos_mes_actual || 0))
    }))
    .filter((t) => t.pedidosHist > 0)
    .sort((a, b) => b.pedidos30 - a.pedidos30 || b.pedidosHist - a.pedidosHist)
    .slice(0, 5)

  const topRiders = [...repartidoresLista]
    .map((r) => ({
      ...r,
      entregas30: conteoEntregasPorRider30d[r.id] || 0,
      entregasHist: conteoEntregasPorRiderTotal[r.id] || 0
    }))
    .filter((r) => r.entregasHist > 0)
    .sort((a, b) => b.entregas30 - a.entregas30 || b.entregasHist - a.entregasHist)
    .slice(0, 5)

  // ============================================================================
  // DESGLOSE DE USUARIOS POR PLAN
  // ============================================================================
  const codigosPlanesTiendaOrden =
    planesTienda.length > 0
      ? planesTienda.map((p) => p.codigo)
      : ['semilla', 'vecino_pro', 'lider_barrio']

  tiendasLista.forEach((t) => {
    const cod = t.plan_tienda || 'semilla'
    if (!codigosPlanesTiendaOrden.includes(cod)) {
      codigosPlanesTiendaOrden.push(cod)
    }
  })

  const resumenPlanesTienda = codigosPlanesTiendaOrden.map((cod) => {
    const info = obtenerInfoPlanTienda(cod)
    const cantidad = tiendasLista.filter((t) => (t.plan_tienda || 'semilla') === cod).length
    return { codigo: cod, nombre: info.nombre, cantidad }
  })

  const codigosPlanesRiderOrden =
    planesRepartidor.length > 0
      ? planesRepartidor.map((p) => p.codigo)
      : ['arranque', 'impulso', 'turbo']

  repartidoresLista.forEach((r) => {
    const cod = r.plan_repartidor || 'arranque'
    if (!codigosPlanesRiderOrden.includes(cod)) {
      codigosPlanesRiderOrden.push(cod)
    }
  })

  const resumenPlanesRider = codigosPlanesRiderOrden.map((cod) => {
    const info = obtenerInfoPlanRepartidor(cod)
    const cantidad = repartidoresLista.filter((r) => (r.plan_repartidor || 'arranque') === cod).length
    return { codigo: cod, nombre: info.nombre, cantidad }
  })

  const solicitudesMostrar =
    filtroSolicitudes === 'pendiente'
      ? solicitudes.filter((s) => s.estado === 'pendiente')
      : solicitudes

  const usuariosMetricas = perfiles
    .filter((p) => {
      if (filtroMetricas === 'tiendas') return p.es_tendero
      if (filtroMetricas === 'repartidores') return p.es_repartidor
      return p.es_tendero || p.es_repartidor || (p.plan_tienda && p.plan_tienda !== 'semilla')
    })
    .filter((p) => {
      if (filtroPlanCodigo === 'todos') return true
      const planT = p.plan_tienda || 'semilla'
      const planR = p.plan_repartidor || 'arranque'
      if (filtroMetricas === 'tiendas') return p.es_tendero && planT === filtroPlanCodigo
      if (filtroMetricas === 'repartidores') return p.es_repartidor && planR === filtroPlanCodigo
      return (p.es_tendero && planT === filtroPlanCodigo) || (p.es_repartidor && planR === filtroPlanCodigo)
    })
    .filter((p) => {
      const q = busquedaMetricas.trim().toLowerCase()
      if (!q) return true
      return (
        (p.nombres || '').toLowerCase().includes(q) ||
        (p.apellidos || '').toLowerCase().includes(q) ||
        (p.nombre_tienda || '').toLowerCase().includes(q) ||
        (p.correo || '').toLowerCase().includes(q)
      )
    })

  const listaPaisesLatam = Object.entries(PAISES_LATAM).map(([codigo, datos]) => ({
    paisCodigo: codigo,
    ...datos
  }))

  return (
    <div style={st.overlay}>
      <div style={st.shell}>
        {/* ENCABEZADO */}
        <div style={st.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={st.crownBox}>
              <Crown size={20} color="#111827" strokeWidth={2.4} />
            </div>
            <div>
              <div style={st.exclusiveTag}>
                <ShieldCheck size={11} color="#fde047" /> PANEL PRIVADO DE FUNDADOR
              </div>
              <h2 style={st.title}>Centro de Mando DomiBarrio</h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button type="button" onClick={cargarTodo} style={st.iconBtn} title="Actualizar datos en vivo">
              <RefreshCw size={15} />
            </button>
            <button type="button" onClick={onCerrar} style={st.closeBtn} title="Cerrar panel">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* BARRA SELECTORA DE PAÍS Y MONEDA LATAM */}
        <div style={st.countryBar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: '800', color: '#e2e8f0' }}>
            <Globe size={14} color="#fde047" />
            <span>País / Tarifa:</span>
          </div>
          <select
            value={paisEditor}
            onChange={(e) => cambiarPaisEditor(e.target.value)}
            style={st.countrySelect}
          >
            {listaPaisesLatam.map((item) => (
              <option key={item.paisCodigo} value={item.paisCodigo}>
                {item.bandera} {item.pais} ({item.moneda} · {item.simbolo})
              </option>
            ))}
          </select>
        </div>

        {/* NOTIFICACIÓN */}
        {toast && (
          <div style={st.toastBar}>
            <CheckCircle2 size={15} color="#4ade80" />
            <span>{toast}</span>
          </div>
        )}

        {/* PESTAÑAS */}
        <div style={st.tabsBar}>
          <button
            type="button"
            onClick={() => setTabActiva('control')}
            style={tabActiva === 'control' ? st.tabActive : st.tab}
          >
            <Sliders size={13} /> Control
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('flujo')}
            style={tabActiva === 'flujo' ? st.tabActive : st.tab}
          >
            <BarChart3 size={13} /> Flujo
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('stats')}
            style={tabActiva === 'stats' ? st.tabActive : st.tab}
          >
            <Award size={13} /> Planes
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('postulaciones')}
            style={tabActiva === 'postulaciones' ? st.tabActive : st.tab}
          >
            <Users size={13} /> Pagos
            {pendientesCount > 0 && <span style={st.tabBadge}>{pendientesCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('precios')}
            style={tabActiva === 'precios' ? st.tabActive : st.tab}
          >
            <DollarSign size={13} /> Tarifas
          </button>
        </div>

        {/* CUERPO */}
        <div style={st.body}>
          {cargando ? (
            <div style={st.emptyState}>Sincronizando configuración y métricas del barrio...</div>
          ) : tabActiva === 'control' ? (
            <>
              {/* ACCIÓN RÁPIDA: DAR PLAN O TOKENS */}
              <div style={st.giftBanner}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: '900', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Gift size={16} color="#fde047" /> Asignación Directa (Sin comprobante)
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '11.5px', color: '#cbd5e1', lineHeight: '1.4' }}>
                    Activa al instante un plan mensual a una tienda o acredita tokens a un domiciliario como cortesía, promoción o pago recibido por fuera.
                  </p>
                </div>
                <button type="button" onClick={abrirFlujoDarPlan} style={st.btnDarPlanMain}>
                  <Gift size={15} /> Dar Plan
                </button>
              </div>

              {/* BLOQUE 1: INTERRUPTOR GLOBAL */}
              <div style={st.card}>
                <div style={st.cardHeader}>
                  <span style={st.stepNumber}>1</span>
                  <div>
                    <h3 style={st.cardTitle}>Modo de Operación Global</h3>
                    <p style={st.cardSub}>Define la regla general para todos los usuarios de la app.</p>
                  </div>
                </div>

                <div style={st.guideBox}>
                  <Info size={14} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    En <strong>Modo Gratis</strong> nadie ve cobros ni límites, excepto las cuentas que marques abajo en el <em>Laboratorio de Pruebas</em>. En <strong>Cobro Oficial</strong> todos deben respetar su cupo de pedidos o saldo de tokens.
                  </span>
                </div>

                <div style={st.modeGrid}>
                  <button
                    type="button"
                    onClick={() => cambiarModoGlobal('gratis_ilimitado')}
                    style={modoSistema !== 'cobro_oficial' ? st.modeCardGreenActive : st.modeCard}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={modoSistema !== 'cobro_oficial' ? st.pillGreen : st.pillMuted}>
                        {modoSistema !== 'cobro_oficial' ? '● ACTIVO' : 'APAGADO'}
                      </span>
                      <Sparkles size={15} color={modoSistema !== 'cobro_oficial' ? '#16a34a' : '#94a3b8'} />
                    </div>
                    <div style={st.modeName}>Modo Gratis Ilimitado</div>
                    <p style={st.modeDesc}>
                      Ideal para etapa de lanzamiento y crecimiento sin barreras.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => cambiarModoGlobal('cobro_oficial')}
                    style={modoSistema === 'cobro_oficial' ? st.modeCardOrangeActive : st.modeCard}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={modoSistema === 'cobro_oficial' ? st.pillOrange : st.pillMuted}>
                        {modoSistema === 'cobro_oficial' ? '● ACTIVO' : 'APAGADO'}
                      </span>
                      <Crown size={15} color={modoSistema === 'cobro_oficial' ? '#ff441f' : '#94a3b8'} />
                    </div>
                    <div style={st.modeName}>Cobro Oficial Activo</div>
                    <p style={st.modeDesc}>
                      Activa suscripciones mensuales en tiendas y tokens en repartidores.
                    </p>
                  </button>
                </div>
              </div>

              {/* BLOQUE 2: CUENTA DE RECAUDO POR PAÍS */}
              <form onSubmit={guardarRecaudo} style={st.card}>
                <div style={st.cardHeader}>
                  <span style={st.stepNumber}>2</span>
                  <div>
                    <h3 style={st.cardTitle}>
                      Cuenta Oficial de Recaudo ({cfgMoneda.bandera} {cfgMoneda.moneda})
                    </h3>
                    <p style={st.cardSub}>
                      Cuenta donde tiendas y domiciliarios de {cfgMoneda.pais} transferirán el valor de su plan.
                    </p>
                  </div>
                </div>

                <div style={st.guideBox}>
                  <Info size={14} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    Esta cuenta ({nombreBilletera1} / {nombreBilletera2}) y titular aparecen automáticamente cuando un usuario de <strong>{cfgMoneda.pais}</strong> abre <strong>"Tu Plan"</strong> y selecciona un paquete pago.
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <label style={st.label}>Cuenta {nombreBilletera1} / {nombreBilletera2} *</label>
                    <input
                      type="text"
                      placeholder="Número, alias o cuenta"
                      value={nequiRecargas}
                      onChange={(e) => setNequiRecargas(e.target.value)}
                      style={st.input}
                      required
                    />
                  </div>
                  <div>
                    <label style={st.label}>Nombre del Titular *</label>
                    <input
                      type="text"
                      placeholder="Ej: Marlon Esteban Ojeda"
                      value={titularRecargas}
                      onChange={(e) => setTitularRecargas(e.target.value)}
                      style={st.input}
                      required
                    />
                  </div>
                </div>

                <button type="submit" disabled={guardandoConfig} style={st.btnPrimary}>
                  <Wallet size={15} />
                  <span>{guardandoConfig ? 'Guardando...' : `Guardar Recaudo (${cfgMoneda.moneda})`}</span>
                </button>
              </form>

              {/* BLOQUE 3: LABORATORIO DE PRUEBAS */}
              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={st.cardHeader}>
                    <span style={st.stepNumber}>3</span>
                    <div>
                      <h3 style={st.cardTitle}>Laboratorio de Pruebas ({cuentasEnPruebaActivas.length} activas)</h3>
                      <p style={st.cardSub}>Simula cobros y límites solo en cuentas seleccionadas.</p>
                    </div>
                  </div>
                  {cuentasEnPruebaActivas.length > 0 && (
                    <button type="button" onClick={resetearDatosPrueba} style={st.btnReset} title="Reiniciar contadores de las cuentas en prueba">
                      <RotateCcw size={13} /> Reiniciar
                    </button>
                  )}
                </div>

                <div style={st.guideBox}>
                  <Info size={14} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    Busca un usuario por nombre, tienda o correo para activarle el <strong>Modo Prueba</strong>. Aquí solo se listan las cuentas activas para mantener el panel limpio.
                  </span>
                </div>

                <div style={st.searchWrap}>
                  <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                  <input
                    type="text"
                    placeholder="Buscar cuenta para activar/quitar prueba..."
                    value={busquedaLab}
                    onChange={(e) => setBusquedaLab(e.target.value)}
                    style={st.searchInput}
                  />
                  {busquedaLab && (
                    <button
                      type="button"
                      onClick={() => setBusquedaLab('')}
                      style={st.clearSearchBtn}
                      title="Limpiar búsqueda"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {listaLabMostrar.length === 0 ? (
                    <div style={st.cleanEmptyBox}>
                      {busquedaLab.trim()
                        ? 'No se encontraron usuarios con ese criterio de búsqueda.'
                        : 'No hay cuentas en Modo Prueba ahora mismo. Usa el buscador de arriba para elegir una cuenta y probar.'}
                    </div>
                  ) : (
                    listaLabMostrar.map((u) => {
                      const enPrueba = Boolean(u.modo_prueba_activo)
                      const infoP = obtenerInfoPlanTienda(u.plan_tienda)
                      const cupoTotal = Number(infoP.limite_cantidad || 20) + Number(u.bono_pedidos_tienda || 0)
                      return (
                        <div key={u.id} style={enPrueba ? st.userRowActive : st.userRow}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={st.userName}>
                                {u.nombre_tienda || `${u.nombres || ''} ${u.apellidos || ''}`.trim() || 'Usuario'}
                              </span>
                              {esCorreoFundador(u.correo) && <span style={st.founderChip}>TÚ</span>}
                            </div>
                            <div style={st.userEmail}>{u.correo}</div>
                            <div style={st.userMeta}>
                              Plan: <strong>{infoP.nombre}</strong> ({u.pedidos_mes_actual || 0}/{cupoTotal >= 999999 ? '∞' : cupoTotal} ped.) • Tokens: <strong>{u.tokens_repartidor ?? 0}</strong>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => alternarModoPruebaCuenta(u)}
                            style={enPrueba ? st.btnPruebaOn : st.btnPruebaOff}
                          >
                            <FlaskConical size={13} />
                            <span>{enPrueba ? 'En Prueba' : 'Activar'}</span>
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </>
          ) : tabActiva === 'flujo' ? (
            /* PESTAÑA DE ESTADÍSTICAS DE FLUJO EN TIENDA Y DOMICILIOS COMPLETADOS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  ...st.card,
                  border:
                    nivelFlujo === 'listo'
                      ? '2px solid #16a34a'
                      : nivelFlujo === 'creciendo'
                        ? '2px solid #f59e0b'
                        : '1.5px solid #cbd5e1',
                  background:
                    nivelFlujo === 'listo'
                      ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
                      : nivelFlujo === 'creciendo'
                        ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                        : '#ffffff'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '900', color: '#0f172a' }}>
                    🌡️ Termómetro para pasar a Cobro Oficial
                  </span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: '900',
                      padding: '3px 9px',
                      borderRadius: '999px',
                      backgroundColor:
                        nivelFlujo === 'listo'
                          ? '#16a34a'
                          : nivelFlujo === 'creciendo'
                            ? '#d97706'
                            : '#475569',
                      color: '#ffffff'
                    }}
                  >
                    {nivelFlujo === 'listo'
                      ? '🚀 FLUJO ALTO • LISTO PARA PAGA'
                      : nivelFlujo === 'creciendo'
                        ? '📈 TRACCIÓN EN CRECIMIENTO'
                        : '🌱 ETAPA SEMILLA (GRATIS)'}
                  </span>
                </div>

                <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#334155', lineHeight: '1.45' }}>
                  {nivelFlujo === 'listo'
                    ? '¡Excelente momento! Ya tienes múltiples tiendas superando 20 pedidos al mes y alto volumen de domicilios. Tiendas y repartidores ya ganan con la app y verán natural pagar su plan.'
                    : nivelFlujo === 'creciendo'
                      ? 'El movimiento viene subiendo. Ya hay tiendas con flujo constante; espera a consolidar 5+ tiendas con más de 20 pedidos/mes para que todos ganen al activar cobros.'
                      : 'Sigue impulsando la app en Modo Gratis para que las tiendas superen los 20 pedidos al mes y los domiciliarios tengan entregas diarias constantes.'}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '7px' }}>
                  <div style={st.thermoBox}>
                    <span style={st.thermoNum}>{tiendasSobreCupoGratis.length} / {tiendasLista.length}</span>
                    <span style={st.thermoLbl}>Tiendas &ge;20 ped/mes</span>
                  </div>
                  <div style={st.thermoBox}>
                    <span style={st.thermoNum}>{ridersActivos30d.length} / {repartidoresLista.length}</span>
                    <span style={st.thermoLbl}>Domis &ge;10 ent/mes</span>
                  </div>
                  <div style={st.thermoBox}>
                    <span style={st.thermoNum}>{promedioDiario7d}</span>
                    <span style={st.thermoLbl}>Pedidos/día (7d)</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
                <div style={{ ...st.card, borderTop: '3px solid #ff441f' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '900', color: '#ff441f' }}>PEDIDOS EN TIENDA</span>
                    <Store size={16} color="#ff441f" />
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '900', color: '#0f172a', lineHeight: 1.1 }}>
                    {pedidosValidos.length}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', marginTop: '4px' }}>
                    Hoy: <strong style={{ color: '#0f172a' }}>{pedidosHoy.length}</strong> • 30 días: <strong style={{ color: '#0f172a' }}>{pedidos30d.length}</strong>
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '3px' }}>
                    En curso: {pedidosEnCurso.length} • Cancelados: {pedidosCancelados.length}
                  </div>
                </div>

                <div style={{ ...st.card, borderTop: '3px solid #16a34a' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '900', color: '#16a34a' }}>DOMICILIOS COMPLETADOS</span>
                    <Bike size={16} color="#16a34a" />
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: '900', color: '#0f172a', lineHeight: 1.1 }}>
                    {domiciliosCompletados.length}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', marginTop: '4px' }}>
                    Hoy: <strong style={{ color: '#0f172a' }}>{completadosHoy.length}</strong> • 30 días: <strong style={{ color: '#0f172a' }}>{completados30d.length}</strong>
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#15803d', fontWeight: '700', marginTop: '3px' }}>
                    🛵 App: {completadosPorAppRider.length} • 🏪 Propio: {completadosPorTienda.length}
                  </div>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: '#64748b', textTransform: 'uppercase' }}>
                      Ventas completadas generadas a tiendas ({cfgMoneda.moneda})
                    </div>
                    <div style={{ fontSize: '21px', fontWeight: '900', color: '#16a34a', marginTop: '2px' }}>
                      {fmt(volumenVentasCompletadas)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={st.pillGreen}>
                      {pedidosValidos.length > 0
                        ? `${Math.round((domiciliosCompletados.length / pedidosValidos.length) * 100)}% efectividad`
                        : 'Sin pedidos aún'}
                    </span>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      {tiendasLista.length} tiendas • {repartidoresLista.length} domis
                    </div>
                  </div>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '8px' }}>
                  <Store size={16} color="#ff441f" />
                  <div>
                    <h3 style={st.cardTitle}>Tiendas con Mayor Flujo de Pedidos</h3>
                    <p style={st.cardSub}>Conteo real de pedidos recibidos (últimos 30 días vs. histórico).</p>
                  </div>
                </div>

                {topTiendas.length === 0 ? (
                  <div style={st.cleanEmptyBox}>Aún no hay pedidos registrados en las tiendas.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {topTiendas.map((t, i) => {
                      const infoP = obtenerInfoPlanTienda(t.plan_tienda)
                      const superaGratis = t.pedidos30 >= 20
                      return (
                        <div key={t.id} style={st.rankRow}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                            <span style={st.rankNum}>#{i + 1}</span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '13px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {t.nombre_tienda || `${t.nombres || ''} ${t.apellidos || ''}`.trim()}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                Plan: <strong>{infoP.nombre}</strong> • Total hist.: {t.pedidosHist}
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <span style={superaGratis ? st.pillOrange : st.limitPill}>
                              {t.pedidos30} ped / 30d
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '8px' }}>
                  <Bike size={16} color="#16a34a" />
                  <div>
                    <h3 style={st.cardTitle}>Domiciliarios con Más Entregas Completadas</h3>
                    <p style={st.cardSub}>Domicilios marcados como entregados en la app.</p>
                  </div>
                </div>

                {topRiders.length === 0 ? (
                  <div style={st.cleanEmptyBox}>Aún no hay domicilios completados por repartidores de la app.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {topRiders.map((r, i) => (
                      <div key={r.id} style={st.rankRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                          <span style={{ ...st.rankNum, backgroundColor: '#dcfce7', color: '#15803d' }}>#{i + 1}</span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {`${r.nombres || ''} ${r.apellidos || ''}`.trim() || r.correo}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              Saldo: <strong>{r.tokens_repartidor ?? 0} tokens</strong> • Total hist.: {r.entregasHist}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={st.limitPillGreen}>
                            {r.entregas30} ent / 30d
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tabActiva === 'stats' ? (
            /* PESTAÑA DE PLANES Y CUENTAS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <div style={st.miniStat}>
                  <span style={st.miniStatNum}>{perfiles.length}</span>
                  <span style={st.miniStatLbl}>Total Vecinos</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#ff441f' }}>
                    {tiendasLista.length}
                  </span>
                  <span style={st.miniStatLbl}>Tiendas</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#16a34a' }}>
                    {repartidoresLista.length}
                  </span>
                  <span style={st.miniStatLbl}>Domiciliarios</span>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div>
                    <h3 style={st.cardTitle}>Distribución por Planes</h3>
                    <p style={st.cardSub}>Toca un plan para filtrar y ver exactamente qué cuentas lo tienen.</p>
                  </div>
                  {filtroPlanCodigo !== 'todos' && (
                    <button
                      type="button"
                      onClick={() => setFiltroPlanCodigo('todos')}
                      style={st.btnReset}
                    >
                      Ver todos
                    </button>
                  )}
                </div>

                <div style={{ fontSize: '11px', fontWeight: '900', color: '#ff441f', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Store size={12} /> PLANES DE TIENDAS
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px', marginBottom: '10px' }}>
                  {resumenPlanesTienda.map((item) => {
                    const activo = filtroPlanCodigo === item.codigo && filtroMetricas !== 'repartidores'
                    return (
                      <button
                        key={item.codigo}
                        type="button"
                        onClick={() => {
                          if (activo) {
                            setFiltroPlanCodigo('todos')
                          } else {
                            setFiltroMetricas('tiendas')
                            setFiltroPlanCodigo(item.codigo)
                          }
                        }}
                        style={activo ? st.planSummaryCardActive : st.planSummaryCard}
                      >
                        <span style={{ fontSize: '18px', fontWeight: '900', color: activo ? '#ffffff' : '#0f172a' }}>
                          {item.cantidad}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: activo ? '#ffedd5' : '#475569', lineHeight: 1.2 }}>
                          {item.nombre}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div style={{ fontSize: '11px', fontWeight: '900', color: '#16a34a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Bike size={12} /> PLANES DE DOMICILIARIOS
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
                  {resumenPlanesRider.map((item) => {
                    const activo = filtroPlanCodigo === item.codigo && filtroMetricas === 'repartidores'
                    return (
                      <button
                        key={item.codigo}
                        type="button"
                        onClick={() => {
                          if (activo) {
                            setFiltroPlanCodigo('todos')
                          } else {
                            setFiltroMetricas('repartidores')
                            setFiltroPlanCodigo(item.codigo)
                          }
                        }}
                        style={activo ? st.planSummaryCardGreenActive : st.planSummaryCard}
                      >
                        <span style={{ fontSize: '18px', fontWeight: '900', color: activo ? '#ffffff' : '#0f172a' }}>
                          {item.cantidad}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: activo ? '#dcfce7' : '#475569', lineHeight: 1.2 }}>
                          {item.nombre}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <h3 style={st.cardTitle}>
                      Cuentas ({usuariosMetricas.length})
                      {filtroPlanCodigo !== 'todos' && (
                        <span style={{ color: '#ff441f', fontSize: '12px', marginLeft: '6px' }}>
                          • Filtro: {filtroPlanCodigo}
                        </span>
                      )}
                    </h3>
                    <p style={st.cardSub}>Regala pedidos extra a tiendas o tokens a domiciliarios.</p>
                  </div>

                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[
                      { id: 'todos', label: 'Todos' },
                      { id: 'tiendas', label: 'Tiendas' },
                      { id: 'repartidores', label: 'Domis' }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setFiltroMetricas(f.id)
                          setFiltroPlanCodigo('todos')
                        }}
                        style={filtroMetricas === f.id ? st.filterPillActive : st.filterPill}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ ...st.searchWrap, marginBottom: '10px' }}>
                  <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                  <input
                    type="text"
                    placeholder="Filtrar por tienda, nombre o correo..."
                    value={busquedaMetricas}
                    onChange={(e) => setBusquedaMetricas(e.target.value)}
                    style={st.searchInput}
                  />
                </div>

                {usuariosMetricas.length === 0 ? (
                  <p style={{ textAlign: 'center', fontSize: '12.5px', color: '#64748b', margin: '12px 0' }}>
                    No se encontraron tiendas o domiciliarios con ese filtro.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {usuariosMetricas.map((u) => {
                      const infoPlan = obtenerInfoPlanTienda(u.plan_tienda)
                      const infoPlanRider = obtenerInfoPlanRepartidor(u.plan_repartidor)
                      const usados = Number(u.pedidos_mes_actual || 0)
                      const bonoTienda = Number(u.bono_pedidos_tienda || 0)
                      const limiteBase = Number(infoPlan.limite_cantidad || 20)
                      const limite = limiteBase + bonoTienda
                      const esIlim = limiteBase >= 999999
                      const pct = esIlim ? 100 : Math.min(100, Math.round((usados / Math.max(1, limite)) * 100))
                      const tokens = u.tokens_repartidor ?? 0
                      const pedidosRealesTienda = Math.max(conteoPedidosPorTiendaTotal[u.id] || 0, usados)
                      const entregasRealesRider = conteoEntregasPorRiderTotal[u.id] || 0

                      return (
                        <div key={u.id} style={st.metricUserCard}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <div>
                              <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#0f172a' }}>
                                {u.nombre_tienda || `${u.nombres || ''} ${u.apellidos || ''}`.trim()}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{u.correo}</div>
                            </div>

                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {u.es_tendero && (
                                <span style={st.roleBadgeStore}>
                                  <Store size={11} /> {infoPlan.nombre}
                                </span>
                              )}
                              {u.es_repartidor && (
                                <span style={st.roleBadgeRider}>
                                  <Bike size={11} /> {infoPlanRider.nombre} • {tokens} tok.
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Barra de consumo de Tienda */}
                          {u.es_tendero && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                <span>
                                  Mes actual ({infoPlan.nombre}) • Reales hist.: {pedidosRealesTienda}
                                </span>
                                <span>
                                  {esIlim
                                    ? `${usados} pedidos (Ilimitado)`
                                    : `${usados} / ${limite} pedidos${bonoTienda > 0 ? ` (+${bonoTienda})` : ''}`}
                                </span>
                              </div>
                              <div style={{ height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${pct}%`,
                                    backgroundColor: pct >= 90 ? '#ef4444' : '#ff441f',
                                    borderRadius: '999px'
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Regalo rápido de pedidos para Tienda */}
                          {u.es_tendero && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0' }}>
                              <span style={{ fontSize: '11px', fontWeight: '800', color: '#334155' }}>
                                Cupo tienda: <strong style={{ color: '#ff441f' }}>{esIlim ? 'Ilimitado' : `${usados}/${limite}`}</strong>
                              </span>
                              {!esIlim && (
                                <div style={{ display: 'flex', gap: '5px' }}>
                                  <button
                                    type="button"
                                    onClick={() => darPedidosExtraTienda(u, 10)}
                                    style={{ ...st.btnTokenQuick, borderColor: '#fed7aa', backgroundColor: '#fff7ed', color: '#c2410c' }}
                                  >
                                    <PlusCircle size={12} /> +10 ped.
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => darPedidosExtraTienda(u, 25)}
                                    style={st.btnTokenQuickGold}
                                  >
                                    <PlusCircle size={12} /> +25 ped.
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Regalo rápido de tokens para Repartidor */}
                          {(u.es_repartidor || !u.es_tendero) && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0' }}>
                              <span style={{ fontSize: '11px', fontWeight: '800', color: '#334155' }}>
                                Tokens domi: <strong style={{ color: '#16a34a' }}>{tokens}</strong>
                                {u.es_repartidor && (
                                  <span style={{ color: '#64748b', fontWeight: '700' }}>
                                    {' '}• Entregas: <strong>{entregasRealesRider}</strong>
                                  </span>
                                )}
                              </span>
                              <div style={{ display: 'flex', gap: '5px' }}>
                                <button
                                  type="button"
                                  onClick={() => darTokensRapido(u, 10)}
                                  style={st.btnTokenQuick}
                                >
                                  <PlusCircle size={12} /> +10 tok.
                                </button>
                                <button
                                  type="button"
                                  onClick={() => darTokensRapido(u, 25)}
                                  style={st.btnTokenQuickGold}
                                >
                                  <PlusCircle size={12} /> +25 tok.
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : tabActiva === 'postulaciones' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={st.cardTitle}>Verificación de Comprobantes</h3>
                    <p style={st.cardSub}>Revisa el pago en tu cuenta de recaudo antes de aprobar.</p>
                  </div>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <button
                      type="button"
                      onClick={() => setFiltroSolicitudes('pendiente')}
                      style={filtroSolicitudes === 'pendiente' ? st.filterPillActive : st.filterPill}
                    >
                      Pendientes ({pendientesCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroSolicitudes('todas')}
                      style={filtroSolicitudes === 'todas' ? st.filterPillActive : st.filterPill}
                    >
                      Historial ({solicitudes.length})
                    </button>
                  </div>
                </div>
              </div>

              {solicitudesMostrar.length === 0 ? (
                <div style={st.card}>
                  <p style={{ margin: 0, textAlign: 'center', color: '#64748b', fontSize: '13px', fontWeight: '600', padding: '12px 0' }}>
                    {filtroSolicitudes === 'pendiente'
                      ? '✅ No tienes comprobantes pendientes por revisar.'
                      : 'Aún no hay solicitudes de planes registradas.'}
                  </p>
                </div>
              ) : (
                solicitudesMostrar.map((sol) => {
                  const usuarioSol = perfiles.find((p) => p.id === sol.usuario_id)
                  const rolSol = sol.rol || sol.rol_solicitado
                  const cfgSol = obtenerConfigMoneda(sol.pais_codigo || usuarioSol?.pais_codigo || paisEditor)
                  const nombreMostrar =
                    sol.nombre_titular ||
                    usuarioSol?.nombre_tienda ||
                    `${usuarioSol?.nombres || ''} ${usuarioSol?.apellidos || ''}`.trim() ||
                    usuarioSol?.correo ||
                    sol.telefono_whatsapp
                  const montoMostrar = Number(sol.monto ?? sol.precio_acordado ?? 0)

                  return (
                    <div key={sol.id} style={st.card}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {rolSol === 'repartidor' ? (
                            <Bike size={16} color="#16a34a" />
                          ) : (
                            <Store size={16} color="#ff441f" />
                          )}
                          <div>
                            <strong style={{ fontSize: '14px', color: '#0f172a', display: 'block' }}>{nombreMostrar}</strong>
                            <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b' }}>
                              {cfgSol.bandera} {rolSol === 'repartidor' ? 'REPARTIDOR' : 'TIENDA'} • {new Date(sol.creado_en).toLocaleString(cfgSol.locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: '900',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor:
                              sol.estado === 'aprobado'
                                ? '#dcfce7'
                                : sol.estado === 'rechazado'
                                  ? '#fee2e2'
                                  : '#fef3c7',
                            color:
                              sol.estado === 'aprobado'
                                ? '#15803d'
                                : sol.estado === 'rechazado'
                                  ? '#b91c1c'
                                  : '#b45309'
                          }}
                        >
                          {(sol.estado || 'pendiente').toUpperCase()}
                        </span>
                      </div>

                      <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '10px', fontSize: '12.5px', color: '#334155', lineHeight: '1.55' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Plan: <strong>{sol.plan_nombre || sol.plan_codigo}</strong></span>
                          <span style={{ color: '#16a34a', fontWeight: '900', fontSize: '15px' }}>
                            {formatearMoneda(montoMostrar, cfgSol.paisCodigo)} ({cfgSol.moneda})
                          </span>
                        </div>
                        <div>📱 WhatsApp: <strong>{sol.telefono_whatsapp}</strong> • 🪪 Documento: <strong>{sol.cedula}</strong></div>
                        {sol.mensaje_usuario && (
                          <div style={{ marginTop: '4px', padding: '5px 8px', backgroundColor: '#fffbeb', borderRadius: '8px', color: '#78350f', fontSize: '12px' }}>
                            💬 "{sol.mensaje_usuario}"
                          </div>
                        )}
                      </div>

                      {sol.comprobante_url && (
                        <button
                          type="button"
                          onClick={() => setComprobanteModalUrl(sol.comprobante_url)}
                          style={st.btnVerComprobante}
                        >
                          <ImageIcon size={14} /> Ver captura del comprobante <ExternalLink size={12} />
                        </button>
                      )}

                      {sol.estado === 'pendiente' && (
                        <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                          <button
                            type="button"
                            onClick={() => gestionarSolicitud(sol, 'aprobado')}
                            style={st.btnApprove}
                          >
                            <Check size={15} /> Aprobar y activar
                          </button>
                          <button
                            type="button"
                            onClick={() => gestionarSolicitud(sol, 'rechazado')}
                            style={st.btnReject}
                          >
                            <Ban size={15} /> Rechazar
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          ) : (
            /* PESTAÑA DE TARIFAS Y PLANES MULTI-PAÍS */
            <form onSubmit={guardarPreciosPlanes} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={st.guideBoxCard}>
                <Info size={15} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Editando tarifas para <strong>{cfgMoneda.bandera} {cfgMoneda.pais} ({cfgMoneda.moneda} · {cfgMoneda.simbolo})</strong>. Cambia el país arriba para configurar precios locales por país. Para pedidos ilimitados en tiendas, escribe <strong>999999</strong> en <em>Cupo Pedidos</em>.
                </span>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Store size={17} color="#ff441f" />
                  <div>
                    <h3 style={st.cardTitle}>Suscripciones Mensuales para Tiendas ({cfgMoneda.moneda})</h3>
                    <p style={st.cardSub}>Controla cuántos pedidos puede recibir una tienda al mes.</p>
                  </div>
                </div>

                {planesTienda.length === 0 ? (
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
                    No se encontraron planes de tienda en <code>planes_config</code>.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {planesTienda.map((plan) => (
                      <div key={plan.codigo} style={st.planEditCard}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontSize: '13.5px', fontWeight: '900', color: '#0f172a' }}>
                            {plan.nombre} <small style={{ color: '#64748b' }}>({plan.codigo})</small>
                          </span>
                          <span style={st.limitPill}>
                            {Number(plan.limite_cantidad) >= 999999 ? 'Ilimitado' : `${plan.limite_cantidad} ped/mes`}
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={st.label}>Precio ({cfgMoneda.simbolo})</label>
                            <input
                              type="number"
                              step={pasoMoneda}
                              min="0"
                              value={obtenerPrecioPlanEnPais(plan, paisEditor)}
                              onChange={(e) => actualizarCampoPlan(plan.codigo, 'precio_actual', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Antes ({cfgMoneda.simbolo})</label>
                            <input
                              type="number"
                              step={pasoMoneda}
                              min="0"
                              value={obtenerPrecioAnteriorPlanEnPais(plan, paisEditor)}
                              onChange={(e) => actualizarCampoPlan(plan.codigo, 'precio_anterior', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Cupo Pedidos</label>
                            <input
                              type="number"
                              value={plan.limite_cantidad}
                              onChange={(e) => actualizarCampoPlan(plan.codigo, 'limite_cantidad', e.target.value)}
                              style={st.input}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Bike size={17} color="#16a34a" />
                  <div>
                    <h3 style={st.cardTitle}>Paquetes de Tokens para Domiciliarios ({cfgMoneda.moneda})</h3>
                    <p style={st.cardSub}>Cada domicilio entregado consume 1 token del saldo del repartidor.</p>
                  </div>
                </div>

                {planesRepartidor.length === 0 ? (
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
                    No se encontraron paquetes de repartidor en <code>planes_config</code>.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {planesRepartidor.map((pack) => (
                      <div key={pack.codigo} style={st.planEditCard}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontSize: '13.5px', fontWeight: '900', color: '#0f172a' }}>
                            {pack.nombre} <small style={{ color: '#64748b' }}>({pack.codigo})</small>
                          </span>
                          <span style={st.limitPillGreen}>+{pack.limite_cantidad} tokens</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={st.label}>Precio ({cfgMoneda.simbolo})</label>
                            <input
                              type="number"
                              step={pasoMoneda}
                              min="0"
                              value={obtenerPrecioPlanEnPais(pack, paisEditor)}
                              onChange={(e) => actualizarCampoPlan(pack.codigo, 'precio_actual', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Antes ({cfgMoneda.simbolo})</label>
                            <input
                              type="number"
                              step={pasoMoneda}
                              min="0"
                              value={obtenerPrecioAnteriorPlanEnPais(pack, paisEditor)}
                              onChange={(e) => actualizarCampoPlan(pack.codigo, 'precio_anterior', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Cant. Tokens</label>
                            <input
                              type="number"
                              value={pack.limite_cantidad}
                              onChange={(e) => actualizarCampoPlan(pack.codigo, 'limite_cantidad', e.target.value)}
                              style={st.input}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" disabled={guardandoConfig} style={st.btnPrimary}>
                <DollarSign size={15} />
                <span>
                  {guardandoConfig
                    ? 'Guardando cambios...'
                    : `Guardar Planes y Tarifas (${cfgMoneda.bandera} ${cfgMoneda.moneda})`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* MODAL PARA VER CAPTURA DEL COMPROBANTE EN GRANDE */}
      {comprobanteModalUrl && (
        <div style={st.subModalOverlay} onClick={() => setComprobanteModalUrl(null)}>
          <div style={{ ...st.subModalBox, maxWidth: '420px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>Comprobante de Pago</strong>
              <button type="button" onClick={() => setComprobanteModalUrl(null)} style={st.closeBtn}>
                <X size={15} />
              </button>
            </div>
            <img
              src={comprobanteModalUrl}
              alt="Comprobante"
              style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: '14px', border: '1px solid #cbd5e1' }}
            />
          </div>
        </div>
      )}

      {/* MODAL PASO A PASO: DAR PLAN (ROL -> PLAN -> BUSCAR Y ELEGIR USUARIO) */}
      {modalDarPlanAbierto && (
        <div style={st.subModalOverlay}>
          <div style={st.subModalBox}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {pasoDarPlan > 1 && (
                  <button
                    type="button"
                    onClick={() => setPasoDarPlan((p) => p - 1)}
                    style={st.backMiniBtn}
                  >
                    <ArrowLeft size={14} />
                  </button>
                )}
                <div>
                  <span style={{ fontSize: '10px', fontWeight: '900', color: '#ff441f', textTransform: 'uppercase' }}>
                    Paso {pasoDarPlan} de 3 • Asignación Directa
                  </span>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
                    {pasoDarPlan === 1
                      ? '¿Para qué rol es el beneficio?'
                      : pasoDarPlan === 2
                        ? `Elige el paquete de ${rolDarPlan === 'tienda' ? 'Tienda' : 'Domiciliario'}`
                        : `¿A quién le activamos "${planElegidoDar?.nombre}"?`}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalDarPlanAbierto(false)}
                style={st.closeBtn}
              >
                <X size={16} />
              </button>
            </div>

            {pasoDarPlan === 1 ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setRolDarPlan('tienda')
                    setPasoDarPlan(2)
                  }}
                  style={st.roleSelectCard}
                >
                  <div style={{ ...st.roleIconBig, backgroundColor: '#fff1ee', color: '#ff441f' }}>
                    <Store size={26} />
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: '900', color: '#0f172a' }}>Tienda</div>
                  <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                    Activar suscripción mensual y reiniciar contador de pedidos
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRolDarPlan('repartidor')
                    setPasoDarPlan(2)
                  }}
                  style={st.roleSelectCard}
                >
                  <div style={{ ...st.roleIconBig, backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Bike size={26} />
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: '900', color: '#0f172a' }}>Domiciliario</div>
                  <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                    Acreditar tokens de entrega al bolsillo del repartidor
                  </p>
                </button>
              </div>
            ) : pasoDarPlan === 2 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', maxHeight: '60vh', overflowY: 'auto' }}>
                {(rolDarPlan === 'tienda' ? planesTienda : planesRepartidor).map((plan) => {
                  const precioMostrar = obtenerPrecioPlanEnPais(plan, paisEditor)
                  return (
                    <button
                      key={plan.codigo}
                      type="button"
                      onClick={() => {
                        setPlanElegidoDar(plan)
                        setPasoDarPlan(3)
                      }}
                      style={st.planChoiceBtn}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Award size={15} color="#ff441f" />
                          <span>{plan.nombre}</span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                          {rolDarPlan === 'tienda'
                            ? Number(plan.limite_cantidad) >= 999999
                              ? 'Pedidos mensuales ilimitados'
                              : `Cupo de ${plan.limite_cantidad} pedidos al mes`
                            : `Suma +${plan.limite_cantidad} tokens de domicilio`}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '13px', fontWeight: '900', color: '#16a34a', display: 'block' }}>
                          {precioMostrar === 0 ? 'GRATIS' : fmt(precioMostrar)}
                        </span>
                        <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#ff441f' }}>Seleccionar →</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div>
                <div style={{ ...st.searchWrap, marginBottom: '8px' }}>
                  <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                  <input
                    type="text"
                    placeholder="Escribe nombre, tienda, documento o correo..."
                    value={busquedaDarPlan}
                    onChange={(e) => setBusquedaDarPlan(e.target.value)}
                    style={st.searchInput}
                    autoFocus
                  />
                </div>

                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '8px', fontWeight: '600' }}>
                  {busquedaDarPlan.trim()
                    ? `Mostrando coincidencias (${perfilesDarFiltrados.length}):`
                    : 'Últimos registrados (escribe arriba para filtrar):'}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '50vh', overflowY: 'auto' }}>
                  {perfilesDarFiltrados.map((u) => (
                    <div key={u.id} style={st.userRow}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={st.userName}>
                          {u.nombre_tienda || `${u.nombres || ''} ${u.apellidos || ''}`.trim() || 'Usuario'}
                        </div>
                        <div style={st.userEmail}>{u.correo}</div>
                        <div style={st.userMeta}>
                          Plan: <strong>{u.plan_tienda || 'semilla'}</strong> • Tokens: <strong>{u.tokens_repartidor ?? 0}</strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={asignandoPlan}
                        onClick={() => asignarPlanAUsuario(u)}
                        style={st.btnAssignNow}
                      >
                        <Gift size={13} /> Asignar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const st = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    backdropFilter: 'blur(5px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '12px',
    zIndex: 1400
  },
  shell: {
    width: '100%',
    maxWidth: '540px',
    maxHeight: '92vh',
    backgroundColor: '#f1f5f9',
    borderRadius: '26px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 25px 65px rgba(0, 0, 0, 0.42)',
    border: '1.5px solid #334155'
  },
  header: {
    background: 'linear-gradient(135deg, #111827 0%, #1e293b 100%)',
    padding: '14px 18px 11px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  countryBar: {
    backgroundColor: '#0f172a',
    padding: '7px 18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    borderBottom: '2px solid #f59e0b'
  },
  countrySelect: {
    backgroundColor: '#1e293b',
    color: '#fde047',
    border: '1px solid #475569',
    borderRadius: '9px',
    padding: '5px 9px',
    fontSize: '11.5px',
    fontWeight: '800',
    outline: 'none',
    cursor: 'pointer'
  },
  crownBox: {
    width: '38px',
    height: '38px',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)'
  },
  exclusiveTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '9.5px',
    fontWeight: '900',
    color: '#fde047',
    letterSpacing: '0.4px',
    marginBottom: '2px'
  },
  title: {
    margin: 0,
    fontSize: '17px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '-0.3px'
  },
  iconBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  closeBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#ef4444',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  toastBar: {
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    padding: '8px 14px',
    fontSize: '12px',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    borderBottom: '1px solid #1e293b'
  },
  tabsBar: {
    display: 'flex',
    gap: '4px',
    padding: '10px 10px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0'
  },
  tab: {
    flex: 1,
    padding: '8px 4px',
    borderRadius: '11px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    whiteSpace: 'nowrap'
  },
  tabActive: {
    flex: 1,
    padding: '8px 4px',
    borderRadius: '11px',
    border: 'none',
    background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    boxShadow: '0 4px 12px rgba(255, 68, 31, 0.28)',
    whiteSpace: 'nowrap'
  },
  tabBadge: {
    backgroundColor: '#ffffff',
    color: '#ff441f',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '1px 5px',
    borderRadius: '999px'
  },
  body: {
    padding: '14px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    flex: 1
  },
  emptyState: {
    textAlign: 'center',
    padding: '32px',
    color: '#64748b',
    fontSize: '13.5px',
    fontWeight: '700'
  },
  guideBox: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    backgroundColor: '#f0f9ff',
    border: '1px solid #bae6fd',
    color: '#0c4a6e',
    borderRadius: '11px',
    padding: '8px 10px',
    fontSize: '11.5px',
    lineHeight: '1.4',
    marginBottom: '10px'
  },
  guideBoxCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    backgroundColor: '#f0f9ff',
    border: '1px solid #bae6fd',
    color: '#0c4a6e',
    borderRadius: '14px',
    padding: '10px 12px',
    fontSize: '12px',
    lineHeight: '1.4'
  },
  cleanEmptyBox: {
    textAlign: 'center',
    padding: '14px 12px',
    backgroundColor: '#f8fafc',
    border: '1px dashed #cbd5e1',
    borderRadius: '12px',
    fontSize: '12px',
    color: '#64748b',
    lineHeight: '1.4'
  },
  giftBanner: {
    background: 'linear-gradient(135deg, #111827 0%, #1e293b 100%)',
    borderRadius: '18px',
    padding: '14px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    border: '1.5px solid #f59e0b',
    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.16)'
  },
  btnDarPlanMain: {
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    color: '#111827',
    border: 'none',
    borderRadius: '12px',
    padding: '10px 14px',
    fontSize: '13px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    flexShrink: 0,
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)'
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    padding: '15px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '10px'
  },
  stepNumber: {
    width: '26px',
    height: '26px',
    borderRadius: '9px',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    fontSize: '13px',
    fontWeight: '900',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    margin: 0,
    fontSize: '14.5px',
    fontWeight: '900',
    color: '#0f172a'
  },
  cardSub: {
    margin: '2px 0 0',
    fontSize: '11.5px',
    color: '#64748b',
    fontWeight: '600'
  },
  modeGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '9px'
  },
  modeCard: {
    padding: '12px',
    borderRadius: '15px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  modeCardGreenActive: {
    padding: '12px',
    borderRadius: '15px',
    border: '2px solid #16a34a',
    backgroundColor: '#f0fdf4',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 6px 16px rgba(22, 163, 74, 0.14)'
  },
  modeCardOrangeActive: {
    padding: '12px',
    borderRadius: '15px',
    border: '2px solid #ff441f',
    backgroundColor: '#fff7f5',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 6px 16px rgba(255, 68, 31, 0.14)'
  },
  pillGreen: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  pillOrange: {
    backgroundColor: '#ff441f',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  pillMuted: {
    backgroundColor: '#e2e8f0',
    color: '#64748b',
    fontSize: '9.5px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  modeName: {
    fontSize: '13px',
    fontWeight: '900',
    color: '#0f172a'
  },
  modeDesc: {
    margin: 0,
    fontSize: '11px',
    color: '#475569',
    lineHeight: '1.35'
  },
  label: {
    display: 'block',
    fontSize: '11px',
    fontWeight: '800',
    color: '#334155',
    marginBottom: '4px'
  },
  input: {
    width: '100%',
    padding: '9px 10px',
    borderRadius: '10px',
    border: '1.5px solid #cbd5e1',
    fontSize: '12.5px',
    fontWeight: '700',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    boxSizing: 'border-box',
    outline: 'none'
  },
  btnPrimary: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '13px',
    border: 'none',
    backgroundColor: '#111827',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px'
  },
  btnReset: {
    padding: '6px 10px',
    borderRadius: '9px',
    border: '1px solid #fecaca',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0
  },
  searchWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  searchInput: {
    width: '100%',
    padding: '10px 34px 10px 35px',
    borderRadius: '12px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    fontSize: '12.5px',
    fontWeight: '600',
    boxSizing: 'border-box',
    outline: 'none'
  },
  clearSearchBtn: {
    position: 'absolute',
    right: '10px',
    border: 'none',
    backgroundColor: '#e2e8f0',
    color: '#475569',
    width: '20px',
    height: '20px',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  userRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '13px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0'
  },
  userRowActive: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '13px',
    backgroundColor: '#fffbeb',
    border: '1.5px solid #f59e0b'
  },
  userName: {
    fontSize: '13px',
    fontWeight: '900',
    color: '#0f172a'
  },
  founderChip: {
    backgroundColor: '#111827',
    color: '#fde047',
    fontSize: '9px',
    fontWeight: '900',
    padding: '1px 6px',
    borderRadius: '6px'
  },
  userEmail: {
    fontSize: '11px',
    color: '#64748b',
    fontWeight: '600',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  userMeta: {
    fontSize: '11px',
    color: '#334155',
    marginTop: '2px'
  },
  btnPruebaOff: {
    padding: '7px 10px',
    borderRadius: '10px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0
  },
  btnPruebaOn: {
    padding: '7px 10px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#f59e0b',
    color: '#111827',
    fontSize: '11.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0
  },
  btnVerComprobante: {
    marginTop: '8px',
    width: '100%',
    padding: '8px 10px',
    borderRadius: '10px',
    border: '1px solid #bae6fd',
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  btnApprove: {
    flex: 1,
    padding: '9px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '12.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  btnReject: {
    padding: '9px 12px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    fontSize: '12.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  planEditCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '11px 12px'
  },
  limitPill: {
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  limitPillGreen: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  thermoBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    border: '1px solid rgba(15, 23, 42, 0.08)',
    borderRadius: '11px',
    padding: '8px 6px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  thermoNum: {
    fontSize: '15px',
    fontWeight: '900',
    color: '#0f172a'
  },
  thermoLbl: {
    fontSize: '10px',
    fontWeight: '800',
    color: '#475569'
  },
  rankRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '8px 10px',
    borderRadius: '11px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0'
  },
  rankNum: {
    width: '24px',
    height: '24px',
    borderRadius: '8px',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    fontSize: '11px',
    fontWeight: '900',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  planSummaryCard: {
    padding: '10px 6px',
    borderRadius: '12px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    textAlign: 'center'
  },
  planSummaryCardActive: {
    padding: '10px 6px',
    borderRadius: '12px',
    border: '1.5px solid #ff441f',
    background: 'linear-gradient(135deg, #ff441f 0%, #ea580c 100%)',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    textAlign: 'center',
    boxShadow: '0 4px 10px rgba(255, 68, 31, 0.25)'
  },
  planSummaryCardGreenActive: {
    padding: '10px 6px',
    borderRadius: '12px',
    border: '1.5px solid #16a34a',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    textAlign: 'center',
    boxShadow: '0 4px 10px rgba(22, 163, 74, 0.25)'
  },
  miniStat: {
    backgroundColor: '#ffffff',
    borderRadius: '15px',
    padding: '12px 8px',
    border: '1px solid #e2e8f0',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  miniStatNum: {
    fontSize: '20px',
    fontWeight: '900',
    color: '#0f172a'
  },
  miniStatLbl: {
    fontSize: '11px',
    fontWeight: '700',
    color: '#64748b'
  },
  filterPill: {
    padding: '5px 9px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  filterPillActive: {
    padding: '5px 9px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#111827',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer'
  },
  metricUserCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '11px 12px'
  },
  roleBadgeStore: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#fff1ee',
    color: '#ff441f',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  roleBadgeRider: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  btnTokenQuick: {
    padding: '5px 8px',
    borderRadius: '8px',
    border: '1px solid #bbf7d0',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  btnTokenQuickGold: {
    padding: '5px 8px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#fde047',
    color: '#111827',
    fontSize: '11px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  subModalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '14px',
    zIndex: 1500
  },
  subModalBox: {
    width: '100%',
    maxWidth: '450px',
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    padding: '18px',
    border: '2px solid #f59e0b',
    boxShadow: '0 24px 60px rgba(0,0,0,0.45)'
  },
  backMiniBtn: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  roleSelectCard: {
    padding: '16px 12px',
    borderRadius: '18px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: '8px'
  },
  roleIconBig: {
    width: '52px',
    height: '52px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  planChoiceBtn: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '14px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px'
  },
  btnAssignNow: {
    padding: '8px 12px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0
  }
}