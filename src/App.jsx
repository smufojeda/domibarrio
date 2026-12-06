import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { Store, Bike, ShoppingBag, MapPin, Camera, LogIn, UserPlus, CheckCircle, Sparkles } from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'

export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [vistaActiva, setVistaActiva] = useState('cliente')
  const [modo, setModo] = useState('registro')
  const [rolRegistro, setRolRegistro] = useState('cliente')
  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [nuevoNombreTienda, setNuevoNombreTienda] = useState('')

  const [form, setForm] = useState({
    cedula: '', nombres: '', apellidos: '', usuario: '',
    correo: '', clave: '', confirmarClave: '', nombreTienda: '', direccionTexto: ''
  })

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Sin capturar' })
  const [fotoArchivo, setFotoArchivo] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) cargarPerfil(session.user.id, true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) cargarPerfil(session.user.id, true)
      else setPerfil(null)
    })

    return () => subscription.unsubscribe()
  }, [])

  async function cargarPerfil(userId, ajustarVistaInicial = false) {
    const { data } = await supabase.from('perfiles').select('*').eq('id', userId).single()
    if (data) {
      setPerfil(data)
      if (ajustarVistaInicial) {
        if (data.es_tendero) setVistaActiva('tendero')
        else if (data.es_repartidor) setVistaActiva('repartidor')
        else setVistaActiva('cliente')
      }
    }
  }

  const activarRolAdicional = async (rolAActivar, nombreTienda = null) => {
    const actualizaciones = {}
    if (rolAActivar === 'repartidor') actualizaciones.es_repartidor = true
    if (rolAActivar === 'tendero') {
      actualizaciones.es_tendero = true
      actualizaciones.tienda_abierta = true
      actualizaciones.nombre_tienda = nombreTienda
      actualizaciones.tienda_creada_en = new Date().toISOString()
    }

    const { error } = await supabase.from('perfiles').update(actualizaciones).eq('id', perfil.id)
    if (!error) {
      await cargarPerfil(perfil.id, false)
      setVistaActiva(rolAActivar)
    }
  }

  const obtenerUbicacionGPS = () => {
    if (!navigator.geolocation) return setMensaje({ tipo: 'error', texto: 'Tu navegador no soporta GPS.' })
    setGps({ ...gps, estado: 'Buscando ubicación...' })
    navigator.geolocation.getCurrentPosition(
      (pos) => setGps({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        estado: `Ubicación capturada (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
      }),
      () => setGps({ lat: null, lon: null, estado: 'Error: Activa el GPS y da permiso al navegador' }),
      { enableHighAccuracy: true }
    )
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleRegistro = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (form.clave !== form.confirmarClave) return setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' })
    if (!gps.lat || !gps.lon) return setMensaje({ tipo: 'error', texto: 'Debes capturar tu ubicación GPS obligatoriamente.' })
    if (!fotoArchivo) return setMensaje({ tipo: 'error', texto: 'Debes subir la foto de la fachada.' })

    setCargando(true)
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({ email: form.correo, password: form.clave })
      if (authError) throw authError

      const userId = authData.user.id
      const extension = fotoArchivo.name.split('.').pop()
      const nombreArchivo = `${userId}_${Date.now()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('fachadas').upload(nombreArchivo, fotoArchivo)
      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage.from('fachadas').getPublicUrl(nombreArchivo)

      const { error: dbError } = await supabase.from('perfiles').insert([{
        id: userId,
        rol: rolRegistro,
        es_cliente: true,
        es_repartidor: rolRegistro === 'repartidor',
        es_tendero: rolRegistro === 'tendero',
        tienda_abierta: true,
        tienda_creada_en: rolRegistro === 'tendero' ? new Date().toISOString() : null,
        usuario: form.usuario.trim().toLowerCase(),
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        cedula: form.cedula.trim(),
        correo: form.correo.trim(),
        nombre_tienda: rolRegistro === 'tendero' ? form.nombreTienda.trim() : null,
        direccion_texto: form.direccionTexto.trim(),
        latitud: gps.lat,
        longitud: gps.lon,
        foto_fachada_url: urlData.publicUrl
      }])
      if (dbError) throw dbError

      cargarPerfil(userId, true)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } finally {
      setCargando(false)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setCargando(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: form.correo, password: form.clave })
      if (error) throw error
    } catch {
      setMensaje({ tipo: 'error', texto: 'Correo o clave incorrectos.' })
    } finally {
      setCargando(false)
    }
  }

  if (session && perfil) {
    return (
      <div style={{ background: 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 35%, #f8fafc 100%)', minHeight: '100vh' }}>
        <div style={styles.navWrapper}>
          <div style={styles.navContainer}>
            <div style={styles.brandMini}>
              <span className="pulse-dot" style={styles.brandDot} />
              <span>Domi<span style={{ color: '#f97316' }}>Barrio</span></span>
            </div>
            <div style={styles.switcherPill}>
              <button onClick={() => setVistaActiva('cliente')} style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}>
                <ShoppingBag size={14} /> Pedir
              </button>
              <button onClick={() => setVistaActiva('repartidor')} style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}>
                <Bike size={14} /> Repartir
              </button>
              <button onClick={() => setVistaActiva('tendero')} style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}>
                <Store size={14} /> Tienda
              </button>
            </div>
          </div>
        </div>

        <div key={vistaActiva} className="anim-card">
          {vistaActiva === 'cliente' && (
            <PanelCliente perfil={{ ...perfil, rol: 'cliente' }} onCerrarSesion={() => supabase.auth.signOut()} />
          )}

          {vistaActiva === 'repartidor' && (
            perfil.es_repartidor ? (
              <PanelRepartidor perfil={{ ...perfil, rol: 'repartidor' }} onCerrarSesion={() => supabase.auth.signOut()} />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <div style={styles.iconCircle}><Bike size={30} color="#ea580c" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a' }}>Activar modo Repartidor</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Usaremos tu cédula ({perfil.cedula}) y foto de residencia ya verificadas para que solicites domicilios en las tiendas de tu barrio.
                  </p>
                  <button onClick={() => activarRolAdicional('repartidor')} style={styles.btnPrimary}>
                    Activar Perfil Repartidor
                  </button>
                </div>
              </div>
            )
          )}

          {vistaActiva === 'tendero' && (
            perfil.es_tendero ? (
              <PanelTendero
                perfil={{ ...perfil, rol: 'tendero' }}
                onActualizarPerfil={() => cargarPerfil(perfil.id, false)}
                onCerrarSesion={() => supabase.auth.signOut()}
              />
            ) : (
              <div style={styles.container}>
                <div style={styles.card}>
                  <div style={styles.iconCircle}><Store size={30} color="#ea580c" /></div>
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a' }}>Abrir mi Tienda</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Tu tienda aparecerá <strong>de primera</strong> con el sello <Sparkles size={13} color="#ea580c" style={{ display: 'inline' }} /> <strong>Nueva Tienda</strong> por 24 horas para todos los vecinos del sector.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (nuevoNombreTienda.trim()) activarRolAdicional('tendero', nuevoNombreTienda.trim())
                    }}
                    style={styles.form}
                  >
                    <input
                      type="text"
                      placeholder="Nombre de tu tienda (Ej: Supermercado El Vecino)"
                      value={nuevoNombreTienda}
                      onChange={(e) => setNuevoNombreTienda(e.target.value)}
                      required
                      style={styles.input}
                    />
                    <button type="submit" style={styles.btnPrimary}>Publicar mi Tienda ahora</button>
                  </form>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={styles.authBg}>
      <div className="anim-card" style={styles.card}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <span className="float-pill" style={styles.heroPill}>🛵 Domicilios Hiperlocales</span>
          <h1 style={{ margin: '10px 0 4px', fontSize: '30px', fontWeight: '800', letterSpacing: '-0.6px', color: '#0f172a' }}>
            Domi<span style={{ color: '#f97316' }}>Barrio</span>
          </h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '14px', fontWeight: '500' }}>Tu tienda de confianza en minutos</p>
        </div>

        <div style={styles.tabGroup}>
          <button type="button" onClick={() => setModo('registro')} style={modo === 'registro' ? styles.tabActive : styles.tab}>
            <UserPlus size={16} /> Crear Cuenta
          </button>
          <button type="button" onClick={() => setModo('login')} style={modo === 'login' ? styles.tabActive : styles.tab}>
            <LogIn size={16} /> Entrar
          </button>
        </div>

        {mensaje.texto && <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>{mensaje.texto}</div>}

        {modo === 'login' ? (
          <form onSubmit={handleLogin} style={styles.form}>
            <input type="email" name="correo" placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />
            <input type="password" name="clave" placeholder="Contraseña" required onChange={handleChange} style={styles.input} />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Entrando...' : 'Iniciar Sesión'}</button>
          </form>
        ) : (
          <form onSubmit={handleRegistro} style={styles.form}>
            <label style={styles.label}>¿Cómo vas a empezar hoy?</label>
            <div style={styles.rolGroup}>
              <button type="button" onClick={() => setRolRegistro('cliente')} style={rolRegistro === 'cliente' ? styles.rolActive : styles.rolBtn}>
                <ShoppingBag size={20} /> Vecino
              </button>
              <button type="button" onClick={() => setRolRegistro('repartidor')} style={rolRegistro === 'repartidor' ? styles.rolActive : styles.rolBtn}>
                <Bike size={20} /> Repartidor
              </button>
              <button type="button" onClick={() => setRolRegistro('tendero')} style={rolRegistro === 'tendero' ? styles.rolActive : styles.rolBtn}>
                <Store size={20} /> Tendero
              </button>
            </div>

            {rolRegistro === 'tendero' && (
              <input type="text" name="nombreTienda" placeholder="Nombre de tu tienda" required onChange={handleChange} style={styles.input} />
            )}

            <input type="text" name="cedula" placeholder="Número de Cédula" required onChange={handleChange} style={styles.input} />
            <div style={{ display: 'flex', gap: '10px' }}>
              <input type="text" name="nombres" placeholder="Nombres" required onChange={handleChange} style={styles.input} />
              <input type="text" name="apellidos" placeholder="Apellidos" required onChange={handleChange} style={styles.input} />
            </div>
            <input type="text" name="usuario" placeholder="Usuario (sin espacios)" required onChange={handleChange} style={styles.input} />
            <input type="email" name="correo" placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />

            <div style={{ display: 'flex', gap: '10px' }}>
              <input type="password" name="clave" placeholder="Clave (mín. 6)" required minLength={6} onChange={handleChange} style={styles.input} />
              <input type="password" name="confirmarClave" placeholder="Confirmar clave" required minLength={6} onChange={handleChange} style={styles.input} />
            </div>

            <input
              type="text"
              name="direccionTexto"
              placeholder={rolRegistro === 'tendero' ? 'Dirección de la tienda y barrio' : 'Dirección de tu casa y barrio'}
              required
              onChange={handleChange}
              style={styles.input}
            />

            <button type="button" onClick={obtenerUbicacionGPS} style={gps.lat ? styles.btnGpsOk : styles.btnGps}>
              {gps.lat ? <CheckCircle size={18} /> : <MapPin size={18} />}
              {gps.lat ? 'GPS Capturado con éxito' : 'Capturar Ubicación GPS'}
            </button>
            <small style={{ color: '#64748b', textAlign: 'center', fontSize: '12px' }}>{gps.estado}</small>

            <div style={styles.fileBox}>
              <label style={styles.label}>
                <Camera size={16} color="#ea580c" /> {rolRegistro === 'tendero' ? 'Foto fachada tienda:' : 'Foto fachada de tu casa:'}
              </label>
              <input type="file" accept="image/*" capture="environment" required onChange={(e) => setFotoArchivo(e.target.files[0])} />
            </div>

            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Creando cuenta...' : 'Registrarme ahora'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  authBg: { minHeight: '100vh', background: 'linear-gradient(135deg, #f97316 0%, #fbbf24 55%, #fff7ed 100%)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  navWrapper: { backgroundColor: '#18181b', borderBottom: '2px solid #f97316', padding: '10px 16px', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 4px 16px rgba(24,24,27,0.18)' },
  navContainer: { maxWidth: '480px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' },
  brandMini: { fontWeight: '800', fontSize: '16px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '-0.3px' },
  brandDot: { width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f97316' },
  switcherPill: { display: 'flex', backgroundColor: '#27272a', padding: '4px', borderRadius: '13px', gap: '4px' },
  swBtn: { padding: '7px 11px', border: 'none', background: 'transparent', color: '#a1a1aa', borderRadius: '10px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' },
  swBtnActive: { padding: '7px 11px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', borderRadius: '10px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', boxShadow: '0 3px 10px rgba(249,115,22,0.45)' },
  container: { minHeight: '88vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' },
  card: { backgroundColor: '#ffffff', width: '100%', maxWidth: '440px', padding: '26px', borderRadius: '24px', boxShadow: '0 16px 40px rgba(15,23,42,0.12)', border: '1px solid #fed7aa' },
  heroPill: { display: 'inline-block', backgroundColor: '#fef3c7', color: '#b45309', padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '800', border: '1px solid #fde68a' },
  iconCircle: { width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#ffedd5', border: '2px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' },
  tabGroup: { display: 'flex', gap: '8px', marginBottom: '20px', backgroundColor: '#fff7ed', padding: '5px', borderRadius: '14px', border: '1px solid #fed7aa' },
  tab: { flex: 1, padding: '10px', border: 'none', background: 'transparent', cursor: 'pointer', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#78716c', fontWeight: '600', fontSize: '14px' },
  tabActive: { flex: 1, padding: '10px', border: 'none', background: '#ffffff', cursor: 'pointer', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#ea580c', fontWeight: '800', fontSize: '14px', boxShadow: '0 3px 8px rgba(249,115,22,0.15)' },
  rolGroup: { display: 'flex', gap: '8px', marginBottom: '4px' },
  rolBtn: { flex: 1, padding: '12px 8px', border: '2px solid #e2e8f0', borderRadius: '14px', background: '#ffffff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '600', color: '#64748b', fontSize: '13px' },
  rolActive: { flex: 1, padding: '12px 8px', border: '2px solid #f97316', borderRadius: '14px', background: '#fff7ed', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', fontWeight: '800', color: '#ea580c', fontSize: '13px', boxShadow: '0 4px 12px rgba(249,115,22,0.18)' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid #e2e8f0', fontSize: '14px', backgroundColor: '#f8fafc', color: '#0f172a' },
  label: { fontSize: '13px', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnPrimary: { width: '100%', padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '6px', boxShadow: '0 6px 18px rgba(234,88,12,0.35)' },
  btnGps: { padding: '12px', backgroundColor: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '700', color: '#b45309', fontSize: '14px' },
  btnGpsOk: { padding: '12px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '14px' },
  fileBox: { border: '1.5px solid #fed7aa', padding: '12px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#fff7ed' },
  alertError: { padding: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' },
  alertExito: { padding: '12px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }
}