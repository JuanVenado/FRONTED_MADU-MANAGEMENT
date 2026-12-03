import { useEffect, useMemo, useState } from 'react'
import { filtrarMovimientos } from './inventario/filtros.js'
import { reportarError } from './inventario/errores.js'
import { resumirMovimientosInventario, resumirReporteInventario } from './inventario/reportes.js'

function saldo(valor) {
  return Number(valor ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function hoyLocal() {
  const fecha = new Date()
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function inicioMes(fecha) {
  return `${fecha.slice(0, 7)}-01`
}

export default function InventoryReports({ api, onUnauthorized, onNavigate, rol }) {
  const [reporte, setReporte] = useState(null)
  const [movimientos, setMovimientos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [cargandoHistorial, setCargandoHistorial] = useState(true)
  const [error, setError] = useState('')
  const [intentoReporte, setIntentoReporte] = useState(0)
  const [periodo, setPeriodo] = useState(() => {
    const hoy = hoyLocal()
    return { desde: inicioMes(hoy), hasta: hoy }
  })
  const [periodoBorrador, setPeriodoBorrador] = useState(() => {
    const hoy = hoyLocal()
    return { desde: inicioMes(hoy), hasta: hoy }
  })
  const [filtros, setFiltros] = useState({ productoId: '', tipo: '', busqueda: '' })

  useEffect(() => {
    const controlador = new AbortController()
    async function cargarReporte() {
      try {
        const resultado = await api.reportes.inventario({
          fecha_inicio: periodo.desde,
          fecha_fin: periodo.hasta,
        }, controlador.signal)
        if (!controlador.signal.aborted) setReporte(resultado)
      } catch (requestError) {
        if (requestError?.name !== 'AbortError') {
          setReporte(null)
          reportarError(requestError, onUnauthorized, setError)
        }
      } finally {
        if (!controlador.signal.aborted) setCargando(false)
      }
    }

    void cargarReporte()
    return () => controlador.abort()
  }, [api, intentoReporte, onUnauthorized, periodo])

  useEffect(() => {
    const controlador = new AbortController()
    async function cargarHistorial() {
      try {
        const resultado = await api.movimientos.buscar({
          fecha_inicio: periodo.desde,
          fecha_fin: periodo.hasta,
          producto_id: filtros.productoId,
          tipo: filtros.tipo,
        }, controlador.signal)
        if (!controlador.signal.aborted) setMovimientos(resultado)
      } catch (requestError) {
        if (requestError?.name !== 'AbortError') {
          setMovimientos([])
          reportarError(requestError, onUnauthorized, setError)
        }
      } finally {
        if (!controlador.signal.aborted) setCargandoHistorial(false)
      }
    }

    void cargarHistorial()
    return () => controlador.abort()
  }, [api, intentoReporte, onUnauthorized, periodo, filtros.productoId, filtros.tipo])

  const resumen = useMemo(() => resumirReporteInventario(reporte, filtros), [reporte, filtros])
  const movimientosFiltrados = filtrarMovimientos(movimientos, {
    busqueda: filtros.busqueda,
    productoId: filtros.productoId,
    tipo: filtros.tipo,
  })
  const resumenMovimientos = resumirMovimientosInventario(movimientosFiltrados)

  function cambiarPeriodo(event) {
    setPeriodoBorrador((actual) => ({ ...actual, [event.target.name]: event.target.value }))
  }

  function consultarPeriodo(event) {
    event.preventDefault()
    if (!periodoBorrador.desde || !periodoBorrador.hasta || periodoBorrador.desde > periodoBorrador.hasta) {
      setError('Selecciona un periodo válido: la fecha final debe ser igual o posterior a la inicial.')
      return
    }
    setError('')
    setCargando(true)
    setCargandoHistorial(true)
    setReporte(null)
    setPeriodo(periodoBorrador)
    setIntentoReporte((actual) => actual + 1)
  }

  function cambiarFiltro(event) {
    const { name, value } = event.target
    if (name !== 'busqueda') setCargandoHistorial(true)
    setError('')
    setFiltros((actuales) => ({ ...actuales, [name]: value }))
  }

  function limpiarFiltros() {
    if (filtros.productoId || filtros.tipo) setCargandoHistorial(true)
    setError('')
    setFiltros({ productoId: '', tipo: '', busqueda: '' })
  }

  const cantidadesFiltradas = resumenMovimientos.cantidades

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <span className="management-eyebrow">CONSULTA OPERATIVA</span>
          <h1>Existencias y reportes</h1>
          <p>Indicadores y cantidades agrupadas por producto y unidad base.</p>
        </div>
        {rol === 'administrador' && (
          <button className="secondary-button" onClick={() => onNavigate?.('Auditoría')} type="button">
            Consultar auditoría
          </button>
        )}
      </header>

      {error && <p className="feedback-message error" role="alert">{error}</p>}

      <form className="management-card report-period-form" onSubmit={consultarPeriodo}>
        <label className="form-field"><span>Fecha inicial</span><input aria-label="Fecha inicial del reporte" name="desde" onChange={cambiarPeriodo} required type="date" value={periodoBorrador.desde} /></label>
        <label className="form-field"><span>Fecha final</span><input aria-label="Fecha final del reporte" name="hasta" onChange={cambiarPeriodo} required type="date" value={periodoBorrador.hasta} /></label>
        <button className="primary-button" disabled={cargando} type="submit">{cargando ? 'Consultando…' : 'Consultar periodo'}</button>
      </form>

      {cargando || cargandoHistorial ? <p className="empty-state" role="status">Cargando reporte de inventario…</p> : reporte && (
        <>
          <div className="report-stats">
            <article className="stat-card"><span>Entradas</span><strong>{resumenMovimientos.movimientos.entradas}</strong></article>
            <article className="stat-card"><span>Salidas</span><strong>{resumenMovimientos.movimientos.salidas}</strong></article>
            <article className="stat-card"><span>Ajustes</span><strong>{resumenMovimientos.movimientos.ajustes}</strong></article>
            <article className="stat-card"><span>Total de movimientos</span><strong>{resumenMovimientos.movimientos.total}</strong></article>
            <article className="stat-card"><span>Productos activos</span><strong>{resumen.productos.length}</strong></article>
            <article className={`stat-card${resumen.productosEnMinimo.length ? ' warning' : ''}`}><span>Existencia baja</span><strong>{resumen.productosEnMinimo.length}</strong></article>
          </div>

          <section className="management-card report-history">
            <div className="card-title-row">
              <div><h2>Movimientos agrupados</h2><p>El total coincide con los registros de las filas visibles. Las unidades no se suman entre sí.</p></div>
            </div>
            <div className="report-filters">
              <label className="form-field"><span>Producto</span><select name="productoId" onChange={cambiarFiltro} value={filtros.productoId}><option value="">Todos</option>{(reporte.existencias ?? []).map((producto) => <option key={producto.id} value={producto.id}>{producto.nombre}</option>)}</select></label>
              <label className="form-field"><span>Tipo</span><select name="tipo" onChange={cambiarFiltro} value={filtros.tipo}><option value="">Todos</option><option value="entrada">Entrada</option><option value="salida">Salida</option><option value="ajuste">Ajuste</option></select></label>
              {Object.values(filtros).some(Boolean) && <button className="text-button" onClick={limpiarFiltros} type="button">Limpiar filtros</button>}
            </div>
            {cantidadesFiltradas.length === 0 ? <p className="empty-state">No hay movimientos para los filtros seleccionados en este periodo.</p> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Producto</th><th>Unidad base</th><th>Tipo</th><th>Movimientos</th><th>Cantidad base</th></tr></thead>
                  <tbody>{cantidadesFiltradas.map((fila) => (
                    <tr key={`${fila.producto_id}-${fila.unidad_id}-${fila.tipo}`}>
                      <td><strong>{fila.producto}</strong><small>{fila.coding}</small></td>
                      <td>{fila.unidad}</td>
                      <td><span className={`status-pill ${fila.tipo}`}>{fila.tipo}</span></td>
                      <td>{fila.movimientos}</td>
                      <td>{saldo(fila.cantidad_base)} {fila.unidad}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="management-card">
            <div className="card-title-row">
              <div><h2>Productos con existencia baja</h2><p>Saldo actual igual o menor que el mínimo configurado.</p></div>
            </div>
            {resumen.productosEnMinimo.length === 0 ? <p className="empty-state">No hay productos activos en el mínimo o por debajo de él.</p> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Producto</th><th>Categoría</th><th>Existencia</th><th>Mínimo</th></tr></thead>
                  <tbody>{resumen.productosEnMinimo.map((producto) => (
                    <tr key={producto.id}>
                      <td><strong>{producto.nombre}</strong><small>{producto.coding}</small></td>
                      <td>{producto.categoria}</td>
                      <td><span className="status-pill bajo">{saldo(producto.saldo_actual)} {producto.unidad}</span></td>
                      <td>{saldo(producto.stock_min)} {producto.unidad}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="management-card report-history">
        <div className="card-title-row">
          <div><h2>Historial detallado</h2><p>Movimientos del periodo seleccionado.</p></div>
        </div>
        <label className="form-field report-search"><span>Buscar folio, producto, usuario o referencia</span><input aria-label="Buscar en el historial detallado" name="busqueda" onChange={cambiarFiltro} value={filtros.busqueda} /></label>
        {cargandoHistorial ? <p className="empty-state" role="status">Cargando historial…</p> : movimientosFiltrados.length === 0 ? (
          <p className="empty-state">No hay movimientos que coincidan con el periodo y los filtros.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Fecha</th><th>Folio</th><th>Producto</th><th>Tipo</th><th>Cantidad base</th><th>Unidad</th><th>Usuario</th></tr></thead>
              <tbody>{movimientosFiltrados.map((movimiento) => (
                <tr key={movimiento.id}>
                  <td>{movimiento.fecha}</td>
                  <td>{movimiento.folio}</td>
                  <td><strong>{movimiento.producto}</strong><small>{movimiento.referencia || movimiento.motivo || '—'}</small></td>
                  <td><span className={`status-pill ${movimiento.tipo}`}>{movimiento.tipo}</span></td>
                  <td>{saldo(movimiento.cantidad_base)}</td>
                  <td>{movimiento.unidad}</td>
                  <td>{movimiento.usuario}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
