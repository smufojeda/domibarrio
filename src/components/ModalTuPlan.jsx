import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { Crown, X, Sparkles, Upload, Clock, ShieldCheck, FlaskConical } from 'lucide-react'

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

  return (
    <div style={stBanner.card}>
      <div style={stBanner.topRow}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
          <div style={stBanner.iconBadge}>
            <Crown size={16} color="#b45309" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <strong style={stBanner.planTitle}>{planObj.nombre}</strong>
              {bonoTienda > 0 && !esIlimitado && (
                <span style={stBanner.bonoPill}>🎁 +{bonoTienda} regalo</span>
              )}
              {modoPrueba && !cobroOficial && (
                <span style={stBanner.pruebaPill}>🧪 Modo Prueba</span>
              )}
            </div>
            <div style={stBanner.subText}>
              {esTienda
                ? (esIlimitado
                    ? `${usados} pedidos este mes • Ilimitado`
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
          <Sparkles size={13} /> Mi Plan
        </button>
      </div>

      {!esIlimitado && (
        <div style={stBanner.progressTrack}>
          <div
            style={{
              ...stBanner.progressFill,
              width: `${porcentaje}%`,
              backgroundColor:
                (esTienda && usados >= limite) || (!esTienda && tokens <= 0)
                  ? '#dc2626'
                  : '#ea580c'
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

  const seleccionarArchivoComprobante = (file) => {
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
  }

  const enviarSolicitudPlan = async (e) => {
    e.preventDefault()
    if (!planSeleccionado || enviando) return

    if (!nombreTitular.trim()) {
      return alert('Escribe el nombre del titular o del negocio que realiza el pago.')
    }
    if (!cedulaPago.trim()) {
      return alert('Ingresa el número de cédula para verificar la transacción.')
    }
    if (!whatsappPago.trim()) {
      return alert('Ingresa tu número de WhatsApp para confirmarte la activación.')
    }
    if (!comprobanteFile) {
      return alert('Adjunta la captura del comprobante de pago Nequi o Daviplata.')
    }

    setEnviando(true)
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

      alert('✅ Pago enviado con tus datos al Panel de Administrador. Pronto confirmaremos tu transacción y activaremos el plan.')
      setPlanSeleccionado(null)
      setComprobanteFile(null)
      setPreviewComprobante(null)
      setMensajeOpcional('')
      await cargarTodo()
    } catch (err) {
      alert('Error al enviar solicitud: ' + err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div style={stModal.overlay} onClick={onCerrar}>
      <div className="anim-card" style={stModal.box} onClick={(e) => e.stopPropagation()}>
        <div style={stModal.header}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={stModal.badge}>
                {esTienda ? 'PLANES PARA TIENDAS' : 'RECARGA DE TOKENS'}
              </span>
              {modoPrueba && !cobroOficial && (
                <span style={stModal.simBadge}>🧪 SIMULACIÓN ACTIVA</span>
              )}
            </div>
            <h3 style={stModal.title}>Mi Plan DomiBarrio</h3>
          </div>
          <button type="button" onClick={onCerrar} style={stModal.btnClose}>
            <X size={16} />
          </button>
        </div>

        {cargando ? (
          <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
            Cargando planes disponibles...
          </p>
        ) : (
          <>
            {solicitudPendiente && (
              <div style={stModal.pendingAlert}>
                <Clock size={18} color="#d97706" style={{ flexShrink: 0 }} />
                <div style={{ fontSize: '12px', color: '#78350f', lineHeight: '1.35' }}>
                  <strong>Solicitud en revisión:</strong> {solicitudPendiente.plan_nombre} (${Number(solicitudPendiente.monto || 0).toLocaleString('es-CO')}). Pronto será verificada y activada.
                </div>
              </div>
            )}

            <p style={{ margin: '2px 0 8px', fontSize: '12px', color: '#64748b' }}>
              1. Toca el plan que deseas adquirir:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {planes.map((pl, idx) => {
                const esActual = esTienda && pl.codigo === codigoActual
                const precioEfectivo = obtenerPrecioEfectivo(pl, idx)
                const esPlanGratisBase = esTienda && precioEfectivo === 0 && idx === 0
                const seleccionado =
                  planSeleccionado?.codigo === pl.codigo &&
                  planSeleccionado?.nombre === pl.nombre
                const limitePl = Number(pl.limite_cantidad || 0)

                return (
                  <div
                    key={pl.id || pl.codigo || idx}
                    onClick={() => {
                      if (!esPlanGratisBase) {
                        setPlanSeleccionado({ ...pl, precioEfectivo })
                        setComprobanteFile(null)
                        setPreviewComprobante(null)
                      }
                    }}
                    style={
                      seleccionado
                        ? stModal.planCardSelected
                        : esActual
                          ? stModal.planCardCurrent
                          : stModal.planCard
                    }
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>{pl.nombre}</strong>
                          {esActual && <span style={stModal.currentTag}>ACTUAL</span>}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                          {esTienda
                            ? (limitePl >= 999999
                                ? 'Pedidos ilimitados al mes'
                                : esActual && bonoTienda > 0
                                  ? `Hasta ${limitePl} pedidos + ${bonoTienda} regalo = ${limitePl + bonoTienda} al mes`
                                  : `Hasta ${limitePl} pedidos al mes`)
                            : `${limitePl} tokens para entregas`}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '16px', fontWeight: '900', color: '#ea580c' }}>
                          {precioEfectivo === 0 ? 'GRATIS' : `$${precioEfectivo.toLocaleString('es-CO')}`}
                        </div>
                        {!esPlanGratisBase && (
                          <span style={{ fontSize: '10.5px', fontWeight: '800', color: seleccionado ? '#15803d' : '#c2410c' }}>
                            {seleccionado ? '✓ Seleccionado' : 'Elegir plan →'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {planSeleccionado && (
              <form onSubmit={enviarSolicitudPlan} className="anim-card" style={stModal.payBox}>
                <div style={{ fontSize: '13px', fontWeight: '900', color: '#7c2d12' }}>
                  Paso 2: Transfiere ${Number(planSeleccionado.precioEfectivo).toLocaleString('es-CO')} ({planSeleccionado.nombre})
                </div>

                <div style={stModal.adminPayInfo}>
                  {numeroRecaudo ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          📱 <strong>Nequi / Daviplata:</strong>{' '}
                          <span style={{ fontSize: '14px', fontWeight: '900', color: '#ea580c' }}>
                            {numeroRecaudo}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(String(numeroRecaudo))
                            alert('✅ Número copiado: ' + numeroRecaudo)
                          }}
                          style={{
                            border: '1px solid #fdba74',
                            backgroundColor: '#fff7ed',
                            color: '#c2410c',
                            borderRadius: '7px',
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                        >
                          Copiar
                        </button>
                      </div>
                      {titularRecaudo && (
                        <div style={{ marginTop: '4px' }}>
                          👤 <strong>Titular:</strong> {titularRecaudo}
                        </div>
                      )}
                    </>
                  ) : (
                    <div>
                      📱 <strong>Cuenta oficial DomiBarrio:</strong> Realiza la transferencia por Nequi o Daviplata y completa tus datos abajo.
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '12.5px', fontWeight: '900', color: '#7c2d12', marginTop: '2px' }}>
                  Paso 3: Datos para confirmar tu transacción
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <div>
                    <label style={stModal.fieldLabel}>Nombre / Negocio *</label>
                    <input
                      type="text"
                      value={nombreTitular}
                      onChange={(e) => setNombreTitular(e.target.value)}
                      placeholder="Nombre de quien paga o de tu tienda"
                      style={stModal.input}
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
                    <div>
                      <label style={stModal.fieldLabel}>Número de Cédula *</label>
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
                    <label style={stModal.fieldLabel}>Mensaje o nota para el administrador (opcional)</label>
                    <textarea
                      rows={2}
                      value={mensajeOpcional}
                      onChange={(e) => setMensajeOpcional(e.target.value)}
                      placeholder="Ej: Transferí desde el Nequi de mi esposa, ref #1234..."
                      style={stModal.textarea}
                    />
                  </div>
                </div>

                <div style={{ fontSize: '12.5px', fontWeight: '900', color: '#7c2d12', marginTop: '2px' }}>
                  Paso 4: Adjunta el comprobante de pago *
                </div>

                <label style={stModal.uploadBtn}>
                  <Upload size={15} color="#ea580c" />
                  <span>{comprobanteFile ? comprobanteFile.name : 'Subir captura de pago *'}</span>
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
                    style={{ width: '100%', maxHeight: '140px', objectFit: 'cover', borderRadius: '10px', border: '1.5px solid #fdba74' }}
                  />
                )}

                <button type="submit" disabled={enviando} style={stModal.btnSubmit}>
                  <ShieldCheck size={16} />
                  {enviando ? 'Enviando solicitud...' : 'Enviar pago para activación'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}

const stBanner = {
  card: {
    background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
    border: '1.5px solid #f59e0b',
    borderRadius: '16px',
    padding: '10px 12px',
    marginBottom: '12px',
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.14)'
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px'
  },
  iconBadge: {
    width: '34px',
    height: '34px',
    borderRadius: '11px',
    backgroundColor: '#fde68a',
    border: '1px solid #f59e0b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  planTitle: {
    fontSize: '13.5px',
    fontWeight: '900',
    color: '#78350f'
  },
  bonoPill: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  pruebaPill: {
    backgroundColor: '#18181b',
    color: '#fde047',
    fontSize: '10px',
    fontWeight: '800',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  subText: {
    fontSize: '11.5px',
    fontWeight: '700',
    color: '#92400e',
    marginTop: '1px'
  },
  btnMiPlan: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '11px',
    padding: '8px 12px',
    fontSize: '12px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    whiteSpace: 'nowrap',
    boxShadow: '0 3px 10px rgba(234, 88, 12, 0.28)'
  },
  progressTrack: {
    width: '100%',
    height: '6px',
    backgroundColor: 'rgba(180, 83, 9, 0.18)',
    borderRadius: '999px',
    overflow: 'hidden',
    marginTop: '8px'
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
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1300,
    backdropFilter: 'blur(3px)'
  },
  box: {
    backgroundColor: '#ffffff',
    width: '100%',
    maxWidth: '420px',
    maxHeight: '88vh',
    overflowY: 'auto',
    borderRadius: '22px',
    padding: '18px',
    border: '2px solid #fdba74',
    boxShadow: '0 22px 50px rgba(0,0,0,0.28)'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px'
  },
  badge: {
    display: 'inline-block',
    backgroundColor: '#ffedd5',
    color: '#c2410c',
    fontSize: '10px',
    fontWeight: '900',
    padding: '3px 9px',
    borderRadius: '999px'
  },
  simBadge: {
    display: 'inline-block',
    backgroundColor: '#18181b',
    color: '#fde047',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '3px 8px',
    borderRadius: '999px'
  },
  title: {
    margin: '4px 0 0',
    fontSize: '17px',
    fontWeight: '900',
    color: '#0f172a'
  },
  btnClose: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    border: 'none',
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  pendingAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#fef3c7',
    border: '1px solid #f59e0b',
    borderRadius: '12px',
    padding: '9px 11px',
    marginBottom: '8px'
  },
  planCard: {
    padding: '12px',
    borderRadius: '14px',
    border: '1.5px solid #fed7aa',
    backgroundColor: '#fffaf5',
    cursor: 'pointer'
  },
  planCardCurrent: {
    padding: '12px',
    borderRadius: '14px',
    border: '1.5px solid #86efac',
    backgroundColor: '#f0fdf4'
  },
  planCardSelected: {
    padding: '12px',
    borderRadius: '14px',
    border: '2px solid #ea580c',
    backgroundColor: '#fff7ed',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.16)'
  },
  currentTag: {
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '900',
    padding: '2px 7px',
    borderRadius: '999px'
  },
  payBox: {
    marginTop: '12px',
    padding: '12px',
    borderRadius: '15px',
    backgroundColor: '#fff7ed',
    border: '1.5px solid #fb923c',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  adminPayInfo: {
    backgroundColor: '#ffffff',
    border: '1px solid #fed7aa',
    borderRadius: '10px',
    padding: '8px 10px',
    fontSize: '12px',
    color: '#1e293b',
    lineHeight: '1.45'
  },
  fieldLabel: {
    display: 'block',
    fontSize: '11px',
    fontWeight: '800',
    color: '#9a3412',
    marginBottom: '3px'
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 10px',
    borderRadius: '9px',
    border: '1px solid #fdba74',
    backgroundColor: '#ffffff',
    fontSize: '12.5px',
    color: '#0f172a',
    outline: 'none'
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 10px',
    borderRadius: '9px',
    border: '1px solid #fdba74',
    backgroundColor: '#ffffff',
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
    gap: '6px',
    padding: '10px',
    borderRadius: '11px',
    border: '1.5px dashed #ea580c',
    backgroundColor: '#ffffff',
    color: '#c2410c',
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
    padding: '11px',
    borderRadius: '11px',
    border: 'none',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '900',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  }
}