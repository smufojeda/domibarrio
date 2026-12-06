import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import {
  Package, Users, Store, Plus, Trash2, CheckCircle, XCircle,
  Power, ShoppingBag, UserCheck, Star, BellRing, Edit3, Save, X,
  LayoutGrid, List, Search, Image as ImageIcon, BarChart3, Calendar, Download, TrendingUp
} from 'lucide-react'
import ChatPedido from './ChatPedido'

const CATEGORIAS_TIENDA = [
  'General',
  'Despensa',
  'Lácteos y Huevos',
  'Panadería',
  'Bebidas',
  'Frutas y Verduras',
  'Carnes y Embutidos',
  'Aseo y Hogar',
  'Mecato y Dulces'
]

export default function PanelTendero({ perfil, onActualizarPerfil, onCerrarSesion }) {
  const [pestana, setPestana] = useState('pedidos')
  const [abierta, setAbierta] = useState(Boolean(perfil.tienda_abierta))
  const [cambiandoEstado, setCambiandoEstado] = useState(false)
  const [nequi, setNequi] = useState(perfil.nequi_daviplata || '')

  // Estados de catálogo, creación y edición
  const [productos, setProductos] = useState([])
  const [nombreProd, setNombreProd] = useState('')
  const [precioProd, setPrecioProd] = useState('')
  const [categoriaProd, setCategoriaProd] = useState('Despensa')
  const [fotoProd, setFotoProd] = useState(null)
  const [previewCrear, setPreviewCrear] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  const [mostrarFormCrear, setMostrarFormCrear] = useState(false)

  // Filtros y vista de catálogo
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas')
  const [busquedaProd, setBusquedaProd] = useState('')
  const [vistaCuadricula, setVistaCuadricula] = useState(true)

  // Edición de producto existente
  const [editandoProd, setEditandoProd] = useState(null)
  const [editNombre, setEditNombre] = useState('')
  const [editPrecio, setEditPrecio] = useState('')
  const [editCategoria, setEditCategoria] = useState('General')
  const [editFotoFile, setEditFotoFile] = useState(null)
  const [editPreview, setEditPreview] = useState(null)
  const [guardandoEdicion, setGuardandoEdicion] = useState(false)

  // Estados de pedidos activos, historial de ventas y reportes
  const [solicitudes, setSolicitudes] = useState([])
  const [pedidosActivos, setPedidosActivos] = useState([])
  const [historialVentas, setHistorialVentas] = useState([])
  const [filtroPeriodoVentas, setFiltroPeriodoVentas] = useState('todo') // 'hoy' | 'semana' | 'mes' | 'todo'
  const [busquedaVentas, setBusquedaVentas] = useState('')
  const [vistaReporteVentas, setVistaReporteVentas] = useState('pedidos') // 'pedidos' | 'productos'
  const [seleccionRep, setSeleccionRep] = useState({})
  const [resenas, setResenas] = useState([])

  useEffect(() => {
    cargarEstadoTienda()
    cargarProductos()
    cargarSolicitudes()
    cargarPedidos()
    cargarHistorialVentas()
    cargarResenas()

    const canal = supabase
      .channel(`tienda_realtime_${perfil.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos', filter: `tienda_id=eq.${perfil.id}` }, () => {
        cargarPedidos()
        cargarHistorialVentas()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'repartidores_autorizados', filter: `tienda_id=eq.${perfil.id}` }, () => cargarSolicitudes())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfiles' }, () => cargarSolicitudes())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'resenas', filter: `tienda_id=eq.${perfil.id}` }, () => cargarResenas())
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [])

  async function cargarEstadoTienda() {
    const { data } = await supabase
      .from('perfiles')
      .select('tienda_abierta, nequi_daviplata')
      .eq('id', perfil.id)
      .single()
    if (data) {
      setAbierta(Boolean(data.tienda_abierta))
      setNequi(data.nequi_daviplata || '')
    }
  }

  async function cargarResenas() {
    const { data } = await supabase
      .from('resenas')
      .select('*, cliente:cliente_id(nombres)')
      .eq('tienda_id', perfil.id)
      .order('creado_en', { ascending: false })
    if (data) setResenas(data)
  }

  async function cargarPedidos() {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, cliente:cliente_id(nombres, apellidos), repartidor:repartidor_id(nombres, apellidos, cedula)`)
      .eq('tienda_id', perfil.id)
      .neq('estado', 'entregado')
      .neq('estado', 'cancelado')
      .order('creado_en', { ascending: false })
    if (data) setPedidosActivos(data)
  }

  async function cargarHistorialVentas() {
    const { data } = await supabase
      .from('pedidos')
      .select(`*, cliente:cliente_id(nombres, apellidos), repartidor:repartidor_id(nombres, apellidos)`)
      .eq('tienda_id', perfil.id)
      .eq('estado', 'entregado')
      .order('creado_en', { ascending: false })
    if (data) setHistorialVentas(data)
  }

  async function cargarProductos() {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('tienda_id', perfil.id)
      .order('creado_en', { ascending: false })
    if (data) setProductos(data)
  }

  async function cargarSolicitudes() {
    const { data } = await supabase
      .from('repartidores_autorizados')
      .select(`
        id, estado, permite_fiado,
        repartidor:repartidor_id (id, nombres, apellidos, usuario, cedula, direccion_texto, foto_fachada_url, disponible)
      `)
      .eq('tienda_id', perfil.id)
    if (data) setSolicitudes(data)
  }

  const responderRepartidorPedido = async (pedido, autorizar) => {
    if (autorizar) {
      const clienteYaAprobo = pedido.ok_cliente !== false
      await supabase
        .from('pedidos')
        .update({
          ok_tienda: true,
          estado: clienteYaAprobo ? 'aceptado' : 'buscando_repartidor',
          estado_repartidor_tienda: clienteYaAprobo ? 'autorizado_tienda' : 'pendiente_tienda'
        })
        .eq('id', pedido.id)

      await supabase
        .from('repartidores_autorizados')
        .update({ ultimo_pedido_en: new Date().toISOString() })
        .eq('tienda_id', perfil.id)
        .eq('repartidor_id', pedido.repartidor_id)
    } else {
      await supabase
        .from('pedidos')
        .update({
          repartidor_id: null,
          ok_tienda: false,
          ok_repartidor: false,
          estado: 'buscando_repartidor',
          estado_repartidor_tienda: 'sin_postular'
        })
        .eq('id', pedido.id)
    }
    cargarPedidos()
  }

  const asignarRepartidorManual = async (pedidoId) => {
    const repId = seleccionRep[pedidoId]
    if (!repId) return alert('Selecciona un repartidor primero')

    const { error } = await supabase
      .from('pedidos')
      .update({ repartidor_id: repId, estado: 'aceptado', estado_repartidor_tienda: 'autorizado_tienda' })
      .eq('id', pedidoId)

    if (!error) {
      await supabase
        .from('repartidores_autorizados')
        .update({ ultimo_pedido_en: new Date().toISOString() })
        .eq('tienda_id', perfil.id)
        .eq('repartidor_id', repId)
      cargarPedidos()
    }
  }

  const toggleTiendaAbierta = async () => {
    if (cambiandoEstado) return
    setCambiandoEstado(true)
    const nuevoEstado = !abierta

    const { data, error } = await supabase
      .from('perfiles')
      .update({ tienda_abierta: nuevoEstado })
      .eq('id', perfil.id)
      .select('tienda_abierta')
      .single()

    if (error) {
      alert('No se pudo cambiar el estado: ' + error.message)
    } else if (data) {
      setAbierta(data.tienda_abierta)
      if (onActualizarPerfil) await onActualizarPerfil()
    }
    setCambiandoEstado(false)
  }

  const guardarNequi = async (e) => {
    e.preventDefault()
    const { error } = await supabase
      .from('perfiles')
      .update({ nequi_daviplata: nequi })
      .eq('id', perfil.id)

    if (!error) {
      if (onActualizarPerfil) await onActualizarPerfil()
      alert('Número Nequi/Daviplata actualizado')
    }
  }

  const subirImagenProducto = async (archivo) => {
    const ext = archivo.name.split('.').pop()
    const nombreArchivo = `${perfil.id}_${Date.now()}.${ext}`
    const { error: upErr } = await supabase.storage.from('productos').upload(nombreArchivo, archivo)
    if (upErr) throw upErr
    const { data: urlData } = supabase.storage.from('productos').getPublicUrl(nombreArchivo)
    return urlData.publicUrl
  }

  const manejarSeleccionFotoCrear = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFotoProd(file)
    setPreviewCrear(URL.createObjectURL(file))
  }

  const agregarProducto = async (e) => {
    e.preventDefault()
    setSubiendo(true)
    try {
      let fotoUrl = null
      if (fotoProd) {
        fotoUrl = await subirImagenProducto(fotoProd)
      }

      const { error } = await supabase.from('productos').insert([{
        tienda_id: perfil.id,
        nombre: nombreProd.trim(),
        precio: Number(precioProd),
        categoria: categoriaProd,
        foto_url: fotoUrl
      }])
      if (error) throw error

      setNombreProd('')
      setPrecioProd('')
      setFotoProd(null)
      setPreviewCrear(null)
      setMostrarFormCrear(false)
      cargarProductos()
    } catch (err) {
      alert('Error subiendo producto: ' + err.message)
    } finally {
      setSubiendo(false)
    }
  }

  const abrirEdicion = (producto) => {
    setEditandoProd(producto)
    setEditNombre(producto.nombre)
    setEditPrecio(String(producto.precio))
    setEditCategoria(producto.categoria || 'General')
    setEditFotoFile(null)
    setEditPreview(producto.foto_url || null)
  }

  const manejarSeleccionFotoEditar = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setEditFotoFile(file)
    setEditPreview(URL.createObjectURL(file))
  }

  const guardarEdicionProducto = async (e) => {
    e.preventDefault()
    if (!editandoProd || guardandoEdicion) return
    setGuardandoEdicion(true)
    try {
      let nuevaFotoUrl = editandoProd.foto_url
      if (editFotoFile) {
        nuevaFotoUrl = await subirImagenProducto(editFotoFile)
      }

      const { error } = await supabase
        .from('productos')
        .update({
          nombre: editNombre.trim(),
          precio: Number(editPrecio),
          categoria: editCategoria,
          foto_url: nuevaFotoUrl
        })
        .eq('id', editandoProd.id)

      if (error) throw error

      setEditandoProd(null)
      setEditFotoFile(null)
      setEditPreview(null)
      cargarProductos()
    } catch (err) {
      alert('Error al actualizar producto: ' + err.message)
    } finally {
      setGuardandoEdicion(false)
    }
  }

  const eliminarProducto = async (id) => {
    if (!window.confirm('¿Eliminar este producto del catálogo?')) return
    await supabase.from('productos').delete().eq('id', id)
    cargarProductos()
  }

  const gestionarRepartidor = async (solicitudId, nuevoEstado, permiteFiado = false) => {
    await supabase
      .from('repartidores_autorizados')
      .update({ estado: nuevoEstado, permite_fiado: permiteFiado })
      .eq('id', solicitudId)
    cargarSolicitudes()
  }

  // Cálculos de historial de ventas
  const ventasFiltradas = historialVentas.filter((v) => {
    const fechaVenta = new Date(v.creado_en)
    const ahora = new Date()

    if (filtroPeriodoVentas === 'hoy') {
      const esHoy =
        fechaVenta.getDate() === ahora.getDate() &&
        fechaVenta.getMonth() === ahora.getMonth() &&
        fechaVenta.getFullYear() === ahora.getFullYear()
      if (!esHoy) return false
    } else if (filtroPeriodoVentas === 'semana') {
      const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)
      if (fechaVenta < hace7Dias) return false
    } else if (filtroPeriodoVentas === 'mes') {
      const mismoMes =
        fechaVenta.getMonth() === ahora.getMonth() &&
        fechaVenta.getFullYear() === ahora.getFullYear()
      if (!mismoMes) return false
    }

    if (busquedaVentas.trim()) {
      const q = busquedaVentas.toLowerCase().trim()
      const nombreCliente = `${v.cliente?.nombres || ''} ${v.cliente?.apellidos || ''}`.toLowerCase()
      const productosTexto = (v.items || []).map((i) => i.nombre.toLowerCase()).join(' ')
      if (!nombreCliente.includes(q) && !productosTexto.includes(q)) return false
    }

    return true
  })

  const totalIngresosTienda = ventasFiltradas.reduce((acc, v) => acc + Number(v.total_productos || 0), 0)
  const totalDomiciliosGenerados = ventasFiltradas.reduce((acc, v) => acc + Number(v.costo_domicilio || 0), 0)
  const ticketPromedio = ventasFiltradas.length > 0 ? Math.round(totalIngresosTienda / ventasFiltradas.length) : 0

  // Agrupación de productos vendidos para ranking detallado
  const resumenPorProducto = Object.values(
    ventasFiltradas.reduce((acc, v) => {
      ;(v.items || []).forEach((it) => {
        const clave = it.nombre.trim()
        if (!acc[clave]) {
          acc[clave] = {
            nombre: clave,
            cantidadTotal: 0,
            dineroTotal: 0,
            pedidosEnQueSale: 0
          }
        }
        acc[clave].cantidadTotal += Number(it.cantidad || 1)
        acc[clave].dineroTotal += Number(it.precio || 0) * Number(it.cantidad || 1)
        acc[clave].pedidosEnQueSale += 1
      })
      return acc
    }, {})
  ).sort((a, b) => b.dineroTotal - a.dineroTotal)

  const exportarVentasCSV = () => {
    if (ventasFiltradas.length === 0) return alert('No hay ventas para exportar en este filtro.')
    const filas = [
      ['Fecha y Hora', 'Cliente', 'Direccion', 'Repartidor', 'Metodo Pago', 'Detalle Productos', 'Valor Productos', 'Costo Domicilio', 'Total General']
    ]
    ventasFiltradas.forEach((v) => {
      const fechaFmt = new Date(v.creado_en).toLocaleString('es-CO').replace(',', '')
      const clienteFmt = `${v.cliente?.nombres || ''} ${v.cliente?.apellidos || ''}`.trim()
      const repFmt = v.repartidor ? `${v.repartidor.nombres} ${v.repartidor.apellidos}` : 'Sin repartidor'
      const metodoFmt = v.metodo_pago === 'efectivo_total' ? 'Efectivo' : 'Nequi/Daviplata'
      const detalleFmt = (v.items || []).map((i) => `${i.cantidad}x ${i.nombre} ($${i.precio})`).join(' | ')
      const valProd = Number(v.total_productos || 0)
      const valDomi = Number(v.costo_domicilio || 0)
      filas.push([
        fechaFmt,
        clienteFmt,
        (v.direccion_entrega || '').replace(/,/g, ' '),
        repFmt,
        metodoFmt,
        detalleFmt.replace(/,/g, ' '),
        valProd,
        valDomi,
        valProd + valDomi
      ])
    })

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + filas.map((e) => e.join(',')).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `ventas_${perfil.nombre_tienda.replace(/\s+/g, '_')}_${filtroPeriodoVentas}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Categorías presentes en los productos + opción 'Todas'
  const categoriasDisponibles = ['Todas', ...new Set(productos.map((p) => p.categoria || 'General'))]

  const productosFiltrados = productos.filter((p) => {
    const catActual = p.categoria || 'General'
    const coincideCat = categoriaFiltro === 'Todas' || catActual === categoriaFiltro
    const coincideTexto = p.nombre.toLowerCase().includes(busquedaProd.toLowerCase().trim())
    return coincideCat && coincideTexto
  })

  const repartidoresAprobados = solicitudes.filter((s) => s.estado === 'aprobado')
  const repartidoresEnTurno = repartidoresAprobados.filter((s) => s.repartidor?.disponible)
  const promedioEstrellas = resenas.length > 0
    ? (resenas.reduce((acc, r) => acc + r.estrellas_tienda, 0) / resenas.length).toFixed(1)
    : null

  return (
    <div style={st.container}>
      <div className="anim-card" style={st.card}>
        <div style={st.header}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={st.badge}>MI TIENDA</span>
              {promedioEstrellas && (
                <span style={st.starPill}><Star size={12} fill="#f59e0b" color="#f59e0b" /> {promedioEstrellas} ({resenas.length})</span>
              )}
            </div>
            <h2 style={{ margin: '6px 0 2px', fontSize: '21px', fontWeight: '800', color: '#0f172a' }}>{perfil.nombre_tienda}</h2>
            <small style={{ color: '#64748b', fontWeight: '500' }}>{perfil.direccion_texto}</small>
          </div>
          <button onClick={toggleTiendaAbierta} disabled={cambiandoEstado} style={abierta ? st.btnAbierta : st.btnCerrada}>
            <Power size={15} /> {cambiandoEstado ? 'Guardando...' : abierta ? 'Abierta' : 'Cerrada'}
          </button>
        </div>

        {/* BARRA DE NAVEGACIÓN CON 5 PESTAÑAS */}
        <div style={st.tabs}>
          <button onClick={() => setPestana('pedidos')} style={pestana === 'pedidos' ? st.tabActive : st.tab}>
            <ShoppingBag size={13} /> Activos ({pedidosActivos.length})
          </button>
          <button onClick={() => setPestana('ventas')} style={pestana === 'ventas' ? st.tabActive : st.tab}>
            <BarChart3 size={13} /> Ventas ({historialVentas.length})
          </button>
          <button onClick={() => setPestana('productos')} style={pestana === 'productos' ? st.tabActive : st.tab}>
            <Package size={13} /> Catálogo
          </button>
          <button onClick={() => setPestana('repartidores')} style={pestana === 'repartidores' ? st.tabActive : st.tab}>
            <Users size={13} /> Equipo ({repartidoresEnTurno.length})
          </button>
          <button onClick={() => setPestana('ajustes')} style={pestana === 'ajustes' ? st.tabActive : st.tab}>
            <Store size={13} /> Perfil
          </button>
        </div>

        {/* PESTAÑA 0: PEDIDOS ENTRANTES */}
        {pestana === 'pedidos' && (
          <div key="pedidos" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {pedidosActivos.length === 0 && (
              <p style={{ textAlign: 'center', color: '#78716c', padding: '28px 16px', fontSize: '14px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1px dashed #fed7aa' }}>
                No hay pedidos activos en este momento.
              </p>
            )}
            {pedidosActivos.map((ped) => (
              <div key={ped.id} className="anim-card" style={st.pedidoCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '15px', color: '#0f172a' }}>{ped.cliente?.nombres} {ped.cliente?.apellidos}</strong>
                  <span style={st.tagOk}>{ped.estado.replace('_', ' ').toUpperCase()}</span>
                </div>

                {ped.repartidor && ped.estado_repartidor_tienda === 'pendiente_tienda' ? (
                  <div style={st.alertaConfirmarRep}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <BellRing size={18} color="#ea580c" />
                      <div style={{ fontSize: '13px', color: '#7c2d12' }}>
                        <strong>{ped.repartidor.nombres} {ped.repartidor.apellidos}</strong> (CC {ped.repartidor.cedula}) acepta este pedido. <strong>¿Se lo entregas?</strong>
                      </div>
                    </div>

                    {ped.metodo_pago === 'efectivo_total' && (
                      <div style={{ backgroundColor: '#ffffff', border: '1px solid #fdba74', borderRadius: '8px', padding: '7px 9px', marginBottom: '8px', fontSize: '12px', color: '#7c2d12' }}>
                        <strong>Modalidad de efectivo:</strong>{' '}
                        {ped.modalidad_efectivo === 'casa_primero'
                          ? 'Ruta 1: Va 1° a casa del cliente por el dinero, viene y paga'
                          : ped.modalidad_efectivo === 'tienda_primero'
                            ? 'Ruta 2: Lleva el pedido fiado, cobra al cliente y te trae el dinero'
                            : 'Directo (Repartidor paga de contado en tienda)'}
                        <div style={{ marginTop: '4px', fontSize: '11px', fontWeight: '800' }}>
                          Firmas: {ped.ok_cliente ? '✅ Vecino' : '⏳ Vecino'} • {ped.ok_repartidor ? '✅ Repartidor' : '⏳ Repartidor'} • {ped.ok_tienda ? '✅ Tú' : '⏳ Falta tu OK'}
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => responderRepartidorPedido(ped, true)} style={st.btnApprove}>
                        <CheckCircle size={15} /> Sí, autorizar entrega
                      </button>
                      <button onClick={() => responderRepartidorPedido(ped, false)} style={st.btnReject}>
                        <XCircle size={15} /> No, rechazar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={st.asignarBox}>
                    <div style={{ fontSize: '12px', marginBottom: '6px', color: '#1e293b' }}>
                      <strong>Repartidor autorizado:</strong>{' '}
                      {ped.repartidor ? (
                        <span style={{ color: '#15803d', fontWeight: '800' }}>
                          {ped.repartidor.nombres} {ped.repartidor.apellidos}
                        </span>
                      ) : (
                        <span style={{ color: '#c2410c', fontWeight: '800' }}>Esperando repartidor...</span>
                      )}
                    </div>

                    {repartidoresAprobados.length > 0 && (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select
                          value={seleccionRep[ped.id] || ''}
                          onChange={(e) => setSeleccionRep({ ...seleccionRep, [ped.id]: e.target.value })}
                          style={st.selectRep}
                        >
                          <option value="">-- Asignar directo ({repartidoresEnTurno.length} activos) --</option>
                          {repartidoresAprobados.map((s) => (
                            <option key={s.repartidor.id} value={s.repartidor.id}>
                              {s.repartidor.disponible ? '🟢' : '⚪'} {s.repartidor.nombres} {s.repartidor.apellidos}
                            </option>
                          ))}
                        </select>
                        <button onClick={() => asignarRepartidorManual(ped.id)} style={st.btnAsignar}>
                          <UserCheck size={14} /> Dar
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ backgroundColor: '#fffaf5', border: '1px solid #fed7aa', padding: '10px', borderRadius: '12px', marginTop: '8px', fontSize: '13px' }}>
                  {ped.items.map((it, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', marginBottom: '2px' }}>
                      <span>{it.cantidad}x {it.nombre}</span>
                      <span style={{ fontWeight: '600' }}>${(it.precio * it.cantidad).toLocaleString('es-CO')}</span>
                    </div>
                  ))}
                  <div style={{ fontWeight: '800', marginTop: '6px', borderTop: '1px solid #fed7aa', paddingTop: '6px', color: '#ea580c' }}>
                    Total tienda: ${Number(ped.total_productos).toLocaleString('es-CO')} ({ped.metodo_pago === 'efectivo_total' ? 'Efectivo' : 'Nequi/Daviplata'})
                  </div>
                </div>
                <ChatPedido pedidoId={ped.id} perfil={perfil} />
              </div>
            ))}
          </div>
        )}

        {/* PESTAÑA NUEVA: REPORTE DETALLADO DE VENTAS Y DESGLOSE POR PRODUCTO */}
        {pestana === 'ventas' && (
          <div key="ventas" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Tarjeta de KPIs principales */}
            <div style={st.kpiBanner}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.5px', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <TrendingUp size={14} /> INGRESOS POR LA APP
                </span>
                <button onClick={exportarVentasCSV} style={st.btnExportCsv} title="Descargar en Excel/CSV">
                  <Download size={13} /> Excel
                </button>
              </div>

              <div style={{ fontSize: '26px', fontWeight: '900', color: '#ffffff', lineHeight: '1.1' }}>
                ${totalIngresosTienda.toLocaleString('es-CO')}
              </div>
              <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                Neto en productos vendidos ({ventasFiltradas.length} {ventasFiltradas.length === 1 ? 'venta' : 'ventas'})
              </div>

              <div style={st.kpiGrid}>
                <div style={st.kpiMiniBox}>
                  <span style={st.kpiMiniLabel}>Ticket promedio</span>
                  <strong style={st.kpiMiniVal}>${ticketPromedio.toLocaleString('es-CO')}</strong>
                </div>
                <div style={st.kpiMiniBox}>
                  <span style={st.kpiMiniLabel}>Producto estrella</span>
                  <strong style={{ ...st.kpiMiniVal, fontSize: '12px' }}>
                    {resumenPorProducto[0] ? `${resumenPorProducto[0].nombre} (${resumenPorProducto[0].cantidadTotal})` : '—'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Filtros de fecha */}
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {[
                { id: 'hoy', label: 'Hoy' },
                { id: 'semana', label: '7 días' },
                { id: 'mes', label: 'Este mes' },
                { id: 'todo', label: 'Todo' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFiltroPeriodoVentas(f.id)}
                  style={filtroPeriodoVentas === f.id ? st.catChipActive : st.catChip}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Buscador + Conmutador Detalle por Pedido / Ranking por Producto */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div style={st.searchWrapper}>
                <Search size={14} color="#94a3b8" />
                <input
                  type="text"
                  placeholder="Buscar vecino o producto..."
                  value={busquedaVentas}
                  onChange={(e) => setBusquedaVentas(e.target.value)}
                  style={st.searchInput}
                />
              </div>
              <div style={st.viewToggle}>
                <button
                  onClick={() => setVistaReporteVentas('pedidos')}
                  style={vistaReporteVentas === 'pedidos' ? st.subTabBtnOn : st.subTabBtnOff}
                >
                  Pedidos
                </button>
                <button
                  onClick={() => setVistaReporteVentas('productos')}
                  style={vistaReporteVentas === 'productos' ? st.subTabBtnOn : st.subTabBtnOff}
                >
                  Productos
                </button>
              </div>
            </div>

            {ventasFiltradas.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#78716c', padding: '26px 14px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1px dashed #fed7aa' }}>
                Aún no hay ventas entregadas en este período.
              </p>
            ) : vistaReporteVentas === 'productos' ? (
              /* VISTA B: RANKING DESGLOSADO DE PRODUCTOS VENDIDOS */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
                  Total de unidades vendidas: {resumenPorProducto.reduce((a, b) => a + b.cantidadTotal, 0)} uds
                </div>
                {resumenPorProducto.map((prod, idx) => (
                  <div key={prod.nombre} style={st.rankProdCard}>
                    <div style={st.rankNumber}>#{idx + 1}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{prod.nombre}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        <strong>{prod.cantidadTotal}</strong> {prod.cantidadTotal === 1 ? 'unidad vendida' : 'unidades vendidas'} • en {prod.pedidosEnQueSale} {prod.pedidosEnQueSale === 1 ? 'pedido' : 'pedidos'}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '15px', fontWeight: '900', color: '#15803d' }}>
                        ${prod.dineroTotal.toLocaleString('es-CO')}
                      </div>
                      <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '700' }}>
                        {totalIngresosTienda > 0 ? Math.round((prod.dineroTotal / totalIngresosTienda) * 100) : 0}% de ventas
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* VISTA A: DETALLE COMPLETO VENTA POR VENTA (QUIÉN, CUÁNDO, QUÉ Y VALORES) */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {ventasFiltradas.map((v) => {
                  const fechaObj = new Date(v.creado_en)
                  const fechaTexto = fechaObj.toLocaleDateString('es-CO', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })
                  const horaTexto = fechaObj.toLocaleTimeString('es-CO', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                  const totalPagadoCliente = Number(v.total_productos || 0) + Number(v.costo_domicilio || 0)

                  return (
                    <div key={v.id} style={st.ventaDetailCard}>
                      {/* Cabecera: Fecha/hora y Badge de pago */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #fed7aa', paddingBottom: '7px', marginBottom: '7px' }}>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: '#7c2d12', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={12} color="#ea580c" /> {fechaTexto} • {horaTexto}
                        </span>
                        <span style={v.metodo_pago === 'efectivo_total' ? st.badgeEfectivo : st.badgeNequi}>
                          {v.metodo_pago === 'efectivo_total' ? '💵 Efectivo' : '📱 Nequi/Daviplata'}
                        </span>
                      </div>

                      {/* Datos de quién pidió y quién entregó */}
                      <div style={{ fontSize: '13px', color: '#0f172a', marginBottom: '6px' }}>
                        <div>
                          <strong>Cliente:</strong> {v.cliente?.nombres} {v.cliente?.apellidos}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          📍 {v.direccion_entrega}
                          {v.repartidor && ` • 🛵 Entregó: ${v.repartidor.nombres}`}
                        </div>
                      </div>

                      {/* Desglose ítem por ítem */}
                      <div style={{ backgroundColor: '#fffaf5', borderRadius: '10px', padding: '8px 10px', border: '1px solid #ffedd5', fontSize: '12px' }}>
                        {(v.items || []).map((it, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', marginBottom: '3px' }}>
                            <span>
                              <strong>{it.cantidad}x</strong> {it.nombre}{' '}
                              <span style={{ color: '#94a3b8' }}>(${Number(it.precio).toLocaleString('es-CO')} c/u)</span>
                            </span>
                            <span style={{ fontWeight: '700', color: '#0f172a' }}>
                              ${(Number(it.precio) * Number(it.cantidad)).toLocaleString('es-CO')}
                            </span>
                          </div>
                        ))}

                        <div style={{ borderTop: '1px dashed #fdba74', marginTop: '6px', paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#15803d', fontWeight: '800' }}>
                            <span>Recibido por tu tienda:</span>
                            <span>${Number(v.total_productos).toLocaleString('es-CO')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                            <span>Domicilio repartidor:</span>
                            <span>${Number(v.costo_domicilio).toLocaleString('es-CO')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#ea580c', fontWeight: '800' }}>
                            <span>Total pedido cliente:</span>
                            <span>${totalPagadoCliente.toLocaleString('es-CO')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {totalDomiciliosGenerados > 0 && (
              <div style={{ fontSize: '11px', color: '#64748b', textAlign: 'center', backgroundColor: '#f8fafc', padding: '8px', borderRadius: '10px' }}>
                Además, tus pedidos generaron <strong>${totalDomiciliosGenerados.toLocaleString('es-CO')}</strong> en ganancias directas para repartidores del barrio.
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA 1: CATÁLOGO CON CATEGORÍAS, CUADRÍCULA Y EDICIÓN COMPLETA */}
        {pestana === 'productos' && (
          <div key="productos" className="anim-card">
            {!mostrarFormCrear ? (
              <button onClick={() => setMostrarFormCrear(true)} style={st.btnNuevoProd}>
                <Plus size={18} /> Agregar nuevo producto
              </button>
            ) : (
              <form onSubmit={agregarProducto} className="anim-card" style={st.formBox}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>Nuevo producto</h4>
                  <button type="button" onClick={() => { setMostrarFormCrear(false); setPreviewCrear(null); setFotoProd(null) }} style={st.btnCerrarMini}>
                    <X size={15} />
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Nombre (Ej: Cubeta huevos AA, Pan)"
                  value={nombreProd}
                  onChange={(e) => setNombreProd(e.target.value)}
                  required
                  style={st.input}
                />

                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    placeholder="Precio ($)"
                    value={precioProd}
                    onChange={(e) => setPrecioProd(e.target.value)}
                    required
                    style={{ ...st.input, flex: 1 }}
                  />
                  <select
                    value={categoriaProd}
                    onChange={(e) => setCategoriaProd(e.target.value)}
                    style={{ ...st.input, flex: 1.2, fontWeight: '600' }}
                  >
                    {CATEGORIAS_TIENDA.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <label style={st.uploadLabel}>
                  <ImageIcon size={16} color="#ea580c" />
                  <span>{fotoProd ? fotoProd.name : 'Seleccionar foto del producto'}</span>
                  <input type="file" accept="image/*" onChange={manejarSeleccionFotoCrear} style={{ display: 'none' }} />
                </label>

                {previewCrear && (
                  <img src={previewCrear} alt="Vista previa" style={st.previewImg} />
                )}

                <button type="submit" disabled={subiendo} style={st.btnPrimary}>
                  <Plus size={16} /> {subiendo ? 'Publicando...' : 'Publicar Producto'}
                </button>
              </form>
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px', alignItems: 'center' }}>
              <div style={st.searchWrapper}>
                <Search size={15} color="#94a3b8" />
                <input
                  type="text"
                  placeholder="Buscar producto..."
                  value={busquedaProd}
                  onChange={(e) => setBusquedaProd(e.target.value)}
                  style={st.searchInput}
                />
              </div>
              <div style={st.viewToggle}>
                <button
                  type="button"
                  onClick={() => setVistaCuadricula(true)}
                  style={vistaCuadricula ? st.viewBtnActive : st.viewBtn}
                  title="Vista en cuadrícula"
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setVistaCuadricula(false)}
                  style={!vistaCuadricula ? st.viewBtnActive : st.viewBtn}
                  title="Vista en lista"
                >
                  <List size={15} />
                </button>
              </div>
            </div>

            <div style={st.catScroll}>
              {categoriasDisponibles.map((cat) => {
                const activo = categoriaFiltro === cat
                const conteo = cat === 'Todas'
                  ? productos.length
                  : productos.filter((p) => (p.categoria || 'General') === cat).length
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaFiltro(cat)}
                    style={activo ? st.catChipActive : st.catChip}
                  >
                    {cat} ({conteo})
                  </button>
                )
              })}
            </div>

            {productosFiltrados.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#78716c', padding: '24px 12px', fontSize: '13px', backgroundColor: '#fff7ed', borderRadius: '14px', marginTop: '12px' }}>
                No hay productos en esta categoría.
              </p>
            ) : vistaCuadricula ? (
              <div style={st.gridContainer}>
                {productosFiltrados.map((p) => (
                  <div key={p.id} className="anim-card" style={st.gridCard}>
                    <div style={st.gridImgWrapper}>
                      {p.foto_url ? (
                        <img src={p.foto_url} alt={p.nombre} style={st.gridImg} />
                      ) : (
                        <div style={st.gridPlaceholder}><Package size={26} color="#fdba74" /></div>
                      )}
                      <span style={st.gridCatBadge}>{p.categoria || 'General'}</span>
                    </div>

                    <div style={{ padding: '8px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div style={st.gridTitle}>{p.nombre}</div>
                        <div style={st.gridPrice}>${Number(p.precio).toLocaleString('es-CO')}</div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                        <button onClick={() => abrirEdicion(p)} style={st.btnEditGrid}>
                          <Edit3 size={13} /> Editar
                        </button>
                        <button onClick={() => eliminarProducto(p.id)} style={st.btnDelGrid} title="Eliminar">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {productosFiltrados.map((p) => (
                  <div key={p.id} className="anim-card" style={st.itemCard}>
                    {p.foto_url ? (
                      <img src={p.foto_url} alt={p.nombre} style={st.prodImg} />
                    ) : (
                      <div style={{ ...st.prodImg, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed' }}>
                        <Package size={20} color="#fdba74" />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={st.miniCatTag}>{p.categoria || 'General'}</span>
                      <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.nombre}
                      </div>
                      <div style={{ color: '#ea580c', fontWeight: '800', fontSize: '14px' }}>${Number(p.precio).toLocaleString('es-CO')}</div>
                    </div>
                    <button onClick={() => abrirEdicion(p)} style={st.btnIconEdit} title="Editar"><Edit3 size={16} /></button>
                    <button onClick={() => eliminarProducto(p.id)} style={st.btnIconDanger} title="Eliminar"><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODAL DE EDICIÓN DE PRODUCTO */}
        {editandoProd && (
          <div style={st.modalOverlay}>
            <form onSubmit={guardarEdicionProducto} className="anim-card" style={st.modalBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Editar producto</h3>
                <button type="button" onClick={() => setEditandoProd(null)} style={st.btnCerrarMini}>
                  <X size={16} />
                </button>
              </div>

              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                {editPreview ? (
                  <img src={editPreview} alt="Producto" style={st.editImgPreview} />
                ) : (
                  <div style={{ ...st.editImgPreview, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff7ed', margin: '0 auto' }}>
                    <Package size={32} color="#fdba74" />
                  </div>
                )}
                <label style={{ ...st.uploadLabel, marginTop: '8px', justifyContent: 'center' }}>
                  <ImageIcon size={15} color="#ea580c" />
                  <span>{editFotoFile ? 'Nueva foto seleccionada' : 'Cambiar imagen'}</span>
                  <input type="file" accept="image/*" onChange={manejarSeleccionFotoEditar} style={{ display: 'none' }} />
                </label>
              </div>

              <label style={st.fieldLabel}>Nombre del producto</label>
              <input
                type="text"
                value={editNombre}
                onChange={(e) => setEditNombre(e.target.value)}
                required
                style={st.input}
              />

              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <div style={{ flex: 1 }}>
                  <label style={st.fieldLabel}>Precio ($)</label>
                  <input
                    type="number"
                    value={editPrecio}
                    onChange={(e) => setEditPrecio(e.target.value)}
                    required
                    style={st.input}
                  />
                </div>
                <div style={{ flex: 1.2 }}>
                  <label style={st.fieldLabel}>Categoría</label>
                  <select
                    value={editCategoria}
                    onChange={(e) => setEditCategoria(e.target.value)}
                    style={{ ...st.input, fontWeight: '600' }}
                  >
                    {CATEGORIAS_TIENDA.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                <button type="button" onClick={() => setEditandoProd(null)} style={st.btnCancelarModal}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoEdicion} style={{ ...st.btnPrimary, flex: 1 }}>
                  <Save size={15} /> {guardandoEdicion ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* PESTAÑA 2: REPARTIDORES DE CONFIANZA */}
        {pestana === 'repartidores' && (
          <div key="repartidores" className="anim-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
              Activos en turno: <strong style={{ color: '#ea580c' }}>{repartidoresEnTurno.length}</strong> de <strong>{repartidoresAprobados.length}</strong> verificados.
            </p>
            {solicitudes.map((sol) => (
              <div key={sol.id} style={st.repCard}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <img src={sol.repartidor.foto_fachada_url} alt="Casa" style={st.casaImg} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '14px', color: '#0f172a' }}>{sol.repartidor.nombres} {sol.repartidor.apellidos}</strong>
                      <span style={sol.repartidor.disponible ? st.pillOnline : st.pillOffline}>
                        {sol.repartidor.disponible ? '🟢 En turno' : '⚪ Offline'}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>CC: {sol.repartidor.cedula}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{sol.repartidor.direccion_texto}</div>
                    <span style={sol.estado === 'aprobado' ? st.tagOk : st.tagPend}>{sol.estado.toUpperCase()}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                  {sol.estado !== 'aprobado' && (
                    <button onClick={() => gestionarRepartidor(sol.id, 'aprobado', false)} style={st.btnApprove}>
                      <CheckCircle size={15} /> Verificar Repartidor
                    </button>
                  )}
                  {sol.estado === 'aprobado' && (
                    <button
                      onClick={() => gestionarRepartidor(sol.id, 'aprobado', !sol.permite_fiado)}
                      style={sol.permite_fiado ? st.btnFiadoOn : st.btnFiadoOff}
                    >
                      {sol.permite_fiado ? '✓ Cuenta corriente activa' : 'Permitir entrega sin base'}
                    </button>
                  )}
                  <button onClick={() => gestionarRepartidor(sol.id, 'rechazado')} style={st.btnReject}>
                    <XCircle size={15} /> Bloquear
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PESTAÑA 3: PERFIL, NEQUI Y RESEÑAS */}
        {pestana === 'ajustes' && (
          <div key="ajustes" className="anim-card">
            <form onSubmit={guardarNequi} style={st.formBox}>
              <label style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>Número Nequi o Daviplata:</label>
              <input type="text" placeholder="Ej: 3101234567" value={nequi} onChange={(e) => setNequi(e.target.value)} style={st.input} />
              <button type="submit" style={st.btnPrimary}>Guardar Número</button>
            </form>

            {resenas.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>Últimas reseñas de vecinos</h4>
                {resenas.map((r) => (
                  <div key={r.id} style={{ padding: '10px', border: '1.5px solid #fde68a', backgroundColor: '#fffbeb', borderRadius: '12px', marginBottom: '8px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong style={{ color: '#0f172a' }}>{r.cliente?.nombres}</strong>
                      <span>{'⭐'.repeat(r.estrellas_tienda)}</span>
                    </div>
                    {r.comentario && <p style={{ margin: '4px 0 0', color: '#475569' }}>{r.comentario}</p>}
                  </div>
                ))}
              </div>
            )}

            <img src={perfil.foto_fachada_url} alt="Fachada" style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '14px', marginTop: '12px', border: '1.5px solid #fed7aa' }} />
            <button onClick={onCerrarSesion} style={st.btnLogout}>Cerrar Sesión</button>
          </div>
        )}
      </div>
    </div>
  )
}

const st = {
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '480px', padding: '20px', borderRadius: '24px', boxShadow: '0 14px 36px rgba(15,23,42,0.09)', border: '1px solid #fed7aa', height: 'fit-content' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' },
  badge: { backgroundColor: '#ffedd5', color: '#c2410c', padding: '4px 11px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', border: '1px solid #fed7aa' },
  starPill: { backgroundColor: '#fef3c7', color: '#92400e', padding: '3px 9px', borderRadius: '20px', fontSize: '11px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px', border: '1px solid #fde68a' },
  btnAbierta: { backgroundColor: '#dcfce7', color: '#15803d', border: '1.5px solid #16a34a', padding: '8px 14px', borderRadius: '20px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', boxShadow: '0 3px 10px rgba(22,163,74,0.18)' },
  btnCerrada: { backgroundColor: '#fee2e2', color: '#b91c1c', border: '1.5px solid #ef4444', padding: '8px 14px', borderRadius: '20px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px' },
  tabs: { display: 'flex', gap: '3px', backgroundColor: '#fff7ed', padding: '4px', borderRadius: '14px', marginBottom: '16px', border: '1px solid #fed7aa' },
  tab: { flex: 1, padding: '8px 2px', border: 'none', background: 'transparent', borderRadius: '10px', cursor: 'pointer', fontSize: '11px', fontWeight: '700', color: '#78716c', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px', whiteSpace: 'nowrap' },
  tabActive: { flex: 1, padding: '8px 2px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', borderRadius: '10px', cursor: 'pointer', fontSize: '11px', fontWeight: '800', color: '#ffffff', boxShadow: '0 3px 10px rgba(234,88,12,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px', whiteSpace: 'nowrap' },

  // Reporte de Ventas
  kpiBanner: { background: 'linear-gradient(135deg, #18181b 0%, #27272a 100%)', padding: '16px', borderRadius: '18px', border: '1.5px solid #f97316', boxShadow: '0 8px 20px rgba(15,23,42,0.14)' },
  btnExportCsv: { backgroundColor: '#16a34a', color: '#ffffff', border: 'none', padding: '6px 10px', borderRadius: '9px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px' },
  kpiMiniBox: { backgroundColor: 'rgba(255,255,255,0.08)', padding: '8px 10px', borderRadius: '11px', display: 'flex', flexDirection: 'column', gap: '2px' },
  kpiMiniLabel: { fontSize: '10px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' },
  kpiMiniVal: { fontSize: '14px', color: '#fbbf24', fontWeight: '800' },
  subTabBtnOn: { border: 'none', backgroundColor: '#ea580c', color: '#ffffff', padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer' },
  subTabBtnOff: { border: 'none', backgroundColor: 'transparent', color: '#78716c', padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' },
  ventaDetailCard: { border: '1.5px solid #fed7aa', borderRadius: '16px', padding: '12px', backgroundColor: '#ffffff', boxShadow: '0 4px 12px rgba(15,23,42,0.04)' },
  badgeEfectivo: { backgroundColor: '#dcfce7', color: '#15803d', fontSize: '10px', fontWeight: '800', padding: '3px 8px', borderRadius: '8px' },
  badgeNequi: { backgroundColor: '#fef3c7', color: '#92400e', fontSize: '10px', fontWeight: '800', padding: '3px 8px', borderRadius: '8px' },
  rankProdCard: { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', border: '1.5px solid #fed7aa', borderRadius: '14px', backgroundColor: '#ffffff' },
  rankNumber: { width: '28px', height: '28px', borderRadius: '9px', backgroundColor: '#ffedd5', color: '#c2410c', fontWeight: '900', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },

  // Catálogo mejorado
  btnNuevoProd: { width: '100%', padding: '12px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(234,88,12,0.25)' },
  btnCerrarMini: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  uploadLabel: { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '12px', border: '1.5px dashed #f97316', backgroundColor: '#ffffff', color: '#c2410c', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  previewImg: { width: '100%', height: '120px', objectFit: 'cover', borderRadius: '12px', border: '1.5px solid #fdba74' },
  searchWrapper: { flex: 1, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '0 10px' },
  searchInput: { width: '100%', border: 'none', background: 'transparent', padding: '9px 0', fontSize: '13px', outline: 'none', color: '#0f172a' },
  viewToggle: { display: 'flex', backgroundColor: '#fff7ed', padding: '3px', borderRadius: '10px', border: '1px solid #fed7aa' },
  viewBtn: { border: 'none', background: 'transparent', color: '#78716c', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  viewBtnActive: { border: 'none', backgroundColor: '#ea580c', color: '#ffffff', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  catScroll: { display: 'flex', gap: '6px', overflowX: 'auto', padding: '10px 0 4px', scrollbarWidth: 'none' },
  catChip: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #fed7aa', backgroundColor: '#ffffff', color: '#78716c', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  catChipActive: { whiteSpace: 'nowrap', padding: '6px 12px', borderRadius: '20px', border: '1.5px solid #ea580c', backgroundColor: '#ea580c', color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer', boxShadow: '0 2px 6px rgba(234,88,12,0.25)' },

  // Cuadrícula 2 columnas
  gridContainer: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginTop: '10px' },
  gridCard: { border: '1.5px solid #fed7aa', borderRadius: '16px', overflow: 'hidden', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 12px rgba(15,23,42,0.04)' },
  gridImgWrapper: { position: 'relative', width: '100%', height: '105px', backgroundColor: '#fff7ed' },
  gridImg: { width: '100%', height: '100%', objectFit: 'cover' },
  gridPlaceholder: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  gridCatBadge: { position: 'absolute', top: '6px', left: '6px', backgroundColor: 'rgba(15,23,42,0.75)', color: '#ffffff', fontSize: '10px', fontWeight: '700', padding: '2px 7px', borderRadius: '8px', backdropFilter: 'blur(4px)' },
  gridTitle: { fontSize: '13px', fontWeight: '800', color: '#0f172a', lineHeight: '1.25', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
  gridPrice: { color: '#ea580c', fontWeight: '800', fontSize: '14px', marginTop: '3px' },
  btnEditGrid: { flex: 1, backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fdba74', padding: '6px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' },
  btnDelGrid: { backgroundColor: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  // Vista lista compacta
  itemCard: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', border: '1.5px solid #f1f5f9', borderRadius: '14px', backgroundColor: '#ffffff' },
  prodImg: { width: '52px', height: '52px', objectFit: 'cover', borderRadius: '12px', border: '1px solid #fed7aa', flexShrink: 0 },
  miniCatTag: { display: 'inline-block', fontSize: '10px', fontWeight: '700', color: '#c2410c', backgroundColor: '#ffedd5', padding: '1px 7px', borderRadius: '6px', marginBottom: '2px' },
  btnIconEdit: { background: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74', padding: '8px', borderRadius: '10px', cursor: 'pointer' },
  btnIconDanger: { background: '#fee2e2', color: '#dc2626', border: 'none', padding: '8px', borderRadius: '10px', cursor: 'pointer' },

  // Modal de edición
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(3px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '400px', padding: '20px', borderRadius: '22px', boxShadow: '0 20px 45px rgba(0,0,0,0.22)', border: '1.5px solid #fed7aa' },
  editImgPreview: { width: '110px', height: '110px', objectFit: 'cover', borderRadius: '16px', border: '2px solid #fdba74' },
  fieldLabel: { display: 'block', fontSize: '11px', fontWeight: '800', color: '#475569', marginBottom: '4px' },
  btnCancelarModal: { padding: '12px 14px', backgroundColor: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', fontSize: '13px' },

  // Resto de estilos del panel
  pedidoCard: { border: '2px solid #f97316', padding: '14px', borderRadius: '18px', backgroundColor: '#ffffff', boxShadow: '0 6px 18px rgba(249,115,22,0.1)' },
  alertaConfirmarRep: { backgroundColor: '#fef3c7', border: '1.5px solid #f59e0b', padding: '11px', borderRadius: '12px', marginTop: '8px' },
  asignarBox: { backgroundColor: '#fff7ed', padding: '10px', borderRadius: '12px', marginTop: '8px', border: '1px solid #fed7aa' },
  selectRep: { flex: 1, padding: '8px', borderRadius: '10px', border: '1.5px solid #fdba74', fontSize: '12px', backgroundColor: '#ffffff', fontWeight: '600' },
  btnAsignar: { background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', padding: '8px 13px', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  pillOnline: { backgroundColor: '#dcfce7', color: '#15803d', fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px' },
  pillOffline: { backgroundColor: '#f1f5f9', color: '#64748b', fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '12px' },
  formBox: { backgroundColor: '#fff7ed', padding: '14px', borderRadius: '16px', border: '1.5px solid #fed7aa', display: 'flex', flexDirection: 'column', gap: '8px' },
  input: { width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1.5px solid #fdba74', fontSize: '13px', backgroundColor: '#ffffff', color: '#0f172a', boxSizing: 'border-box' },
  btnPrimary: { padding: '12px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(234,88,12,0.28)' },
  repCard: { border: '1.5px solid #fed7aa', padding: '12px', borderRadius: '16px', backgroundColor: '#fffaf5' },
  casaImg: { width: '62px', height: '62px', objectFit: 'cover', borderRadius: '12px', border: '1.5px solid #fdba74' },
  tagOk: { display: 'inline-block', fontSize: '11px', backgroundColor: '#dcfce7', color: '#15803d', padding: '3px 9px', borderRadius: '10px', fontWeight: '800' },
  tagPend: { display: 'inline-block', marginTop: '4px', fontSize: '11px', backgroundColor: '#fef3c7', color: '#b45309', padding: '3px 9px', borderRadius: '10px', fontWeight: '800' },
  btnApprove: { flex: 1, padding: '9px', backgroundColor: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px' },
  btnReject: { padding: '9px 12px', backgroundColor: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '10px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' },
  btnFiadoOn: { flex: 1, padding: '8px', backgroundColor: '#fef3c7', color: '#92400e', border: '1.5px solid #f59e0b', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' },
  btnFiadoOff: { flex: 1, padding: '8px', backgroundColor: '#ffffff', color: '#475569', border: '1.5px solid #cbd5e1', borderRadius: '10px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  btnLogout: { width: '100%', marginTop: '16px', padding: '12px', backgroundColor: '#18181b', color: '#ffffff', border: 'none', borderRadius: '14px', fontWeight: '800', cursor: 'pointer' }
}