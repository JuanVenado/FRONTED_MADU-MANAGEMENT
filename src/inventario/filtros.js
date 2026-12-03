function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

function coincide(termino, valores) {
  return !termino || valores.some((valor) => normalizar(valor).includes(termino))
}

const FILTROS_PRODUCTOS_API = new Set([
  'busqueda',
  'codigo',
  'categoria_id',
  'proveedor_id',
  'presentacion_id',
])

export function requiereConsultaProductos(campo) {
  return FILTROS_PRODUCTOS_API.has(campo)
}

export function estaActivo(producto) {
  return producto.activo === true
    || producto.activo === 1
    || producto.activo === '1'
    || producto.activo === 'true'
}

export function filtrarProductosInventario(productos, { estado = '', stock = '' } = {}) {
  return productos.filter((producto) => {
    const activo = estaActivo(producto)
    if (estado === 'activo' && !activo) return false
    if (estado === 'inactivo' && activo) return false

    if (stock) {
      if (!activo || producto.saldo_actual == null || producto.stock_min == null) return false
      const saldo = Number(producto.saldo_actual)
      const minimo = Number(producto.stock_min)
      if (!Number.isFinite(saldo) || !Number.isFinite(minimo)) return false
      const bajoMinimo = saldo <= minimo
      if (stock === 'bajo' && !bajoMinimo) return false
      if (stock === 'normal' && bajoMinimo) return false
    }

    return true
  })
}

export function filtrarProductos(
  productos,
  { busqueda = '', categoriaId, soloActivos = false, stock } = {},
) {
  const termino = normalizar(busqueda)

  return productos.filter((producto) => {
    if (soloActivos && !estaActivo(producto)) return false
    if (categoriaId != null && String(producto.categoria_id) !== String(categoriaId)) return false

    if (stock) {
      if (!estaActivo(producto) || producto.saldo_actual == null || producto.stock_min == null) return false
      const saldo = Number(producto.saldo_actual)
      const minimo = Number(producto.stock_min)
      if (!Number.isFinite(saldo) || !Number.isFinite(minimo)) return false
      const nivel = saldo <= minimo ? 'bajo' : 'disponible'
      if (stock !== nivel) return false
    }

    return coincide(termino, [producto.nombre, producto.coding, producto.descripcion])
  })
}

export function filtrarMovimientos(
  movimientos,
  { busqueda = '', tipo, desde, hasta, productoId, presentacionId, usuario: usuarioFiltro } = {},
) {
  const termino = normalizar(busqueda)

  return movimientos.filter((movimiento) => {
    if (tipo && movimiento.tipo !== tipo) return false
    if (productoId && String(movimiento.producto_id) !== String(productoId)) return false
    if (presentacionId && String(movimiento.presentacion_id) !== String(presentacionId)) return false
    if (usuarioFiltro && normalizar(movimiento.usuario) !== normalizar(usuarioFiltro)) return false

    const fecha = movimiento.fecha?.slice(0, 10)
    if (desde && (!fecha || fecha < desde)) return false
    if (hasta && (!fecha || fecha > hasta)) return false

    const { folio, producto, usuario, motivo, referencia } = movimiento
    return coincide(termino, [folio, producto, usuario, motivo, referencia])
  })
}

export function filtrarAuditorias(auditorias, { usuario = '', operacion = '', desde = '', hasta = '' } = {}) {
  const usuarioBuscado = normalizar(usuario)
  return auditorias.filter((auditoria) => {
    if (usuarioBuscado && !normalizar(auditoria.usuario_nombre ?? auditoria.usuario).includes(usuarioBuscado)) return false
    if (operacion && auditoria.operacion !== operacion) return false

    const fecha = auditoria.fecha?.slice(0, 10)
    if (desde && (!fecha || fecha < desde)) return false
    if (hasta && (!fecha || fecha > hasta)) return false
    return true
  })
}
