export function resumirReporteInventario(reporte, { productoId = '', tipo = '' } = {}) {
  const cantidades = (reporte?.cantidades_por_producto ?? []).filter((fila) => (
    (!productoId || String(fila.producto_id) === String(productoId))
      && (!tipo || fila.tipo === tipo)
  ))
  const movimientos = cantidades.reduce((totales, fila) => {
    if (fila.tipo in totales) totales[fila.tipo] += Number(fila.movimientos) || 0
    return totales
  }, { entrada: 0, salida: 0, ajuste: 0 })
  const productos = (reporte?.existencias ?? []).filter((producto) => (
    producto.activo && (!productoId || String(producto.id) === String(productoId))
  ))
  const idsEnMinimo = new Set((reporte?.productos_en_minimo ?? []).map(String))

  return {
    cantidades,
    movimientos: {
      entradas: movimientos.entrada,
      salidas: movimientos.salida,
      ajustes: movimientos.ajuste,
      total: movimientos.entrada + movimientos.salida + movimientos.ajuste,
    },
    productos,
    productosEnMinimo: productos.filter((producto) => idsEnMinimo.has(String(producto.id))),
  }
}

export function resumirMovimientosInventario(movimientos) {
  const grupos = new Map()
  const totales = { entrada: 0, salida: 0, ajuste: 0 }

  for (const movimiento of movimientos) {
    const clave = JSON.stringify([
      movimiento.producto_id,
      movimiento.unidad_id,
      movimiento.tipo,
    ])
    let grupo = grupos.get(clave)
    if (!grupo) {
      grupo = {
        producto_id: movimiento.producto_id,
        unidad_id: movimiento.unidad_id,
        producto: movimiento.producto,
        coding: movimiento.coding,
        unidad: movimiento.unidad,
        tipo: movimiento.tipo,
        movimientos: 0,
        cantidadCentavos: 0,
      }
      grupos.set(clave, grupo)
    }

    grupo.movimientos += 1
    const cantidadBase = Number(movimiento.cantidad_base)
    if (Number.isFinite(cantidadBase)) {
      grupo.cantidadCentavos += Math.round(cantidadBase * 100)
    }
    if (Object.hasOwn(totales, movimiento.tipo)) totales[movimiento.tipo] += 1
  }

  const cantidades = [...grupos.values()].map(({ cantidadCentavos, ...grupo }) => ({
    ...grupo,
    cantidad_base: (cantidadCentavos / 100).toFixed(2),
  }))

  return {
    cantidades,
    movimientos: {
      entradas: totales.entrada,
      salidas: totales.salida,
      ajustes: totales.ajuste,
      total: totales.entrada + totales.salida + totales.ajuste,
    },
  }
}
