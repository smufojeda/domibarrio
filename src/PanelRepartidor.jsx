import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { Bike, Send, CheckCircle, Clock, Power, Navigation, PackageCheck, Hand, Star, ShieldAlert, ArrowRightLeft, Wallet } from 'lucide-react'
import ChatPedido from './ChatPedido'

const ETIQUETAS_RUTA = {
  normal: 'Directo (Repartidor con base)',
  casa_primero: 'Ruta 1: Casa (dinero) → Tienda → Casa (pedido)',
  tienda_primero: 'Ruta 2: Tienda (pedido) → Casa (cobro) → Tienda (dinero)'
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export default function PanelRepartidor({ perfil, onCerrarSesion }) {
  const [disponible, setDisponible] = useState(Boolean(perfil.disponible))
  const [cambiandoEstado, setCambiandoEstado] = useState(false)
  const [tiendasCercanas, setTiendasCercanas] = useState([])
  const [misSolicitudes, setMisSolicitudes] = useState({})
  const [pedidoActivo, setPedidoActivo] = useState(null)
  const [pedidosLibres, setPedidosLibres] = useState([])
  const [promedioEstrellas, setPromedioEstrellas] = useState(null)

  useEffect(() => {
    cargarTodo()

    const canal = supabase
      .channel(`rep_realtime_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => cargarPedidos())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles' }, () => {
        cargarEstadoDisponible()
        cargarTiendasYSolicitudes()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'repartidores_autorizados' }, () => cargarTiendasYSolicitudes())
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [perfil.id])

  async function cargarTodo() {
    await cargarEstadoDisponible()
    await cargarTiendasYSolicitudes()
    await cargarPedidos()
    cargarReputacion()
  }

  async function cargarEstadoDisponible() {
    const { data } = await supabase
      .from('perfiles')
      .select('disponible')
      .eq('id', perfil.id)
      .single()
    if (data) setDisponible(Boolean(data.disponible))
  }

  async function cargarReputacion() {
    const { data } = await supabase.from('resenas').select('estrellas_repartidor').eq('repartidor_id', perfil.id)
    if (data && data.length > 0) {
      const validas = data.filter((r) => r.estrellas_repartidor)
      if (validas.length > 0) {
        const suma = validas.reduce((acc, r) => acc + r.estrellas_repartidor, 0)
        setPromedioEstrellas((suma / validas.length).toFixed(1))
      }
    }
  }

  async function cargarPedidos() {
    const { data: asignado } = await supabase
      .from('pedidos')
      .select(`*, tienda:tienda_id(nombre_tienda, direccion_texto), cliente:cliente_id(nombres, apellidos, direccion_texto)`)
      .eq('repartidor_id', perfil.id)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    setPedidoActivo(asignado || null)

    const { data: aprobadas } = await supabase
      .from('repartidores_autorizados')
      .select('tienda_id')
      .eq('repartidor_id', perfil.id)
      .eq('estado', 'aprobado')

    if (aprobadas && aprobadas.length > 0) {
      const idsTiendas = aprobadas.map((a) => a.tienda_id)
      const { data: libres } = await supabase
        .from('pedidos')
        .select(`*, tienda:tienda_id(nombre_tienda, direccion_texto), cliente:cliente_id(nombres, apellidos)`)
        .in('tienda_id', idsTiendas)
        .is('repartidor_id', null)
        .neq('estado', 'entregado')
        .neq('estado', 'cancelado')
        .order('creado_en', { ascending: true })

      setPedidosLibres(libres || [])
    } else {
      setPedidosLibres([])
    }
  }

  async function cargarTiendasYSolicitudes() {
    const { data: tiendas } = await supabase.from('perfiles').select('*').eq('es_tendero', true)
    if (tiendas) {
      const cercanas = tiendas
        .map((t) => ({
          ...t,
          distancia: calcularDistanciaKm(perfil.latitud, perfil.longitud, t.latitud, t.longitud)
        }))
        .filter((t) => t.distancia <= 1.5)
        .sort((a, b) => a.distancia - b.distancia)
      setTiendasCercanas(cercanas)
    }

    const { data: sols } = await supabase
      .from('repartidores_autorizados')
      .select('tienda_id, estado')
      .eq('repartidor_id', perfil.id)

    if (sols) {
      const mapa = {}
      sols.forEach((s) => { mapa[s.tienda_id] = s.estado })
      setMisSolicitudes(mapa)
    }
  }

  const toggleDisponible = async () => {
    if (cambiandoEstado) return
    setCambiandoEstado(true)
    const nuevo = !disponible

    const { data, error } = await supabase
      .from('perfiles')
      .update({ disponible: nuevo })
      .eq('id', perfil.id)
      .select('disponible')
      .single()

    if (error) {
      alert('No se pudo cambiar tu turno: ' + error.message)
    } else if (data) {
      setDisponible(Boolean(data.disponible))
      if (data.disponible) cargarPedidos()
    }
    setCambiandoEstado(false)
  }

  // Aceptar el pedido (firmando ok_repartidor = true)
  const postularseAlPedido = async (pedido, modalidadForzada = null) => {
    const rutaFinal = modalidadForzada || pedido.modalidad_efectivo || 'normal'
    const requiereReaprobacionCliente = modalidadForzada && modalidadForzada !== pedido.modalidad_efectivo
    const nuevoDomi = rutaFinal !== 'normal' ? Math.max(Number(pedido.costo_domicilio), 3000) : Number(pedido.costo_domicilio)

    const { error } = await supabase
      .from('pedidos')
      .update({
        repartidor_id: perfil.id,
        estado_repartidor_tienda: 'pendiente_tienda',
        modalidad_efectivo: rutaFinal,
        costo_domicilio: nuevoDomi,
        ok_repartidor: true,
        ok_cliente: requiereReaprobacionCliente ? false : pedido.ok_cliente,
        ok_tienda: false
      })
      .eq('id', pedido.id)
      .is('repartidor_id', null)

    if (!error) cargarPedidos()
  }

  // Cambiar propuesta de ruta si ya tiene el pedido activo
  const proponerCambioRuta = async (nuevaModalidad) => {
    if (!pedidoActivo) return
    const nuevoDomi = nuevaModalidad !== 'normal' ? Math.max(Number(pedidoActivo.costo_domicilio), 3000) : 2000
    await supabase
      .from('pedidos')
      .update({
        modalidad_efectivo: nuevaModalidad,
        costo_domicilio: nuevoDomi,
        estado_repartidor_tienda: 'pendiente_tienda',
        ok_repartidor: true,
        ok_cliente: false,
        ok_tienda: false
      })
      .eq('id', pedidoActivo.id)
    cargarPedidos()
  }

  const solicitarAprobacion = async (tiendaId) => {
    const { error } = await supabase.from('repartidores_autorizados').insert([{
      tienda_id: tiendaId,
      repartidor_id: perfil.id,
      estado: 'pendiente'
    }])
    if (!error) cargarTiendasYSolicitudes()
  }

  const cambiarEstadoPedido = async (nuevoEstado) => {
    await supabase.from('pedidos').update({ estado: nuevoEstado }).eq('id', pedidoActivo.id)
    cargarPedidos()
  }

  const esRutaEspecial = pedidoActivo && pedidoActivo.metodo_pago === 'efectivo_total' && pedidoActivo.modalidad_efectivo !== 'normal'
  const tripleAprobado = pedidoActivo && (
    !esRutaEspecial
      ? pedidoActivo.estado_repartidor_tienda === 'autorizado_tienda'
      : (pedidoActivo.ok_cliente && pedidoActivo.ok_tienda && pedidoActivo.ok_repartidor)
  )

  return (
    <div style={st.container}>
      <div className="anim-card" style={st.card}>
        <div style={st.header}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={st.badge}>REPARTIDOR</span>
              {promedioEstrellas && (
                <span style={st.starPill}><Star size={12} fill="#f59e0b" color="#f59e0b" /> {promedioEstrellas}</span>
              )}
            </div>
            <h2 style={{ margin: '6px 0 2px', fontSize: '21px', fontWeight: '800', color: '#0f172a' }}>{perfil.nombres} {perfil.apellidos}</h2>
            <small style={{ color: '#64748b', fontWeight: '600' }}>@{perfil.usuario}</small>
          </div>
          <button onClick={toggleDisponible} disabled={cambiandoEstado} style={disponible ? st.btnOn : st.btnOff}>
            <Power size={15} /> {cambiandoEstado ? 'Guardando...' : disponible ? 'En turno' : 'Offline'}
          </button>
        </div>

        {/* DOMICILIOS DISPONIBLES PARA ACEPTAR */}
        {!pedidoActivo && pedidosLibres.length > 0 && (
          <div className="anim-card" style={st.alertaLibre}>
            <strong className="float-pill" style={{ color: '#9a3412', display: 'inline-block', marginBottom: '8px', fontSize: '14px', fontWeight: '800' }}>
              🔔 ¡Nuevo domicilio disponible en tu zona!
            </strong>
            {pedidosLibres.map((p) => (
              <div key={p.id} style={st.freeOrderCard}>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{p.tienda?.nombre_tienda}</div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>Entregar en: {p.direccion_entrega}</div>
                <div style={{ fontSize: '12px', color: '#9a3412', fontWeight: '700', marginTop: '4px' }}>
                  Modalidad: {ETIQUETAS_RUTA[p.modalidad_efectivo || 'normal']}
                </div>
                <div style={{ fontSize: '13px', color: '#15803d', fontWeight: '800', margin: '6px 0' }}>
                  Ganancia domicilio: ${Number(p.costo_domicilio).toLocaleString('es-CO')} (Compra: ${Number(p.total_productos).toLocaleString('es-CO')})
                </div>

                <button onClick={() => postularseAlPedido(p)} style={st.btnTomar}>
                  <Hand size={15} /> Aceptar como está
                </button>

                {/* Si es en efectivo, permitir postularse proponiendo una de las 2 rutas */}
                {p.metodo_pago === 'efectivo_total' && (
                  <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                    <button onClick={() => postularseAlPedido(p, 'casa_primero')} style={st.btnRutaMini}>
                      <Wallet size={12} /> Ir 1° a casa por dinero
                    </button>
                    <button onClick={() => postularseAlPedido(p, 'tienda_primero')} style={st.btnRutaMini}>
                      <ArrowRightLeft size={12} /> Tienda 1° y volver con $
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* DOMICILIO ACTIVO */}
        {pedidoActivo && (
          <div className="anim-card" style={st.pedidoCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: '#ea580c', fontSize: '14px', fontWeight: '800' }}>DOMICILIO ACTUAL</strong>
              <span style={st.estadoTag}>{pedidoActivo.estado.replace('_', ' ').toUpperCase()}</span>
            </div>

            {/* BANNER DE ACUERDO ENTRE LAS 3 PERSONAS */}
            {pedidoActivo.metodo_pago === 'efectivo_total' && (
              <div style={{ marginTop: '8px', padding: '10px', borderRadius: '12px', backgroundColor: '#ffffff', border: '1.5px solid #fdba74', fontSize: '12px' }}>
                <div style={{ fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <ArrowRightLeft size={14} /> {ETIQUETAS_RUTA[pedidoActivo.modalidad_efectivo || 'normal']}
                </div>

                {esRutaEspecial && (
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', fontWeight: '800' }}>
                    <span style={pedidoActivo.ok_cliente ? st.chipOk : st.chipWait}>
                      {pedidoActivo.ok_cliente ? '✅ Vecino' : '⏳ Vecino'}
                    </span>
                    <span style={pedidoActivo.ok_tienda ? st.chipOk : st.chipWait}>
                      {pedidoActivo.ok_tienda ? '✅ Tienda' : '⏳ Tienda'}
                    </span>
                    <span style={pedidoActivo.ok_repartidor ? st.chipOk : st.chipWait}>
                      {pedidoActivo.ok_repartidor ? '✅ Tú' : '⏳ Tú'}
                    </span>
                  </div>
                )}

                {/* Botones por si necesita cambiar la ruta en medio del acuerdo */}
                {!tripleAprobado && (
                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                    <button onClick={() => proponerCambioRuta('casa_primero')} style={st.btnRutaMini}>
                      Proponer Ruta 1 (Casa → Tienda)
                    </button>
                    <button onClick={() => proponerCambioRuta('tienda_primero')} style={st.btnRutaMini}>
                      Proponer Ruta 2 (Tienda → Casa)
                    </button>
                  </div>
                )}
              </div>
            )}

            {!tripleAprobado ? (
              <div style={st.esperaTiendaBox}>
                <ShieldAlert size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Esperando aprobación de las 3 partes</strong>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>
                    Para arrancar este domicilio en efectivo, tanto <strong>{pedidoActivo.tienda?.nombre_tienda}</strong> como el vecino <strong>{pedidoActivo.cliente?.nombres}</strong> deben confirmar la ruta elegida.
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: '13px', margin: '10px 0', lineHeight: '1.6', color: '#1e293b' }}>
                  <div><strong>Tienda:</strong> {pedidoActivo.tienda?.nombre_tienda} ({pedidoActivo.tienda?.direccion_texto})</div>
                  <div><strong>Cliente:</strong> {pedidoActivo.cliente?.nombres} — {pedidoActivo.direccion_entrega}</div>
                  <div>
                    <strong>Total compra:</strong>{' '}
                    <span style={{ color: '#ea580c', fontWeight: '800' }}>
                      ${Number(pedidoActivo.total_productos).toLocaleString('es-CO')} + ${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} domi
                    </span>
                  </div>
                </div>

                <div style={{ backgroundColor: '#ffffff', padding: '10px', borderRadius: '12px', fontSize: '13px', border: '1.5px solid #fed7aa' }}>
                  <strong style={{ color: '#0f172a' }}>Lista de productos:</strong>
                  {pedidoActivo.items.map((it, idx) => (
                    <div key={idx} style={{ color: '#334155', marginTop: '3px' }}>• {it.cantidad}x {it.nombre} (${(it.precio * it.cantidad).toLocaleString('es-CO')})</div>
                  ))}
                </div>

                {/* BOTONES DE AVANCE ADAPTADOS A LA RUTA APROBADA */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  {pedidoActivo.modalidad_efectivo === 'casa_primero' ? (
                    <>
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor') && (
                        <button onClick={() => cambiarEstadoPedido('comprando')} style={st.btnAccion}>
                          <Wallet size={16} /> 1. Recogí dinero en casa → Voy a tienda
                        </button>
                      )}
                      {pedidoActivo.estado === 'comprando' && (
                        <button onClick={() => cambiarEstadoPedido('en_camino')} style={st.btnAccion}>
                          <Navigation size={16} /> 2. Pagué en tienda → Llevo pedido
                        </button>
                      )}
                      {pedidoActivo.estado === 'en_camino' && (
                        <button onClick={() => cambiarEstadoPedido('entregado')} style={st.btnEntregado}>
                          <PackageCheck size={16} /> 3. Pedido entregado al vecino
                        </button>
                      )}
                    </>
                  ) : pedidoActivo.modalidad_efectivo === 'tienda_primero' ? (
                    <>
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor') && (
                        <button onClick={() => cambiarEstadoPedido('comprando')} style={st.btnAccion}>
                          <Bike size={16} /> 1. Retiré pedido en tienda → Voy a casa
                        </button>
                      )}
                      {pedidoActivo.estado === 'comprando' && (
                        <button onClick={() => cambiarEstadoPedido('en_camino')} style={st.btnAccion}>
                          <Wallet size={16} /> 2. Entregué y cobré → Vuelvo a tienda
                        </button>
                      )}
                      {pedidoActivo.estado === 'en_camino' && (
                        <button onClick={() => cambiarEstadoPedido('entregado')} style={st.btnEntregado}>
                          <PackageCheck size={16} /> 3. Dinero entregado en tienda
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor') && (
                        <button onClick={() => cambiarEstadoPedido('comprando')} style={st.btnAccion}>
                          <Bike size={16} /> Ya estoy en la tienda
                        </button>
                      )}
                      {pedidoActivo.estado === 'comprando' && (
                        <button onClick={() => cambiarEstadoPedido('en_camino')} style={st.btnAccion}>
                          <Navigation size={16} /> Voy en camino al cliente
                        </button>
                      )}
                      {pedidoActivo.estado === 'en_camino' && (
                        <button onClick={() => cambiarEstadoPedido('entregado')} style={st.btnEntregado}>
                          <PackageCheck size={16} /> Marcar como Entregado
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}

            <ChatPedido pedidoId={pedidoActivo.id} perfil={perfil} />
          </div>
        )}

        <div style={disponible ? st.infoBoxOn : st.infoBox}>
          <Bike size={20} color={disponible ? '#16a34a' : '#ea580c'} style={{ flexShrink: 0 }} />
          <span>
            {disponible
              ? 'Estás en turno. Te llegarán alertas en vivo de tus tiendas aprobadas.'
              : 'Activa "En turno" para recibir alertas de nuevos domicilios.'}
          </span>
        </div>

        <h4 style={{ margin: '18px 0 10px', fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>Tiendas en tu barrio (1.5 km)</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {tiendasCercanas.map((t) => {
            const estado = misSolicitudes[t.id]
            return (
              <div key={t.id} style={st.tiendaCard}>
                <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaImg} />
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '14px', color: '#0f172a' }}>{t.nombre_tienda}</strong>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{t.direccion_texto}</div>
                  <div style={{ fontSize: '12px', color: '#ea580c', fontWeight: '800', marginTop: '2px' }}>
                    A {(t.distancia * 1000).toFixed(0)} m
                  </div>
                </div>

                {!estado && (
                  <button onClick={() => solicitarAprobacion(t.id)} style={st.btnSolicitar}>
                    <Send size={13} /> Solicitar
                  </button>
                )}
                {estado === 'pendiente' && <span style={st.tagPend}><Clock size={12} /> Pendiente</span>}
                {estado === 'aprobado' && <span style={st.tagOk}><CheckCircle size={12} /> Verificado</span>}
              </div>
            )
          })}
        </div>

        <button onClick={onCerrarSesion} style={st.btnLogout}>Cerrar Sesión</button>
      </div>
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '460px', padding: '22px', borderRadius: '24px', boxShadow: '0 14px 36px rgba(15,23,42,0.09)', border: '1px solid #fed7aa', height: 'fit-content' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' },
  badge: { backgroundColor: '#fef3c7', color: '#b45309', padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', border: '1px solid #fde68a' },
  starPill: { backgroundColor: '#fffbeb', color: '#92400e', padding: '3px 9px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px', border: '1px solid #fde68a' },
  btnOn: { backgroundColor: '#dcfce7', color: '#15803d', border: '1.5px solid #16a34a', padding: '8px 14px', borderRadius: '20px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', boxShadow: '0 3px 10px rgba(22,163,74,0.2)' },
  btnOff: { backgroundColor: '#f1f5f9', color: '#475569', border: '1.5px solid #cbd5e1', padding: '8px 14px', borderRadius: '20px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px' },
  alertaLibre: { backgroundColor: '#fffbeb', border: '2px solid #f59e0b', padding: '14px', borderRadius: '18px', marginBottom: '16px', boxShadow: '0 6px 18px rgba(245,158,11,0.15)' },
  freeOrderCard: { backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', marginBottom: '8px', border: '1.5px solid #fde68a' },
  btnTomar: { width: '100%', padding: '11px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' },
  btnRutaMini: { flex: 1, padding: '8px 6px', backgroundColor: '#fff7ed', color: '#c2410c', border: '1.5px solid #fdba74', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' },
  chipOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '8px', border: '1px solid #86efac' },
  chipWait: { backgroundColor: '#fef3c7', color: '#b45309', padding: '3px 8px', borderRadius: '8px', border: '1px solid #fcd34d' },
  pedidoCard: { backgroundColor: '#fff7ed', border: '2px solid #f97316', padding: '14px', borderRadius: '18px', marginBottom: '16px', boxShadow: '0 6px 18px rgba(249,115,22,0.12)' },
  esperaTiendaBox: { backgroundColor: '#fef3c7', border: '1.5px solid #f59e0b', color: '#78350f', padding: '12px', borderRadius: '12px', marginTop: '10px', display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px' },
  estadoTag: { backgroundColor: '#18181b', color: '#fbbf24', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', fontWeight: '800' },
  btnAccion: { flex: 1, padding: '12px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' },
  btnEntregado: { flex: 1, padding: '12px', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' },
  infoBox: { backgroundColor: '#fff7ed', color: '#7c2d12', padding: '12px', borderRadius: '14px', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '10px', border: '1.5px solid #fed7aa' },
  infoBoxOn: { backgroundColor: '#f0fdf4', color: '#14532d', padding: '12px', borderRadius: '14px', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '10px', border: '1.5px solid #86efac' },
  tiendaCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', border: '1.5px solid #f1f5f9', borderRadius: '16px', backgroundColor: '#ffffff' },
  tiendaImg: { width: '54px', height: '54px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #fed7aa' },
  btnSolicitar: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', padding: '8px 13px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' },
  tagPend: { backgroundColor: '#fef3c7', color: '#b45309', padding: '5px 10px', borderRadius: '10px', fontSize: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' },
  tagOk: { backgroundColor: '#dcfce7', color: '#15803d', padding: '5px 10px', borderRadius: '10px', fontSize: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' },
  btnLogout: { width: '100%', marginTop: '20px', padding: '12px', backgroundColor: '#18181b', color: '#ffffff', border: 'none', borderRadius: '14px', fontWeight: '800', cursor: 'pointer' }
}