import { useEffect, useState } from 'react'
import { listarRoles, registrarUsuario } from './api/auth.js'
import { reportarError } from './inventario/errores.js'

export default function RegistroUsuario({ token, onClose, onUnauthorized }) {
  const [roles, setRoles] = useState([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [usuario, setUsuario] = useState(null)

  useEffect(() => {
    const control = new AbortController()
    listarRoles(token, control.signal).then((data) => {
      if (!control.signal.aborted) setRoles(data)
    }).catch((error) => {
      if (!control.signal.aborted) reportarError(error, onUnauthorized, setError)
    })
    return () => control.abort()
  }, [token, onUnauthorized])

  async function submit(event) {
    event.preventDefault()
    const datos = Object.fromEntries(new FormData(event.currentTarget))
    datos.rol_id = Number(datos.rol_id)
    if (!datos.telefono.trim()) delete datos.telefono
    setPending(true)
    setError('')
    try {
      setUsuario(await registrarUsuario(token, datos))
    } catch (error) {
      reportarError(error, onUnauthorized, setError)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card registro-usuario" aria-labelledby="registro-title">
        <header className="login-heading"><h1 id="registro-title">Nuevo usuario</h1></header>
        {usuario ? (
          <div role="status">
            <p>Cuenta creada. Número de usuario <strong>{usuario.id_colaborador}</strong>.</p>
            <p>Entrega esta contraseña temporal al usuario. Caduca en 24 horas.</p>
            <p><code>{usuario.password_temporal}</code></p>
          </div>
        ) : (
          <form onSubmit={submit}>
            <fieldset disabled={pending || roles.length === 0}>
              {[
                ['nombre', 'Nombre completo', 'text', 255, true],
                ['cargo', 'Cargo', 'text', 255, true],
                ['correo_institucional', 'Correo institucional', 'email', 254, true],
                ['telefono', 'Teléfono', 'tel', 32, false],
              ].map(([name, label, type, maxLength, required]) => (
                <div className="login-field" key={name}>
                  <label htmlFor={name}>{label}{required ? ' *' : ''}</label>
                  <div className="login-control">
                    <input id={name} name={name} type={type} maxLength={maxLength} required={required} />
                  </div>
                </div>
              ))}
              <div className="login-field">
                <label htmlFor="rol_id">Rol *</label>
                <div className="login-control">
                <select id="rol_id" name="rol_id" defaultValue="" required>
                  <option value="" disabled>Selecciona un rol</option>
                  {roles.map((rol) => <option value={rol.id} key={rol.id}>{rol.nombre}</option>)}
                </select>
                </div>
              </div>
              <button className="login-submit" type="submit">{pending ? 'Creando…' : 'Crear usuario'}</button>
            </fieldset>
          </form>
        )}
        {error && <p className="session-error" role="alert">{error}</p>}
        <button className="session-logout" type="button" disabled={pending} onClick={onClose}>Volver al inventario</button>
      </section>
    </main>
  )
}
