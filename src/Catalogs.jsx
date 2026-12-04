import { Fragment, useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import RegistroModal from './components/RegistroModal.jsx'
import { reportarError } from './inventario/errores.js'

const catalogos = {
  categorias: { titulo: 'Categorías' },
  unidades: { titulo: 'Unidades' },
  proveedores: { titulo: 'Proveedores' },
  presentaciones: { titulo: 'Presentaciones' },
}

export default function CatalogManagement({ api, onUnauthorized, rol, tipoInicial = 'categorias' }) {
  const [tipo, setTipo] = useState(tipoInicial)
  const [registros, setRegistros] = useState([])
  const [cargando, setCargando] = useState(true)
  const [recarga, setRecarga] = useState(0)
  const [cambiandoEstado, setCambiandoEstado] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editando, setEditando] = useState(null)
  const [error, setError] = useState('')
  const [proveedorAbierto, setProveedorAbierto] = useState(null)
  const [productosProveedor, setProductosProveedor] = useState([])
  const [cargandoProductosProveedor, setCargandoProductosProveedor] = useState(false)
  const [errorProductosProveedor, setErrorProductosProveedor] = useState('')
  const solicitudProductosRef = useRef(0)
  const controladorProductosRef = useRef(null)
  const cacheProductosProveedorRef = useRef(new Map())
  const esAdmin = rol === 'administrador'

  useEffect(() => {
    const controlador = new AbortController()
    let activo = true
    async function cargar() {
      try {
        const resultado = await api[tipo].listar(controlador.signal)
        if (activo) setRegistros(resultado)
      } catch (requestError) {
        if (activo && requestError?.name !== 'AbortError') reportarError(requestError, onUnauthorized, setError)
      } finally {
        if (activo) setCargando(false)
      }
    }

    void cargar()
    return () => {
      activo = false
      controlador.abort()
    }
  }, [api, onUnauthorized, tipo, recarga])

  useEffect(() => () => controladorProductosRef.current?.abort(), [])

  function recargar() {
    setCargando(true)
    setRecarga((actual) => actual + 1)
  }

  function nuevoRegistro() {
    setEditando(null)
    setError('')
    setModalVisible(true)
  }

  function editarRegistro(registro) {
    setEditando(registro)
    setError('')
    setModalVisible(true)
  }

  function cerrarModal() {
    setModalVisible(false)
    setEditando(null)
  }

  async function verProductos(registro) {
    if (String(proveedorAbierto) === String(registro.id)) {
      controladorProductosRef.current?.abort()
      controladorProductosRef.current = null
      solicitudProductosRef.current += 1
      setProveedorAbierto(null)
      setProductosProveedor([])
      setErrorProductosProveedor('')
      setCargandoProductosProveedor(false)
      return
    }

    controladorProductosRef.current?.abort()
    const controlador = new AbortController()
    const solicitud = solicitudProductosRef.current + 1
    solicitudProductosRef.current = solicitud
    controladorProductosRef.current = controlador
    const cache = cacheProductosProveedorRef.current
    const claveProveedor = String(registro.id)
    setProveedorAbierto(registro.id)
    setProductosProveedor(cache.get(claveProveedor) ?? [])
    setErrorProductosProveedor('')
    setCargandoProductosProveedor(true)
    try {
      const resultado = await api.proveedores.productos(registro.id, controlador.signal)
      if (controlador.signal.aborted || solicitudProductosRef.current !== solicitud) return
      if (!Array.isArray(resultado)) throw new TypeError('La API devolvió productos asociados con un formato inválido.')
      cache.set(claveProveedor, resultado)
      setProductosProveedor(resultado)
    } catch (requestError) {
      if (!controlador.signal.aborted && solicitudProductosRef.current === solicitud) {
        reportarError(requestError, onUnauthorized, setErrorProductosProveedor)
      }
    } finally {
      if (!controlador.signal.aborted && solicitudProductosRef.current === solicitud) {
        setCargandoProductosProveedor(false)
        controladorProductosRef.current = null
      }
    }
  }

  async function cambiarEstado(registro) {
    const accion = registro.activo ? 'desactivar' : 'reactivar'
    const etiqueta = registro.activo ? 'Desactivar' : 'Reactivar'
    if (!window.confirm(`¿${etiqueta} ${registro.nombre}?`)) return

    setCambiandoEstado(true)
    setError('')
    try {
      await api[tipo][accion](registro.id)
      setRegistros((actuales) => actuales.map((actual) =>
        actual.id === registro.id ? { ...actual, activo: !registro.activo } : actual,
      ))
    } catch (requestError) {
      reportarError(requestError, onUnauthorized, setError)
    } finally {
      setCambiandoEstado(false)
    }
  }

  const descripcionRegistro = (registro) => {
    if (tipo === 'unidades') return registro.abreviatura
    if (tipo === 'proveedores') return [registro.rfc, registro.mail, registro.telefono].filter(Boolean).join(' · ')
    return registro.descripcion || '—'
  }

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <span className="management-eyebrow">DATOS MAESTROS</span>
          <h1>{catalogos[tipo].titulo}</h1>
          <p>Consulta y administra los valores usados por productos y movimientos.</p>
        </div>
        {esAdmin && <button className="primary-button compact" disabled={cambiandoEstado} onClick={nuevoRegistro} type="button"><Plus size={16} />Nuevo registro</button>}
      </header>

      {error && <p className="feedback-message error" role="alert">{error}</p>}

      <RegistroModal
        abierto={modalVisible}
        api={api}
        onClose={cerrarModal}
        onGuardado={recargar}
        onUnauthorized={onUnauthorized}
        registro={editando}
        tipo={tipo}
      />

      <section className="management-card">
        <div className="catalog-tabs" role="tablist" aria-label="Tipo de catálogo">
          {Object.entries(catalogos).map(([id, definition]) => (
            <button
              aria-selected={tipo === id}
              className={`catalog-tab${tipo === id ? ' selected' : ''}`}
              disabled={cambiandoEstado}
              key={id}
              onClick={() => {
                if (tipo === id) return
                controladorProductosRef.current?.abort()
                controladorProductosRef.current = null
                solicitudProductosRef.current += 1
                setProveedorAbierto(null)
                setProductosProveedor([])
                setCargandoProductosProveedor(false)
                setErrorProductosProveedor('')
                setRegistros([])
                setCargando(true)
                setTipo(id)
                cerrarModal()
                setError('')
              }}
              role="tab"
              type="button"
            >
              {definition.titulo}
            </button>
          ))}
        </div>

        {cargando ? <p className="empty-state" role="status">Cargando {catalogos[tipo].titulo.toLocaleLowerCase()}…</p> : registros.length === 0 ? (
          !error && <p className="empty-state">No hay registros en este catálogo.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Nombre</th><th>Información</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {registros.map((registro) => (
                  <Fragment key={registro.id}>
                    <tr>
                      <td><strong>{registro.nombre}</strong></td>
                      <td>{descripcionRegistro(registro)}</td>
                      <td><span className={`status-pill ${registro.activo ? 'activo' : 'inactivo'}`}>{registro.activo ? 'Activo' : 'Inactivo'}</span></td>
                      <td className="row-actions">
                        {tipo === 'proveedores' && <button className="text-button" onClick={() => verProductos(registro)} type="button">{String(proveedorAbierto) === String(registro.id) ? 'Ocultar productos' : 'Ver productos'}</button>}
                        {esAdmin && (
                          <>
                            <button className="text-button" disabled={cambiandoEstado} onClick={() => editarRegistro(registro)} type="button">Editar</button>
                            <button
                              className={registro.activo ? 'text-button danger' : 'text-button'}
                              disabled={cambiandoEstado}
                              onClick={() => cambiarEstado(registro)}
                              type="button"
                            >
                              {registro.activo ? 'Desactivar' : 'Reactivar'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                    {tipo === 'proveedores' && String(proveedorAbierto) === String(registro.id) && (
                      <tr className="supplier-products-row">
                        <td colSpan={4}>
                          <strong>Productos asociados a {registro.nombre}</strong>
                          {errorProductosProveedor && <p className="feedback-message error" role="alert">{errorProductosProveedor}</p>}
                          {cargandoProductosProveedor && productosProveedor.length === 0 ? <p className="empty-state" role="status">Cargando productos…</p> : productosProveedor.length === 0 ? (
                            errorProductosProveedor ? null : (
                            <p className="empty-state">Este proveedor no tiene productos asociados.</p>
                            )
                          ) : (
                            <ul className="supplier-products-list">
                              {productosProveedor.map((producto) => (
                                <li key={producto.id}>
                                  <span>{producto.nombre} <small>{producto.coding}</small></span>
                                  <span className={`status-pill ${producto.activo ? 'activo' : 'inactivo'}`}>{producto.activo ? 'Activo' : 'Inactivo'}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
