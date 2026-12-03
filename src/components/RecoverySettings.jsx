import { useEffect, useState } from 'react'
import { confirmarContacto, consultarRecuperacion, enviarVerificacion, guardarPregunta } from '../api/recuperacion.js'
import { reportarError } from '../inventario/errores.js'

export default function RecoverySettings({ token, onUnauthorized }) {
  const [settings, setSettings] = useState(null)
  const [channel, setChannel] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    consultarRecuperacion(token, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setSettings(data) })
      .catch((failure) => {
        if (!controller.signal.aborted) reportarError(failure, onUnauthorized, setError)
      })
    return () => controller.abort()
  }, [token, onUnauthorized])

  async function submit(event, action) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setPending(true)
    setError('')
    setMessage('')

    try {
      if (action === 'question') {
        setSettings(await guardarPregunta(token, fields.get('password'), fields.get('respuesta')))
        setMessage('Pregunta secreta guardada.')
      } else if (channel) {
        setSettings(await confirmarContacto(token, channel, fields.get('codigo')))
        setChannel(null)
        setMessage('Contacto verificado.')
      } else {
        const selected = fields.get('canal')
        await enviarVerificacion(token, selected, fields.get('password'))
        setChannel(selected)
        setMessage('Enviamos un código a tu contacto registrado.')
      }
      form.reset()
    } catch (failure) {
      reportarError(failure, onUnauthorized, setError)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="main-surface category-editor" aria-labelledby="recovery-settings-title">
      <h2 id="recovery-settings-title">Recuperación de contraseña</h2>
      {!settings && !error && <p role="status">Consultando el estado…</p>}
      {settings && <>
        <p>Correo {settings.correo_verificado ? 'verificado' : 'sin verificar'} · Teléfono {settings.telefono_verificado ? 'verificado' : 'sin verificar'}</p>
        {!settings.telefono_disponible && <p>Para usar SMS o llamada, pide a un administrador que registre tu teléfono con código de país.</p>}
        {(settings.correo_disponible || settings.telefono_disponible) && (
          <form className="category-form" key={channel ?? 'contact'} onSubmit={(event) => submit(event, 'contact')}>
            {channel ? (
              <label className="main-form-field">
                <span>{channel !== 'correo' ? 'Código del teléfono' : 'Código de ocho dígitos'}</span>
                <input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern={channel !== 'correo' ? '(?:[0-9]{6}|[0-9]{8})' : '[0-9]{8}'} maxLength={8} disabled={pending} required />
              </label>
            ) : <>
              <label className="main-form-field">
                <span>Contacto que quieres verificar</span>
                <select name="canal" disabled={pending} required>
                  {settings.correo_disponible && <option value="correo">Correo institucional</option>}
                  {settings.telefono_disponible && <>
                    <option value="sms">Teléfono por SMS</option>
                    <option value="llamada">Teléfono por llamada</option>
                  </>}
                </select>
              </label>
              <label className="main-form-field">
                <span>Contraseña actual</span>
                <input name="password" type="password" autoComplete="current-password" disabled={pending} required />
              </label>
            </>}
            <div className="category-form-footer">
              {channel && <button className="main-button subtle" type="button" disabled={pending} onClick={() => { setChannel(null); setError(''); setMessage('') }}>Cancelar</button>}
              <button className="main-button primary" type="submit" disabled={pending}>{channel ? 'Verificar contacto' : 'Enviar código'}</button>
            </div>
          </form>
        )}
        {settings.correo_verificado && (
          <form className="category-form" onSubmit={(event) => submit(event, 'question')}>
            <h3>{settings.pregunta_configurada ? 'Cambiar pregunta secreta' : 'Configurar pregunta secreta'}</h3>
            <label className="main-form-field">
              <span>{settings.pregunta}</span>
              <input name="respuesta" type="password" autoComplete="off" minLength={8} maxLength={48} disabled={pending} required />
            </label>
            <label className="main-form-field">
              <span>Contraseña actual</span>
              <input name="password" type="password" autoComplete="current-password" disabled={pending} required />
            </label>
            <div className="category-form-footer">
              <button className="main-button primary" type="submit" disabled={pending}>Guardar respuesta</button>
            </div>
          </form>
        )}
      </>}
      {message && <p role="status">{message}</p>}
      {error && <p className="session-error" role="alert">{error}</p>}
    </section>
  )
}
