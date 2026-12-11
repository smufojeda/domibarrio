import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import {
  Crown, X, Check, Ban, RefreshCw, Bike, Store, Search,
  Sliders, Users, DollarSign, BarChart3, ShieldCheck,
  Sparkles, Wallet, RotateCcw, FlaskConical, CheckCircle2,
  Gift, ArrowLeft, PlusCircle, Award, Info, ExternalLink, Image as ImageIcon
} from 'lucide-react'

const EMAIL_FUNDADOR = 'marlon.ojeda@gmail.com'

const formatoCOP = (valor) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(valor || 0)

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

  // Configuración global (tabla: configuracion_app)
  const [modoSistema, setModoSistema] = useState('gratis_ilimitado')
  const [nequiRecargas, setNequiRecargas] = useState('')
  const [titularRecargas, setTitularRecargas] = useState('')

  // Planes y paquetes (tabla: planes_config)
  const [planesConfig, setPlanesConfig] = useState([])

  // Listas de datos
  const [perfiles, setPerfiles] = useState([])
  const [busquedaLab, setBusquedaLab] = useState('')
  const [solicitudes, setSolicitudes] = useState([])
  const [filtroSolicitudes, setFiltroSolicitudes] = useState('pendiente') // 'pendiente' | 'todas'
  const [comprobanteModalUrl, setComprobanteModalUrl] = useState(null)

  // Flujo paso a paso "Dar Plan"
  const [modalDarPlanAbierto, setModalDarPlanAbierto] = useState(false)
  const [pasoDarPlan, setPasoDarPlan] = useState(1) // 1: Rol, 2: Elegir Plan, 3: Elegir Usuario
  const [rolDarPlan, setRolDarPlan] = useState('tienda')
  const [planElegidoDar, setPlanElegidoDar] = useState(null)
  const [busquedaDarPlan, setBusquedaDarPlan] = useState('')
  const [asignandoPlan, setAsignandoPlan] = useState(false)

  // Filtro y búsqueda en Métricas de uso
  const [filtroMetricas, setFiltroMetricas] = useState('todos') // 'todos' | 'tiendas' | 'repartidores'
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

  const cargarTodo = useCallback(async () => {
    if (!autorizado) return
    setCargando(true)
    try {
      const [{ data: cfg }, { data: pls }, { data: listaPerfiles }, { data: listaSols }] = await Promise.all([
        supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
        supabase.from('planes_config').select('*').order('orden', { ascending: true }),
        supabase.from('perfiles').select('*').order('creado_en', { ascending: false }).limit(250),
        supabase.from('solicitudes_planes').select('*').order('creado_en', { ascending: false }).limit(100)
      ])

      if (cfg) {
        setModoSistema(cfg.modo_sistema || 'gratis_ilimitado')
        setNequiRecargas(cfg.nequi_recargas || '')
        setTitularRecargas(cfg.titular_recargas || '')
      }
      setPlanesConfig(pls || [])
      setPerfiles(listaPerfiles || [])
      setSolicitudes(listaSols || [])
    } finally {
      setCargando(false)
    }
  }, [autorizado])

  useEffect(() => {
    if (abierto && autorizado) {
      cargarTodo()
    }
  }, [abierto, autorizado, cargarTodo])

  if (!abierto || !autorizado) return null

  const cambiarModoGlobal = async (nuevoModo) => {
    setModoSistema(nuevoModo)
    const { error } = await supabase.from('configuracion_app').upsert([
      {
        id: 1,
        modo_sistema: nuevoModo,
        nequi_recargas: nequiRecargas.trim(),
        titular_recargas: titularRecargas.trim()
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
      const { error } = await supabase.from('configuracion_app').upsert([
        {
          id: 1,
          modo_sistema: modoSistema,
          nequi_recargas: nequiRecargas.trim(),
          titular_recargas: titularRecargas.trim()
        }
      ])
      if (error) throw error
      mostrarAviso('✅ Cuenta de recaudo guardada y visible en Mi Plan')
    } catch (err) {
      alert('Error guardando recaudo: ' + err.message)
    } finally {
      setGuardandoConfig(false)
    }
  }

  const actualizarCampoPlan = (codigo, campo, valor) => {
    setPlanesConfig((prev) =>
      prev.map((p) => (p.codigo === codigo ? { ...p, [campo]: valor } : p))
    )
  }

  const guardarPreciosPlanes = async (e) => {
    e.preventDefault()
    setGuardandoConfig(true)
    try {
      for (const p of planesConfig) {
        const precioNum = Number(p.precio_actual ?? p.precio ?? 0)
        const { error } = await supabase
          .from('planes_config')
          .update({
            nombre: p.nombre,
            precio_actual: precioNum,
            precio: precioNum,
            precio_anterior: Number(p.precio_anterior) || 0,
            limite_cantidad: Number(p.limite_cantidad) || 0,
            activo: Boolean(p.activo)
          })
          .eq('codigo', p.codigo)
        if (error) throw error
      }
      mostrarAviso('✅ Tarifas y cupos actualizados en vivo')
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
        .update({ pedidos_mes_actual: 0, tokens_repartidor: 10, plan_tienda: 'semilla' })
        .eq('id', u.id)
    }
    mostrarAviso(`🧹 ${enPrueba.length} cuenta(s) en prueba reiniciadas`)
    cargarTodo()
  }

  // ============================================================================
  // DAR PLAN / REGALAR TOKENS DIRECTAMENTE A UN USUARIO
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
            tokens_repartidor: actuales + sumar
          })
          .eq('id', usuario.id)
        if (error) throw error
        mostrarAviso(`🛵 +${sumar} tokens entregados a ${usuario.nombres} (Nuevo saldo: ${actuales + sumar})`)
      }

      setModalDarPlanAbierto(false)
      cargarTodo()
    } catch (err) {
      alert('Error asignando plan: ' + err.message)
    } finally {
      setAsignandoPlan(false)
    }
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

  // En Laboratorio de Pruebas: mostrar SOLO las cuentas ya en Modo Prueba si no hay búsqueda activa (evita el reguero de usuarios)
  const cuentasEnPruebaActivas = perfiles.filter((p) => Boolean(p.modo_prueba_activo))
  const resultadosBusquedaLab = filtrarListaUsuarios(busquedaLab).slice(0, 8)
  const listaLabMostrar = busquedaLab.trim() ? resultadosBusquedaLab : cuentasEnPruebaActivas

  // En Modal Dar Plan Paso 3: mostrar máx 8 resultados al buscar (o los últimos 5 si aún no escribe)
  const perfilesDarFiltrados = busquedaDarPlan.trim()
    ? filtrarListaUsuarios(busquedaDarPlan).slice(0, 8)
    : perfiles.slice(0, 5)

  const obtenerInfoPlanTienda = (codigo) => {
    const encontrado = planesTienda.find((p) => p.codigo === (codigo || 'semilla'))
    return encontrado || { nombre: codigo || 'Plan Semilla', limite_cantidad: 20 }
  }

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
      const q = busquedaMetricas.trim().toLowerCase()
      if (!q) return true
      return (
        (p.nombres || '').toLowerCase().includes(q) ||
        (p.apellidos || '').toLowerCase().includes(q) ||
        (p.nombre_tienda || '').toLowerCase().includes(q) ||
        (p.correo || '').toLowerCase().includes(q)
      )
    })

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
            <Sliders size={14} /> Control
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('postulaciones')}
            style={tabActiva === 'postulaciones' ? st.tabActive : st.tab}
          >
            <Users size={14} /> Pagos
            {pendientesCount > 0 && <span style={st.tabBadge}>{pendientesCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('precios')}
            style={tabActiva === 'precios' ? st.tabActive : st.tab}
          >
            <DollarSign size={14} /> Tarifas
          </button>
          <button
            type="button"
            onClick={() => setTabActiva('stats')}
            style={tabActiva === 'stats' ? st.tabActive : st.tab}
          >
            <BarChart3 size={14} /> Cuentas
          </button>
        </div>

        {/* CUERPO */}
        <div style={st.body}>
          {cargando ? (
            <div style={st.emptyState}>Sincronizando configuración del barrio...</div>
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

              {/* BLOQUE 2: CUENTA DE RECAUDO */}
              <form onSubmit={guardarRecaudo} style={st.card}>
                <div style={st.cardHeader}>
                  <span style={st.stepNumber}>2</span>
                  <div>
                    <h3 style={st.cardTitle}>Cuenta Oficial de Recaudo</h3>
                    <p style={st.cardSub}>Número donde tiendas y domiciliarios transferirán el valor de su plan.</p>
                  </div>
                </div>

                <div style={st.guideBox}>
                  <Info size={14} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    Este número y titular aparecen automáticamente en el Paso 2 cuando un usuario abre <strong>"Mi Plan"</strong> y selecciona un paquete pago.
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <label style={st.label}>Número Nequi / Daviplata *</label>
                    <input
                      type="tel"
                      placeholder="Ej: 3001234567"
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
                  <span>{guardandoConfig ? 'Guardando...' : 'Guardar Cuenta de Recaudo'}</span>
                </button>
              </form>

              {/* BLOQUE 3: LABORATORIO DE PRUEBAS (SIN REGUERO DE USUARIOS) */}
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
                              Plan: <strong>{infoP.nombre}</strong> ({u.pedidos_mes_actual || 0} ped.) • Tokens: <strong>{u.tokens_repartidor ?? 0}</strong>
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
          ) : tabActiva === 'postulaciones' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={st.cardTitle}>Verificación de Comprobantes</h3>
                    <p style={st.cardSub}>Revisa el pago en tu Nequi/Daviplata antes de aprobar.</p>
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
                              {rolSol === 'repartidor' ? 'REPARTIDOR' : 'TIENDA'} • {new Date(sol.creado_en).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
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
                            {formatoCOP(montoMostrar)}
                          </span>
                        </div>
                        <div>📱 WhatsApp: <strong>{sol.telefono_whatsapp}</strong> • 🪪 Cédula: <strong>{sol.cedula}</strong></div>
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
          ) : tabActiva === 'precios' ? (
            <form onSubmit={guardarPreciosPlanes} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={st.guideBoxCard}>
                <Info size={15} color="#0284c7" style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Edita los precios en pesos (COP) y los límites de cada plan. Para pedidos ilimitados en tiendas, escribe <strong>999999</strong> en el campo <em>Cupo Pedidos</em>.
                </span>
              </div>

              {/* PLANES DE TIENDA */}
              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Store size={17} color="#ff441f" />
                  <div>
                    <h3 style={st.cardTitle}>Suscripciones Mensuales para Tiendas</h3>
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
                            <label style={st.label}>Precio ($)</label>
                            <input
                              type="number"
                              value={plan.precio_actual ?? plan.precio ?? 0}
                              onChange={(e) => actualizarCampoPlan(plan.codigo, 'precio_actual', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Antes ($)</label>
                            <input
                              type="number"
                              value={plan.precio_anterior || 0}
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

              {/* PAQUETES DE TOKENS PARA REPARTIDORES */}
              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Bike size={17} color="#16a34a" />
                  <div>
                    <h3 style={st.cardTitle}>Paquetes de Tokens para Domiciliarios</h3>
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
                            <label style={st.label}>Precio ($)</label>
                            <input
                              type="number"
                              value={pack.precio_actual ?? pack.precio ?? 0}
                              onChange={(e) => actualizarCampoPlan(pack.codigo, 'precio_actual', e.target.value)}
                              style={st.input}
                            />
                          </div>
                          <div>
                            <label style={st.label}>Antes ($)</label>
                            <input
                              type="number"
                              value={pack.precio_anterior || 0}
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
                <span>{guardandoConfig ? 'Guardando cambios...' : 'Guardar Todos los Planes y Tarifas'}</span>
              </button>
            </form>
          ) : (
            /* PESTAÑA DE CUENTAS Y CONSUMO */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <div style={st.miniStat}>
                  <span style={st.miniStatNum}>{perfiles.length}</span>
                  <span style={st.miniStatLbl}>Total Vecinos</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#ff441f' }}>
                    {perfiles.filter((p) => p.es_tendero).length}
                  </span>
                  <span style={st.miniStatLbl}>Tiendas</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#16a34a' }}>
                    {perfiles.filter((p) => p.es_repartidor).length}
                  </span>
                  <span style={st.miniStatLbl}>Domiciliarios</span>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <h3 style={st.cardTitle}>Directorio de Tiendas y Domiciliarios</h3>
                    <p style={st.cardSub}>Filtra por rol o busca por nombre para ver consumo y sumar tokens.</p>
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
                        onClick={() => setFiltroMetricas(f.id)}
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
                      const usados = u.pedidos_mes_actual || 0
                      const limite = infoPlan.limite_cantidad || 20
                      const esIlim = limite >= 999999
                      const pct = esIlim ? 100 : Math.min(100, Math.round((usados / limite) * 100))
                      const tokens = u.tokens_repartidor ?? 0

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
                                  <Bike size={11} /> {tokens} tokens
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Barra de consumo de Tienda */}
                          {u.es_tendero && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                                <span>Consumo mensual ({infoPlan.nombre})</span>
                                <span>{esIlim ? `${usados} pedidos (Ilimitado)` : `${usados} / ${limite} pedidos`}</span>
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

                          {/* Botones rápidos para dar tokens */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0' }}>
                            <span style={{ fontSize: '11px', fontWeight: '800', color: '#334155' }}>
                              Tokens actuales: <strong style={{ color: '#16a34a' }}>{tokens}</strong>
                            </span>
                            <div style={{ display: 'flex', gap: '5px' }}>
                              <button
                                type="button"
                                onClick={() => darTokensRapido(u, 10)}
                                style={st.btnTokenQuick}
                              >
                                <PlusCircle size={12} /> +10
                              </button>
                              <button
                                type="button"
                                onClick={() => darTokensRapido(u, 25)}
                                style={st.btnTokenQuickGold}
                              >
                                <PlusCircle size={12} /> +25
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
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
                {(rolDarPlan === 'tienda' ? planesTienda : planesRepartidor).map((plan) => (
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
                        {Number(plan.precio_actual ?? plan.precio ?? 0) === 0
                          ? 'GRATIS'
                          : formatoCOP(plan.precio_actual ?? plan.precio)}
                      </span>
                      <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#ff441f' }}>Seleccionar →</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div>
                <div style={{ ...st.searchWrap, marginBottom: '8px' }}>
                  <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
                  <input
                    type="text"
                    placeholder="Escribe nombre, tienda, cédula o correo..."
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
    padding: '15px 18px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '2px solid #f59e0b'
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
    gap: '5px',
    padding: '10px 12px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0'
  },
  tab: {
    flex: 1,
    padding: '9px 5px',
    borderRadius: '11px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#64748b',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    whiteSpace: 'nowrap'
  },
  tabActive: {
    flex: 1,
    padding: '9px 5px',
    borderRadius: '11px',
    border: 'none',
    background: 'linear-gradient(135deg, #ff441f 0%, #ff6b35 100%)',
    color: '#ffffff',
    fontSize: '11.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    boxShadow: '0 4px 12px rgba(255, 68, 31, 0.28)',
    whiteSpace: 'nowrap'
  },
  tabBadge: {
    backgroundColor: '#ffffff',
    color: '#ff441f',
    fontSize: '10px',
    fontWeight: '900',
    padding: '1px 6px',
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

  // SUB-MODAL DAR PLAN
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