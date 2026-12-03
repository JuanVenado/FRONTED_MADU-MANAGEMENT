import { useCallback, useEffect, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import RegistroModal from './components/RegistroModal.jsx'
import { reportarError } from './inventario/errores.js'
import { estaActivo, filtrarProductosInventario, requiereConsultaProductos } from './inventario/filtros.js'

function saldo(valor) {
  return Number(valor ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function ProductManagement({ api, onUnauthorized, rol }) {
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [unidades, setUnidades] = useState([])
  const [presentaciones, setPresentaciones] = useState([])
  const [proveedores, setProveedores] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [filtros, setFiltros] = useState({
    busqueda: '',
    codigo: '',
    categoria_id: '',
    proveedor_id: '',
    presentacion_id: '',
    estado: '',
    stock: '',
  })
  const [productoEditando, setProductoEditando] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const esAdmin = rol === 'administrador'

  const cargar = useCallback(async (signal) => {
    try {
      const filtrosConsulta = {
        q: filtros.busqueda,
        codigo: filtros.codigo,
        categoria_id: filtros.categoria_id,
        proveedor_id: filtros.proveedor_id,
        presentacion_id: filtros.presentacion_id,
      }
      const [listaProductos, listaCategorias, listaUnidades, listaPresentaciones, listaProveedores] = await Promise.all([
        api.productos.buscar(filtrosConsulta, signal),
        api.categorias.listar(signal),
        api.unidades.listar(signal),
        api.presentaciones.listar(signal),
        api.proveedores.listar(signal),
      ])
      if (signal?.aborted) return
      setProductos(listaProductos)
      setCategorias(listaCategorias.filter((item) => item.activo))
      setUnidades(listaUnidades.filter((item) => item.activo))
      setPresentaciones(listaPresentaciones.filter((item) => item.activo))
      setProveedores(listaProveedores.filter((item) => item.activo))
    } catch (requestError) {
      if (!signal?.aborted && requestError?.name !== 'AbortError') {
        setProductos([])
        reportarError(requestError, onUnauthorized, setError)
      }
    } finally {
      if (!signal?.aborted) setCargando(false)
    }
  }, [api, filtros.busqueda, filtros.codigo, filtros.categoria_id, filtros.proveedor_id, filtros.presentacion_id, onUnauthorized])

  useEffect(() => {
    const controlador = new AbortController()
    void Promise.resolve().then(() => {
      if (!controlador.signal.aborted) return cargar(controlador.signal)
      return undefined
    })
    return () => {
      controlador.abort()
    }
  }, [cargar])

  function iniciarAlta() {
    setProductoEditando(null)
    setModalVisible(true)
    setError('')
  }

  function iniciarEdicion(producto) {
    setProductoEditando(producto)
    setModalVisible(true)
    setError('')
  }

  function cerrarModal() {
    setModalVisible(false)
    setProductoEditando(null)
  }

  async function desactivar(producto) {
    if (!window.confirm(`¿Desactivar ${producto.nombre}? Se conserva su historial de movimientos.`)) return

    setError('')
    try {
      await api.productos.desactivar(producto.id)
      setCargando(true)
      await cargar()
    } catch (requestError) {
      reportarError(requestError, onUnauthorized, setError)
    }
  }

  async function activar(producto) {
    if (!window.confirm(`¿Activar ${producto.nombre}?`)) return

    setError('')
    try {
      await api.productos.actualizar(producto.id, {
        nombre: producto.nombre,
        coding: producto.coding,
        descripcion: producto.descripcion ?? null,
        categoria: Number(producto.categoria_id),
        unidad: Number(producto.unidad_id),
        stock_min: Number(producto.stock_min ?? 0),
        activo: true,
      })
      setCargando(true)
      await cargar()
    } catch (requestError) {
      reportarError(requestError, onUnauthorized, setError)
    }
  }

  const productosFiltrados = filtrarProductosInventario(productos, filtros)

  function cambiarFiltro(event) {
    const { name, value } = event.target
    if (requiereConsultaProductos(name)) setCargando(true)
    setError('')
    setFiltros((actuales) => ({ ...actuales, [name]: value }))
  }

  function limpiarFiltros() {
    if (Object.entries(filtros).some(([nombre, valor]) => valor && requiereConsultaProductos(nombre))) {
      setCargando(true)
    }
    setError('')
    setFiltros({ busqueda: '', codigo: '', categoria_id: '', proveedor_id: '', presentacion_id: '', estado: '', stock: '' })
  }

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <span className="management-eyebrow">CATÁLOGO</span>
          <h1>Productos</h1>
          <p>Existencias actuales y mínimos configurados desde la API.</p>
        </div>
        {esAdmin && <button className="primary-button compact" onClick={iniciarAlta} type="button"><Plus size={16} />Nuevo producto</button>}
      </header>

      {error && <p className="feedback-message error" role="alert">{error}</p>}

      <RegistroModal
        abierto={modalVisible}
        api={api}
        categoriasIniciales={categorias}
        onClose={cerrarModal}
        onGuardado={() => { setCargando(true); return cargar() }}
        onUnauthorized={onUnauthorized}
        presentacionesIniciales={presentaciones}
        proveedoresIniciales={proveedores}
        registro={productoEditando}
        tipo="productos"
        unidadesIniciales={unidades}
      />

      <section className="management-card">
        <div className="table-toolbar">
          <label className="search-control"><Search size={16} /><input aria-label="Buscar por nombre o descripción" name="busqueda" onChange={cambiarFiltro} placeholder="Nombre o descripción" value={filtros.busqueda} /></label>
          <label className="filter-control"><span>Código</span><input aria-label="Filtrar por código" name="codigo" onChange={cambiarFiltro} value={filtros.codigo} /></label>
          <label className="filter-control"><span>Categoría</span><select name="categoria_id" onChange={cambiarFiltro} value={filtros.categoria_id}><option value="">Todas</option>{categorias.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>
          <label className="filter-control"><span>Proveedor</span><select name="proveedor_id" onChange={cambiarFiltro} value={filtros.proveedor_id}><option value="">Todos</option>{proveedores.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>
          <label className="filter-control"><span>Presentación</span><select name="presentacion_id" onChange={cambiarFiltro} value={filtros.presentacion_id}><option value="">Todas</option>{presentaciones.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>
          <label className="filter-control"><span>Estado</span><select name="estado" onChange={cambiarFiltro} value={filtros.estado}><option value="">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label>
          <label className="filter-control"><span>Existencia</span><select name="stock" onChange={cambiarFiltro} value={filtros.stock}><option value="">Todas</option><option value="bajo">En mínimo o bajo</option><option value="normal">Sobre mínimo</option></select></label>
          {Object.values(filtros).some(Boolean) && <button className="text-button" onClick={limpiarFiltros} type="button">Limpiar filtros</button>}
          <span className="result-count">{productosFiltrados.length} productos</span>
        </div>
        {cargando ? <p className="empty-state" role="status">Cargando productos…</p> : productosFiltrados.length === 0 ? (
          <p className="empty-state">{productos.length === 0 && !Object.values(filtros).some(Boolean) ? 'No hay productos registrados.' : 'No hay productos que coincidan con la búsqueda y el filtro.'}</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Producto</th><th>Categoría</th><th>Existencia</th><th>Mínimo</th><th>Estado</th>{esAdmin && <th>Acciones</th>}</tr></thead>
              <tbody>
                {productosFiltrados.map((producto) => {
                const activo = estaActivo(producto)
                const bajoMinimo = activo && Number(producto.saldo_actual) <= Number(producto.stock_min ?? 0)
                  return (
                    <tr key={producto.id}>
                      <td><strong>{producto.nombre}</strong><small>{producto.coding}</small></td>
                      <td>{producto.categoria}</td>
                      <td>{saldo(producto.saldo_actual)} {producto.unidad}</td>
                      <td>{saldo(producto.stock_min)} {producto.unidad}</td>
                      <td><span className={`status-pill ${!activo ? 'inactivo' : bajoMinimo ? 'bajo' : 'activo'}`}>{!activo ? 'Inactivo' : bajoMinimo ? 'Bajo mínimo' : 'Normal'}</span></td>
                      {esAdmin && (
                        <td className="row-actions">
                          <button className="text-button" onClick={() => iniciarEdicion(producto)} type="button">Editar</button>
                          <button className="text-button" disabled={activo} onClick={() => activar(producto)} type="button">Activar</button>
                          <button className="text-button danger" disabled={!activo} onClick={() => desactivar(producto)} type="button">Desactivar</button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
