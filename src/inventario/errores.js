export function esErrorAutenticacion(error) {
  return error?.status === 401
}

export function esErrorPermiso(error) {
  return error?.status === 403
}

export function mensajeParaError(error) {
  if (esErrorAutenticacion(error)) {
    return error.message || 'Tu sesión expiró o fue revocada. Inicia sesión de nuevo.'
  }
  if (esErrorPermiso(error)) {
    return 'No tienes permiso para realizar esta acción. Contacta a un administrador si la necesitas.'
  }
  return error instanceof Error ? error.message : 'No se pudo completar la solicitud.'
}

export function reportarError(error, onUnauthorized, setError) {
  if (error?.name === 'AbortError') {
    return false
  }

  if (esErrorAutenticacion(error)) {
    onUnauthorized?.(error)
    return true
  }

  if (esErrorPermiso(error)) {
    setError?.(mensajeParaError(error))
    return true
  }

  setError?.(mensajeParaError(error))
  return false
}

export function mensajeCampo(error, campo) {
  const mensajes = error?.errores?.[campo]
  return Array.isArray(mensajes) ? mensajes[0] : ''
}
