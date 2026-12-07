import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import {
  Store, Bike, ShoppingBag, MapPin, Camera, LogIn, UserPlus,
  CheckCircle, Sparkles, Home, X, Save, Package, KeyRound, Mail
} from 'lucide-react'
import PanelCliente from './PanelCliente'
import PanelTendero from './PanelTendero'
import PanelRepartidor from './PanelRepartidor'

const ESTILOS_ANIMACION_BARRIO = `
@keyframes subirBurbuja {
  0% { transform: translateY(110vh) scale(0.75) rotate(0deg); opacity: 0; }
  15% { opacity: 0.55; }
  85% { opacity: 0.45; }
  100% { transform: translateY(-20vh) scale(1.15) rotate(18deg); opacity: 0; }
}
@keyframes flotarCaja {
  0%, 100% { transform: translateY(0px) rotate(-6deg); }
  50% { transform: translateY(-16px) rotate(6deg); }
}
@keyframes rodarRepartidor {
  0% { left: 10%; transform: translateY(0px); }
  25% { transform: translateY(-2px); }
  50% { left: 74%; transform: translateY(0px); }
  75% { transform: translateY(-2px); }
  100% { left: 10%; transform: translateY(0px); }
}
@keyframes pulsarTienda {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}
`

function FondoAnimadoBarrio({ intenso = false }) {
  const burbujas = [
    { size: 54, left: '6%', dur: '14s', delay: '0s', bg: 'rgba(255,255,255,0.28)' },
    { size: 32, left: '18%', dur: '11s', delay: '2s', bg: 'rgba(251,191,36,0.32)' },
    { size: 70, left: '34%', dur: '17s', delay: '4s', bg: 'rgba(255,255,255,0.22)' },
    { size: 42, left: '52%', dur: '12s', delay: '1s', bg: 'rgba(249,115,22,0.18)' },
    { size: 64, left: '70%', dur: '16s', delay: '3s', bg: 'rgba(255,255,255,0.26)' },
    { size: 36, left: '86%', dur: '13s', delay: '5s', bg: 'rgba(251,191,36,0.28)' },
    { size: 48, left: '92%', dur: '15s', delay: '2.5s', bg: 'rgba(255,255,255,0.2)' }
  ]

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      <style>{ESTILOS_ANIMACION_BARRIO}</style>

      {burbujas.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            bottom: '-80px',
            left: b.left,
            width: `${b.size}px`,
            height: `${b.size}px`,
            borderRadius: '50%',
            background: b.bg,
            border: '1.5px solid rgba(255,255,255,0.45)',
            boxShadow: 'inset 0 0 12px rgba(255,255,255,0.4)',
            animation: `subirBurbuja ${b.dur} linear ${b.delay} infinite`
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: '12%', left: '6%', opacity: intenso ? 0.35 : 0.16, animation: 'flotarCaja 4.5s ease-in-out infinite' }}>
        <Package size={44} color={intenso ? '#ffffff' : '#ea580c'} />
      </div>
      <div style={{ position: 'absolute', top: '24%', right: '7%', opacity: intenso ? 0.35 : 0.16, animation: 'flotarCaja 5.2s ease-in-out 1s infinite' }}>
        <ShoppingBag size={40} color={intenso ? '#ffffff' : '#f97316'} />
      </div>
      <div style={{ position: 'absolute', bottom: '16%', left: '8%', opacity: intenso ? 0.32 : 0.14, animation: 'flotarCaja 4.8s ease-in-out 1.8s infinite' }}>
        <Store size={42} color={intenso ? '#ffffff' : '#ea580c'} />
      </div>
      <div style={{ position: 'absolute', bottom: '20%', right: '8%', opacity: intenso ? 0.34 : 0.15, animation: 'flotarCaja 5.6s ease-in-out 0.6s infinite' }}>
        <Package size={38} color={intenso ? '#ffffff' : '#f59e0b'} />
      </div>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargandoPerfil, setCargandoPerfil] = useState(false)
  const [vistaActiva, setVistaActiva] = useState('cliente')
  const [modo, setModo] = useState('registro')
  const [rolRegistro, setRolRegistro] = useState('cliente')
  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

  // Estados para recuperación y cambio de contraseña
  const [modoRecuperacion, setModoRecuperacion] = useState(false)
  const [nuevaClaveRecup, setNuevaClaveRecup] = useState('')
  const [confirmarClaveRecup, setConfirmarClaveRecup] = useState('')
  const [enviandoCorreoRecup, setEnviandoCorreoRecup] = useState(false)

  // Formulario para abrir primera tienda
  const [nuevoNombreTienda, setNuevoNombreTienda] = useState('')
  const [nuevaDirTienda, setNuevaDirTienda] = useState('')
  const [gpsTienda, setGpsTienda] = useState({ lat: null, lon: null })
  const [fotoTiendaFile, setFotoTiendaFile] = useState(null)

  // Modal editar dirección/foto de casa del usuario
  const [modalCasa, setModalCasa] = useState(false)
  const [editDirCasa, setEditDirCasa] = useState('')
  const [editGpsCasa, setEditGpsCasa] = useState({ lat: null, lon: null })
  const [editFotoCasa, setEditFotoCasa] = useState(null)
  const [guardandoCasa, setGuardandoCasa] = useState(false)

  const [form, setForm] = useState({
    cedula: '', nombres: '', apellidos: '', usuario: '',
    correo: '', clave: '', confirmarClave: '', nombreTienda: '', direccionTexto: ''
  })

  const [gps, setGps] = useState({ lat: null, lon: null, estado: 'Sin capturar' })
  const [fotoArchivo, setFotoArchivo] = useState(null)

  useEffect(() => {
    // Detectar si el enlace viene con hash de recuperación de contraseña
    if (window.location.hash && window.location.hash.includes('type=recovery')) {
      setModoRecuperacion(true)
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) cargarPerfil(session.user.id, true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') {
        setModoRecuperacion(true)
        setMensaje({ tipo: '', texto: '' })
      }
      if (session) cargarPerfil(session.user.id, true)
      else {
        setPerfil(null)
        setCargandoPerfil(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session?.user?.id) return
    const canalPerfil = supabase
      .channel(`perfil_realtime_${session.user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'perfiles', filter: `id=eq.${session.user.id}` },
        (payload) => setPerfil(payload.new)
      )
      .subscribe()

    return () => supabase.removeChannel(canalPerfil)
  }, [session?.user?.id])

  async function cargarPerfil(userId, ajustarVistaInicial = false) {
    setCargandoPerfil(true)
    try {
      const { data, error } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        console.error('Error cargando perfil:', error.message)
      }

      if (data) {
        setPerfil(data)
        if (ajustarVistaInicial) {
          if (data.es_tendero) setVistaActiva('tendero')
          else if (data.es_repartidor) setVistaActiva('repartidor')
          else setVistaActiva('cliente')
        }
      }
    } finally {
      setCargandoPerfil(false)
    }
  }

  // Enviar correo de recuperación desde el login
  const handleEnviarRecuperacion = async () => {
    const correoLimpio = form.correo.trim().toLowerCase()
    if (!correoLimpio) {
      return setMensaje({ tipo: 'error', texto: 'Escribe primero tu correo electrónico arriba y luego toca "¿Olvidaste tu contraseña?".' })
    }
    setEnviandoCorreoRecup(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(correoLimpio, {
        redirectTo: window.location.origin
      })
      if (error) throw error
      setMensaje({
        tipo: 'exito',
        texto: `Te enviamos un enlace a ${correoLimpio}. Ábrelo desde tu correo para crear una contraseña nueva.`
      })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message || 'No se pudo enviar el correo de recuperación.' })
    } finally {
      setEnviandoCorreoRecup(false)
    }
  }

  // Guardar la nueva contraseña cuando el usuario entra desde el enlace del correo
  const handleGuardarNuevaClave = async (e) => {
    e.preventDefault()
    setMensaje({ tipo: '', texto: '' })
    if (nuevaClaveRecup.length < 6) {
      return setMensaje({ tipo: 'error', texto: 'La nueva contraseña debe tener mínimo 6 caracteres.' })
    }
    if (nuevaClaveRecup !== confirmarClaveRecup) {
      return setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' })
    }

    setCargando(true)
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: nuevaClaveRecup
      })
      if (error) throw error

      // Actualizar también la columna de referencia en perfiles si existe
      if (data?.user?.id) {
        await supabase
          .from('perfiles')
          .update({ clave_texto: nuevaClaveRecup })
          .eq('id', data.user.id)
      }

      setNuevaClaveRecup('')
      setConfirmarClaveRecup('')
      setModoRecuperacion(false)
      window.history.replaceState(null, '', window.location.pathname)
      alert('¡Contraseña actualizada con éxito! Ya puedes usar DomiBarrio.')
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message || 'Error al actualizar la contraseña.' })
    } finally {
      setCargando(false)
    }
  }

  const subirFachada = async (userId, archivo) => {
    const extension = archivo.name.split('.').pop() || 'jpg'
    const nombreArchivo = `${userId}_${Date.now()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('fachadas').upload(nombreArchivo, archivo)
    if (uploadError) throw uploadError
    const { data: urlData } = supabase.storage.from('fachadas').getPublicUrl(nombreArchivo)
    return urlData.publicUrl
  }

  const activarRolAdicional = async (rolAActivar) => {
    setCargando(true)
    try {
      if (rolAActivar === 'repartidor') {
        const { error } = await supabase.from('perfiles').update({ es_repartidor: true }).eq('id', perfil.id)
        if (error) throw error
      }

      if (rolAActivar === 'tendero') {
        if (!nuevoNombreTienda.trim()) return alert('Escribe el nombre de tu tienda')
        let fotoUrl = perfil.foto_fachada_url || ''
        if (fotoTiendaFile) {
          fotoUrl = await subirFachada(perfil.id, fotoTiendaFile)
        }

        const { error: tiendaErr } = await supabase.from('tiendas').insert([{
          propietario_id: perfil.id,
          nombre_tienda: nuevoNombreTienda.trim(),
          direccion_texto: nuevaDirTienda.trim() || perfil.direccion_texto,
          latitud: gpsTienda.lat || perfil.latitud,
          longitud: gpsTienda.lon || perfil.longitud,
          foto_fachada_url: fotoUrl,
          tienda_abierta: true,
          creada_en: new Date().toISOString()
        }])
        if (tiendaErr) throw tiendaErr

        const { error: perfErr } = await supabase.from('perfiles').update({
          es_tendero: true,
          tienda_abierta: true,
          nombre_tienda: nuevoNombreTienda.trim(),
          tienda_creada_en: new Date().toISOString()
        }).eq('id', perfil.id)
        if (perfErr) throw perfErr
      }

      await cargarPerfil(perfil.id, false)
      setVistaActiva(rolAActivar)
    } catch (err) {
      alert('Error: ' + err.message)
    } finally {
      setCargando(false)
    }
  }

  const abrirModalCasa = () => {
    setEditDirCasa(perfil.direccion_texto || '')
    setEditGpsCasa({ lat: perfil.latitud, lon: perfil.longitud })
    setEditFotoCasa(null)
    setModalCasa(true)
  }

  const capturarGpsModalCasa = () => {
    if (!navigator.geolocation) return alert('Tu navegador no soporta GPS')
    navigator.geolocation.getCurrentPosition(
      (pos) => setEditGpsCasa({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => alert('Activa el GPS para actualizar ubicación'),
      { enableHighAccuracy: true }
    )
  }

  const guardarDatosCasa = async (e) => {
    e.preventDefault()
    setGuardandoCasa(true)
    try {
      let nuevaFotoUrl = perfil.foto_fachada_url || ''
      if (editFotoCasa) {
        nuevaFotoUrl = await subirFachada(perfil.id, editFotoCasa)
      }

      const { error } = await supabase.from('perfiles').update({
        direccion_texto: editDirCasa.trim(),
        latitud: editGpsCasa.lat,
        longitud: editGpsCasa.lon,
        foto_fachada_url: nuevaFotoUrl
      }).eq('id', perfil.id)

      if (error) throw error
      await cargarPerfil(perfil.id, false)
      setModalCasa(false)
    } catch (err) {
      alert('Error actualizando casa: ' + err.message)
    } finally {
      setGuardandoCasa(false)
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

    setCargando(true)
    try {
      const correoLimpio = form.correo.trim().toLowerCase()
      let userId = null
      let sesionActiva = null

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: correoLimpio,
        password: form.clave
      })

      if (authError) {
        if (authError.message?.toLowerCase().includes('already registered')) {
          const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
            email: correoLimpio,
            password: form.clave
          })
          if (loginErr) {
            throw new Error('Este correo ya está registrado. Entra por la pestaña "Entrar" con tu contraseña.')
          }
          userId = loginData.user.id
          sesionActiva = loginData.session
        } else {
          throw authError
        }
      } else {
        userId = authData.user?.id
        sesionActiva = authData.session
      }

      if (!userId) throw new Error('No se pudo obtener el identificador de usuario.')

      if (!sesionActiva) {
        setMensaje({
          tipo: 'exito',
          texto: 'Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta y luego entra por "Entrar".'
        })
        setCargando(false)
        return
      }

      let fotoPublicUrl = ''
      if (fotoArchivo) {
        try {
          fotoPublicUrl = await subirFachada(userId, fotoArchivo)
        } catch (imgErr) {
          console.warn('No se pudo subir la imagen, continuando sin foto:', imgErr.message)
          fotoPublicUrl = ''
        }
      }

      const ahoraIso = new Date().toISOString()

      const { error: dbError } = await supabase.from('perfiles').upsert([{
        id: userId,
        rol: rolRegistro,
        es_cliente: true,
        es_repartidor: rolRegistro === 'repartidor',
        es_tendero: rolRegistro === 'tendero',
        tienda_abierta: true,
        tienda_creada_en: rolRegistro === 'tendero' ? ahoraIso : null,
        usuario: form.usuario.trim().toLowerCase(),
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        cedula: form.cedula.trim(),
        correo: correoLimpio,
        clave_texto: form.clave,
        nombre_tienda: rolRegistro === 'tendero' ? form.nombreTienda.trim() : null,
        direccion_texto: form.direccionTexto.trim(),
        latitud: gps.lat,
        longitud: gps.lon,
        foto_fachada_url: fotoPublicUrl
      }])
      if (dbError) throw dbError

      if (rolRegistro === 'tendero') {
        await supabase.from('tiendas').insert([{
          propietario_id: userId,
          nombre_tienda: form.nombreTienda.trim(),
          direccion_texto: form.direccionTexto.trim(),
          latitud: gps.lat,
          longitud: gps.lon,
          foto_fachada_url: fotoPublicUrl,
          tienda_abierta: true,
          creada_en: ahoraIso
        }])
      }

      await cargarPerfil(userId, true)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message || 'Ocurrió un error al registrarte.' })
    } finally {
      setCargando(false)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setCargando(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.correo.trim().toLowerCase(),
        password: form.clave
      })
      if (error) throw error
    } catch {
      setMensaje({ tipo: 'error', texto: 'Correo o clave incorrectos.' })
    } finally {
      setCargando(false)
    }
  }

  // PANTALLA DE CAMBIO DE CONTRASEÑA (AL ABRIR ENLACE DEL CORREO)
  if (modoRecuperacion) {
    return (
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={styles.iconCircle}>
              <KeyRound size={28} color="#ea580c" />
            </div>
            <h2 style={{ margin: '12px 0 4px', fontSize: '22px', fontWeight: '800', color: '#0f172a' }}>
              Crear nueva contraseña
            </h2>
            <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
              Escribe tu nueva clave de acceso para DomiBarrio
            </p>
          </div>

          {mensaje.texto && (
            <div style={mensaje.tipo === 'error' ? styles.alertError : styles.alertExito}>
              {mensaje.texto}
            </div>
          )}

          <form onSubmit={handleGuardarNuevaClave} style={styles.form}>
            <input
              type="password"
              placeholder="Nueva contraseña (mín. 6 caracteres)"
              value={nuevaClaveRecup}
              onChange={(e) => setNuevaClaveRecup(e.target.value)}
              required
              minLength={6}
              style={styles.input}
            />
            <input
              type="password"
              placeholder="Confirmar nueva contraseña"
              value={confirmarClaveRecup}
              onChange={(e) => setConfirmarClaveRecup(e.target.value)}
              required
              minLength={6}
              style={styles.input}
            />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>
              {cargando ? 'Guardando clave...' : 'Guardar nueva contraseña'}
            </button>
            <button
              type="button"
              onClick={() => {
                setModoRecuperacion(false)
                window.history.replaceState(null, '', window.location.pathname)
              }}
              style={{ ...styles.tab, width: '100%', marginTop: '4px' }}
            >
              Cancelar
            </button>
          </form>
        </div>
      </div>
    )
  }

  // Pantalla de transición mientras carga el perfil (evita pantalla en blanco)
  if (session && cargandoPerfil && !perfil) {
    return (
      <div style={styles.authBg}>
        <FondoAnimadoBarrio intenso={true} />
        <div className="anim-card" style={{ ...styles.card, textAlign: 'center', position: 'relative', zIndex: 1 }}>
          <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>Entrando a DomiBarrio...</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>Preparando tu tienda y domicilios del barrio</p>
        </div>
      </div>
    )
  }

  if (session && perfil) {
    return (
      <div style={{ background: 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 35%, #f8fafc 100%)', minHeight: '100vh', position: 'relative' }}>
        <FondoAnimadoBarrio intenso={false} />

        <div style={styles.navWrapper}>
          <div style={styles.navContainer}>
            <div style={styles.brandMini}>
              <span className="pulse-dot" style={styles.brandDot} />
              <span>Domi<span style={{ color: '#f97316' }}>Barrio</span></span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button onClick={abrirModalCasa} style={styles.btnCasaNav} title="Editar dirección y foto de mi casa">
                <Home size={14} /> Mi Casa
              </button>

              <div style={styles.switcherPill}>
                <button onClick={() => setVistaActiva('cliente')} style={vistaActiva === 'cliente' ? styles.swBtnActive : styles.swBtn}>
                  <ShoppingBag size={13} /> Pedir
                </button>
                <button onClick={() => setVistaActiva('repartidor')} style={vistaActiva === 'repartidor' ? styles.swBtnActive : styles.swBtn}>
                  <Bike size={13} /> Repartir
                </button>
                <button onClick={() => setVistaActiva('tendero')} style={vistaActiva === 'tendero' ? styles.swBtnActive : styles.swBtn}>
                  <Store size={13} /> Tienda
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* MODAL EDITAR DIRECCIÓN Y FOTO DE CASA */}
        {modalCasa && (
          <div style={styles.modalOverlay}>
            <form onSubmit={guardarDatosCasa} className="anim-card" style={styles.modalBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Dirección y fachada de mi casa</h3>
                <button type="button" onClick={() => setModalCasa(false)} style={styles.btnCloseModal}><X size={16} /></button>
              </div>

              <label style={styles.label}>Dirección de tu casa / barrio:</label>
              <input
                type="text"
                value={editDirCasa}
                onChange={(e) => setEditDirCasa(e.target.value)}
                required
                style={{ ...styles.input, marginTop: '4px', marginBottom: '10px' }}
              />

              <button type="button" onClick={capturarGpsModalCasa} style={{ ...styles.btnGpsOk, width: '100%', marginBottom: '10px' }}>
                <MapPin size={16} /> Actualizar GPS actual ({editGpsCasa.lat?.toFixed(4)}, {editGpsCasa.lon?.toFixed(4)})
              </button>

              <div style={styles.fileBox}>
                <label style={styles.label}><Camera size={15} color="#ea580c" /> Cambiar foto de fachada de tu casa (opcional):</label>
                {perfil.foto_fachada_url && !editFotoCasa && (
                  <img src={perfil.foto_fachada_url} alt="Casa actual" style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '10px' }} />
                )}
                <input type="file" accept="image/*" onChange={(e) => setEditFotoCasa(e.target.files?.[0] || null)} />
              </div>

              <button type="submit" disabled={guardandoCasa} style={{ ...styles.btnPrimary, marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <Save size={16} /> {guardandoCasa ? 'Guardando...' : 'Guardar cambios de casa'}
              </button>
            </form>
          </div>
        )}

        <div key={vistaActiva} className="anim-card" style={{ position: 'relative', zIndex: 1 }}>
          {vistaActiva === 'cliente' && (
            <PanelCliente
              perfil={{ ...perfil, rol: 'cliente' }}
              onAbrirEditarCasa={abrirModalCasa}
              onCerrarSesion={() => supabase.auth.signOut()}
            />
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
                    Usaremos tu cédula ({perfil.cedula}) y datos de residencia ya verificados para que solicites domicilios en las tiendas de tu barrio.
                  </p>
                  <button onClick={() => activarRolAdicional('repartidor')} disabled={cargando} style={styles.btnPrimary}>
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
                  <h2 style={{ textAlign: 'center', margin: '12px 0 6px', color: '#0f172a' }}>Abrir mi primera Tienda</h2>
                  <p style={{ fontSize: '14px', color: '#475569', textAlign: 'center', lineHeight: '1.5' }}>
                    Tu tienda aparecerá <strong>de primera</strong> con el sello <Sparkles size={13} color="#ea580c" style={{ display: 'inline' }} /> <strong>Nueva Tienda</strong> por 24 horas en un radio de <strong>2 km</strong>.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      activarRolAdicional('tendero')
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
                    <input
                      type="text"
                      placeholder={`Dirección (Por defecto: ${perfil.direccion_texto})`}
                      value={nuevaDirTienda}
                      onChange={(e) => setNuevaDirTienda(e.target.value)}
                      style={styles.input}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.geolocation?.getCurrentPosition((pos) =>
                          setGpsTienda({ lat: pos.coords.latitude, lon: pos.coords.longitude })
                        )
                      }}
                      style={gpsTienda.lat ? styles.btnGpsOk : styles.btnGps}
                    >
                      <MapPin size={16} /> {gpsTienda.lat ? 'GPS de tienda capturado' : 'Capturar GPS exacto de la tienda (opcional)'}
                    </button>
                    <div style={styles.fileBox}>
                      <label style={styles.label}><Camera size={15} color="#ea580c" /> Foto fachada de la tienda (opcional):</label>
                      <input type="file" accept="image/*" onChange={(e) => setFotoTiendaFile(e.target.files?.[0] || null)} />
                    </div>
                    <button type="submit" disabled={cargando} style={styles.btnPrimary}>
                      {cargando ? 'Publicando...' : 'Publicar mi Tienda ahora'}
                    </button>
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
      <FondoAnimadoBarrio intenso={true} />

      <div className="anim-card" style={{ ...styles.card, position: 'relative', zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <span className="float-pill" style={styles.heroPill}>🛵 Domicilios Hiperlocales (2 km)</span>
          <h1 style={{ margin: '10px 0 4px', fontSize: '30px', fontWeight: '800', letterSpacing: '-0.6px', color: '#0f172a' }}>
            Domi<span style={{ color: '#f97316' }}>Barrio</span>
          </h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '14px', fontWeight: '500' }}>Tu tienda de confianza en minutos</p>

          <div style={styles.escenaBarrio}>
            <div style={styles.nodoEscena}>
              <Store size={18} color="#ea580c" />
              <span style={{ fontSize: '9px', fontWeight: '800', color: '#7c2d12' }}>Tienda</span>
            </div>

            <div style={styles.calleEscena}>
              <div style={styles.repartidorMovil}>
                <Bike size={18} color="#18181b" />
                <Package size={12} color="#ea580c" style={{ marginLeft: '-2px', marginTop: '-6px' }} />
              </div>
            </div>

            <div style={styles.nodoEscena}>
              <Home size={18} color="#16a34a" />
              <span style={{ fontSize: '9px', fontWeight: '800', color: '#14532d' }}>Tu Casa</span>
            </div>
          </div>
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
            <input type="email" name="correo" value={form.correo} placeholder="Correo electrónico" required onChange={handleChange} style={styles.input} />
            <input type="password" name="clave" value={form.clave} placeholder="Contraseña" required onChange={handleChange} style={styles.input} />
            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Entrando...' : 'Iniciar Sesión'}</button>
            <button
              type="button"
              onClick={handleEnviarRecuperacion}
              disabled={enviandoCorreoRecup}
              style={styles.btnOlvideClave}
            >
              <Mail size={14} /> {enviandoCorreoRecup ? 'Enviando enlace...' : '¿Olvidaste tu contraseña?'}
            </button>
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
                <Camera size={16} color="#ea580c" /> {rolRegistro === 'tendero' ? 'Foto fachada tienda (opcional):' : 'Foto fachada de tu casa (opcional):'}
              </label>
              <input type="file" accept="image/*" onChange={(e) => setFotoArchivo(e.target.files?.[0] || null)} />
            </div>

            <button type="submit" disabled={cargando} style={styles.btnPrimary}>{cargando ? 'Creando cuenta...' : 'Registrarme ahora'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  authBg: { minHeight: '100vh', background: 'linear-gradient(135deg, #f97316 0%, #fbbf24 55%, #fff7ed 100%)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px', position: 'relative', overflow: 'hidden' },
  escenaBarrio: { marginTop: '12px', padding: '8px 12px', backgroundColor: '#fff7ed', borderRadius: '14px', border: '1.5px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' },
  nodoEscena: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', zIndex: 2, animation: 'pulsarTienda 2.5s ease-in-out infinite' },
  calleEscena: { flex: 1, height: '24px', margin: '0 8px', borderBottom: '2px dashed #fdba74', position: 'relative' },
  repartidorMovil: { position: 'absolute', bottom: '2px', display: 'flex', alignItems: 'center', animation: 'rodarRepartidor 4.5s ease-in-out infinite' },
  navWrapper: { backgroundColor: '#18181b', borderBottom: '2px solid #f97316', padding: '10px 12px', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 4px 16px rgba(24,24,27,0.18)' },
  navContainer: { maxWidth: '480px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' },
  brandMini: { fontWeight: '800', fontSize: '15px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px', letterSpacing: '-0.3px' },
  brandDot: { width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#f97316' },
  btnCasaNav: { backgroundColor: '#27272a', color: '#fbbf24', border: '1px solid #52525b', padding: '6px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  switcherPill: { display: 'flex', backgroundColor: '#27272a', padding: '3px', borderRadius: '12px', gap: '3px' },
  swBtn: { padding: '6px 9px', border: 'none', background: 'transparent', color: '#a1a1aa', borderRadius: '9px', fontSize: '11px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' },
  swBtnActive: { padding: '6px 9px', border: 'none', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', borderRadius: '9px', fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', boxShadow: '0 3px 10px rgba(249,115,22,0.45)' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000, backdropFilter: 'blur(3px)' },
  modalBox: { backgroundColor: '#ffffff', width: '100%', maxWidth: '420px', padding: '20px', borderRadius: '22px', border: '1.5px solid #fed7aa', boxShadow: '0 20px 45px rgba(0,0,0,0.25)' },
  btnCloseModal: { background: '#fee2e2', color: '#dc2626', border: 'none', width: '28px', height: '28px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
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
  input: { width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid #e2e8f0', fontSize: '14px', backgroundColor: '#f8fafc', color: '#0f172a', boxSizing: 'border-box' },
  label: { fontSize: '13px', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' },
  btnPrimary: { width: '100%', padding: '14px', background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', border: 'none', borderRadius: '14px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '6px', boxShadow: '0 6px 18px rgba(234,88,12,0.35)' },
  btnOlvideClave: { width: '100%', padding: '10px', backgroundColor: '#fff7ed', color: '#c2410c', border: '1.5px solid #fed7aa', borderRadius: '12px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
  btnGps: { padding: '12px', backgroundColor: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '700', color: '#b45309', fontSize: '14px' },
  btnGpsOk: { padding: '12px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: '800', color: '#15803d', fontSize: '14px' },
  fileBox: { border: '1.5px solid #fed7aa', padding: '12px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#fff7ed' },
  alertError: { padding: '12px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' },
  alertExito: { padding: '12px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '12px', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }
}