import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import {
  Crown, X, Sparkles, Upload, Clock, ShieldCheck,
  FlaskConical, Check, Copy, Lock, Store, Bike, HelpCircle
} from 'lucide-react'

const PRECIOS_RESPALDO_SIMULACION = {
  semilla: 0,
  vecino_pro: 15000,
  barrio: 15000,
  lider_barrio: 35000,
  super_pro: 35000,
  arranque: 0,
  impulso: 10000,
  turbo: 25000
}

function obtenerPrecioEfectivo(plan, index) {
  const precioDb = Number(plan?.precio ?? plan?.valor ?? plan?.precio_cop ?? 0)
  if (precioDb > 0) return precioDb
  if (index === 0 || plan?.codigo === 'semilla' || plan?.codigo === 'arranque') return 0
  return PRECIOS_RESPALDO_SIMULACION[plan?.codigo] || (index === 1 ? 15000 : 35000)
}

function obtenerBeneficiosPlus(plan, esTienda, limitePl, bonoTienda, esActual) {
  const base = []
  if (esTienda) {
    if (limitePl >= 999999) {
      base.push('Pedidos ilimitados al mes en tu barrio')
    } else if (esActual && bonoTienda > 0) {
      base.push(`Cupo de ${limitePl} pedidos + ${bonoTienda} regalo (${limitePl + bonoTienda} total)`)
    } else {
      base.push(`Hasta ${limitePl} pedidos al mes en tu barrio`)
    }
    base.push('Visibilidad activa para vecinos a ≤ 2 km')
    base.push('Chat directo con clientes y asignación de domiciliarios')
  } else {
    base.push(`${limitePl} tokens listos para aceptar entregas`)
    base.push('Negociación directa de tarifa de domicilio ($1.000 – $15.000)')
    base.push('Reputación visible y chat en tiempo real con tienda y vecino')
  }
  return base
}

async function comprimirComprobante(archivo) {
  if (!archivo || !archivo.type?.startsWith('image/')) return archivo
  return new Promise((resolve) => {
    const img = new Image()
    const urlTemp = URL.createObjectURL(archivo)
    img.onload = () => {
      URL.revokeObjectURL(urlTemp)
      let w = img.width
      let h = img.height
      if (w > 900) {
        h = Math.round((h * 900) / w)
        w = 900
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return resolve(archivo)
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(archivo)
          resolve(new File([blob], `comprobante_${Date.now()}.jpg`, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.82
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(urlTemp)
      resolve(archivo)
    }
    img.src = urlTemp
  })
}

async function generarImagenComprobantePrueba(nombrePlan, monto) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 420
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff7ed'
    ctx.fillRect(0, 0, 600, 420)
    ctx.fillStyle = '#ea580c'
    ctx.fillRect(0, 0, 600, 80)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText('COMPROBANTE DE PRUEBA - DOMIBARRIO', 30, 50)

    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 22px sans-serif'
    ctx.fillText(`Plan: ${nombrePlan}`, 35, 145)
    ctx.fillStyle = '#16a34a'
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText(`$${Number(monto).toLocaleString('es-CO')} COP`, 35, 205)
    ctx.fillStyle = '#475569'
    ctx.font = '18px sans-serif'
    ctx.fillText(`Fecha: ${new Date().toLocaleString('es-CO')}`, 35, 260)
    ctx.fillText('Ref: SIMULACION-MODO-PRUEBA', 35, 300)

    canvas.toBlob((blob) => {
      resolve(new File([blob], `comprobante_prueba_${Date.now()}.jpg`, { type: 'image/jpeg' }))
    }, 'image/jpeg', 0.85)
  })
}

export function BannerTuPlan({ perfil, rolActual = 'tienda', onAbrirPlanes }) {
  const [configApp, setConfigApp] = useState(null)
  const [planes, setPlanes] = useState([])
  const [perfilVivo, setPerfilVivo] = useState(perfil)

  useEffect(() => {
    setPerfilVivo(perfil)
  }, [perfil])

  const cargarDatos = async () => {
    if (!perfil?.id) return
    const [{ data: cfg }, { data: pls }, { data: perfFresh }] = await Promise.all([
      supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
      supabase.from('planes_config').select('*').eq('rol', rolActual).order('orden', { ascending: true }),
      supabase.from('perfiles').select('*').eq('id', perfil.id).maybeSingle()
    ])
    if (cfg) setConfigApp(cfg)
    if (pls) setPlanes(pls)
    if (perfFresh) setPerfilVivo(perfFresh)
  }

  useEffect(() => {
    cargarDatos()
    const canal = supabase
      .channel(`banner_plan_${perfil?.id}_${rolActual}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_app' }, cargarDatos)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planes_config' }, cargarDatos)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${perfil?.id}` }, cargarDatos)
      .subscribe()
    return () => supabase.removeChannel(canal)
  }, [perfil?.id, rolActual])

  if (!perfilVivo) return null

  const cobroOficial = configApp?.modo_sistema === 'cobro_oficial'
  const modoPrueba = Boolean(perfilVivo?.modo_prueba_activo)

  if (!cobroOficial && !modoPrueba) {
    return null
  }

  const esTienda = rolActual === 'tienda'
  const codigoActual = esTienda
    ? (perfilVivo.plan_tienda || 'semilla')
    : (perfilVivo.plan_repartidor || 'arranque')

  const planObj = planes.find((p) => p.codigo === codigoActual) || {
    nombre: esTienda ? 'Plan Semilla' : 'Plan Arranque',
    limite_cantidad: esTienda ? 20 : 10
  }

  const usados = Number(perfilVivo.pedidos_mes_actual || 0)
  const bonoTienda = esTienda ? Number(perfilVivo.bono_pedidos_tienda || 0) : 0
  const limiteBase = Number(planObj.limite_cantidad || (esTienda ? 20 : 10))
  const limite = esTienda ? limiteBase + bonoTienda : limiteBase
  const tokens = Number(perfilVivo.tokens_repartidor || 0)
  const esIlimitado = esTienda && limiteBase >= 999999

  const porcentaje = esTienda
    ? (esIlimitado ? 100 : Math.min(100, Math.round((usados / Math.max(1, limite)) * 100)))
    : Math.min(100, Math.round((tokens / Math.max(1, limite)) * 100))

  const sinCupo = esTienda ? (!esIlimitado && usados >= limite) : tokens <= 0

  return (
    <div style={stBanner.card}>
      <div style={stBanner.topRow}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
          <div style={stBanner.iconBadge}>
            <Crown size={17} color="#fef08a" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={stBanner.plusTag}>PLUS</span>
              <strong style={stBanner.planTitle}>{planObj.nombre}</strong>
              {bonoTienda > 0 && !esIlimitado && (
                <span style={stBanner.bonoPill}>+{bonoTienda} cupos extra</span>
              )}
              {modoPrueba && !cobroOficial && (
                <span style={stBanner.pruebaPill}>Modo Prueba</span>
              )}
            </div>
            <div style={stBanner.subText}>
              {esTienda
                ? (esIlimitado
                    ? `${usados} pedidos este mes • Cupo ilimitado`
                    : `${usados} de ${limite} pedidos usados este mes`)
                : `${tokens} tokens disponibles para domicilios`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAbrirPlanes && onAbrirPlanes()}
          style={stBanner.btnMiPlan}
        >
          <Sparkles size={13} /> {sinCupo ? 'Recargar' : 'Mejorar Plan'}
        </button>
      </div>

      {!esIlimitado && (
        <div style={stBanner.progressTrack}>
          <div
            style={{
              ...stBanner.progressFill,
              width: `${porcentaje}%`,
              background: sinCupo
                ? 'linear-gradient(90deg, #ef4444, #dc2626)'
                : 'linear-gradient(90deg, #f59e0b, #ea580c)'
            }}
          />
        </div>
      )}
    </div>
  )
}

export default function ModalTuPlan({ abierto, onCerrar, perfil, rolActual = 'tienda' }) {
  const [configApp, setConfigApp] = useState(null)
  const [planes, setPlanes] = useState([])
  const [solicitudPendiente, setSolicitudPendiente] = useState(null)
  const [planSeleccionado, setPlanSeleccionado] = useState(null)
  const [comprobanteFile, setComprobanteFile] = useState(null)
  const [previewComprobante, setPreviewComprobante] = useState(null)

  const [nombreTitular, setNombreTitular] = useState('')
  const [cedulaPago, setCedulaPago] = useState('')
  const [whatsappPago, setWhatsappPago] = useState('')
  const [mensajeOpcional, setMensajeOpcional] = useState('')

  const [copiado, setCopiado] = useState(false)
  const [avisoEstado, setAvisoEstado] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [cargando, setCargando] = useState(true)

  const cargarTodo = async () => {
    if (!perfil?.id) return
    setCargando(true)
    const [{ data: cfg }, { data: pls }, { data: sol }] = await Promise.all([
      supabase.from('configuracion_app').select('*').eq('id', 1).maybeSingle(),
      supabase.from('planes_config').select('*').eq('rol', rolActual).eq('activo', true).order('orden', { ascending: true }),
      supabase
        .from('solicitudes_planes')
        .select('*')
        .eq('usuario_id', perfil.id)
        .or(`rol.eq.${rolActual},rol_solicitado.eq.${rolActual}`)
        .eq('estado', 'pendiente')
        .order('creado_en', { ascending: false })
        .limit(1)
        .maybeSingle()
    ])
    if (cfg) setConfigApp(cfg)
    if (pls) setPlanes(pls)
    setSolicitudPendiente(sol || null)
    setCargando(false)
  }

  useEffect(() => {
    if (abierto && perfil) {
      setPlanSeleccionado(null)
      setComprobanteFile(null)
      setPreviewComprobante(null)
      setAvisoEstado(null)
      setCopiado(false)
      const nombreInicial =
        (rolActual === 'tienda' && perfil.nombre_tienda)
          ? `${perfil.nombre_tienda} (${`${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim()})`
          : `${perfil.nombres || ''} ${perfil.apellidos || ''}`.trim()
      setNombreTitular(nombreInicial)
      setCedulaPago(perfil.cedula || '')
      setWhatsappPago(perfil.telefono || perfil.whatsapp || perfil.telefono_whatsapp || '')
      setMensajeOpcional('')
      cargarTodo()
    }
  }, [abierto, perfil?.id, rolActual])

  useEffect(() => {
    return () => {
      if (previewComprobante && previewComprobante.startsWith('blob:')) {
        URL.revokeObjectURL(previewComprobante)
      }
    }
  }, [previewComprobante])

  if (!abierto || !perfil) return null

  const cobroOficial = configApp?.modo_sistema === 'cobro_oficial'
  const modoPrueba = Boolean(perfil?.modo_prueba_activo)

  if (!cobroOficial && !modoPrueba) {
    return null
  }

  const esTienda = rolActual === 'tienda'
  const bonoTienda = esTienda ? Number(perfil.bono_pedidos_tienda || 0) : 0
  const codigoActual = esTienda
    ? (perfil.plan_tienda || 'semilla')
    : (perfil.plan_repartidor || 'arranque')

  const numeroRecaudo = configApp?.nequi_recargas || ''
  const titularRecaudo = configApp?.titular_recargas || ''

  const copiarNumero = async () => {
    if (!numeroRecaudo) return
    try {
      await navigator.clipboard?.writeText(String(numeroRecaudo))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch (_) {
      setAvisoEstado({ tipo: 'info', texto: `Número de recaudo: ${numeroRecaudo}` })
    }
  }

  const seleccionarArchivoComprobante = (file) => {
    setAvisoEstado(null)
    setComprobanteFile(file || null)
    setPreviewComprobante(file ? URL.createObjectURL(file) : null)
  }

  const usarComprobanteSimulado = async () => {
    if (!planSeleccionado) return
    const archivoSimulado = await generarImagenComprobantePrueba(
      planSeleccionado.nombre,
      planSeleccionado.precioEfectivo
    )
    seleccionarArchivoComprobante(archivoSimulado)
    setAvisoEstado({ tipo: 'ok', texto: 'Comprobante de prueba generado y listo para enviar.' })
  }

  const enviarSolicitudPlan = async (e) => {
    e.preventDefault()
    if (!planSeleccionado || enviando) return

    if (!nombreTitular.trim()) {
      return setAvisoEstado({ tipo: 'error', texto: 'Escribe el nombre del titular o del negocio que realiza el pago.' })
    }
    if (!cedulaPago.trim()) {
      return setAvisoEstado({ tipo: 'error', texto: 'Ingresa el número de cédula para verificar la transacción.' })
    }
    if (!whatsappPago.trim()) {
      return setAvisoEstado({ tipo: 'error', texto: 'Ingresa tu número de WhatsApp para confirmarte la activación.' })
    }
    if (!comprobanteFile) {
      return setAvisoEstado({ tipo: 'error', texto: 'Adjunta la captura o comprobante de pago antes de enviar.' })
    }

    setEnviando(true)
    setAvisoEstado(null)
    try {
      const opt = await comprimirComprobante(comprobanteFile)
      const nombreArchivo = `plan_${perfil.id}_${Date.now()}.jpg`
      const { error: upErr } = await supabase.storage.from('productos').upload(nombreArchivo, opt)
      if (upErr) throw upErr
      const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombreArchivo)

      const { error } = await supabase.from('solicitudes_planes').insert([{
        usuario_id: perfil.id,
        nombre_titular: nombreTitular.trim(),
        cedula: cedulaPago.trim(),
        telefono_whatsapp: whatsappPago.trim(),
        mensaje_usuario: mensajeOpcional.trim() || null,
        rol: rolActual,
        rol_solicitado: rolActual,
        plan_codigo: planSeleccionado.codigo,
        plan_nombre: planSeleccionado.nombre,
        monto: Number(planSeleccionado.precioEfectivo || 0),
        comprobante_url: urlData.publicUrl,
        estado: 'pendiente'
      }])

      if (error) throw error

      setPlanSeleccionado(null)
      setComprobanteFile(null)
      setPreviewComprobante(null)
      setMensajeOpcional('')
      setAvisoEstado({
        tipo: 'ok',
        texto: 'Solicitud enviada con éxito. El administrador validará tu comprobante y activará tu plan.'
      })
      await cargarTodo()
    } catch (err) {
      setAvisoEstado({ tipo: 'error', texto: 'No se pudo enviar la solicitud: ' + err.message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div style={stModal.overlay} onClick={onCerrar}>
      <div className="anim-card" style={stModal.box} onClick={(e) => e.stopPropagation()}>
        {/* CABECERA PREMIUM OSCURA + DORADO/NARANJA */}
        <div style={stModal.heroTop}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={stModal.heroBadge}>
                  <Crown size={11} /> DOMIBARRIO PLUS
                </span>
                <span style={stModal.rolPill}>
                  {esTienda ? <><Store size={11} /> Tienda</> : <><Bike size={11} /> Repartidor</>}
                </span>
                {modoPrueba && !cobroOficial && (
                  <span style={stModal.simBadge}>🧪 MODO PRUEBA</span>
                )}
              </div>
              <h3 style={stModal.title}>
                {esTienda ? 'Impulsa tu tienda en el barrio' : 'Asegura más entregas sin pausas'}
              </h3>
              <p style={stModal.subtitle}>
                Cupos claros, verificación directa y activación respaldada por administración.
              </p>
            </div>

            <button type="button" onClick={onCerrar} style={stModal.btnClose} aria-label="Cerrar">
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ padding: '14px 16px 18px' }}>
          {avisoEstado && (
            <div
              style={{
                ...stModal.avisoBanner,
                backgroundColor:
                  avisoEstado.tipo === 'error'
                    ? '#fef2f2'
                    : avisoEstado.tipo === 'ok'
                      ? '#f0fdf4'
                      : '#eff6ff',
                borderColor:
                  avisoEstado.tipo === 'error'
                    ? '#fca5a5'
                    : avisoEstado.tipo === 'ok'
                      ? '#86efac'
                      : '#93c5fd',
                color:
                  avisoEstado.tipo === 'error'
                    ? '#991b1b'
                    : avisoEstado.tipo === 'ok'
                      ? '#166534'
                      : '#1e40af'
              }}
            >
              {avisoEstado.texto}
            </div>
          )}

          {cargando ? (
            <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '24px 0' }}>
              Cargando planes disponibles...
            </p>
          ) : (
            <>
              {solicitudPendiente && (
                <div style={stModal.pendingAlert}>
                  <Clock size={18} color="#d97706" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <div style={{ fontSize: '12px', color: '#78350f', lineHeight: '1.4' }}>
                    <strong>Comprobante en revisión:</strong>{' '}
                    {solicitudPendiente.plan_nombre} (${Number(solicitudPendiente.monto || 0).toLocaleString('es-CO')}).
                    Lo revisaremos y activaremos en tu cuenta.
                  </div>
                </div>
              )}

              {/* PASO 1: SELECCIÓN DE PLAN */}
              <div style={stModal.stepHeader}>
                <span style={stModal.stepNum}>1</span>
                <span>Elige tu nivel de plan</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                {planes.map((pl, idx) => {
                  const esActual = esTienda && pl.codigo === codigoActual
                  const precioEfectivo = obtenerPrecioEfectivo(pl, idx)
                  const esPlanGratisBase = esTienda && precioEfectivo === 0 && idx === 0
                  const seleccionado =
                    planSeleccionado?.codigo === pl.codigo &&
                    planSeleccionado?.nombre === pl.nombre
                  const limitePl = Number(pl.limite_cantidad || 0)
                  const esDestacado = !esPlanGratisBase && idx === planes.length - 1
                  const beneficios = obtenerBeneficiosPlus(pl, esTienda, limitePl, bonoTienda, esActual)

                  return (
                    <div
                      key={pl.id || pl.codigo || idx}
                      onClick={() => {
                        if (!esPlanGratisBase) {
                          setPlanSeleccionado({ ...pl, precioEfectivo })
                          setComprobanteFile(null)
                          setPreviewComprobante(null)
                          setAvisoEstado(null)
                        }
                      }}
                      style={
                        seleccionado
                          ? stModal.planCardSelected
                          : esActual
                            ? stModal.planCardCurrent
                            : esDestacado
                              ? stModal.planCardDestacado
                              : stModal.planCard
                      }
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '15px', color: '#0f172a', fontWeight: '900' }}>
                              {pl.nombre}
                            </strong>
                            {esActual && <span style={stModal.currentTag}>PLAN ACTUAL</span>}
                            {esDestacado && !esActual && (
                              <span style={stModal.popularTag}>MÁS COMPLETO</span>
                            )}
                          </div>

                          <ul style={stModal.benefitList}>
                            {beneficios.map((b, i) => (
                              <li key={i} style={stModal.benefitItem}>
                                <Check size={13} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={stModal.priceText}>
                            {precioEfectivo === 0 ? 'GRATIS' : `$${precioEfectivo.toLocaleString('es-CO')}`}
                          </div>
                          {precioEfectivo > 0 && (
                            <div style={stModal.priceSub}>COP / ciclo</div>
                          )}
                          {!esPlanGratisBase && (
                            <div
                              style={{
                                ...stModal.selectPill,
                                backgroundColor: seleccionado ? '#16a34a' : '#fff7ed',
                                color: seleccionado ? '#ffffff' : '#c2410c',
                                borderColor: seleccionado ? '#16a34a' : '#fdba74'
                              }}
                            >
                              {seleccionado ? '✓ Elegido' : 'Seleccionar'}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* PASOS 2, 3 Y 4: FORMULARIO DE PAGO REAL Y TRANSPARENTE */}
              {planSeleccionado && (
                <form onSubmit={enviarSolicitudPlan} className="anim-card" style={stModal.payBox}>
                  <div style={stModal.selectedSummary}>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#9a3412', textTransform: 'uppercase' }}>
                        Resumen de tu compra
                      </div>
                      <div style={{ fontSize: '14.5px', fontWeight: '900', color: '#0f172a' }}>
                        {planSeleccionado.nombre}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '16px', fontWeight: '900', color: '#ea580c' }}>
                        ${Number(planSeleccionado.precioEfectivo).toLocaleString('es-CO')}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '700' }}>
                        {esTienda
                          ? (Number(planSeleccionado.limite_cantidad) >= 999999
                              ? 'Ilimitado'
                              : `${Number(planSeleccionado.limite_cantidad)} pedidos`)
                          : `${Number(planSeleccionado.limite_cantidad)} tokens`}
                      </div>
                    </div>
                  </div>

                  {/* PASO 2: CUENTA OFICIAL */}
                  <div style={stModal.stepHeader}>
                    <span style={stModal.stepNum}>2</span>
                    <span>Transfiere el valor exacto</span>
                  </div>

                  <div style={stModal.adminPayInfo}>
                    {numeroRecaudo ? (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>
                              Cuenta oficial Nequi / Daviplata
                            </div>
                            <span style={{ fontSize: '15px', fontWeight: '900', color: '#0f172a', letterSpacing: '0.3px' }}>
                              {numeroRecaudo}
                            </span>
                          </div>
                          <button type="button" onClick={copiarNumero} style={stModal.btnCopy}>
                            {copiado ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
                          </button>
                        </div>
                        {titularRecaudo && (
                          <div style={{ marginTop: '6px', fontSize: '12px', color: '#334155' }}>
                            Titular: <strong>{titularRecaudo}</strong>
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        Realiza tu transferencia por Nequi o Daviplata y adjunta el soporte en el paso 4.
                      </div>
                    )}
                  </div>

                  {/* PASO 3: DATOS DE VERIFICACIÓN */}
                  <div style={stModal.stepHeader}>
                    <span style={stModal.stepNum}>3</span>
                    <span>Datos para confirmar tu pago</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>
                      <label style={stModal.fieldLabel}>Nombre del titular o negocio *</label>
                      <input
                        type="text"
                        value={nombreTitular}
                        onChange={(e) => setNombreTitular(e.target.value)}
                        placeholder="Nombre de quien paga o de tu tienda"
                        style={stModal.input}
                        required
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div>
                        <label style={stModal.fieldLabel}>Cédula *</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cedulaPago}
                          onChange={(e) => setCedulaPago(e.target.value)}
                          placeholder="Ej: 1049654321"
                          style={stModal.input}
                          required
                        />
                      </div>
                      <div>
                        <label style={stModal.fieldLabel}>WhatsApp *</label>
                        <input
                          type="tel"
                          inputMode="tel"
                          value={whatsappPago}
                          onChange={(e) => setWhatsappPago(e.target.value)}
                          placeholder="Ej: 3101234567"
                          style={stModal.input}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label style={stModal.fieldLabel}>Referencia o nota opcional</label>
                      <textarea
                        rows={2}
                        value={mensajeOpcional}
                        onChange={(e) => setMensajeOpcional(e.target.value)}
                        placeholder="Ej: Pago desde Nequi, referencia #8492..."
                        style={stModal.textarea}
                      />
                    </div>
                  </div>

                  {/* PASO 4: COMPROBANTE */}
                  <div style={stModal.stepHeader}>
                    <span style={stModal.stepNum}>4</span>
                    <span>Adjunta tu comprobante</span>
                  </div>

                  <label style={comprobanteFile ? stModal.uploadBtnReady : stModal.uploadBtn}>
                    {comprobanteFile ? <Check size={16} color="#15803d" /> : <Upload size={16} color="#ea580c" />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {comprobanteFile ? comprobanteFile.name : 'Subir captura o foto del comprobante *'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => seleccionarArchivoComprobante(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {modoPrueba && (
                    <button
                      type="button"
                      onClick={usarComprobanteSimulado}
                      style={stModal.btnSimularComprobante}
                    >
                      <FlaskConical size={14} /> Generar comprobante simulado de prueba
                    </button>
                  )}

                  {previewComprobante && (
                    <img
                      src={previewComprobante}
                      alt="Vista previa comprobante"
                      style={{
                        width: '100%',
                        maxHeight: '145px',
                        objectFit: 'cover',
                        borderRadius: '11px',
                        border: '1.5px solid #fdba74'
                      }}
                    />
                  )}

                  <button type="submit" disabled={enviando} style={stModal.btnSubmit}>
                    <ShieldCheck size={17} />
                    {enviando
                      ? 'Enviando comprobante...'
                      : `Enviar pago de $${Number(planSeleccionado.precioEfectivo).toLocaleString('es-CO')}`}
                  </button>

                  <div style={stModal.garantiaFooter}>
                    <Lock size={12} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>
                      Sin cobros ocultos: tu plan o recarga se activa tras validar el soporte enviado. Si hay algún inconveniente con el pago, lo revisamos directo contigo por WhatsApp.
                    </span>
                  </div>
                </form>
              )}

              {/* PIE INFORMATIVO DE CONFIANZA */}
              {!planSeleccionado && (
                <div style={stModal.trustBox}>
                  <HelpCircle size={15} color="#ea580c" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    <strong>Transparencia total:</strong> solo envías comprobante cuando eliges un plan de pago. Nuestro equipo verifica el soporte y habilita tus cupos o tokens en tu cuenta (24 Horas máximo).
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const stBanner = {
  card: {
    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
    border: '1.5px solid #f59e0b',
    borderRadius: '16px',
    padding: '11px 13px',
    marginBottom: '12px',
    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.16)'
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  iconBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '11px',
    background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 4px 10px rgba(234, 88, 12, 0.35)'
  },
  plusTag: {
    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
    color: '#0f172a',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 6px',
    borderRadius: '6px',
    letterSpacing: '0.4px'
  },
  planTitle: {
    fontSize: '13.5px',
    fontWeight: '900',
    color: '#ffffff'
  },
  bonoPill: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    color: '#86efac',
    border: '1px solid rgba(34, 197, 94, 0.45)',
    fontSize: '10px',
    fontWeight: '800',
    padding: '1.5px 7px',
    borderRadius: '999px'
  },
  pruebaPill: {
    backgroundColor: 'rgba(253, 224, 71, 0.16)',
    color: '#fde047',
    border: '1px solid rgba(253, 224, 71, 0.35)',
    fontSize: '10px',
    fontWeight: '800',
    padding: '1.5px 7px',
    borderRadius: '999px'
  },
  subText: {
    fontSize: '11.5px',
    fontWeight: '600',
    color: '#cbd5e1',
    marginTop: '2px'
  },
  btnMiPlan: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: '1px solid #fb923c',
    borderRadius: '11px',
    padding: '8px 12px',
    fontSize: '11.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    whiteSpace: 'nowrap',
    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.35)'
  },
  progressTrack: {
    width: '100%',
    height: '6px',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: '999px',
    overflow: 'hidden',
    marginTop: '9px'
  },
  progressFill: {
    height: '100%',
    borderRadius: '999px',
    transition: 'width 0.3s ease'
  }
}

const stModal = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '14px',
    zIndex: 1300,
    backdropFilter: 'blur(4px)'
  },
  box: {
    backgroundColor: '#fffaf5',
    width: '100%',
    maxWidth: '430px',
    maxHeight: '90vh',
    overflowY: 'auto',
    borderRadius: '24px',
    border: '2px solid #f59e0b',
    boxShadow: '0 26px 60px rgba(0,0,0,0.38)'
  },
  heroTop: {
    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
    padding: '16px 18px 15px',
    color: '#ffffff',
    borderBottom: '2px solid #f59e0b'
  },
  heroBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px',
    letterSpacing: '0.3px'
  },
  rolPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    color: '#f8fafc',
    fontSize: '10px',
    fontWeight: '800',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  simBadge: {
    display: 'inline-block',
    backgroundColor: '#fde047',
    color: '#0f172a',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  title: {
    margin: '7px 0 3px',
    fontSize: '17.5px',
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: '1.2'
  },
  subtitle: {
    margin: 0,
    fontSize: '11.5px',
    color: '#cbd5e1',
    lineHeight: '1.35'
  },
  btnClose: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    border: '1px solid rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0
  },
  avisoBanner: {
    padding: '10px 12px',
    borderRadius: '12px',
    border: '1.5px solid',
    fontSize: '12px',
    fontWeight: '800',
    marginBottom: '10px',
    lineHeight: '1.35'
  },
  pendingAlert: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '9px',
    backgroundColor: '#fef3c7',
    border: '1.5px solid #f59e0b',
    borderRadius: '13px',
    padding: '10px 12px',
    marginBottom: '12px'
  },
  stepHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    fontSize: '12.5px',
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: '7px'
  },
  stepNum: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    backgroundColor: '#ea580c',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '900',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  planCard: {
    padding: '13px',
    borderRadius: '16px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    transition: 'all 0.16s ease'
  },
  planCardDestacado: {
    padding: '13px',
    borderRadius: '16px',
    border: '2px solid #f59e0b',
    background: 'linear-gradient(180deg, #ffffff 0%, #fffbeb 100%)',
    cursor: 'pointer',
    boxShadow: '0 6px 16px rgba(245, 158, 11, 0.14)',
    transition: 'all 0.16s ease'
  },
  planCardCurrent: {
    padding: '13px',
    borderRadius: '16px',
    border: '1.5px solid #86efac',
    backgroundColor: '#f0fdf4'
  },
  planCardSelected: {
    padding: '13px',
    borderRadius: '16px',
    border: '2px solid #ea580c',
    backgroundColor: '#fff7ed',
    cursor: 'pointer',
    boxShadow: '0 8px 20px rgba(234, 88, 12, 0.2)'
  },
  currentTag: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  popularTag: {
    backgroundColor: '#0f172a',
    color: '#fbbf24',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  benefitList: {
    listStyle: 'none',
    padding: 0,
    margin: '8px 0 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  benefitItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '6px',
    fontSize: '11.5px',
    color: '#334155',
    fontWeight: '600',
    lineHeight: '1.3'
  },
  priceText: {
    fontSize: '16.5px',
    fontWeight: '900',
    color: '#ea580c'
  },
  priceSub: {
    fontSize: '10px',
    fontWeight: '700',
    color: '#64748b',
    marginTop: '1px'
  },
  selectPill: {
    marginTop: '7px',
    display: 'inline-block',
    padding: '3px 9px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '10.5px',
    fontWeight: '800'
  },
  payBox: {
    marginTop: '6px',
    padding: '13px',
    borderRadius: '18px',
    backgroundColor: '#ffffff',
    border: '2px solid #fb923c',
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
    boxShadow: '0 8px 22px rgba(234, 88, 12, 0.1)'
  },
  selectedSummary: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff7ed',
    border: '1px solid #fed7aa',
    borderRadius: '12px',
    padding: '10px 12px'
  },
  adminPayInfo: {
    backgroundColor: '#fffaf5',
    border: '1.5px solid #fed7aa',
    borderRadius: '12px',
    padding: '10px 12px',
    fontSize: '12px',
    color: '#1e293b'
  },
  btnCopy: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    border: '1.5px solid #fdba74',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    borderRadius: '8px',
    padding: '5px 10px',
    fontSize: '11px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  fieldLabel: {
    display: 'block',
    fontSize: '11px',
    fontWeight: '800',
    color: '#334155',
    marginBottom: '3px'
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '9px 11px',
    borderRadius: '10px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#fffaf5',
    fontSize: '12.5px',
    fontWeight: '600',
    color: '#0f172a',
    outline: 'none'
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 11px',
    borderRadius: '10px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#fffaf5',
    fontSize: '12px',
    color: '#0f172a',
    outline: 'none',
    resize: 'vertical',
    fontFamily: 'inherit'
  },
  uploadBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    padding: '11px',
    borderRadius: '12px',
    border: '1.5px dashed #ea580c',
    backgroundColor: '#fff7ed',
    color: '#c2410c',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  uploadBtnReady: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    padding: '11px',
    borderRadius: '12px',
    border: '1.5px solid #22c55e',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '12px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnSimularComprobante: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '8px 10px',
    borderRadius: '10px',
    border: '1px solid #18181b',
    backgroundColor: '#18181b',
    color: '#fde047',
    fontSize: '11.5px',
    fontWeight: '800',
    cursor: 'pointer'
  },
  btnSubmit: {
    padding: '12px',
    borderRadius: '12px',
    border: 'none',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: '#ffffff',
    fontSize: '13.5px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    boxShadow: '0 6px 16px rgba(22, 163, 74, 0.28)'
  },
  garantiaFooter: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '6px',
    fontSize: '11px',
    color: '#64748b',
    lineHeight: '1.35',
    paddingTop: '2px'
  },
  trustBox: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    backgroundColor: '#ffffff',
    border: '1px solid #fed7aa',
    borderRadius: '13px',
    padding: '10px 12px',
    fontSize: '11.5px',
    color: '#475569',
    lineHeight: '1.4'
  }
}