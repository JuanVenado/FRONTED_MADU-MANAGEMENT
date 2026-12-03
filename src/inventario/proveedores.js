function clavesUnicas(proveedores) {
  const vistos = new Set()
  return proveedores.filter((proveedor) => {
    const clave = String(proveedor.id)
    if (vistos.has(clave)) return false
    vistos.add(clave)
    return true
  })
}

export function calcularCambiosProveedores(actuales, deseados) {
  const proveedoresActuales = clavesUnicas(actuales)
  const proveedoresDeseados = clavesUnicas(deseados)
  const idsActuales = new Set(proveedoresActuales.map((proveedor) => String(proveedor.id)))
  const idsDeseados = new Set(proveedoresDeseados.map((proveedor) => String(proveedor.id)))

  return {
    retirar: proveedoresActuales.filter((proveedor) => !idsDeseados.has(String(proveedor.id))),
    asociar: proveedoresDeseados.filter((proveedor) => !idsActuales.has(String(proveedor.id))),
  }
}
