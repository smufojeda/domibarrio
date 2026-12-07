import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import {
  Bike, Send, CheckCircle, Clock, Power, Navigation, PackageCheck,
  Hand, Star, ShieldAlert, ArrowRightLeft, Wallet, DollarSign
} from 'lucide-react'
import ChatPedido from './ChatPedido'

const ETIQUETAS_RUTA = {
  normal: 'Directo (Repartidor con base)',
  casa_primero: 'Ruta 1: Casa (dinero) → Tienda → Casa (pedido)',
  tienda_primero: 'Ruta 2: Tienda (pedido) → Casa (cobro) → Tienda (dinero)'
}

const TARIFAS_RAPIDAS = [1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7000]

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

  // Estados para ofertar/contraofertar valor de domicilio ($1.000 - $7.000)
  const [ofertasLibres, setOfertasLibres] = useState({})
  const [tarifaContraoferta, setTarifaContraoferta] = useState(2000)

  useEffect(() => {
    cargarTodo()

    const canal = supabase
      .channel(`rep_realtime_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => cargarPedidos())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tiendas' }, () => cargarTiendasYSolicitudes())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles', filter: `id=eq.${perfil.id}` }, () => cargarEstadoDisponible())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'repartidores_autorizados', filter: `repartidor_id=eq.${perfil.id}` }, () => {
        cargarTiendasYSolicitudes()
        cargarPedidos()
      })
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [perfil.id])

  useEffect(() => {
    if (pedidoActivo?.costo_domicilio) {
      setTarifaContraoferta(Number(pedidoActivo.costo_domicilio))
    }
  }, [pedidoActivo?.id, pedidoActivo?.costo_domicilio])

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
    const { data } = await supabase
      .from('resenas')
      .select('estrellas_repartidor')
      .eq('repartidor_id', perfil.id)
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
    const { data: tiendas } = await supabase
      .from('tiendas')
      .select('*')

    if (tiendas) {
      const cercanas = tiendas
        .map((t) => ({
          ...t,
          distancia: calcularDistanciaKm(perfil.latitud, perfil.longitud, t.latitud, t.longitud)
        }))
        .filter((t) => t.distancia <= 2.0)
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

  const normalizarTarifa = (valor) => {
    const num = Number(valor)
    if (Number.isNaN(num)) return 1000
    return Math.min(7000, Math.max(1000, num))
  }

  // Postularse a un pedido libre con la tarifa y modalidad elegidas
  const postularseAlPedido = async (pedido, modalidadForzada = null) => {
    const rutaFinal = modalidadForzada || pedido.modalidad_efectivo || 'normal'
    const tarifaValidada = normalizarTarifa(ofertasLibres[pedido.id] ?? pedido.costo_domicilio ?? 1000)

    const { error } = await supabase
      .from('pedidos')
      .update({
        repartidor_id: perfil.id,
        estado_repartidor_tienda: 'pendiente_tienda',
        modalidad_efectivo: rutaFinal,
        costo_domicilio: tarifaValidada,
        ok_repartidor: false,
        ok_cliente: false,
        ok_tienda: false
      })
      .eq('id', pedido.id)
      .is('repartidor_id', null)

    if (!error) cargarPedidos()
  }

  // Proponer cambio de tarifa ($1.000 - $7.000) o cambio de ruta cuando el pedido ya está asignado
  const enviarAcuerdoPedidoActivo = async (nuevaModalidad = null, nuevaTarifa = null) => {
    if (!pedidoActivo || !pedidoActivo.ok_tienda) return
    const modalidadFinal = nuevaModalidad || pedidoActivo.modalidad_efectivo || 'normal'
    const tarifaFinal = normalizarTarifa(nuevaTarifa ?? tarifaContraoferta)

    const cambioEnCondiciones =
      modalidadFinal !== pedidoActivo.modalidad_efectivo ||
      tarifaFinal !== Number(pedidoActivo.costo_domicilio)

    const clienteQuedaOk = cambioEnCondiciones ? false : Boolean(pedidoActivo.ok_cliente)
    const tratoCerrado = Boolean(pedidoActivo.ok_tienda && clienteQuedaOk)

    await supabase
      .from('pedidos')
      .update({
        modalidad_efectivo: modalidadFinal,
        costo_domicilio: tarifaFinal,
        ok_repartidor: true,
        ok_cliente: clienteQuedaOk,
        estado: tratoCerrado ? 'aceptado' : 'negociando_domicilio',
        estado_repartidor_tienda: 'autorizado_tienda'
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

  const acuerdoConfirmado = Boolean(
    pedidoActivo &&
    pedidoActivo.ok_cliente &&
    pedidoActivo.ok_tienda &&
    pedidoActivo.ok_repartidor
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

        {/* DOMICILIOS DISPONIBLES PARA ACEPTAR O CONTRAOFERTAR */}
        {!pedidoActivo && pedidosLibres.length > 0 && (
          <div className="anim-card" style={st.alertaLibre}>
            <strong className="float-pill" style={{ color: '#9a3412', display: 'inline-block', marginBottom: '8px', fontSize: '14px', fontWeight: '800' }}>
              🔔 ¡Nuevo domicilio disponible en tu zona!
            </strong>
            {pedidosLibres.map((p) => {
              const rawValor = ofertasLibres[p.id] !== undefined ? ofertasLibres[p.id] : Number(p.costo_domicilio || 1000)
              const valorValidado = normalizarTarifa(rawValor)
              return (
                <div key={p.id} style={st.freeOrderCard}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{p.tienda?.nombre_tienda}</div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>Entregar en: {p.direccion_entrega}</div>
                  <div style={{ fontSize: '12px', color: '#9a3412', fontWeight: '700', marginTop: '4px' }}>
                    Modalidad propuesta: {ETIQUETAS_RUTA[p.modalidad_efectivo || 'normal']}
                  </div>
                  <div style={{ fontSize: '13px', color: '#15803d', fontWeight: '800', margin: '6px 0' }}>
                    Base inicial: ${Number(p.costo_domicilio || 1000).toLocaleString('es-CO')} (Compra: ${Number(p.total_productos).toLocaleString('es-CO')})
                  </div>

                  {/* Selector de tarifa rápida + campo escrito ($1.000 - $7.000) antes de postularse */}
                  <div style={st.tarifaSelectorBox}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <DollarSign size={13} /> Propuesta inicial de domicilio ($1.000 - $7.000):
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '800', color: '#7c2d12' }}>$</span>
                      <input
                        type="number"
                        min={1000}
                        max={7000}
                        step={100}
                        placeholder="Ej: 1500"
                        value={rawValor}
                        onChange={(e) => setOfertasLibres({ ...ofertasLibres, [p.id]: e.target.value })}
                        style={st.tarifaInput}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {TARIFAS_RAPIDAS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setOfertasLibres({ ...ofertasLibres, [p.id]: val })}
                          style={Number(rawValor) === val ? st.tarifaChipOn : st.tarifaChipOff}
                        >
                          ${val.toLocaleString('es-CO')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button onClick={() => postularseAlPedido(p)} style={st.btnTomar}>
                    <Hand size={15} /> Postularme (${valorValidado.toLocaleString('es-CO')})
                  </button>

                  {p.metodo_pago === 'efectivo_total' && (
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      <button onClick={() => postularseAlPedido(p, 'casa_primero')} style={st.btnRutaMini}>
                        <Wallet size={12} /> Ruta 1 (Casa → Tienda)
                      </button>
                      <button onClick={() => postularseAlPedido(p, 'tienda_primero')} style={st.btnRutaMini}>
                        <ArrowRightLeft size={12} /> Ruta 2 (Tienda → Casa)
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* DOMICILIO ACTIVO */}
        {pedidoActivo && (
          <div className="anim-card" style={st.pedidoCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: '#ea580c', fontSize: '14px', fontWeight: '800' }}>DOMICILIO ACTUAL</strong>
              <span style={st.estadoTag}>{pedidoActivo.estado.replace('_', ' ').toUpperCase()}</span>
            </div>

            {/* BANNER DE ACUERDO EN TIEMPO REAL (TARIFA + RUTA + FIRMAS) */}
            <div style={{ marginTop: '8px', padding: '10px', borderRadius: '12px', backgroundColor: '#ffffff', border: '1.5px solid #fdba74', fontSize: '12px' }}>
              <div style={{ fontWeight: '800', color: '#15803d', fontSize: '13px' }}>
                💵 Tarifa domicilio: ${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}
              </div>

              {pedidoActivo.metodo_pago === 'efectivo_total' && (
                <div style={{ fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '4px' }}>
                  <ArrowRightLeft size={14} /> {ETIQUETAS_RUTA[pedidoActivo.modalidad_efectivo || 'normal']}
                </div>
              )}

              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', fontWeight: '800' }}>
                <span style={pedidoActivo.ok_tienda ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_tienda ? '✅ Tienda te escogió' : '⏳ Esperando tienda'}
                </span>
                <span style={pedidoActivo.ok_repartidor ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_repartidor ? '✅ Tu oferta enviada' : '⏳ Tu turno'}
                </span>
                <span style={pedidoActivo.ok_cliente ? st.chipOk : st.chipWait}>
                  {pedidoActivo.ok_cliente ? '✅ Vecino aceptó' : '⏳ Vecino'}
                </span>
              </div>

              {/* PASO 2: La tienda ya te escogió -> Negocia directamente con el cliente */}
              {pedidoActivo.ok_tienda && !acuerdoConfirmado && (
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #fed7aa' }}>
                  <button
                    onClick={() => enviarAcuerdoPedidoActivo(pedidoActivo.modalidad_efectivo, pedidoActivo.costo_domicilio)}
                    style={{ ...st.btnTomar, marginBottom: '8px', padding: '9px' }}
                  >
                    <CheckCircle size={14} />{' '}
                    {pedidoActivo.ok_cliente
                      ? `Aceptar tarifa del vecino ($${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')})`
                      : `Confirmar mi oferta ($${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')})`}
                  </button>

                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                    O escribe / elige otro valor al cliente ($1.000 - $7.000):
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#7c2d12' }}>$</span>
                    <input
                      type="number"
                      min={1000}
                      max={7000}
                      step={100}
                      placeholder="Ej: 1500"
                      value={tarifaContraoferta}
                      onChange={(e) => setTarifaContraoferta(e.target.value)}
                      style={st.tarifaInput}
                    />
                    <button
                      type="button"
                      onClick={() => enviarAcuerdoPedidoActivo(pedidoActivo.modalidad_efectivo, tarifaContraoferta)}
                      style={st.btnEnviarTarifa}
                    >
                      Proponer
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    {TARIFAS_RAPIDAS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setTarifaContraoferta(val)
                          enviarAcuerdoPedidoActivo(pedidoActivo.modalidad_efectivo, val)
                        }}
                        style={Number(pedidoActivo.costo_domicilio) === val ? st.tarifaChipOn : st.tarifaChipOff}
                      >
                        ${val.toLocaleString('es-CO')}
                      </button>
                    ))}
                  </div>

                  {pedidoActivo.metodo_pago === 'efectivo_total' && (
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                      <button onClick={() => enviarAcuerdoPedidoActivo('normal', pedidoActivo.costo_domicilio)} style={st.btnRutaMini}>
                        Directo
                      </button>
                      <button onClick={() => enviarAcuerdoPedidoActivo('casa_primero', pedidoActivo.costo_domicilio)} style={st.btnRutaMini}>
                        Ruta 1 (Casa → Tienda)
                      </button>
                      <button onClick={() => enviarAcuerdoPedidoActivo('tienda_primero', pedidoActivo.costo_domicilio)} style={st.btnRutaMini}>
                        Ruta 2 (Tienda → Casa)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {!pedidoActivo.ok_tienda ? (
              <div style={st.esperaTiendaBox}>
                <ShieldAlert size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>1. Esperando que la tienda te escoja</strong>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>
                    <strong>{pedidoActivo.tienda?.nombre_tienda}</strong> recibió tu postulación. En cuanto te apruebe, podrás negociar el domicilio directo con <strong>{pedidoActivo.cliente?.nombres}</strong>.
                  </div>
                </div>
              </div>
            ) : !acuerdoConfirmado ? (
              <div style={st.esperaTiendaBox}>
                <ShieldAlert size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>2. Negociando domicilio con el vecino</strong>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>
                    {pedidoActivo.ok_repartidor && !pedidoActivo.ok_cliente
                      ? `Ya enviaste tu propuesta de $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')}. Esperando que ${pedidoActivo.cliente?.nombres} la acepte o contraoferte.`
                      : `Confirma la tarifa de $${Number(pedidoActivo.costo_domicilio).toLocaleString('es-CO')} o escribe otro valor arriba para cerrar el trato.`}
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
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor' || pedidoActivo.estado === 'negociando_domicilio') && (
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
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor' || pedidoActivo.estado === 'negociando_domicilio') && (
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
                      {(pedidoActivo.estado === 'aceptado' || pedidoActivo.estado === 'buscando_repartidor' || pedidoActivo.estado === 'negociando_domicilio') && (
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

        <h4 style={{ margin: '18px 0 10px', fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>Tiendas en tu sector (2 km)</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {tiendasCercanas.length === 0 && (
            <p style={{ textAlign: 'center', color: '#78716c', padding: '16px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px' }}>
              No hay tiendas registradas a menos de 2 km de tu ubicación.
            </p>
          )}
          {tiendasCercanas.map((t) => {
            const estado = misSolicitudes[t.id]
            return (
              <div key={t.id} style={st.tiendaCard}>
                {t.foto_fachada_url ? (
                  <img src={t.foto_fachada_url} alt={t.nombre_tienda} style={st.tiendaImg} />
                ) : (
                  <div style={{ ...st.tiendaImg, backgroundColor: '#ffedd5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: '#ea580c' }}>
                    {t.nombre_tienda?.charAt(0)}
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '14px', color: '#0f172a' }}>{t.nombre_tienda}</strong>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{t.direccion_texto}</div>
                  <div style={{ fontSize: '12px', color: '#ea580c', fontWeight: '800', marginTop: '2px' }}>
                    A {t.distancia < 1 ? `${(t.distancia * 1000).toFixed(0)} m` : `${t.distancia.toFixed(2)} km`}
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
  tarifaSelectorBox: { backgroundColor: '#fff7ed', padding: '8px', borderRadius: '10px', border: '1px solid #fed7aa', marginBottom: '8px' },
  tarifaInput: { flex: 1, padding: '7px 10px', borderRadius: '9px', border: '1.5px solid #fdba74', fontSize: '13px', fontWeight: '800', color: '#0f172a', backgroundColor: '#ffffff', outline: 'none' },
  btnEnviarTarifa: { padding: '7px 12px', borderRadius: '9px', border: 'none', backgroundColor: '#18181b', color: '#fbbf24', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  tarifaChipOn: { padding: '4px 8px', borderRadius: '8px', border: '1.5px solid #16a34a', backgroundColor: '#dcfce7', color: '#15803d', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  tarifaChipOff: { padding: '4px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontSize: '11px', fontWeight: '700', cursor: 'pointer' },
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