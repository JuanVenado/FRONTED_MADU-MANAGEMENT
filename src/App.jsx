import { useCallback, useMemo, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, UserPlus } from 'lucide-react'
import CatalogManagement from './Catalogs.jsx'
import Login from './Login.jsx'
import { signOut } from './api/auth.js'
import { crearApiInventario } from './api/inventario.js'
import ProductManagement from './Products.jsx'
import InventoryReports from './Reports.jsx'
import UserManagement from './Users.jsx'
import RegistroUsuario from './RegistroUsuario.jsx'
import ViewShell from './views/ViewShell.jsx'
import DashboardView from './views/DashboardView.jsx'
import InventoryMovements from './views/MovementsView.jsx'
import SettingsView from './views/SettingsView.jsx'
import AuditView from './views/AuditView.jsx'
import './App.css'
import './Login.css'
import './Management.css'

const viewPaths = {
  'Panel principal': '/panel',
  'Catálogo de productos': '/catalogo',
  Productos: '/catalogo',
  Catálogos: '/catalogos',
  'Registro de movimientos': '/movimientos',
  Movimientos: '/movimientos',
  Proveedores: '/proveedores',
  'Órdenes de compra/Proveedores': '/proveedores',
  'Usuarios y permisos': '/usuarios',
  'Usuarios y roles': '/usuarios',
  'Nuevo usuario': '/usuarios/nuevo',
  'Reportes y Auditoría': '/reportes',
  Auditoría: '/reportes/auditoria',
  'Existencias y reportes': '/reportes',
  Configuración: '/configuracion',
}

function removeStoredSession() {
  sessionStorage.removeItem('madu_token')
  sessionStorage.removeItem('madu_nombre')
  sessionStorage.removeItem('madu_rol')
}

function RequireSession({ session }) {
  const location = useLocation()

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

function RequireAdmin({ session }) {
  if (session?.rol !== 'administrador') {
    return <Navigate to="/panel" replace state={{ forbidden: true }} />
  }

  return <Outlet />
}

function InventoryModule({ activeItem, title, viewProps, children }) {
  return (
    <ViewShell activeItem={activeItem} title={title} {...viewProps}>
      {children}
    </ViewShell>
  )
}

function App() {
  const [session, setSession] = useState(() => {
    const token = sessionStorage.getItem('madu_token')
    const nombre = sessionStorage.getItem('madu_nombre')
    const rol = sessionStorage.getItem('madu_rol')
    return token && nombre && rol ? { token, nombre, rol } : null
  })
  const [logoutPending, setLogoutPending] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [sessionError, setSessionError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const api = useMemo(() => session ? crearApiInventario(session.token) : null, [session])

  const handleUnauthorized = useCallback((error) => {
    removeStoredSession()
    setSessionError(
      error?.message && error.message !== 'Autenticación requerida.'
        ? error.message
        : 'Tu sesión expiró o fue revocada. Inicia sesión de nuevo.',
    )
    setSession(null)
  }, [])

  function clearSession() {
    removeStoredSession()
    setSession(null)
    navigate('/login', { replace: true })
  }

  async function handleLogout() {
    setLogoutPending(true)
    setLogoutError('')

    try {
      await signOut(session.token)
      clearSession()
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setLogoutPending(false)
    }
  }

  function handleLogin(newSession) {
    sessionStorage.setItem('madu_token', newSession.token)
    sessionStorage.setItem('madu_nombre', newSession.nombre)
    sessionStorage.setItem('madu_rol', newSession.rol)
    setSession(newSession)
    setLogoutError('')
    setSessionError('')
    const destination = location.state?.from
    navigate(destination
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : '/movimientos',
    { replace: true })
  }

  const viewProps = {
    onNavigate: (label) => navigate(viewPaths[label] ?? '/panel'),
    profileName: session?.nombre ?? '',
    rol: session?.rol,
    sessionError: location.state?.forbidden
      ? 'No tienes permiso para acceder a esta sección.'
      : logoutError,
    topbarActions: (
      <>
        {session?.rol === 'administrador' && (
          <button aria-label="Registrar usuario" className="session-logout" type="button" onClick={() => navigate('/usuarios/nuevo')}>
            <UserPlus size={15} aria-hidden="true" />
            <span className="top-action-label">Registrar usuario</span>
          </button>
        )}
        <button className="session-logout" type="button" onClick={handleLogout} disabled={logoutPending}>
          <LogOut size={15} aria-hidden="true" />
          <span className="top-action-label">{logoutPending ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
        </button>
      </>
    ),
  }
  const apiProps = { api, onUnauthorized: handleUnauthorized, rol: session?.rol }

  return (
    <Routes>
      <Route
        path="/login"
        element={session
          ? <Navigate to="/movimientos" replace />
          : <Login initialError={sessionError} onLogin={handleLogin} />}
      />
      <Route element={<RequireSession session={session} />}>
        <Route path="/" element={<Navigate to="/movimientos" replace />} />
        <Route path="/panel" element={<DashboardView {...viewProps} {...apiProps} />} />
        <Route
          path="/catalogo"
          element={(
            <InventoryModule activeItem="Productos" title="Productos" viewProps={viewProps}>
              <ProductManagement {...apiProps} />
            </InventoryModule>
          )}
        />
        <Route
          path="/productos"
          element={(
            <InventoryModule activeItem="Productos" title="Productos" viewProps={viewProps}>
              <ProductManagement {...apiProps} />
            </InventoryModule>
          )}
        />
        <Route
          path="/catalogos"
          element={(
            <InventoryModule activeItem="Catálogos" title="Catálogos" viewProps={viewProps}>
              <CatalogManagement {...apiProps} />
            </InventoryModule>
          )}
        />
        <Route
          path="/movimientos"
          element={(
            <InventoryModule activeItem="Registro de movimientos" title="Movimientos" viewProps={viewProps}>
              <InventoryMovements {...apiProps} />
            </InventoryModule>
          )}
        />
        <Route
          path="/proveedores"
          element={(
            <InventoryModule activeItem="Proveedores" title="Proveedores" viewProps={viewProps}>
              <CatalogManagement key="proveedores" {...apiProps} tipoInicial="proveedores" />
            </InventoryModule>
          )}
        />
        <Route element={<RequireAdmin session={session} />}>
          <Route
            path="/usuarios"
            element={(
              <InventoryModule activeItem="Usuarios y permisos" title="Usuarios y permisos" viewProps={viewProps}>
                <UserManagement {...viewProps} {...apiProps} />
              </InventoryModule>
            )}
          />
          <Route
            path="/usuarios/nuevo"
            element={<RegistroUsuario token={session?.token} onClose={() => navigate('/usuarios')} onUnauthorized={handleUnauthorized} />}
          />
        </Route>
        <Route
          path="/reportes"
          element={(
            <InventoryModule activeItem="Reportes y Auditoría" title="Existencias y reportes" viewProps={viewProps}>
              <InventoryReports {...viewProps} {...apiProps} />
            </InventoryModule>
          )}
        />
        <Route element={<RequireAdmin session={session} />}>
          <Route path="/reportes/auditoria" element={<AuditView {...viewProps} {...apiProps} />} />
        </Route>
        <Route path="/configuracion" element={<SettingsView {...viewProps} api={api} token={session?.token} onMfaEnabled={clearSession} onUnauthorized={handleUnauthorized} />} />
        <Route path="*" element={<Navigate to="/movimientos" replace />} />
      </Route>
    </Routes>
  )
}

export default App
