import { useEffect, useState } from 'react'
import { configurarMfa, confirmarMfa, consultarMfa } from '../api/auth.js'
import { reportarError } from '../inventario/errores.js'

export default function MfaSettings({ token, onEnabled, onUnauthorized }) {
  const [status, setStatus] = useState(null)
  const [secret, setSecret] = useState(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    consultarMfa(token, controller.signal)
      .then(({ activo }) => { if (!controller.signal.aborted) setStatus(activo) })
      .catch((failure) => {
        if (!controller.signal.aborted) reportarError(failure, onUnauthorized, setError)
      })
    return () => controller.abort()
  }, [token, attempt, onUnauthorized])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setPending(true)
    setError('')
    try {
      if (secret) {
        await confirmarMfa(token, fields.get('codigo'))
        setSecret(null)
        onEnabled()
      } else {
        const { clave } = await configurarMfa(token, fields.get('password'))
        form.reset()
        setSecret(clave)
      }
    } catch (failure) {
      if (failure.status === 410) setSecret(null)
      reportarError(failure, onUnauthorized, setError)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="main-surface category-editor" aria-labelledby="mfa-title">
      <h2 id="mfa-title">Verificación en dos pasos</h2>
      {status === null && !error && <p role="status">Consultando el estado…</p>}
      {status === true && <p>El autenticador está activo.</p>}
      {status === false && (
        <form key={secret ? 'confirmar' : 'configurar'} className="category-form" onSubmit={submit}>
          {secret && <div>
            <p>En tu app de autenticación, agrega una cuenta MADU basada en tiempo e ingresa esta clave manualmente.</p>
            <code>{secret}</code>
            <p>Al confirmar, se cerrarán las sesiones actuales. Usa el siguiente código del autenticador para volver a entrar.</p>
          </div>}
          <label className="main-form-field">
            <span>{secret ? 'Código del autenticador' : 'Contraseña actual'}</span>
            {secret
              ? <input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} disabled={pending} required />
              : <input name="password" type="password" autoComplete="current-password" disabled={pending} required />}
          </label>
          <div className="category-form-footer">
            {secret && <button className="main-button subtle" type="button" disabled={pending} onClick={() => { setSecret(null); setError('') }}>Cancelar</button>}
            <button className="main-button primary" type="submit" disabled={pending}>
              {pending ? 'Procesando…' : secret ? 'Confirmar activación' : 'Configurar autenticador'}
            </button>
          </div>
        </form>
      )}
      {error && <p className="session-error" role="alert">{error}</p>}
      {status === null && error && (
        <button className="main-button subtle" type="button" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Reintentar</button>
      )}
    </section>
  )
}
