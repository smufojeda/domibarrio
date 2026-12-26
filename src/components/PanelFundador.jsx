// src/components/PanelFundador.jsx
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import {
  Crown, X, Check, Ban, RefreshCw, Bike, Store, Search,
  Sliders, Users, DollarSign, BarChart3, ShieldCheck,
  Sparkles, Wallet, RotateCcw, FlaskConical, CheckCircle2,
  Gift, ArrowLeft, PlusCircle, Award, ExternalLink, Image as ImageIcon,
  Globe, Database, Edit3, Save, Trash2, Package, Clock,
  HelpCircle, AlertTriangle, ArrowLeftRight, Settings, Zap,
  LayoutGrid, MapPin, ChevronRight, Info, User
} from 'lucide-react'
import {
  PAISES_LATAM,
  obtenerConfigMoneda,
  formatearMoneda,
  detectarPaisPorDispositivo,
  convertirEntreMonedas
} from '../utils/monedasLatam'

const EMAIL_FUNDADOR = 'marlon.ojeda@gmail.com'
const TREINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000

const CSS_RESPONSIVE_FUNDADOR = `
  .pf-shell {
    box-sizing: border-box;
  }
  .pf-shell * {
    box-sizing: border-box;
  }
  .pf-tabs-scroll::-webkit-scrollbar {
    height: 4px;
  }
  .pf-tabs-scroll::-webkit-scrollbar-thumb {
    background: #334155;
    border-radius: 999px;
  }
  .pf-btn-hover {
    transition: transform 0.14s ease, box-shadow 0.14s ease, filter 0.14s ease;
  }
  .pf-btn-hover:hover:not(:disabled) {
    transform: translateY(-1px);
    filter: brightness(1.04);
  }
  .pf-btn-hover:active:not(:disabled) {
    transform: translateY(0px);
  }
@media (max-width: 520px) {
    .pf-shell {
      max-height: 94vh !important;
      border-radius: 22px !important;
    }
    .pf-header {
      padding: 13px 14px 11px !important;
    }
    .pf-country-bar {
      padding: 8px 14px !important;
      flex-wrap: wrap !important;
      gap: 6px !important;
    }
    .pf-country-bar select {
      width: 100% !important;
    }
    .pf-body {
      padding: 12px !important;
      gap: 11px !important;
    }
    .pf-gift-banner {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 12px !important;
      padding: 16px 14px !important;
      height: auto !important;
      min-height: fit-content !important;
    }
    .pf-gift-btn {
      width: 100% !important;
      justify-content: center !important;
    }
    .pf-mode-grid {
      grid-template-columns: 1fr !important;
    }
    .pf-grid-2 {
      grid-template-columns: 1fr !important;
    }
    .pf-grid-3 {
      grid-template-columns: repeat(2, 1fr) !important;
    }
    .pf-user-row {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 8px !important;
    }
    .pf-user-row button {
      width: 100% !important;
      justify-content: center !important;
    }
    .pf-submodal {
      padding: 16px 14px !important;
      border-radius: 20px !important;
    }
    .pf-actions-row {
      flex-direction: column !important;
    }
  }
`

export function esCorreoFundador(email) {
  return String(email || '').trim().toLowerCase() === EMAIL_FUNDADOR
}

export function BotonCentroFundador({ userEmail, pendientesCount = 0, onAbrir }) {
  if (!esCorreoFundador(userEmail)) return null

  return (
    <button type="button" onClick={onAbrir} className="pf-btn-hover" style={stBtn.fundador}>
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Crown size={16} color="#0f172a" strokeWidth={2.5} />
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

function BotonAyuda({ titulo, texto, onAbrir, variant = 'blue' }) {
  const isBlue = variant === 'blue'
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onAbrir({ titulo, texto })
      }}
      style={isBlue ? st.helpIconBtnBlue : st.helpIconBtn}
      title={`¿Qué es ${titulo}?`}
      aria-label={`Ayuda sobre ${titulo}`}
    >
      {isBlue ? <Info size={14} strokeWidth={2.6} /> : <HelpCircle size={15} />}
    </button>
  )
}

const stBtn = {
  fundador: {
    width: '100%',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    color: '#0f172a',
    border: '1.5px solid #d97706',
    padding: '10px 13px',
    borderRadius: '14px',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '6px',
    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)'
  },
  badge: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900',
    padding: '2px 8px',
    borderRadius: '999px'
  },
  proTag: {
    backgroundColor: 'rgba(15, 23, 42, 0.14)',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '7px'
  }
}

export default function PanelFundador({ abierto, onCerrar, userEmail }) {
  const [emailVerificado, setEmailVerificado] = useState('')
  const [tabActiva, setTabActiva] = useState('control')
  const [cargando, setCargando] = useState(false)
  const [guardandoConfig, setGuardandoConfig] = useState(false)
  const [toast, setToast] = useState('')
  const [ayudaModal, setAyudaModal] = useState(null)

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

  // Listas de datos de Supabase
  const [perfiles, setPerfiles] = useState([])
  const [tiendasDb, setTiendasDb] = useState([])
  const [pedidos, setPedidos] = useState([])
  const [productos, setProductos] = useState([])
  const [resenasCount, setResenasCount] = useState(0)
  const [solicitudesDomiCount, setSolicitudesDomiCount] = useState(0)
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

  // Estados de la pestaña "Tablas" (Editor Supabase en vivo)
  const [subTablaActiva, setSubTablaActiva] = useState('perfiles')
  const [busquedaTabla, setBusquedaTabla] = useState('')
  const [perfilEditando, setPerfilEditando] = useState(null)
  const [guardandoPerfilEditado, setGuardandoPerfilEditado] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setEmailVerificado((session?.user?.email || userEmail || '').trim().toLowerCase())
    })
  }, [userEmail, abierto])

  const autorizado = esCorreoFundador(emailVerificado) && esCorreoFundador(userEmail)

  const mostrarAviso = (texto) => {
    setToast(texto)
    setTimeout(() => setToast(''), 3800)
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
    const baseCop = Number(plan?.precio_actual ?? plan?.precio ?? 0)
    if (!baseCop || iso === 'CO') return baseCop
    return convertirEntreMonedas(baseCop, 'CO', iso)
  }

  const obtenerPrecioAnteriorPlanEnPais = (plan, iso = paisEditor) => {
    const mapa = plan?.precios_pais && typeof plan.precios_pais === 'object' ? plan.precios_pais : {}
    if (mapa[iso] && mapa[iso].precio_anterior !== undefined) {
      return Number(mapa[iso].precio_anterior)
    }
    const baseAntCop = Number(plan?.precio_anterior ?? 0)
    if (!baseAntCop || iso === 'CO') return baseAntCop
    return convertirEntreMonedas(baseAntCop, 'CO', iso)
  }

  const calcularDiasRestantesPlan = (venceEn) => {
    if (!venceEn) return null
    const diff = new Date(venceEn).getTime() - Date.now()
    if (Number.isNaN(diff)) return null
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)))
  }

  const cargarTodo = useCallback(async () => {
    if (!autorizado) return
    setCargando(true)
    try {
      const [
        { data: cfg },
        { data: pls },
        { data: listaPerfiles },
        { data: listaTiendas },
        { data: listaSols },
        { data: listaPedidos },
        { data: listaProductos },
        { count: totalResenas },
        { count: totalSolDomi }
      ] = await Promise.all([
        supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
        supabase.from('planes_config').select('*').order('orden', { ascending: true }),
        supabase.from('perfiles').select('*').order('creado_en', { ascending: false }).limit(500),
        supabase.from('tiendas').select('*').limit(500),
        supabase.from('solicitudes_planes').select('*').order('creado_en', { ascending: false }).limit(150),
        supabase.from('pedidos').select('*').order('creado_en', { ascending: false }).limit(2000),
        supabase.from('productos').select('*').order('creado_en', { ascending: false }).limit(500),
        supabase.from('resenas').select('*', { count: 'exact', head: true }),
        supabase.from('solicitudes_domicilio').select('*', { count: 'exact', head: true })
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
      setTiendasDb(listaTiendas || [])
      setSolicitudes(listaSols || [])
      setPedidos(pedidosData || [])
      setProductos(listaProductos || [])
      setResenasCount(totalResenas || 0)
      setSolicitudesDomiCount(totalSolDomi || 0)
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

  const obtenerIdTiendaPedido = (p) =>
    p?.tienda_id || p?.tendero_id || p?.vendedor_id || p?.comercio_id || p?.negocio_id || p?.propietario_id

  const obtenerNombreTiendaPedido = (ped) => {
    const idRef = obtenerIdTiendaPedido(ped)
    if (ped?.nombre_tienda) return ped.nombre_tienda
    if (ped?.tienda_nombre) return ped.tienda_nombre

    const enPerfiles = perfiles.find((u) => u.id === idRef)
    if (enPerfiles?.nombre_tienda) return enPerfiles.nombre_tienda

    const enTiendas = tiendasDb.find((t) => t.id === idRef || t.propietario_id === idRef || t.usuario_id === idRef)
    if (enTiendas) {
      const nom = enTiendas.nombre || enTiendas.nombre_tienda || enTiendas.titulo
      if (nom) return nom
      const dueno = perfiles.find((u) => u.id === (enTiendas.propietario_id || enTiendas.usuario_id || enTiendas.tendero_id))
      if (dueno?.nombre_tienda) return dueno.nombre_tienda
      if (dueno?.nombres) return `${dueno.nombres} ${dueno.apellidos || ''}`.trim()
    }

    if (enPerfiles?.nombres) return `${enPerfiles.nombres} ${enPerfiles.apellidos || ''}`.trim()
    return 'Tienda sin nombre'
  }

  const obtenerCategoriaTienda = (idRef) => {
    const enTiendas = tiendasDb.find(
      (t) => t.id === idRef || t.propietario_id === idRef || t.usuario_id === idRef || t.tendero_id === idRef
    )
    return enTiendas?.categoria_tienda || 'General'
  }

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

  const invertirPreciosPlan = (plan) => {
    const actual = obtenerPrecioPlanEnPais(plan, paisEditor)
    const antes = obtenerPrecioAnteriorPlanEnPais(plan, paisEditor)
    actualizarCampoPlan(plan.codigo, 'precio_actual', antes)
    actualizarCampoPlan(plan.codigo, 'precio_anterior', actual)
    mostrarAviso(`⇄ Precios invertidos en ${plan.nombre}. No olvides presionar Guardar.`)
  }

  const sincronizarTodosLosPaisesDesdeCOP = async () => {
    if (!window.confirm('¿Convertir automáticamente los precios de Colombia (COP) a los demás países de LATAM y guardarlos en la base de datos?')) {
      return
    }
    setGuardandoConfig(true)
    try {
      const codigosPaises = Object.keys(PAISES_LATAM)
      for (const p of planesConfig) {
        const baseCop = Number(obtenerPrecioPlanEnPais(p, 'CO') || p.precio_actual || p.precio || 0)
        const baseAntCop = Number(obtenerPrecioAnteriorPlanEnPais(p, 'CO') || p.precio_anterior || 0)
        const mapaNuevo = { ...(p.precios_pais && typeof p.precios_pais === 'object' ? p.precios_pais : {}) }

        codigosPaises.forEach((iso) => {
          const cfgIso = obtenerConfigMoneda(iso)
          mapaNuevo[iso] = {
            precio_actual: iso === 'CO' ? baseCop : convertirEntreMonedas(baseCop, 'CO', iso),
            precio_anterior: iso === 'CO' ? baseAntCop : convertirEntreMonedas(baseAntCop, 'CO', iso),
            moneda: cfgIso.moneda
          }
        })

        const { error } = await supabase
          .from('planes_config')
          .update({
            precio_actual: baseCop,
            precio: baseCop,
            precio_anterior: baseAntCop,
            precios_pais: mapaNuevo
          })
          .eq('codigo', p.codigo)

        if (error) throw error
      }
      mostrarAviso('🌎 Tarifas convertidas y guardadas para todos los países de LATAM')
      cargarTodo()
    } catch (err) {
      alert('Error sincronizando países: ' + err.message)
    } finally {
      setGuardandoConfig(false)
    }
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
          plan_tienda: 'semilla',
          plan_tienda_vence_en: null
        })
        .eq('id', u.id)
      notificarCambioPerfil(u.id)
    }
    mostrarAviso(`🧹 ${enPrueba.length} cuenta(s) en prueba reiniciadas`)
    cargarTodo()
  }

  const guardarEdicionPerfilSupabase = async (e) => {
    e.preventDefault()
    if (!perfilEditando?.id) return
    setGuardandoPerfilEditado(true)
    try {
      const payload = {
        nombres: (perfilEditando.nombres || '').trim(),
        apellidos: (perfilEditando.apellidos || '').trim(),
        cedula: (perfilEditando.cedula || '').trim(),
        correo: (perfilEditando.correo || '').trim(),
        nombre_tienda: (perfilEditando.nombre_tienda || '').trim() || null,
        direccion_texto: (perfilEditando.direccion_texto || '').trim() || null,
        nequi: (perfilEditando.nequi || '').trim() || null,
        titular_nequi: (perfilEditando.titular_nequi || '').trim() || null,
        daviplata: (perfilEditando.daviplata || '').trim() || null,
        titular_daviplata: (perfilEditando.titular_daviplata || '').trim() || null,
        es_cliente: Boolean(perfilEditando.es_cliente),
        es_tendero: Boolean(perfilEditando.es_tendero),
        es_repartidor: Boolean(perfilEditando.es_repartidor),
        tienda_abierta: Boolean(perfilEditando.tienda_abierta),
        disponible: Boolean(perfilEditando.disponible),
        modo_prueba_activo: Boolean(perfilEditando.modo_prueba_activo),
        plan_tienda: perfilEditando.plan_tienda || 'semilla',
        pedidos_mes_actual: Number(perfilEditando.pedidos_mes_actual) || 0,
        bono_pedidos_tienda: Number(perfilEditando.bono_pedidos_tienda) || 0,
        tokens_repartidor: Number(perfilEditando.tokens_repartidor) || 0,
        pais_codigo: (perfilEditando.pais_codigo || 'CO').toUpperCase(),
        moneda_codigo: (perfilEditando.moneda_codigo || 'COP').toUpperCase(),
        plan_tienda_vence_en: perfilEditando.plan_tienda === 'semilla'
          ? null
          : (perfilEditando.plan_tienda_vence_en || new Date(Date.now() + TREINTA_DIAS_MS).toISOString())
      }

      const { error } = await supabase
        .from('perfiles')
        .update(payload)
        .eq('id', perfilEditando.id)

      if (error) throw error

      setPerfiles((prev) =>
        prev.map((p) => (p.id === perfilEditando.id ? { ...p, ...payload } : p))
      )
      notificarCambioPerfil(perfilEditando.id)
      mostrarAviso(`✅ Perfil de ${payload.nombre_tienda || payload.nombres} actualizado en Supabase`)
      setPerfilEditando(null)
    } catch (err) {
      alert('Error actualizando perfil en Supabase: ' + err.message)
    } finally {
      setGuardandoPerfilEditado(false)
    }
  }

  const cambiarEstadoPedidoDirecto = async (pedidoId, nuevoEstado) => {
    const { error } = await supabase
      .from('pedidos')
      .update({ estado: nuevoEstado })
      .eq('id', pedidoId)
    if (error) {
      alert('Error actualizando estado del pedido: ' + error.message)
      return
    }
    setPedidos((prev) =>
      prev.map((p) => (p.id === pedidoId ? { ...p, estado: nuevoEstado } : p))
    )
    mostrarAviso(`📦 Pedido actualizado a "${nuevoEstado}"`)
  }

  const eliminarRegistroTabla = async (tabla, id, etiqueta) => {
    if (!window.confirm(`¿Eliminar permanentemente "${etiqueta}" de la tabla ${tabla}?`)) return
    const { error } = await supabase.from(tabla).delete().eq('id', id)
    if (error) {
      alert(`Error eliminando en ${tabla}: ` + error.message)
      return
    }
    if (tabla === 'pedidos') setPedidos((prev) => prev.filter((x) => x.id !== id))
    if (tabla === 'productos') setProductos((prev) => prev.filter((x) => x.id !== id))
    mostrarAviso(`🗑️ Registro eliminado de ${tabla}`)
  }

  const alternarDisponibilidadProducto = async (prod) => {
    const campoBool = prod.disponible !== undefined ? 'disponible' : 'activo'
    const nuevoVal = !Boolean(prod[campoBool])
    const { error } = await supabase
      .from('productos')
      .update({ [campoBool]: nuevoVal })
      .eq('id', prod.id)
    if (error) {
      alert('Error actualizando producto: ' + error.message)
      return
    }
    setProductos((prev) =>
      prev.map((x) => (x.id === prod.id ? { ...x, [campoBool]: nuevoVal } : x))
    )
    mostrarAviso(`🛍️ Producto ${nuevoVal ? 'activado' : 'pausado'}`)
  }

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
        const esSemilla = planElegidoDar.codigo === 'semilla'
        const venceEn = esSemilla
          ? null
          : new Date(Date.now() + TREINTA_DIAS_MS).toISOString()

        const { error } = await supabase
          .from('perfiles')
          .update({
            es_tendero: true,
            plan_tienda: planElegidoDar.codigo,
            pedidos_mes_actual: 0,
            plan_tienda_vence_en: venceEn
          })
          .eq('id', usuario.id)
        if (error) throw error
        mostrarAviso(
          esSemilla
            ? `🌱 Plan "${planElegidoDar.nombre}" asignado a ${usuario.nombre_tienda || usuario.nombres}`
            : `🏪 Plan "${planElegidoDar.nombre}" activado por 30 días en ${usuario.nombre_tienda || usuario.nombres}`
        )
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
          const codigoPlan = sol.plan_codigo || 'vecino_pro'
          const venceEn = codigoPlan === 'semilla'
            ? null
            : new Date(Date.now() + TREINTA_DIAS_MS).toISOString()

          await supabase
            .from('perfiles')
            .update({
              es_tendero: true,
              plan_tienda: codigoPlan,
              pedidos_mes_actual: 0,
              plan_tienda_vence_en: venceEn
            })
            .eq('id', sol.usuario_id)
        }
        notificarCambioPerfil(sol.usuario_id)
      }

      mostrarAviso(
        nuevoEstado === 'aprobado'
          ? '✅ Solicitud aprobada y plan activado por 30 días'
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
      (p.cedula || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q)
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
      arranque: { nombre: 'Sin paquete (Arranque)', limite_cantidad: 10 },
      impulso: { nombre: 'Plan Impulso', limite_cantidad: 25 },
      turbo: { nombre: 'Plan Turbo', limite_cantidad: 60 }
    }
    return fallbackNombres[cod] || { nombre: cod, limite_cantidad: 10 }
  }

  const ahora = new Date()
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const hace30Dias = new Date(ahora.getTime() - TREINTA_DIAS_MS)
  const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)

  const obtenerFechaPedido = (p) => {
    const raw = p?.creado_en || p?.created_at || p?.fecha
    if (!raw) return null
    const d = new Date(raw)
    return Number.isNaN(d.getTime()) ? null : d
  }

  const esPedidoCancelado = (p) => String(p?.estado || '').toLowerCase().includes('cancel')
  const esPedidoCompletado = (p) =>
    ['entregado', 'completado', 'finalizado'].includes(String(p?.estado || '').toLowerCase())

  const pedidosValidos = pedidos.filter((p) => !esPedidoCancelado(p))
  const pedidosCancelados = pedidos.filter((p) => esPedidoCancelado(p))
  const pedidosEnCurso = pedidosValidos.filter((p) => !esPedidoCompletado(p))
  const domiciliosCompletados = pedidos.filter((p) => esPedidoCompletado(p))

  const conteoEstadosPedidos = pedidos.reduce((acc, p) => {
    const est = String(p?.estado || 'sin_estado').toLowerCase()
    acc[est] = (acc[est] || 0) + 1
    return acc
  }, {})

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
  const volumenDomiciliosCompletados = domiciliosCompletados.reduce(
    (acc, p) => acc + Number(p.valor_domicilio || p.costo_envio || p.tarifa_domicilio || 0),
    0
  )
  const ticketPromedio = domiciliosCompletados.length > 0
    ? volumenVentasCompletadas / domiciliosCompletados.length
    : 0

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
  const tiendasAbiertasAhora = tiendasLista.filter((t) => t.tienda_abierta)
  const repartidoresLista = perfiles.filter((p) => p.es_repartidor)
  const repartidoresDisponiblesAhora = repartidoresLista.filter((r) => r.disponible)
  const clientesLista = perfiles.filter((p) => p.es_cliente)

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
    .slice(0, 6)

  const topRiders = [...repartidoresLista]
    .map((r) => ({
      ...r,
      entregas30: conteoEntregasPorRider30d[r.id] || 0,
      entregasHist: conteoEntregasPorRiderTotal[r.id] || 0
    }))
    .filter((r) => r.entregasHist > 0)
    .sort((a, b) => b.entregas30 - a.entregas30 || b.entregasHist - a.entregasHist)
    .slice(0, 6)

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
    const esDefault = cod === 'arranque' && !planesRepartidor.some((p) => p.codigo === cod)
    const cantidad = repartidoresLista.filter((r) => (r.plan_repartidor || 'arranque') === cod).length
    return { codigo: cod, nombre: info.nombre, cantidad, esDefault }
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
      const cat = p.es_tendero ? obtenerCategoriaTienda(p.id).toLowerCase() : ''
      return (
        (p.nombres || '').toLowerCase().includes(q) ||
        (p.apellidos || '').toLowerCase().includes(q) ||
        (p.nombre_tienda || '').toLowerCase().includes(q) ||
        (p.correo || '').toLowerCase().includes(q) ||
        cat.includes(q)
      )
    })

  const perfilesTablaFiltrados = busquedaTabla.trim()
    ? filtrarListaUsuarios(busquedaTabla).slice(0, 30)
    : perfiles.slice(0, 25)

  const pedidosTablaFiltrados = pedidos
    .filter((p) => {
      const q = busquedaTabla.trim().toLowerCase()
      if (!q) return true
      const nomTienda = obtenerNombreTiendaPedido(p)
      return (
        String(p.id || '').toLowerCase().includes(q) ||
        String(p.estado || '').toLowerCase().includes(q) ||
        String(p.direccion_entrega || p.direccion || '').toLowerCase().includes(q) ||
        nomTienda.toLowerCase().includes(q)
      )
    })
    .slice(0, 25)

  const productosTablaFiltrados = productos
    .filter((pr) => {
      const q = busquedaTabla.trim().toLowerCase()
      if (!q) return true
      const tienda = perfiles.find((u) => u.id === (pr.tienda_id || pr.tendero_id || pr.usuario_id))
      return (
        String(pr.nombre || pr.titulo || '').toLowerCase().includes(q) ||
        String(pr.categoria || '').toLowerCase().includes(q) ||
        String(tienda?.nombre_tienda || '').toLowerCase().includes(q)
      )
    })
    .slice(0, 25)

  const listaPaisesLatam = Object.entries(PAISES_LATAM).map(([codigo, datos]) => ({
    paisCodigo: codigo,
    ...datos
  }))

  return (
    <div style={st.overlay}>
      <style>{CSS_RESPONSIVE_FUNDADOR}</style>

      <div className="pf-shell" style={st.shell}>
        {/* ZONA SUPERIOR OSCURA (HEADER + PAÍS + TABS) */}
        <div style={st.topDarkZone}>
          {/* ENCABEZADO */}
          <div className="pf-header" style={st.header}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={st.crownBox}>
                <Store size={22} color="#0f172a" strokeWidth={2.4} />
              </div>
              <div>
                <div style={st.exclusiveTag}>
                  <Crown size={12} color="#facc15" fill="#facc15" /> Panel Privado de Fundador
                </div>
                <h2 style={st.title}>
                  Centro de Mando <span style={{ color: '#facc15' }}>DomiBarrio</span>
                </h2>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() =>
                  setAyudaModal({
                    titulo: '¿Cómo funciona este Mega Panel?',
                    texto:
                      'Desde aquí controlas todo DomiBarrio sin entrar a Supabase:\n\n• Control: Prende o apaga el modo gratis/cobro, configura tus cuentas de recaudo y prueba funciones en cuentas específicas.\n• Flujo: Mira tus ventas reales, domicilios completados y el termómetro de crecimiento.\n• Tablas: Edita filas de perfiles, cambia estados de pedidos o pausa productos en vivo.\n• Planes: Revisa quién tiene cada plan y regala pedidos o tokens.\n• Pagos: Aprueba o rechaza comprobantes de pago.\n• Tarifas: Cambia precios y cupos para todos los países de LATAM.\n\nToca cualquier botón de ayuda en el panel para ver una explicación rápida.'
                  })
                }
                className="pf-btn-hover"
                style={st.iconBtn}
                title="Guía rápida del panel"
              >
                <HelpCircle size={17} color="#facc15" />
              </button>
              <button type="button" onClick={cargarTodo} className="pf-btn-hover" style={st.iconBtn} title="Actualizar datos en vivo">
                <RefreshCw size={16} />
              </button>
              <button type="button" onClick={onCerrar} className="pf-btn-hover" style={st.closeBtn} title="Cerrar panel">
                <X size={18} strokeWidth={2.6} />
              </button>
            </div>
          </div>

          {/* BARRA SELECTORA DE PAÍS Y MONEDA LATAM */}
          <div className="pf-country-bar" style={st.countryBar}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', fontWeight: '700', color: '#e2e8f0' }}>
              <Globe size={16} color="#94a3b8" />
              <span>País / Tarifa activa:</span>
            </div>
            <select
              value={paisEditor}
              onChange={(e) => cambiarPaisEditor(e.target.value)}
              style={st.countrySelect}
            >
              {listaPaisesLatam.map((item) => (
                <option key={item.paisCodigo} value={item.paisCodigo}>
                  {item.bandera} {item.pais} ({item.moneda} - {item.simbolo})
                </option>
              ))}
            </select>
          </div>

          {/* NOTIFICACIÓN */}
          {toast && (
            <div style={st.toastBar}>
              <CheckCircle2 size={16} color="#4ade80" />
              <span>{toast}</span>
            </div>
          )}

          {/* MENÚ DE PESTAÑAS ESTILO PÍLDORA */}
          <div className="pf-tabs-scroll" style={st.tabsBar}>
            {[
              { id: 'control', label: 'Control', icon: LayoutGrid },
              { id: 'flujo', label: 'Flujo', icon: BarChart3 },
              { id: 'tablas', label: 'Tablas', icon: Database },
              { id: 'stats', label: 'Planes', icon: MapPin },
              { id: 'postulaciones', label: 'Pagos', icon: Users, badge: pendientesCount },
              { id: 'precios', label: 'Tarifas', icon: DollarSign }
            ].map((t) => {
              const IconComp = t.icon
              const activa = tabActiva === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTabActiva(t.id)}
                  className="pf-btn-hover"
                  style={activa ? st.tabActive : st.tab}
                >
                  <IconComp size={14} strokeWidth={activa ? 2.5 : 2} />
                  <span>{t.label}</span>
                  {t.badge > 0 && <span style={activa ? st.tabBadgeActive : st.tabBadge}>{t.badge}</span>}
                </button>
              )
            })}
          </div>
        </div>

        {/* CUERPO CLARO */}
        <div className="pf-body" style={st.body}>
          {cargando ? (
            <div style={st.emptyState}>Sincronizando tablas de Supabase y métricas del barrio...</div>
          ) : tabActiva === 'control' ? (
            <>
              {/* ACCIÓN RÁPIDA: ASIGNACIÓN DIRECTA */}
              <div className="pf-gift-banner" style={st.giftBanner}>
                <div style={st.giftBannerContent}>
                  <div style={{ fontSize: '16px', fontWeight: '900', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Zap size={17} color="#facc15" fill="#facc15" />
                    <span>Asignación Directa</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setAyudaModal({
                          titulo: 'Asignación Directa',
                          texto: 'Úsalo cuando quieras regalar un plan de 30 días a una tienda o sumar tokens a un domiciliario sin necesidad de que suban comprobante de pago (cortesías, premios o pagos recibidos por fuera).'
                        })
                      }}
                      style={st.helpIconBanner}
                      title="Ayuda sobre Asignación Directa"
                    >
                      ?
                    </button>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#e2e8f0', lineHeight: '1.45', maxWidth: '300px' }}>
                    Activa al instante un plan por 30 días a una tienda o acredita tokens a un domiciliario.
                  </p>
                </div>
                <button type="button" onClick={abrirFlujoDarPlan} className="pf-gift-btn pf-btn-hover" style={st.btnDarPlanMain}>
                  <Gift size={16} />
                  <span>Dar Plan</span>
                  <ChevronRight size={15} strokeWidth={3} />
                </button>
              </div>

              {/* BLOQUE 1: INTERRUPTOR GLOBAL */}
              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div style={st.cardHeader}>
                    <span style={st.iconCircleYellow}>
                      <Settings size={19} color="#0f172a" strokeWidth={2.3} />
                    </span>
                    <div>
                      <h3 style={st.cardTitle}>Modo de Operación Global</h3>
                      <p style={st.cardSub}>Define la regla general para todos los usuarios.</p>
                    </div>
                  </div>
                  <span style={modoSistema !== 'cobro_oficial' ? st.statusCheckGreen : st.statusCheckGray} title="Configuración sincronizada">
                    <Check size={14} strokeWidth={3} />
                  </span>
                </div>

                <div className="pf-mode-grid" style={st.modeGrid}>
                  <button
                    type="button"
                    onClick={() => cambiarModoGlobal('gratis_ilimitado')}
                    className="pf-btn-hover"
                    style={modoSistema !== 'cobro_oficial' ? st.modeCardGreenActive : st.modeCard}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={modoSistema !== 'cobro_oficial' ? st.pillGreen : st.pillMuted}>
                        {modoSistema !== 'cobro_oficial' ? '● ACTIVO' : 'APAGADO'}
                      </span>
                      <span style={modoSistema !== 'cobro_oficial' ? st.radioGreenChecked : st.radioUnchecked}>
                        {modoSistema !== 'cobro_oficial' && <Check size={11} color="#ffffff" strokeWidth={3.5} />}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: '4px' }}>
                      <div style={{ ...st.modeIconWrap, backgroundColor: modoSistema !== 'cobro_oficial' ? '#dcfce7' : '#f1f5f9' }}>
                        <ShieldCheck size={20} color={modoSistema !== 'cobro_oficial' ? '#16a34a' : '#64748b'} strokeWidth={2.3} />
                      </div>
                      <div>
                        <div style={st.modeName}>Modo Gratis Ilimitado</div>
                        <p style={st.modeDesc}>Lanzamiento y crecimiento sin barreras.</p>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => cambiarModoGlobal('cobro_oficial')}
                    className="pf-btn-hover"
                    style={modoSistema === 'cobro_oficial' ? st.modeCardOrangeActive : st.modeCard}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={modoSistema === 'cobro_oficial' ? st.pillOrange : st.pillMuted}>
                        {modoSistema === 'cobro_oficial' ? '● ACTIVO' : 'APAGADO'}
                      </span>
                      <span style={modoSistema === 'cobro_oficial' ? st.radioOrangeChecked : st.radioUnchecked}>
                        {modoSistema === 'cobro_oficial' && <Check size={11} color="#ffffff" strokeWidth={3.5} />}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: '4px' }}>
                      <div style={{ ...st.modeIconWrap, backgroundColor: modoSistema === 'cobro_oficial' ? '#ffedd5' : '#f1f5f9' }}>
                        <Crown size={20} color={modoSistema === 'cobro_oficial' ? '#ea580c' : '#334155'} strokeWidth={2.3} />
                      </div>
                      <div>
                        <div style={st.modeName}>Cobro Oficial Activo</div>
                        <p style={st.modeDesc}>Activa suscripciones y consumo de tokens.</p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* BLOQUE 2: CUENTA DE RECAUDO POR PAÍS */}
              <form onSubmit={guardarRecaudo} style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div style={st.cardHeader}>
                    <span style={st.iconCircleYellow}>
                      <Wallet size={19} color="#0f172a" strokeWidth={2.3} />
                    </span>
                    <div>
                      <h3 style={st.cardTitle}>
                        Cuenta de Recaudo ({paisEditor.toLowerCase()} {cfgMoneda.moneda})
                      </h3>
                      <p style={st.cardSub}>A dónde te transferirán en {cfgMoneda.pais}.</p>
                    </div>
                  </div>
                  <BotonAyuda
                    titulo="Cuenta de Recaudo"
                    texto={`El número de ${nombreBilletera1} / ${nombreBilletera2} y el nombre del titular que guardes aquí se le mostrarán automáticamente a los usuarios de ${cfgMoneda.pais} cuando vayan a "Tu Plan" a pagar una suscripción o paquete de tokens.`}
                    onAbrir={setAyudaModal}
                  />
                </div>

                <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                  <div>
                    <label style={st.label}>
                      <Wallet size={12} color="#64748b" /> Cuenta {nombreBilletera1} / {nombreBilletera2} *
                    </label>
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
                    <label style={st.label}>
                      <User size={12} color="#64748b" /> Nombre del Titular *
                    </label>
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

                <button type="submit" disabled={guardandoConfig} className="pf-btn-hover" style={st.btnDarkGold}>
                  <Save size={16} />
                  <span>{guardandoConfig ? 'Guardando...' : `Guardar Recaudo (${cfgMoneda.moneda})`}</span>
                </button>
              </form>

              {/* BLOQUE 3: LABORATORIO DE PRUEBAS */}
              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div style={st.cardHeader}>
                    <span style={st.iconCirclePurple}>
                      <FlaskConical size={19} color="#6d28d9" strokeWidth={2.3} />
                    </span>
                    <div>
                      <h3 style={st.cardTitle}>Laboratorio de Pruebas ({cuentasEnPruebaActivas.length})</h3>
                      <p style={st.cardSub}>Simula cobros solo en las cuentas que elijas.</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {cuentasEnPruebaActivas.length > 0 && (
                      <button type="button" onClick={resetearDatosPrueba} className="pf-btn-hover" style={st.btnReset} title="Reiniciar contadores">
                        <RotateCcw size={13} /> Reiniciar
                      </button>
                    )}
                    <BotonAyuda
                      titulo="Laboratorio de Pruebas"
                      texto="Aunque el sistema esté en Modo Gratis para todo el mundo, cualquier cuenta con Modo Prueba activo verá los cobros, cupos y avisos reales. Así puedes probar todo sin afectar a tus usuarios."
                      onAbrir={setAyudaModal}
                    />
                  </div>
                </div>

                <div style={st.searchWrap}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '14px' }} />
                  <input
                    type="text"
                    placeholder="Buscar cuenta para activar/quitar prueba..."
                    value={busquedaLab}
                    onChange={(e) => setBusquedaLab(e.target.value)}
                    style={st.searchInput}
                  />
                  {busquedaLab && (
                    <button type="button" onClick={() => setBusquedaLab('')} style={st.clearSearchBtn}>
                      <X size={13} />
                    </button>
                  )}
                </div>

                {listaLabMostrar.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                    {listaLabMostrar.map((u) => {
                      const enPrueba = Boolean(u.modo_prueba_activo)
                      const infoP = obtenerInfoPlanTienda(u.plan_tienda)
                      const cupoTotal = Number(infoP.limite_cantidad || 20) + Number(u.bono_pedidos_tienda || 0)
                      return (
                        <div key={u.id} className="pf-user-row" style={enPrueba ? st.userRowActive : st.userRow}>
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
                            className="pf-btn-hover"
                            style={enPrueba ? st.btnPruebaOn : st.btnPruebaOff}
                          >
                            <FlaskConical size={14} />
                            <span>{enPrueba ? 'En Prueba' : 'Activar'}</span>
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {busquedaLab.trim() && listaLabMostrar.length === 0 && (
                  <div style={{ ...st.cleanEmptyBox, marginTop: '10px' }}>
                    No se encontraron usuarios con ese criterio.
                  </div>
                )}
              </div>
            </>
          ) : tabActiva === 'flujo' ? (
            /* PESTAÑA DE ESTADÍSTICAS DETALLADAS DE FLUJO */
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
                  backgroundImage:
                    nivelFlujo === 'listo'
                      ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
                      : nivelFlujo === 'creciendo'
                        ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                        : 'none'
                }}
              >
                <div style={st.cardHeaderRow}>
                  <span style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a' }}>
                    🌡️ Termómetro para Cobro Oficial
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: '900',
                        padding: '3px 10px',
                        borderRadius: '999px',
                        backgroundColor:
                          nivelFlujo === 'listo' ? '#16a34a' : nivelFlujo === 'creciendo' ? '#d97706' : '#475569',
                        color: '#ffffff'
                      }}
                    >
                      {nivelFlujo === 'listo'
                        ? '🚀 LISTO PARA PAGA'
                        : nivelFlujo === 'creciendo'
                          ? '📈 EN CRECIMIENTO'
                          : '🌱 ETAPA SEMILLA'}
                    </span>
                    <BotonAyuda
                      titulo="Termómetro de Cobro"
                      texto="Mide si ya tienes suficiente movimiento para activar suscripciones:\n• Semilla: Menos de 2 tiendas con 20+ pedidos/mes.\n• Creciendo: 2+ tiendas con 20+ pedidos/mes o 40+ entregas/mes.\n• Listo para paga: 5+ tiendas con 20+ pedidos/mes y 150+ entregas/mes."
                      onAbrir={setAyudaModal}
                    />
                  </div>
                </div>

                <p style={{ margin: '0 0 10px', fontSize: '12.5px', color: '#334155', lineHeight: '1.45' }}>
                  {nivelFlujo === 'listo'
                    ? '¡Excelente momento! Múltiples tiendas superan 20 pedidos/mes y hay alto volumen.'
                    : nivelFlujo === 'creciendo'
                      ? 'El movimiento viene subiendo. Consolida 5+ tiendas con 20+ pedidos/mes antes de cobrar.'
                      : 'Sigue impulsando en Modo Gratis para que las tiendas superen los 20 pedidos al mes.'}
                </p>

                <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '7px' }}>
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

              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div>
                    <h3 style={st.cardTitle}>📡 Radiografía de Tablas</h3>
                    <p style={st.cardSub}>Conteo exacto en vivo desde Supabase.</p>
                  </div>
                  <BotonAyuda
                    titulo="Radiografía de Tablas"
                    texto="Resumen en tiempo real de tus principales tablas: clientes registrados, tiendas abiertas ahora mismo, domiciliarios online, productos en catálogo, reseñas y solicitudes de domicilio."
                    onAbrir={setAyudaModal}
                  />
                </div>

                <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#0f172a' }}>{clientesLista.length}</span>
                    <span style={st.radLbl}>Clientes</span>
                  </div>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#ff441f' }}>
                      {tiendasAbiertasAhora.length} / {tiendasLista.length}
                    </span>
                    <span style={st.radLbl}>Tiendas Abiertas</span>
                  </div>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#16a34a' }}>
                      {repartidoresDisponiblesAhora.length} / {repartidoresLista.length}
                    </span>
                    <span style={st.radLbl}>Domis Online</span>
                  </div>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#0284c7' }}>{productos.length}</span>
                    <span style={st.radLbl}>Productos</span>
                  </div>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#d97706' }}>{resenasCount}</span>
                    <span style={st.radLbl}>Reseñas</span>
                  </div>
                  <div style={st.radBox}>
                    <span style={{ ...st.radNum, color: '#7c3aed' }}>{solicitudesDomiCount}</span>
                    <span style={st.radLbl}>Sol. Domicilio</span>
                  </div>
                </div>
              </div>

              <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
                <div style={{ ...st.card, borderTop: '3.5px solid #ff441f' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: '900', color: '#ff441f' }}>PEDIDOS EN TIENDA</span>
                    <Store size={17} color="#ff441f" />
                  </div>
                  <div style={{ fontSize: '28px', fontWeight: '900', color: '#0f172a', lineHeight: 1.1 }}>
                    {pedidosValidos.length}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700', marginTop: '4px' }}>
                    Hoy: <strong style={{ color: '#0f172a' }}>{pedidosHoy.length}</strong> • 30d: <strong style={{ color: '#0f172a' }}>{pedidos30d.length}</strong>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '3px' }}>
                    En curso: {pedidosEnCurso.length} • Cancelados: {pedidosCancelados.length}
                  </div>
                </div>

                <div style={{ ...st.card, borderTop: '3.5px solid #16a34a' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: '900', color: '#16a34a' }}>ENTREGADOS</span>
                    <Bike size={17} color="#16a34a" />
                  </div>
                  <div style={{ fontSize: '28px', fontWeight: '900', color: '#0f172a', lineHeight: 1.1 }}>
                    {domiciliosCompletados.length}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700', marginTop: '4px' }}>
                    Hoy: <strong style={{ color: '#0f172a' }}>{completadosHoy.length}</strong> • 30d: <strong style={{ color: '#0f172a' }}>{completados30d.length}</strong>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700', marginTop: '3px' }}>
                    🛵 App: {completadosPorAppRider.length} • 🏪 Propio: {completadosPorTienda.length}
                  </div>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ marginBottom: '8px' }}>
                  <h3 style={st.cardTitle}>📊 Pedidos por Estado</h3>
                  <p style={st.cardSub}>Total de filas registradas: {pedidos.length}</p>
                </div>
                {Object.keys(conteoEstadosPedidos).length === 0 ? (
                  <div style={st.cleanEmptyBox}>Sin registros en la tabla pedidos.</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {Object.entries(conteoEstadosPedidos).map(([estado, cant]) => (
                      <span key={estado} style={st.stateChip}>
                        <strong style={{ textTransform: 'uppercase' }}>{estado}:</strong> {cant}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#64748b', textTransform: 'uppercase' }}>
                      Ventas completadas ({cfgMoneda.moneda})
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#16a34a', marginTop: '2px' }}>
                      {fmt(volumenVentasCompletadas)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                      Ticket promedio: <strong>{fmt(ticketPromedio)}</strong> • Envíos: <strong>{fmt(volumenDomiciliosCompletados)}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={st.pillGreen}>
                      {pedidosValidos.length > 0
                        ? `${Math.round((domiciliosCompletados.length / pedidosValidos.length) * 100)}% efectividad`
                        : 'Sin pedidos aún'}
                    </span>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '5px' }}>
                      {tiendasLista.length} tiendas • {repartidoresLista.length} domis
                    </div>
                  </div>
                </div>
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '8px' }}>
                  <Store size={17} color="#ff441f" />
                  <div>
                    <h3 style={st.cardTitle}>Top Tiendas</h3>
                    <p style={st.cardSub}>Pedidos recibidos (últimos 30 días vs. histórico).</p>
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
                              <div style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {t.nombre_tienda || `${t.nombres || ''} ${t.apellidos || ''}`.trim()}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>
                                Plan: <strong>{infoP.nombre}</strong> • Cat.: <strong>{obtenerCategoriaTienda(t.id)}</strong> • Hist.: {t.pedidosHist}
                              </div>
                            </div>
                          </div>
                          <span style={superaGratis ? st.pillOrange : st.limitPill}>
                            {t.pedidos30} ped / 30d
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '8px' }}>
                  <Bike size={17} color="#16a34a" />
                  <div>
                    <h3 style={st.cardTitle}>Top Domiciliarios</h3>
                    <p style={st.cardSub}>Entregas completadas en la app.</p>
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
                            <div style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {`${r.nombres || ''} ${r.apellidos || ''}`.trim() || r.correo}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              Saldo: <strong>{r.tokens_repartidor ?? 0} tok.</strong> • Hist.: {r.entregasHist}
                            </div>
                          </div>
                        </div>
                        <span style={st.limitPillGreen}>
                          {r.entregas30} ent / 30d
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '8px' }}>
                  <Clock size={17} color="#0284c7" />
                  <div>
                    <h3 style={st.cardTitle}>Actividad Reciente (Últimos 12 Pedidos)</h3>
                    <p style={st.cardSub}>Cruza automáticamente las tablas `pedidos`, `tiendas` y `perfiles`.</p>
                  </div>
                </div>

                {pedidos.length === 0 ? (
                  <div style={st.cleanEmptyBox}>No hay pedidos registrados todavía.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {pedidos.slice(0, 12).map((ped) => {
                      const nombreTienda = obtenerNombreTiendaPedido(ped)
                      const riderObj = perfiles.find((u) => u.id === ped.repartidor_id)
                      const fechaPed = obtenerFechaPedido(ped)
                      const totalPed = Number(ped.total || ped.valor_total || ped.total_productos || 0)
                      return (
                        <div key={ped.id} style={st.feedRow}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              🏪 {nombreTienda} • <span style={{ color: '#16a34a' }}>{fmt(totalPed)}</span>
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                              {fechaPed ? fechaPed.toLocaleString(cfgMoneda.locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                              {riderObj ? ` • 🛵 ${riderObj.nombres}` : ' • Reparto propio'}
                            </div>
                          </div>
                          <span style={st.stateChipMini}>
                            {String(ped.estado || 'pendiente').toUpperCase()}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : tabActiva === 'tablas' ? (
            /* PESTAÑA DE EDICIÓN DIRECTA DE TABLAS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Database size={18} color="#ea580c" />
                    <div>
                      <h3 style={st.cardTitle}>Editor de Tablas Supabase</h3>
                      <p style={st.cardSub}>Modifica perfiles, pedidos y productos en vivo.</p>
                    </div>
                  </div>
                  <BotonAyuda
                    titulo="Editor de Tablas"
                    texto="Desde aquí puedes editar cualquier columna de 'perfiles', cambiar el estado de un pedido o pausar/eliminar productos sin necesidad de abrir el panel web de Supabase."
                    onAbrir={setAyudaModal}
                  />
                </div>

                <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '10px' }}>
                  <button
                    type="button"
                    onClick={() => { setSubTablaActiva('perfiles'); setBusquedaTabla('') }}
                    className="pf-btn-hover"
                    style={subTablaActiva === 'perfiles' ? st.filterPillActive : st.filterPill}
                  >
                    👤 perfiles ({perfiles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSubTablaActiva('pedidos'); setBusquedaTabla('') }}
                    className="pf-btn-hover"
                    style={subTablaActiva === 'pedidos' ? st.filterPillActive : st.filterPill}
                  >
                    📦 pedidos ({pedidos.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSubTablaActiva('productos'); setBusquedaTabla('') }}
                    className="pf-btn-hover"
                    style={subTablaActiva === 'productos' ? st.filterPillActive : st.filterPill}
                  >
                    🛍️ productos ({productos.length})
                  </button>
                </div>

                <div style={st.searchWrap}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '14px' }} />
                  <input
                    type="text"
                    placeholder={
                      subTablaActiva === 'perfiles'
                        ? 'Buscar por nombre, tienda, correo, cédula o ID...'
                        : subTablaActiva === 'pedidos'
                          ? 'Buscar pedido por tienda, estado, dirección o ID...'
                          : 'Buscar producto por nombre, categoría o tienda...'
                    }
                    value={busquedaTabla}
                    onChange={(e) => setBusquedaTabla(e.target.value)}
                    style={st.searchInput}
                  />
                  {busquedaTabla && (
                    <button type="button" onClick={() => setBusquedaTabla('')} style={st.clearSearchBtn}>
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {subTablaActiva === 'perfiles' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {perfilesTablaFiltrados.map((u) => (
                    <div key={u.id} style={st.card}>
                      <div className="pf-user-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>
                              {u.nombre_tienda || `${u.nombres || ''} ${u.apellidos || ''}`.trim() || 'Sin nombre'}
                            </strong>
                            {u.es_tendero && <span style={st.roleBadgeStore}>Tienda</span>}
                            {u.es_tendero && (
                              <span style={st.stateChipMini}>{obtenerCategoriaTienda(u.id)}</span>
                            )}
                            {u.es_repartidor && <span style={st.roleBadgeRider}>Domi</span>}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            {u.correo} • ID: <code>{String(u.id).slice(0, 8)}...</code>
                          </div>
                          <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                            Plan: <strong>{u.plan_tienda || 'semilla'}</strong> ({u.pedidos_mes_actual || 0} ped, +{u.bono_pedidos_tienda || 0} bono) • Tokens: <strong>{u.tokens_repartidor ?? 0}</strong> • {u.pais_codigo || 'CO'}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPerfilEditando({ ...u })}
                          className="pf-btn-hover"
                          style={st.btnEditRow}
                        >
                          <Edit3 size={14} /> Editar fila
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : subTablaActiva === 'pedidos' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {pedidosTablaFiltrados.map((ped) => {
                    const nombreTienda = obtenerNombreTiendaPedido(ped)
                    const clienteObj = perfiles.find((u) => u.id === (ped.cliente_id || ped.usuario_id))
                    const totalPed = Number(ped.total || ped.valor_total || ped.total_productos || 0)
                    return (
                      <div key={ped.id} style={st.card}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <div>
                            <strong style={{ fontSize: '14px', color: '#0f172a' }}>
                              🏪 {nombreTienda}
                            </strong>
                            <span style={{ fontSize: '11.5px', color: '#64748b', display: 'block' }}>
                              Cliente: {clienteObj ? `${clienteObj.nombres || ''} ${clienteObj.apellidos || ''}`.trim() : 'N/A'} • Total: <strong style={{ color: '#16a34a' }}>{fmt(totalPed)}</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarRegistroTabla('pedidos', ped.id, `Pedido ${String(ped.id).slice(0, 6)}`)}
                            className="pf-btn-hover"
                            style={st.btnDeleteMini}
                            title="Eliminar pedido"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '6px', borderTop: '1px dashed #e2e8f0' }}>
                          <span style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
                            Cambiar estado en DB:
                          </span>
                          <select
                            value={ped.estado || 'pendiente'}
                            onChange={(e) => cambiarEstadoPedidoDirecto(ped.id, e.target.value)}
                            style={st.miniSelect}
                          >
                            <option value="pendiente">pendiente</option>
                            <option value="aceptado">aceptado</option>
                            <option value="preparando">preparando</option>
                            <option value="en_camino">en_camino</option>
                            <option value="entregado">entregado</option>
                            <option value="cancelado">cancelado</option>
                          </select>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {productosTablaFiltrados.map((pr) => {
                    const tiendaObj = perfiles.find((u) => u.id === (pr.tienda_id || pr.tendero_id || pr.usuario_id))
                    const activo = pr.disponible !== undefined ? Boolean(pr.disponible) : Boolean(pr.activo ?? true)
                    return (
                      <div key={pr.id} style={st.card}>
                        <div className="pf-user-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <Package size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                              {pr.nombre || pr.titulo || 'Producto'}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              Tienda: <strong>{tiendaObj?.nombre_tienda || 'N/A'}</strong> • Precio: <strong style={{ color: '#16a34a' }}>{fmt(pr.precio || 0)}</strong>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => alternarDisponibilidadProducto(pr)}
                              className="pf-btn-hover"
                              style={activo ? st.btnTokenQuick : st.btnReject}
                            >
                              {activo ? 'Activo' : 'Pausado'}
                            </button>
                            <button
                              type="button"
                              onClick={() => eliminarRegistroTabla('productos', pr.id, pr.nombre || 'producto')}
                              className="pf-btn-hover"
                              style={st.btnDeleteMini}
                              title="Eliminar producto"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : tabActiva === 'stats' ? (
            /* PESTAÑA DE PLANES Y CUENTAS */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <div style={st.miniStat}>
                  <span style={st.miniStatNum}>{perfiles.length}</span>
                  <span style={st.miniStatLbl}>Total Vecinos</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#ff441f' }}>{tiendasLista.length}</span>
                  <span style={st.miniStatLbl}>Tiendas</span>
                </div>
                <div style={st.miniStat}>
                  <span style={{ ...st.miniStatNum, color: '#16a34a' }}>{repartidoresLista.length}</span>
                  <span style={st.miniStatLbl}>Domiciliarios</span>
                </div>
              </div>

              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div>
                    <h3 style={st.cardTitle}>Distribución por Planes</h3>
                    <p style={st.cardSub}>Toca un plan para filtrar y ver qué cuentas lo tienen.</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {filtroPlanCodigo !== 'todos' && (
                      <button type="button" onClick={() => setFiltroPlanCodigo('todos')} style={st.btnReset}>
                        Ver todos
                      </button>
                    )}
                    <BotonAyuda
                      titulo="Distribución por Planes"
                      texto="Muestra cuántas tiendas y domiciliarios están en cada plan. La tarjeta 'Sin paquete (Arranque)' agrupa automáticamente a los repartidores que aún no han comprado tokens (no es un plan editable en Tarifas)."
                      onAbrir={setAyudaModal}
                    />
                  </div>
                </div>

                <div style={{ fontSize: '12px', fontWeight: '900', color: '#ff441f', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Store size={13} /> PLANES DE TIENDAS
                </div>
                <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px', marginBottom: '10px' }}>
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
                        className="pf-btn-hover"
                        style={activo ? st.planSummaryCardActive : st.planSummaryCard}
                      >
                        <span style={{ fontSize: '19px', fontWeight: '900', color: activo ? '#ffffff' : '#0f172a' }}>
                          {item.cantidad}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: activo ? '#ffedd5' : '#475569', lineHeight: 1.2 }}>
                          {item.nombre}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div style={{ fontSize: '12px', fontWeight: '900', color: '#16a34a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Bike size={13} /> PLANES DE DOMICILIARIOS
                </div>
                <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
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
                        className="pf-btn-hover"
                        style={activo ? st.planSummaryCardGreenActive : st.planSummaryCard}
                      >
                        <span style={{ fontSize: '19px', fontWeight: '900', color: activo ? '#ffffff' : '#0f172a' }}>
                          {item.cantidad}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: activo ? '#dcfce7' : '#475569', lineHeight: 1.2 }}>
                          {item.nombre}
                        </span>
                        {item.esDefault && (
                          <span style={{ fontSize: '9.5px', fontWeight: '900', color: activo ? '#dcfce7' : '#64748b', backgroundColor: activo ? 'rgba(0,0,0,0.2)' : '#e2e8f0', padding: '1px 6px', borderRadius: '999px' }}>
                            Por defecto
                          </span>
                        )}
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
                        <span style={{ color: '#ff441f', fontSize: '12.5px', marginLeft: '6px' }}>
- Filtro: {filtroPlanCodigo}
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
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '14px' }} />
                  <input
                    type="text"
                    placeholder="Filtrar por tienda, nombre, correo o categoría..."
                    value={busquedaMetricas}
                    onChange={(e) => setBusquedaMetricas(e.target.value)}
                    style={st.searchInput}
                  />
                </div>

                {usuariosMetricas.length === 0 ? (
                  <p style={{ textAlign: 'center', fontSize: '13.5px', color: '#64748b', margin: '12px 0' }}>
                    No se encontraron tiendas o domiciliarios con ese filtro.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {usuariosMetricas.map((u) => {
                      const infoPlan = obtenerInfoPlanTienda(u.plan_tienda)
                      const usados = Number(u.pedidos_mes_actual || 0)
                      const bonoTienda = Number(u.bono_pedidos_tienda || 0)
                      const limiteBase = Number(infoPlan.limite_cantidad || 20)
                      const limite = limiteBase + bonoTienda
                      const esIlim = limiteBase >= 999999
                      const pct = esIlim ? 100 : Math.min(100, Math.round((usados / Math.max(1, limite)) * 100))
                      const tokens = u.tokens_repartidor ?? 0
                      const pedidosRealesTienda = Math.max(conteoPedidosPorTiendaTotal[u.id] || 0, usados)
                      const entregasRealesRider = conteoEntregasPorRiderTotal[u.id] || 0
                      const diasRestantes = (u.plan_tienda && u.plan_tienda !== 'semilla')
                        ? calcularDiasRestantesPlan(u.plan_tienda_vence_en)
                        : null

                      return (
                        <div key={u.id} style={st.metricUserCard}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                            <div>
                              <div style={{ fontSize: '14.5px', fontWeight: '900', color: '#0f172a' }}>
                                {u.nombre_tienda || `${u.nombres || ''} ${u.apellidos || ''}`.trim()}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>{u.correo}</div>
                            </div>

                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {u.es_tendero && (
                                <span style={st.roleBadgeStore}>
                                  <Store size={12} /> {infoPlan.nombre}
                                  {diasRestantes !== null ? ` (${diasRestantes}d)` : ''}
                                </span>
                              )}
                              {u.es_tendero && (
                                <span style={st.stateChipMini}>
                                  {obtenerCategoriaTienda(u.id)}
                                </span>
                              )}
                              {u.es_repartidor && (
                                <span style={st.roleBadgeRider}>
                                  <Bike size={12} /> {tokens} tok.
                                </span>
                              )}
                            </div>
                          </div>

                          {u.es_tendero && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '3px', flexWrap: 'wrap', gap: '4px' }}>
                                <span>Mes actual • Reales hist.: {pedidosRealesTienda}</span>
                                <span>
                                  {esIlim
                                    ? `${usados} pedidos (Ilimitado)`
                                    : `${usados} / ${limite} pedidos${bonoTienda > 0 ? ` (+${bonoTienda})` : ''}`}
                                </span>
                              </div>
                              <div style={{ height: '7px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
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

                          {u.es_tendero && !esIlim && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0', flexWrap: 'wrap', gap: '6px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '800', color: '#334155' }}>
                                Regalar cupo tienda:
                              </span>
                              <div style={{ display: 'flex', gap: '5px' }}>
                                <button
                                  type="button"
                                  onClick={() => darPedidosExtraTienda(u, 10)}
                                  className="pf-btn-hover"
                                  style={{ ...st.btnTokenQuick, borderColor: '#fed7aa', backgroundColor: '#fff7ed', color: '#c2410c' }}
                                >
                                  <PlusCircle size={13} /> +10 ped.
                                </button>
                                <button
                                  type="button"
                                  onClick={() => darPedidosExtraTienda(u, 25)}
                                  className="pf-btn-hover"
                                  style={st.btnTokenQuickGold}
                                >
                                  <PlusCircle size={13} /> +25 ped.
                                </button>
                              </div>
                            </div>
                          )}

                          {(u.es_repartidor || !u.es_tendero) && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '9px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0', flexWrap: 'wrap', gap: '6px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '800', color: '#334155' }}>
                                Tokens: <strong style={{ color: '#16a34a' }}>{tokens}</strong>
                                {u.es_repartidor && <span style={{ color: '#64748b' }}> • {entregasRealesRider} ent.</span>}
                              </span>
                              <div style={{ display: 'flex', gap: '5px' }}>
                                <button type="button" onClick={() => darTokensRapido(u, 10)} className="pf-btn-hover" style={st.btnTokenQuick}>
                                  <PlusCircle size={13} /> +10 tok.
                                </button>
                                <button type="button" onClick={() => darTokensRapido(u, 25)} className="pf-btn-hover" style={st.btnTokenQuickGold}>
                                  <PlusCircle size={13} /> +25 tok.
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
                <div style={st.cardHeaderRow}>
                  <div>
                    <h3 style={st.cardTitle}>Verificación de Comprobantes</h3>
                    <p style={st.cardSub}>Revisa el pago antes de aprobar.</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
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
                    <BotonAyuda
                      titulo="Verificación de Comprobantes"
                      texto="Cuando una tienda o domiciliario sube un comprobante de pago desde 'Tu Plan', aparece aquí. Al presionar 'Aprobar y activar', se le enciende el plan por 30 días o se le suman los tokens automáticamente."
                      onAbrir={setAyudaModal}
                    />
                  </div>
                </div>
              </div>

              {solicitudesMostrar.length === 0 ? (
                <div style={st.card}>
                  <p style={{ margin: 0, textAlign: 'center', color: '#64748b', fontSize: '14px', fontWeight: '600', padding: '12px 0' }}>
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {rolSol === 'repartidor' ? <Bike size={17} color="#16a34a" /> : <Store size={17} color="#ff441f" />}
                          <div>
                            <strong style={{ fontSize: '15px', color: '#0f172a', display: 'block' }}>{nombreMostrar}</strong>
                            <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748b' }}>
                              {cfgSol.bandera} {rolSol === 'repartidor' ? 'REPARTIDOR' : 'TIENDA'} • {new Date(sol.creado_en).toLocaleString(cfgSol.locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: '900',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            backgroundColor: sol.estado === 'aprobado' ? '#dcfce7' : sol.estado === 'rechazado' ? '#fee2e2' : '#fef3c7',
                            color: sol.estado === 'aprobado' ? '#15803d' : sol.estado === 'rechazado' ? '#b91c1c' : '#b45309'
                          }}
                        >
                          {(sol.estado || 'pendiente').toUpperCase()}
                        </span>
                      </div>

                      <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '11px', fontSize: '13.5px', color: '#334155', lineHeight: '1.55' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                          <span>Plan: <strong>{sol.plan_nombre || sol.plan_codigo}</strong></span>
                          <span style={{ color: '#16a34a', fontWeight: '900', fontSize: '16px' }}>
                            {formatearMoneda(montoMostrar, cfgSol.paisCodigo)} ({cfgSol.moneda})
                          </span>
                        </div>
                        <div>📱 WhatsApp: <strong>{sol.telefono_whatsapp}</strong> • 🪪 Documento: <strong>{sol.cedula}</strong></div>
                        {sol.mensaje_usuario && (
                          <div style={{ marginTop: '4px', padding: '6px 9px', backgroundColor: '#fffbeb', borderRadius: '8px', color: '#78350f', fontSize: '12.5px' }}>
                            💬 "{sol.mensaje_usuario}"
                          </div>
                        )}
                      </div>

                      {sol.comprobante_url && (
                        <button type="button" onClick={() => setComprobanteModalUrl(sol.comprobante_url)} className="pf-btn-hover" style={st.btnVerComprobante}>
                          <ImageIcon size={15} /> Ver captura del comprobante <ExternalLink size={13} />
                        </button>
                      )}

                      {sol.estado === 'pendiente' && (
                        <div className="pf-actions-row" style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                          <button type="button" onClick={() => gestionarSolicitud(sol, 'aprobado')} className="pf-btn-hover" style={st.btnApprove}>
                            <Check size={16} /> Aprobar y activar
                          </button>
                          <button type="button" onClick={() => gestionarSolicitud(sol, 'rechazado')} className="pf-btn-hover" style={st.btnReject}>
                            <Ban size={16} /> Rechazar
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
              <div style={st.card}>
                <div style={st.cardHeaderRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Store size={18} color="#ff441f" />
                    <div>
                      <h3 style={st.cardTitle}>Suscripciones Tiendas ({cfgMoneda.bandera} {cfgMoneda.moneda})</h3>
                      <p style={st.cardSub}>Usa 999999 en Cupo Pedidos para hacerlo ilimitado.</p>
                    </div>
                  </div>
                  <BotonAyuda
                    titulo="Tarifas y Precio 'Antes'"
                    texto="• Precio: Es el valor real que paga el usuario.\n• Antes: Es el precio tachado de referencia. Siempre debe ser MAYOR al Precio para que se vea como descuento real (si está al revés, te saldrá un botón para invertirlos)."
                    onAbrir={setAyudaModal}
                  />
                </div>

                {planesTienda.length === 0 ? (
                  <p style={{ fontSize: '13.5px', color: '#64748b', margin: 0 }}>
                    No se encontraron planes de tienda en <code>planes_config</code>.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {planesTienda.map((plan) => {
                      const precioAct = Number(obtenerPrecioPlanEnPais(plan, paisEditor) || 0)
                      const precioAnt = Number(obtenerPrecioAnteriorPlanEnPais(plan, paisEditor) || 0)
                      const descuentoInvertido = precioAnt > 0 && precioAct > precioAnt
                      return (
                        <div
                          key={plan.codigo}
                          style={{
                            ...st.planEditCard,
                            border: descuentoInvertido ? '1.5px solid #ef4444' : '1.5px solid #e2e8f0'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '4px' }}>
                            <span style={{ fontSize: '14.5px', fontWeight: '900', color: '#0f172a' }}>
                              {plan.nombre} <small style={{ color: '#64748b' }}>({plan.codigo})</small>
                            </span>
                            <span style={st.limitPill}>
                              {Number(plan.limite_cantidad) >= 999999 ? 'Ilimitado' : `${plan.limite_cantidad} ped/mes`}
                            </span>
                          </div>

                          {descuentoInvertido && (
                            <div style={st.warnInvertBox}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <AlertTriangle size={14} /> El precio actual es mayor que el "Antes".
                              </span>
                              <button
                                type="button"
                                onClick={() => invertirPreciosPlan(plan)}
                                className="pf-btn-hover"
                                style={st.btnInvertMini}
                              >
                                <ArrowLeftRight size={12} /> Invertir
                              </button>
                            </div>
                          )}

                          <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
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
                      )
                    })}
                  </div>
                )}
              </div>

              <div style={st.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Bike size={18} color="#16a34a" />
                  <div>
                    <h3 style={st.cardTitle}>Paquetes de Tokens ({cfgMoneda.bandera} {cfgMoneda.moneda})</h3>
                    <p style={st.cardSub}>Cada domicilio entregado consume 1 token.</p>
                  </div>
                </div>

                {planesRepartidor.length === 0 ? (
                  <p style={{ fontSize: '13.5px', color: '#64748b', margin: 0 }}>
                    No se encontraron paquetes de repartidor en <code>planes_config</code>.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {planesRepartidor.map((pack) => {
                      const precioAct = Number(obtenerPrecioPlanEnPais(pack, paisEditor) || 0)
                      const precioAnt = Number(obtenerPrecioAnteriorPlanEnPais(pack, paisEditor) || 0)
                      const descuentoInvertido = precioAnt > 0 && precioAct > precioAnt
                      return (
                        <div
                          key={pack.codigo}
                          style={{
                            ...st.planEditCard,
                            border: descuentoInvertido ? '1.5px solid #ef4444' : '1.5px solid #e2e8f0'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '4px' }}>
                            <span style={{ fontSize: '14.5px', fontWeight: '900', color: '#0f172a' }}>
                              {pack.nombre} <small style={{ color: '#64748b' }}>({pack.codigo})</small>
                            </span>
                            <span style={st.limitPillGreen}>+{pack.limite_cantidad} tokens</span>
                          </div>

                          {descuentoInvertido && (
                            <div style={st.warnInvertBox}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <AlertTriangle size={14} /> El precio actual es mayor que el "Antes".
                              </span>
                              <button
                                type="button"
                                onClick={() => invertirPreciosPlan(pack)}
                                className="pf-btn-hover"
                                style={st.btnInvertMini}
                              >
                                <ArrowLeftRight size={12} /> Invertir
                              </button>
                            </div>
                          )}

                          <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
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
                      )
                    })}
                  </div>
                )}
              </div>

              <button type="submit" disabled={guardandoConfig} className="pf-btn-hover" style={st.btnDarkGold}>
                <DollarSign size={16} />
                <span>
                  {guardandoConfig
                    ? 'Guardando cambios...'
                    : `Guardar Planes y Tarifas (${cfgMoneda.bandera} ${cfgMoneda.moneda})`}
                </span>
              </button>

              <button
                type="button"
                disabled={guardandoConfig}
                onClick={sincronizarTodosLosPaisesDesdeCOP}
                className="pf-btn-hover"
                style={st.btnSyncAll}
              >
                <Globe size={16} />
                <span>Convertir precios de COP a todos los países y guardar</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* MODAL DE AYUDA CONTEXTUAL "?" */}
      {ayudaModal && (
        <div style={st.subModalOverlay} onClick={() => setAyudaModal(null)}>
          <div className="pf-submodal" style={{ ...st.subModalBox, maxWidth: '410px', borderColor: '#38bdf8' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HelpCircle size={18} />
                </div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
                  {ayudaModal.titulo}
                </h3>
              </div>
              <button type="button" onClick={() => setAyudaModal(null)} style={st.closeBtn}>
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: '0 0 14px', fontSize: '13.5px', color: '#334155', lineHeight: '1.55', whiteSpace: 'pre-line' }}>
              {ayudaModal.texto}
            </p>
            <button type="button" onClick={() => setAyudaModal(null)} className="pf-btn-hover" style={{ ...st.btnDarkGold, border: 'none', backgroundColor: '#0284c7' }}>
              ¡Entendido!
            </button>
          </div>
        </div>
      )}

      {/* MODAL EDITOR DE FILA COMPLETA DE PERFIL */}
      {perfilEditando && (
        <div style={st.subModalOverlay} onClick={() => setPerfilEditando(null)}>
          <form
            onSubmit={guardarEdicionPerfilSupabase}
            className="pf-submodal"
            style={{ ...st.subModalBox, maxWidth: '490px', maxHeight: '88vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', fontWeight: '900', color: '#ea580c', textTransform: 'uppercase' }}>
                  Tabla `perfiles` • ID: {String(perfilEditando.id).slice(0, 12)}...
                </span>
                <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: '900', color: '#0f172a' }}>
                  Editar Registro en Supabase
                </h3>
              </div>
              <button type="button" onClick={() => setPerfilEditando(null)} style={st.closeBtn}>
                <X size={16} />
              </button>
            </div>

            <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <div>
                <label style={st.label}>Nombres</label>
                <input
                  type="text"
                  value={perfilEditando.nombres || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, nombres: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>Apellidos</label>
                <input
                  type="text"
                  value={perfilEditando.apellidos || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, apellidos: e.target.value })}
                  style={st.input}
                />
              </div>
            </div>

            <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <div>
                <label style={st.label}>Nombre Tienda</label>
                <input
                  type="text"
                  value={perfilEditando.nombre_tienda || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, nombre_tienda: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>Cédula / Documento</label>
                <input
                  type="text"
                  value={perfilEditando.cedula || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, cedula: e.target.value })}
                  style={st.input}
                />
              </div>
            </div>

            <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <div>
                <label style={st.label}>Correo</label>
                <input
                  type="email"
                  value={perfilEditando.correo || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, correo: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>Dirección</label>
                <input
                  type="text"
                  value={perfilEditando.direccion_texto || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, direccion_texto: e.target.value })}
                  style={st.input}
                />
              </div>
            </div>

            <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <div>
                <label style={st.label}>Nequi</label>
                <input
                  type="text"
                  value={perfilEditando.nequi || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, nequi: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>Daviplata</label>
                <input
                  type="text"
                  value={perfilEditando.daviplata || ''}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, daviplata: e.target.value })}
                  style={st.input}
                />
              </div>
            </div>

            <div style={{ backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '13px', padding: '10px', marginBottom: '8px' }}>
              <div style={{ fontSize: '12px', fontWeight: '900', color: '#334155', marginBottom: '6px' }}>
                Roles y Estados Activos:
              </div>
              <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', fontSize: '12.5px', fontWeight: '700' }}>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.es_cliente)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, es_cliente: e.target.checked })}
                  />
                  es_cliente
                </label>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.es_tendero)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, es_tendero: e.target.checked })}
                  />
                  es_tendero
                </label>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.es_repartidor)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, es_repartidor: e.target.checked })}
                  />
                  es_repartidor
                </label>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.tienda_abierta)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, tienda_abierta: e.target.checked })}
                  />
                  tienda_abierta
                </label>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.disponible)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, disponible: e.target.checked })}
                  />
                  disponible
                </label>
                <label style={st.checkLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(perfilEditando.modo_prueba_activo)}
                    onChange={(e) => setPerfilEditando({ ...perfilEditando, modo_prueba_activo: e.target.checked })}
                  />
                  modo_prueba
                </label>
              </div>
            </div>

            <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <div>
                <label style={st.label}>plan_tienda</label>
                <select
                  value={perfilEditando.plan_tienda || 'semilla'}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, plan_tienda: e.target.value })}
                  style={st.input}
                >
                  <option value="semilla">semilla (Gratis)</option>
                  <option value="vecino_pro">vecino_pro</option>
                  <option value="lider_barrio">lider_barrio</option>
                </select>
              </div>
              <div>
                <label style={st.label}>tokens_repartidor</label>
                <input
                  type="number"
                  value={perfilEditando.tokens_repartidor ?? 0}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, tokens_repartidor: e.target.value })}
                  style={st.input}
                />
              </div>
            </div>

            <div className="pf-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '12px' }}>
              <div>
                <label style={st.label}>pedidos_mes_actual</label>
                <input
                  type="number"
                  value={perfilEditando.pedidos_mes_actual ?? 0}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, pedidos_mes_actual: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>bono_pedidos_tienda</label>
                <input
                  type="number"
                  value={perfilEditando.bono_pedidos_tienda ?? 0}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, bono_pedidos_tienda: e.target.value })}
                  style={st.input}
                />
              </div>
              <div>
                <label style={st.label}>pais_codigo</label>
                <input
                  type="text"
                  maxLength={2}
                  value={perfilEditando.pais_codigo || 'CO'}
                  onChange={(e) => setPerfilEditando({ ...perfilEditando, pais_codigo: e.target.value.toUpperCase() })}
                  style={st.input}
                />
              </div>
            </div>

            <button type="submit" disabled={guardandoPerfilEditado} className="pf-btn-hover" style={st.btnDarkGold}>
              <Save size={16} />
              <span>{guardandoPerfilEditado ? 'Guardando en Supabase...' : 'Guardar Cambios en Supabase'}</span>
            </button>
          </form>
        </div>
      )}

      {/* MODAL PARA VER COMPROBANTE EN GRANDE */}
      {comprobanteModalUrl && (
        <div style={st.subModalOverlay} onClick={() => setComprobanteModalUrl(null)}>
          <div className="pf-submodal" style={{ ...st.subModalBox, maxWidth: '420px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>Comprobante de Pago</strong>
              <button type="button" onClick={() => setComprobanteModalUrl(null)} style={st.closeBtn}>
                <X size={16} />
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

      {/* MODAL PASO A PASO: DAR PLAN */}
      {modalDarPlanAbierto && (
        <div style={st.subModalOverlay}>
          <div className="pf-submodal" style={st.subModalBox}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {pasoDarPlan > 1 && (
                  <button type="button" onClick={() => setPasoDarPlan((p) => p - 1)} style={st.backMiniBtn}>
                    <ArrowLeft size={15} />
                  </button>
                )}
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '900', color: '#d97706', textTransform: 'uppercase' }}>
                    Paso {pasoDarPlan} de 3 • Asignación Directa
                  </span>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '900', color: '#0f172a' }}>
                    {pasoDarPlan === 1
                      ? '¿Para qué rol es el beneficio?'
                      : pasoDarPlan === 2
                        ? `Elige el paquete de ${rolDarPlan === 'tienda' ? 'Tienda' : 'Domiciliario'}`
                        : `¿A quién le activamos "${planElegidoDar?.nombre}"?`}
                  </h3>
                </div>
              </div>

              <button type="button" onClick={() => setModalDarPlanAbierto(false)} style={st.closeBtn}>
                <X size={17} />
              </button>
            </div>

            {pasoDarPlan === 1 ? (
              <div className="pf-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setRolDarPlan('tienda')
                    setPasoDarPlan(2)
                  }}
                  className="pf-btn-hover"
                  style={st.roleSelectCard}
                >
                  <div style={{ ...st.roleIconBig, backgroundColor: '#fff1ee', color: '#ff441f' }}>
                    <Store size={26} />
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>Tienda</div>
                  <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                    Activar suscripción por 30 días y reiniciar contador
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRolDarPlan('repartidor')
                    setPasoDarPlan(2)
                  }}
                  className="pf-btn-hover"
                  style={st.roleSelectCard}
                >
                  <div style={{ ...st.roleIconBig, backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Bike size={26} />
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>Domiciliario</div>
                  <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                    Acreditar tokens de entrega al bolsillo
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
                      className="pf-btn-hover"
                      style={st.planChoiceBtn}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '15px', fontWeight: '900', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Award size={16} color="#d97706" />
                          <span>{plan.nombre}</span>
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                          {rolDarPlan === 'tienda'
                            ? Number(plan.limite_cantidad) >= 999999
                              ? 'Pedidos mensuales ilimitados (30 días)'
                              : `Cupo de ${plan.limite_cantidad} pedidos por 30 días`
                            : `Suma +${plan.limite_cantidad} tokens de domicilio`}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '14px', fontWeight: '900', color: '#16a34a', display: 'block' }}>
                          {precioMostrar === 0 ? 'GRATIS' : fmt(precioMostrar)}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#d97706' }}>Seleccionar →</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div>
                <div style={{ ...st.searchWrap, marginBottom: '8px' }}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '14px' }} />
                  <input
                    type="text"
                    placeholder="Escribe nombre, tienda, documento o correo..."
                    value={busquedaDarPlan}
                    onChange={(e) => setBusquedaDarPlan(e.target.value)}
                    style={st.searchInput}
                    autoFocus
                  />
                </div>

                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px', fontWeight: '600' }}>
                  {busquedaDarPlan.trim()
                    ? `Mostrando coincidencias (${perfilesDarFiltrados.length}):`
                    : 'Últimos registrados (escribe arriba para filtrar):'}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '50vh', overflowY: 'auto' }}>
                  {perfilesDarFiltrados.map((u) => (
                    <div key={u.id} className="pf-user-row" style={st.userRow}>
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
                        className="pf-btn-hover"
                        style={st.btnAssignNow}
                      >
                        <Gift size={14} /> Asignar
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
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '12px',
    zIndex: 1400
  },
  shell: {
    width: '100%',
    maxWidth: '580px',
    maxHeight: '94vh',
    backgroundColor: '#f1f5f9',
    borderRadius: '28px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 30px 75px rgba(0, 0, 0, 0.55)',
    border: '1.5px solid #1e293b',
    fontSize: '14.5px'
  },
  topDarkZone: {
    background: 'linear-gradient(180deg, #0b1120 0%, #0f172a 100%)',
    borderBottom: '1px solid #1e293b'
  },
  header: {
    padding: '16px 18px 13px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid rgba(255, 255, 255, 0.06)'
  },
  countryBar: {
    padding: '10px 18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    backgroundColor: 'rgba(2, 6, 23, 0.35)'
  },
  countrySelect: {
    backgroundColor: '#1e293b',
    color: '#fde047',
    border: '1px solid #334155',
    borderRadius: '999px',
    padding: '7px 14px',
    fontSize: '12.5px',
    fontWeight: '800',
    outline: 'none',
    cursor: 'pointer'
  },
  crownBox: {
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 4px 16px rgba(245, 158, 11, 0.38)'
  },
  exclusiveTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '11.5px',
    fontWeight: '800',
    color: '#facc15',
    marginBottom: '2px'
  },
  title: {
    margin: 0,
    fontSize: '18.5px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '-0.3px'
  },
  iconBtn: {
    width: '34px',
    height: '34px',
    borderRadius: '999px',
    border: '1px solid #334155',
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    color: '#e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  closeBtn: {
    width: '34px',
    height: '34px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: '#ef4444',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)'
  },
  helpIconBtn: {
    width: '26px',
    height: '26px',
    borderRadius: '999px',
    border: '1.5px solid #bae6fd',
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0
  },
  helpIconBtnBlue: {
    width: '24px',
    height: '24px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: '#60a5fa',
    color: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0
  },
  helpIconBanner: {
    width: '20px',
    height: '20px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: '#60a5fa',
    color: '#0f172a',
    fontSize: '12px',
    fontWeight: '900',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0
  },
  toastBar: {
    backgroundColor: '#020617',
    color: '#f8fafc',
    padding: '9px 14px',
    fontSize: '13px',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px'
  },
 tabsBar: {
    display: 'flex',
    gap: '6px',
    padding: '10px 16px 14px',
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
    flexShrink: 0
  },
  tab: {
    flex: 1,
    padding: '8px 11px',
    borderRadius: '999px',
    border: '1px solid #1e293b',
    backgroundColor: 'rgba(30, 41, 59, 0.55)',
    color: '#cbd5e1',
    fontSize: '12.5px',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    whiteSpace: 'nowrap'
  },
  tabActive: {
    flex: 1,
    padding: '8px 13px',
    borderRadius: '999px',
    border: 'none',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    color: '#0f172a',
    fontSize: '12.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)',
    whiteSpace: 'nowrap'
  },
  tabBadge: {
    backgroundColor: '#ef4444',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    padding: '1px 5px',
    borderRadius: '999px'
  },
  tabBadgeActive: {
    backgroundColor: '#0f172a',
    color: '#fde047',
    fontSize: '10px',
    fontWeight: '900',
    padding: '1px 5px',
    borderRadius: '999px'
  },
  body: {
    padding: '14px 16px 18px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    flex: 1,
    backgroundColor: '#eef2f6'
  },
  emptyState: {
    textAlign: 'center',
    padding: '32px',
    color: '#64748b',
    fontSize: '14.5px',
    fontWeight: '700'
  },
  cleanEmptyBox: {
    textAlign: 'center',
    padding: '14px 12px',
    backgroundColor: '#f8fafc',
    border: '1.5px dashed #cbd5e1',
    borderRadius: '13px',
    fontSize: '13px',
    color: '#64748b',
    lineHeight: '1.45'
  },
 giftBanner: {
    background: 'linear-gradient(110deg, #facc15 0%, #78350f 24%, #0f172a 58%, #020617 100%)',
    borderRadius: '20px',
    padding: '18px 18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '14px',
    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.22)',
    position: 'relative',
    flexShrink: 0,
    width: '100%'
  },
  giftBannerContent: {
    flex: 1,
    zIndex: 1
  },
  btnDarPlanMain: {
    background: 'linear-gradient(135deg, #fde047 0%, #facc15 100%)',
    color: '#0f172a',
    border: 'none',
    borderRadius: '999px',
    padding: '10px 18px',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    flexShrink: 0,
    boxShadow: '0 6px 16px rgba(250, 204, 21, 0.35)',
    zIndex: 1
  },
 card: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    padding: '16px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.04)',
    flexShrink: 0
  },
  cardHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '12px'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '11px'
  },
  iconCircleYellow: {
    width: '38px',
    height: '38px',
    borderRadius: '999px',
    backgroundColor: '#fde047',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  iconCirclePurple: {
    width: '38px',
    height: '38px',
    borderRadius: '999px',
    backgroundColor: '#ede9fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  statusCheckGreen: {
    width: '24px',
    height: '24px',
    borderRadius: '999px',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  statusCheckGray: {
    width: '24px',
    height: '24px',
    borderRadius: '999px',
    backgroundColor: '#cbd5e1',
    color: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    margin: 0,
    fontSize: '15.5px',
    fontWeight: '900',
    color: '#0f172a'
  },
  cardSub: {
    margin: '1px 0 0',
    fontSize: '12.5px',
    color: '#64748b',
    fontWeight: '500'
  },
  modeGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px'
  },
  modeCard: {
    padding: '13px',
    borderRadius: '16px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  modeCardGreenActive: {
    padding: '13px',
    borderRadius: '16px',
    border: '2px solid #22c55e',
    backgroundColor: '#ffffff',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 6px 16px rgba(34, 197, 94, 0.14)'
  },
  modeCardOrangeActive: {
    padding: '13px',
    borderRadius: '16px',
    border: '2px solid #f59e0b',
    backgroundColor: '#fffbeb',
    textAlign: 'left',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 6px 16px rgba(245, 158, 11, 0.18)'
  },
  radioGreenChecked: {
    width: '20px',
    height: '20px',
    borderRadius: '999px',
    backgroundColor: '#16a34a',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioOrangeChecked: {
    width: '20px',
    height: '20px',
    borderRadius: '999px',
    backgroundColor: '#ea580c',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioUnchecked: {
    width: '20px',
    height: '20px',
    borderRadius: '999px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#ffffff'
  },
  modeIconWrap: {
    width: '36px',
    height: '36px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  pillGreen: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 9px',
    borderRadius: '999px'
  },
  pillOrange: {
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '2px 9px',
    borderRadius: '999px'
  },
  pillMuted: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
    fontSize: '10.5px',
    fontWeight: '800',
    padding: '2px 9px',
    borderRadius: '999px'
  },
  modeName: {
    fontSize: '14px',
    fontWeight: '900',
    color: '#0f172a',
    lineHeight: '1.2'
  },
  modeDesc: {
    margin: '3px 0 0',
    fontSize: '12px',
    color: '#475569',
    lineHeight: '1.35'
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '12px',
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: '5px'
  },
  input: {
    width: '100%',
    padding: '10px 13px',
    borderRadius: '12px',
    border: '1.5px solid #cbd5e1',
    fontSize: '13.5px',
    fontWeight: '700',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    outline: 'none'
  },
  miniSelect: {
    padding: '6px 9px',
    borderRadius: '9px',
    border: '1.5px solid #cbd5e1',
    fontSize: '12.5px',
    fontWeight: '800',
    backgroundColor: '#ffffff',
    color: '#0f172a'
  },
  checkLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    cursor: 'pointer',
    color: '#0f172a'
  },
  btnDarkGold: {
    width: '100%',
    padding: '13px 16px',
    borderRadius: '999px',
    border: '2px solid #facc15',
    backgroundColor: '#0b1120',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 6px 16px rgba(15, 23, 42, 0.2), 0 0 0 2px rgba(250, 204, 21, 0.2)'
  },
  btnSyncAll: {
    width: '100%',
    padding: '12px 15px',
    borderRadius: '999px',
    border: '1.5px solid #0284c7',
    backgroundColor: '#e0f2fe',
    color: '#0369a1',
    fontSize: '13.5px',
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
    border: '1.5px solid #fecaca',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0
  },
  btnEditRow: {
    padding: '7px 11px',
    borderRadius: '10px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0
  },
  btnDeleteMini: {
    padding: '7px 9px',
    borderRadius: '9px',
    border: '1px solid #fecaca',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  searchInput: {
    width: '100%',
    padding: '11px 36px 11px 38px',
    borderRadius: '999px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: '13.5px',
    fontWeight: '600',
    outline: 'none'
  },
  clearSearchBtn: {
    position: 'absolute',
    right: '10px',
    border: 'none',
    backgroundColor: '#e2e8f0',
    color: '#475569',
    width: '22px',
    height: '22px',
    borderRadius: '999px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  warnInvertBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    flexWrap: 'wrap',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    borderRadius: '10px',
    padding: '7px 10px',
    fontSize: '12px',
    fontWeight: '800',
    marginBottom: '8px'
  },
  btnInvertMini: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '4px 9px',
    fontSize: '11.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px'
  },
  userRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    padding: '11px 12px',
    borderRadius: '14px',
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0'
  },
  userRowActive: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    padding: '11px 12px',
    borderRadius: '14px',
    backgroundColor: '#fffbeb',
    border: '1.5px solid #f59e0b'
  },
  userName: {
    fontSize: '14px',
    fontWeight: '900',
    color: '#0f172a'
  },
  founderChip: {
    backgroundColor: '#0f172a',
    color: '#fde047',
    fontSize: '10px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '6px'
  },
  userEmail: {
    fontSize: '12px',
    color: '#64748b',
    fontWeight: '600',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  userMeta: {
    fontSize: '12px',
    color: '#334155',
    marginTop: '3px'
  },
  btnPruebaOff: {
    padding: '8px 11px',
    borderRadius: '10px',
    border: '1.5px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#334155',
    fontSize: '12.5px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0
  },
  btnPruebaOn: {
    padding: '8px 11px',
    borderRadius: '10px',
    border: '1.5px solid #d97706',
    backgroundColor: '#f59e0b',
    color: '#111827',
    fontSize: '12.5px',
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
    padding: '9px 11px',
    borderRadius: '11px',
    border: '1.5px solid #bae6fd',
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    fontSize: '13px',
    fontWeight: '800',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  btnApprove: {
    flex: 1,
    padding: '10px',
    borderRadius: '11px',
    border: 'none',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px'
  },
  btnReject: {
    padding: '8px 12px',
    borderRadius: '10px',
    border: '1px solid #fecaca',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    fontSize: '12.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px'
  },
  planEditCard: {
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0',
    borderRadius: '15px',
    padding: '12px'
  },
  limitPill: {
    backgroundColor: '#fff1ee',
    border: '1px solid #fed7aa',
    color: '#ff441f',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px'
  },
  limitPillGreen: {
    backgroundColor: '#dcfce7',
    border: '1px solid #bbf7d0',
    color: '#15803d',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px'
  },
  thermoBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    border: '1px solid rgba(15, 23, 42, 0.1)',
    borderRadius: '12px',
    padding: '9px 6px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  thermoNum: {
    fontSize: '16px',
    fontWeight: '900',
    color: '#0f172a'
  },
  thermoLbl: {
    fontSize: '11px',
    fontWeight: '800',
    color: '#475569'
  },
  radBox: {
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0',
    borderRadius: '12px',
    padding: '9px 6px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  radNum: {
    fontSize: '16px',
    fontWeight: '900'
  },
  radLbl: {
    fontSize: '11px',
    fontWeight: '800',
    color: '#64748b'
  },
  stateChip: {
    backgroundColor: '#f1f5f9',
    border: '1.5px solid #cbd5e1',
    color: '#0f172a',
    fontSize: '12px',
    padding: '4px 10px',
    borderRadius: '999px'
  },
  stateChipMini: {
    backgroundColor: '#e2e8f0',
    color: '#0f172a',
    fontSize: '10.5px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '999px',
    flexShrink: 0
  },
  feedRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '9px 11px',
    borderRadius: '12px',
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0'
  },
  rankRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '9px 11px',
    borderRadius: '12px',
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0'
  },
  rankNum: {
    width: '26px',
    height: '26px',
    borderRadius: '8px',
    backgroundColor: '#fff1ee',
    border: '1px solid #fed7aa',
    color: '#ff441f',
    fontSize: '12px',
    fontWeight: '900',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  planSummaryCard: {
    padding: '11px 6px',
    borderRadius: '13px',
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
    padding: '11px 6px',
    borderRadius: '13px',
    border: '1.5px solid #ea580c',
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
    padding: '11px 6px',
    borderRadius: '13px',
    border: '1.5px solid #15803d',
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
    borderRadius: '16px',
    padding: '12px 8px',
    border: '1.5px solid #e2e8f0',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  miniStatNum: {
    fontSize: '21px',
    fontWeight: '900',
    color: '#0f172a'
  },
  miniStatLbl: {
    fontSize: '12px',
    fontWeight: '700',
    color: '#64748b'
  },
  filterPill: {
    padding: '6px 10px',
    borderRadius: '10px',
    border: '1.5px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#475569',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  filterPillActive: {
    padding: '6px 10px',
    borderRadius: '10px',
    border: '1.5px solid #0f172a',
    backgroundColor: '#0f172a',
    color: '#fde047',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer'
  },
  metricUserCard: {
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0',
    borderRadius: '15px',
    padding: '12px'
  },
  roleBadgeStore: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#fff1ee',
    border: '1px solid #fed7aa',
    color: '#ff441f',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px'
  },
  roleBadgeRider: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: '#dcfce7',
    border: '1px solid #bbf7d0',
    color: '#15803d',
    fontSize: '11.5px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px'
  },
  btnTokenQuick: {
    padding: '6px 9px',
    borderRadius: '9px',
    border: '1.5px solid #bbf7d0',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  btnTokenQuickGold: {
    padding: '6px 9px',
    borderRadius: '9px',
    border: '1.5px solid #eab308',
    backgroundColor: '#fde047',
    color: '#111827',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px'
  },
  subModalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    backdropFilter: 'blur(4px)',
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
    width: '32px',
    height: '32px',
    borderRadius: '10px',
    border: '1.5px solid #cbd5e1',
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
    padding: '13px 14px',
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
    padding: '9px 13px',
    borderRadius: '999px',
    border: 'none',
    background: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    color: '#0f172a',
    fontSize: '13px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0
  }
}