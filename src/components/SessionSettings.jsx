import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, ShieldCheck, X } from 'lucide-react'
import { reportarError } from '../inventario/errores.js'

function fechaActividad(valor) {
  if (!valor) return 'Sin actividad registrada'

  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible'

  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(fecha)
}

export default function SessionSettings({ api, onUnauthorized }) {
  const [sesiones, setSesiones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [pendiente, setPendiente] = useState(false)
  const [error, setError] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [intento, setIntento] = useState(0)

  const cargar = useCallback(async (signal) => {
    try {
      setSesiones(await api.sesiones.listar(signal))
    } catch (requestError) {
      if (requestError?.name !== 'AbortError') {
        setSesiones([])
        reportarError(requestError, onUnauthorized, setError)
      }
    } finally {
      if (!signal?.aborted) setCargando(false)
    }
  }, [api, onUnauthorized])

  useEffect(() => {
    const controlador = new AbortController()
    void Promise.resolve().then(() => {
      if (!controlador.signal.aborted) return cargar(controlador.signal)
      return undefined
    })
    return () => controlador.abort()
  }, [cargar, intento])

  async function revocar(operacion, mensaje) {
    setError('')
    setConfirmacion('')
    setPendiente(true)
    try {
      await operacion()
      setConfirmacion(mensaje)
      await cargar()
    } catch (requestError) {
      reportarError(requestError, onUnauthorized, setError)
    } finally {
      setPendiente(false)
    }
  }

  function cerrarSesion(id) {
    if (!window.confirm('¿Quieres cerrar esta sesión?')) return
    void revocar(() => api.sesiones.cerrar(id), 'La sesión se cerró correctamente.')
  }

  function cerrarOtrasSesiones() {
    if (!window.confirm('¿Quieres cerrar todas las demás sesiones? Esta sesión seguirá activa.')) return
    void revocar(api.sesiones.cerrarOtras, 'Se cerraron las demás sesiones.')
  }

  return (
    <section className="management-card session-settings" aria-labelledby="sessions-title">
      <div className="card-title-row">
        <div>
          <h2 id="sessions-title">Sesiones activas</h2>
          <p>Revisa los dispositivos conectados a tu cuenta y cierra los que ya no uses.</p>
        </div>
        <div className="session-actions">
          <button
            aria-label="Actualizar sesiones"
            className="secondary-button"
            disabled={cargando || pendiente}
            onClick={() => { setError(''); setCargando(true); setIntento((actual) => actual + 1) }}
            type="button"
          >
            <RefreshCw size={15} aria-hidden="true" />
            Actualizar
          </button>
          <button
            className="secondary-button"
            disabled={cargando || pendiente || !sesiones.some((sesion) => !sesion.actual)}
            onClick={cerrarOtrasSesiones}
            type="button"
          >
            Cerrar las demás sesiones
          </button>
        </div>
      </div>

      {error && <p className="feedback-message error" role="alert">{error}</p>}
      {confirmacion && <p className="feedback-message success" role="status">{confirmacion}</p>}
      {cargando ? (
        <p className="empty-state" role="status">Cargando sesiones activas…</p>
      ) : sesiones.length === 0 ? (
        <p className="empty-state">No se encontraron sesiones activas.</p>
      ) : (
        <ul className="session-list">
          {sesiones.map((sesion) => (
            <li className={`session-item${sesion.actual ? ' current' : ''}`} key={sesion.id}>
              <div className="session-device">
                <ShieldCheck size={18} aria-hidden="true" />
                <div>
                  <strong>{sesion.dispositivo || 'Dispositivo no identificado'}</strong>
                  <span>{sesion.navegador || 'Navegador no identificado'}</span>
                  <small>Última actividad: {fechaActividad(sesion.ultima_actividad)}</small>
                </div>
              </div>
              {sesion.actual ? (
                <span className="status-pill activo">Sesión actual</span>
              ) : (
                <button
                  aria-label={`Cerrar sesión de ${sesion.dispositivo || 'otro dispositivo'}`}
                  className="text-button danger session-close"
                  disabled={pendiente}
                  onClick={() => cerrarSesion(sesion.id)}
                  type="button"
                >
                  <X size={14} aria-hidden="true" />
                  Cerrar sesión
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
