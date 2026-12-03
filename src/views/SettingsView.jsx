import MfaSettings from '../components/MfaSettings.jsx'
import RecoverySettings from '../components/RecoverySettings.jsx'
import SessionSettings from '../components/SessionSettings.jsx'
import ViewShell from './ViewShell.jsx'

export default function SettingsView({ api, token, onMfaEnabled, onUnauthorized, ...shellProps }) {
  return (
    <ViewShell activeItem="Configuración" title="Configuración" {...shellProps}>
      <section className="management-page">
        <header className="management-heading">
          <div>
            <span className="management-eyebrow">SEGURIDAD DE LA CUENTA</span>
            <h1>Configuración</h1>
            <p>Administra tus sesiones, la verificación en dos pasos y la recuperación de contraseña.</p>
          </div>
        </header>
        <SessionSettings api={api} onUnauthorized={onUnauthorized} />
        <MfaSettings token={token} onEnabled={onMfaEnabled} onUnauthorized={onUnauthorized} />
        <RecoverySettings token={token} onUnauthorized={onUnauthorized} />
      </section>
    </ViewShell>
  )
}
