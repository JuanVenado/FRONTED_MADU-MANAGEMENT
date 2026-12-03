import { useEffect, useState } from 'react'
import { Layers, Package, Ruler, Tags, Truck, X } from 'lucide-react'
import { mensajeCampo, reportarError } from '../inventario/errores.js'
import { calcularCambiosProveedores } from '../inventario/proveedores.js'
import './RegistroModal.css'

const CONFIGURACIONES = {
  productos: {
    titulo: 'producto',
    seccion: 'DATOS GENERALES DEL PRODUCTO',
    subtitulo: 'Los cambios se guardan en Laravel.',
    icono: Package,
    campos: [
      { id: 'nombre', label: 'Nombre', required: true, maxLength: 255, placeholder: 'ej. Aceite Vegetal Puro 1L' },
      { id: 'coding', label: 'Código / SKU', required: true, maxLength: 255, placeholder: 'ej. MADU-ACE-001' },
      { id: 'categoria', label: 'Categoría', type: 'select', required: true, fuente: 'categorias' },
      { id: 'unidad', label: 'Unidad base', type: 'select', required: true, fuente: 'unidades' },
      { id: 'stock_min', label: 'Stock mínimo', type: 'number', min: 0, step: 1, required: true, defaultValue: '0' },
      { id: 'descripcion', label: 'Descripción', maxLength: 255, placeholder: 'Detalles o especificaciones' },
    ],
  },
  categorias: {
    titulo: 'Categorías',
    seccion: 'INFORMACIÓN DE LA CATEGORÍA',
    subtitulo: 'Agrupa productos para facilitar su control.',
    icono: Tags,
    campos: [
      { id: 'nombre', label: 'Nombre', required: true, maxLength: 255, placeholder: 'ej. Abarrotes y Despensa' },
      { id: 'descripcion', label: 'Descripción', maxLength: 255, placeholder: 'ej. Productos de alta rotación' },
    ],
  },
  unidades: {
    titulo: 'Unidades',
    seccion: 'INFORMACIÓN DE LA UNIDAD',
    subtitulo: 'Define la unidad base de medida.',
    icono: Ruler,
    campos: [
      { id: 'nombre', label: 'Nombre', required: true, maxLength: 255, placeholder: 'ej. Kilogramo' },
      { id: 'abreviatura', label: 'Abreviatura', required: true, maxLength: 255, placeholder: 'ej. kg' },
    ],
  },
  proveedores: {
    titulo: 'Proveedores',
    seccion: 'DATOS FISCALES Y DE CONTACTO',
    subtitulo: 'Registra los datos fiscales y de contacto.',
    icono: Truck,
    campos: [
      { id: 'nombre', label: 'Nombre', required: true, maxLength: 255, placeholder: 'ej. Aceites de México S.A. de C.V.' },
      { id: 'rfc', label: 'RFC', required: true, maxLength: 255, placeholder: 'ej. AME980312XX1' },
      { id: 'telefono', label: 'Teléfono', maxLength: 255, placeholder: '+52 871 000 0000' },
      { id: 'mail', label: 'Correo', type: 'email', maxLength: 255, placeholder: 'contacto@proveedor.com' },
      { id: 'direccion', label: 'Dirección', maxLength: 255, placeholder: 'Calzada, colonia y ciudad', fullWidth: true },
    ],
  },
  presentaciones: {
    titulo: 'Presentaciones',
    seccion: 'INFORMACIÓN DE LA PRESENTACIÓN',
    subtitulo: 'Ej. Caja, Paquete, Tarima o Pieza.',
    icono: Layers,
    campos: [
      { id: 'nombre', label: 'Nombre', required: true, maxLength: 255, placeholder: 'ej. Caja Máster' },
      { id: 'descripcion', label: 'Descripción', maxLength: 255, placeholder: 'ej. Empaque con 12 piezas' },
    ],
  },
}

function filtrarActivos(lista) {
  return Array.isArray(lista) ? lista.filter((item) => item.activo) : []
}

function crearEstadoInicial(tipo, registro, catalogos) {
  const config = CONFIGURACIONES[tipo]
  return Object.fromEntries(
    config.campos.map(({ id, defaultValue, fuente }) => {
      if (registro) {
        const valor = id === 'categoria'
          ? registro.categoria_id ?? registro.categoria
          : id === 'unidad'
            ? registro.unidad_id ?? registro.unidad
            : registro[id]
        return [id, String(valor ?? defaultValue ?? '')]
      }
      if (fuente) return [id, String(catalogos[fuente]?.[0]?.id ?? '')]
      return [id, defaultValue ?? '']
    }),
  )
}

function construirPayload(tipo, formulario, registro) {
  if (tipo === 'productos') {
    return {
      nombre: formulario.nombre.trim(),
      coding: formulario.coding.trim(),
      descripcion: formulario.descripcion.trim() || null,
      categoria: Number(formulario.categoria),
      unidad: Number(formulario.unidad),
      stock_min: Number(formulario.stock_min),
      activo: registro?.activo ?? true,
    }
  }

  const datos = Object.fromEntries(
    Object.entries(formulario).map(([clave, valor]) => [
      clave,
      typeof valor === 'string' ? valor.trim() : valor,
    ]),
  )

  if (tipo === 'proveedores' && datos.rfc) {
    datos.rfc = datos.rfc.toLocaleUpperCase()
  }

  return datos
}

function RegistroModalContenido({
  tipo,
  registro,
  api,
  onUnauthorized,
  onClose,
  onGuardado,
  categoriasIniciales,
  unidadesIniciales,
  presentacionesIniciales,
  proveedoresIniciales,
}) {
  const config = CONFIGURACIONES[tipo]
  const IconoModal = config.icono
  const registroId = registro?.id ?? null
  const tieneRegistro = registroId !== null
  const necesitaCatalogosProducto =
    tipo === 'productos' &&
    (!categoriasIniciales || !unidadesIniciales || !proveedoresIniciales || (tieneRegistro && !presentacionesIniciales))
  const necesitaProveedoresAsociados = tipo === 'productos' && tieneRegistro

  const [catalogos, setCatalogos] = useState(() => ({
    categorias: filtrarActivos(categoriasIniciales),
    unidades: filtrarActivos(unidadesIniciales),
    presentaciones: filtrarActivos(presentacionesIniciales),
    proveedores: filtrarActivos(proveedoresIniciales),
  }))
  const [formulario, setFormulario] = useState(() =>
    crearEstadoInicial(tipo, registro, {
      categorias: filtrarActivos(categoriasIniciales),
      unidades: filtrarActivos(unidadesIniciales),
    }),
  )
  const [detalleProducto, setDetalleProducto] = useState(registro)
  const [proveedoresAsociados, setProveedoresAsociados] = useState(registro?.proveedores ?? [])
  const [proveedorId, setProveedorId] = useState('')
  const [productoPersistido, setProductoPersistido] = useState(null)
  const [presentacionId, setPresentacionId] = useState('')
  const [factor, setFactor] = useState('1')
  const [asociacionesCargadas, setAsociacionesCargadas] = useState(!necesitaProveedoresAsociados)
  const [cargandoAsociaciones, setCargandoAsociaciones] = useState(necesitaProveedoresAsociados)
  const [errorAsociaciones, setErrorAsociaciones] = useState('')
  const [intentoAsociaciones, setIntentoAsociaciones] = useState(0)
  const [cargandoOpciones, setCargandoOpciones] = useState(necesitaCatalogosProducto)
  const [guardando, setGuardando] = useState(false)
  const [guardandoPresentacion, setGuardandoPresentacion] = useState(false)
  const [error, setError] = useState('')
  const [errorApi, setErrorApi] = useState(null)
  const [avisoParcial, setAvisoParcial] = useState('')

  useEffect(() => {
    if (!necesitaCatalogosProducto) return

    const controlador = new AbortController()
    let activo = true

    Promise.all([
      categoriasIniciales ? Promise.resolve(categoriasIniciales) : api.categorias.listar(controlador.signal),
      unidadesIniciales ? Promise.resolve(unidadesIniciales) : api.unidades.listar(controlador.signal),
      presentacionesIniciales || !tieneRegistro
        ? Promise.resolve(presentacionesIniciales ?? [])
        : api.presentaciones.listar(controlador.signal),
      proveedoresIniciales ? Promise.resolve(proveedoresIniciales) : api.proveedores.listar(controlador.signal),
    ])
      .then(([cats, unis, pres, provs]) => {
        if (!activo) return
        const listas = {
          categorias: filtrarActivos(cats),
          unidades: filtrarActivos(unis),
          presentaciones: filtrarActivos(pres),
          proveedores: filtrarActivos(provs),
        }
        setCatalogos(listas)
        if (!tieneRegistro) {
          setFormulario((actual) => ({
            ...actual,
            categoria: actual.categoria || String(listas.categorias[0]?.id ?? ''),
            unidad: actual.unidad || String(listas.unidades[0]?.id ?? ''),
          }))
        }
      })
      .catch((requestError) => {
        if (activo && requestError?.name !== 'AbortError') {
          reportarError(requestError, onUnauthorized, setError)
        }
      })
      .finally(() => {
        if (activo) setCargandoOpciones(false)
      })

    return () => {
      activo = false
      controlador.abort()
    }
  }, [
    necesitaCatalogosProducto,
    api,
    onUnauthorized,
    tieneRegistro,
    categoriasIniciales,
    unidadesIniciales,
    presentacionesIniciales,
    proveedoresIniciales,
  ])

  useEffect(() => {
    if (!necesitaProveedoresAsociados) return

    const controlador = new AbortController()
    let activo = true

    api.productos.proveedores(registroId, controlador.signal)
      .then((asociados) => {
        if (!activo) return
        if (!Array.isArray(asociados)) throw new TypeError('La API devolvió las asociaciones con un formato inválido.')
        setProveedoresAsociados(asociados)
        setAsociacionesCargadas(true)
        setErrorAsociaciones('')
      })
      .catch((requestError) => {
        if (activo && requestError?.name !== 'AbortError') {
          setAsociacionesCargadas(false)
          setErrorAsociaciones('No se pudieron cargar las asociaciones existentes. Vuelve a intentarlo antes de guardar.')
          reportarError(requestError, onUnauthorized, setError)
        }
      })
      .finally(() => {
        if (activo) setCargandoAsociaciones(false)
      })

    return () => {
      activo = false
      controlador.abort()
    }
  }, [api, intentoAsociaciones, necesitaProveedoresAsociados, onUnauthorized, registroId])

  useEffect(() => {
    const manejarTecla = (event) => {
      if (event.key === 'Escape' && !guardando && !guardandoPresentacion) {
        onClose()
      }
    }
    window.addEventListener('keydown', manejarTecla)
    return () => window.removeEventListener('keydown', manejarTecla)
  }, [guardando, guardandoPresentacion, onClose])

  const sinDependenciasProducto =
    tipo === 'productos' &&
    !cargandoOpciones &&
    (catalogos.categorias.length === 0 || catalogos.unidades.length === 0)

  const tituloModal = registro
    ? `Editar ${registro.nombre}`
    : productoPersistido
      ? `Editar ${productoPersistido.nombre}`
    : tipo === 'productos'
      ? 'Registrar Nuevo Producto'
      : `Nuevo registro · ${config.titulo}`

  const textoBotonGuardar = guardando
    ? 'Guardando…'
    : tipo === 'productos'
      ? 'Guardar producto'
      : 'Guardar'

  function actualizarCampo(id, valor) {
    setFormulario((actual) => ({ ...actual, [id]: valor }))
  }

  async function manejarSubmit(event) {
    event.preventDefault()
    if (necesitaProveedoresAsociados && !asociacionesCargadas) {
      setErrorAsociaciones('Carga las asociaciones existentes antes de guardar el producto.')
      return
    }
    setError('')
    setErrorApi(null)
    setAvisoParcial('')
    setGuardando(true)

    const datos = construirPayload(tipo, formulario, registro)
    let registroGuardado = false
    let asociacionesSincronizadas = tipo !== 'productos'
    let resultadoGuardado = null

    try {
      const registroExistente = registro ?? productoPersistido
      const resultado = registroExistente
        ? await api[tipo].actualizar(registroExistente.id, datos)
        : await api[tipo].crear(datos)
      registroGuardado = true
      resultadoGuardado = resultado

      if (tipo === 'productos') {
        setProductoPersistido(resultado)
        const proveedoresActuales = await api.productos.proveedores(resultado.id)
        if (!Array.isArray(proveedoresActuales)) {
          throw new TypeError('La API devolvió las asociaciones con un formato inválido.')
        }
        const cambios = calcularCambiosProveedores(proveedoresActuales, proveedoresAsociados)

        for (const proveedor of cambios.retirar) {
          await api.productos.retirarProveedor(resultado.id, proveedor.id)
        }
        for (const proveedor of cambios.asociar) {
          await api.productos.asociarProveedor(resultado.id, proveedor.id)
        }
        asociacionesSincronizadas = true
      }

      await onGuardado?.(resultado, tipo)
      onClose()
    } catch (requestError) {
      if (registroGuardado) {
        setAvisoParcial(asociacionesSincronizadas
          ? 'El registro se guardó, pero no se pudo actualizar la vista. Cierra y vuelve a cargar para confirmar los datos.'
          : 'El producto se guardó, pero no se completaron todas las asociaciones. Vuelve a guardar para reintentar la sincronización.')
        await onGuardado?.(resultadoGuardado, tipo)
      }
      setErrorApi(requestError)
      reportarError(requestError, onUnauthorized, setError)
    } finally {
      setGuardando(false)
    }
  }

  async function manejarGuardarPresentacion(event) {
    event.preventDefault()
    if (!detalleProducto || !presentacionId) return

    setError('')
    setGuardandoPresentacion(true)
    try {
      await api.productos.guardarPresentacion(detalleProducto.id, presentacionId, factor)
      const detalle = await api.productos.obtener(detalleProducto.id)
      setDetalleProducto(detalle)
      setPresentacionId('')
      setFactor('1')
      await onGuardado?.(detalle, tipo)
    } catch (requestError) {
      reportarError(requestError, onUnauthorized, setError)
    } finally {
      setGuardandoPresentacion(false)
    }
  }

  function agregarProveedor() {
    const proveedor = catalogos.proveedores.find((item) => String(item.id) === proveedorId)
    if (!proveedor || proveedoresAsociados.some((item) => String(item.id) === String(proveedor.id))) return
    setProveedoresAsociados((actuales) => [...actuales, proveedor])
    setProveedorId('')
  }

  function reintentarCargaAsociaciones() {
    setError('')
    setErrorAsociaciones('')
    setCargandoAsociaciones(true)
    setIntentoAsociaciones((actual) => actual + 1)
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !guardando && !guardandoPresentacion) {
          onClose()
        }
      }}
    >
      <div
        aria-labelledby="registro-modal-titulo"
        aria-modal="true"
        className="modal-dialog"
        role="dialog"
      >
        <div className="modal-header">
          <div className="modal-header-title">
            <span className="modal-header-icon" aria-hidden="true">
              <IconoModal size={17} />
            </span>
            <div>
              <h2 id="registro-modal-titulo">{tituloModal}</h2>
              <p>{config.subtitulo}</p>
            </div>
          </div>
          <button
            aria-label="Cerrar formulario"
            className="icon-action modal-close-button"
            disabled={guardando || guardandoPresentacion}
            onClick={onClose}
            type="button"
          >
            <X size={17} />
          </button>
        </div>

        <form className="modal-form" onSubmit={manejarSubmit}>
          <div className="modal-body">
            {error && (
              <p className="feedback-message error modal-feedback" role="alert">
                {error}
              </p>
            )}
            {avisoParcial && (
              <p className="feedback-message error modal-feedback" role="status">
                {avisoParcial}
              </p>
            )}

            <h3 className="modal-section-heading">{config.seccion}</h3>

            <div className="form-grid modal-form-grid">
              {config.campos.map((campo) => (
                <label
                  className={`form-field${campo.fullWidth ? ' modal-field-full' : ''}`}
                  key={campo.id}
                >
                  <span>
                    {campo.label}
                    {campo.required && <em className="modal-required"> *</em>}
                  </span>

                  {campo.type === 'select' ? (
                    <select
                      disabled={cargandoOpciones || guardando}
                      name={campo.id}
                      onChange={(event) => actualizarCampo(campo.id, event.target.value)}
                      required={campo.required}
                      value={formulario[campo.id] ?? ''}
                    >
                      <option value="">Selecciona…</option>
                      {(catalogos[campo.fuente] ?? []).map((opcion) => (
                        <option key={opcion.id} value={opcion.id}>
                          {campo.fuente === 'unidades'
                            ? `${opcion.nombre} (${opcion.abreviatura})`
                            : opcion.nombre}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      autoComplete="off"
                      disabled={guardando}
                      maxLength={campo.maxLength}
                      min={campo.min}
                      name={campo.id}
                      onChange={(event) => actualizarCampo(campo.id, event.target.value)}
                      placeholder={campo.placeholder}
                      required={campo.required}
                      step={campo.step}
                      type={campo.type ?? 'text'}
                      value={formulario[campo.id] ?? ''}
                    />
                  )}

                  {mensajeCampo(errorApi, campo.id) && (
                    <small className="field-error">{mensajeCampo(errorApi, campo.id)}</small>
                  )}
                </label>
              ))}
            </div>

            {sinDependenciasProducto && (
              <p className="feedback-message error">
                Crea al menos una categoría y una unidad activa antes de registrar productos.
              </p>
            )}
          </div>

          <div className="modal-footer">
            <button
              className="secondary-button"
              disabled={guardando || guardandoPresentacion}
              onClick={onClose}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={guardando || cargandoOpciones || cargandoAsociaciones || !asociacionesCargadas || sinDependenciasProducto}
              type="submit"
            >
              {textoBotonGuardar}
            </button>
          </div>
        </form>

        {tipo === 'productos' && (
          <div className="association-section">
            <h3 className="modal-section-heading">PROVEEDORES ASOCIADOS</h3>
            {cargandoAsociaciones && !asociacionesCargadas ? (
              <p className="empty-state" role="status">Consultando asociaciones existentes…</p>
            ) : !asociacionesCargadas ? (
              <div>
                <p className="feedback-message error" role="alert">{errorAsociaciones}</p>
                <button className="secondary-button" onClick={reintentarCargaAsociaciones} type="button">Reintentar consulta</button>
              </div>
            ) : proveedoresAsociados.length > 0 ? (
              <ul className="association-list">
                {proveedoresAsociados.map((proveedor) => (
                  <li key={proveedor.id}>
                    <span>{proveedor.nombre}{proveedor.activo ? '' : ' (inactivo)'}</span>
                    <button
                      aria-label={`Quitar proveedor ${proveedor.nombre}`}
                      className="text-button danger"
                      disabled={guardando || cargandoAsociaciones || !asociacionesCargadas}
                      onClick={() => setProveedoresAsociados((actuales) =>
                        actuales.filter((item) => String(item.id) !== String(proveedor.id)))}
                      type="button"
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="empty-state">No hay proveedores asociados.</p>}
            <div className="association-form">
              <label className="form-field">
                <span>Agregar proveedor</span>
                <select
                  disabled={guardando || cargandoAsociaciones || !asociacionesCargadas || catalogos.proveedores.length === 0}
                  onChange={(event) => setProveedorId(event.target.value)}
                  value={proveedorId}
                >
                  <option value="">Selecciona…</option>
                  {catalogos.proveedores
                    .filter((item) => !proveedoresAsociados.some((asociado) => String(asociado.id) === String(item.id)))
                    .map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                </select>
              </label>
              <button
                className="secondary-button"
                disabled={guardando || cargandoAsociaciones || !asociacionesCargadas || !proveedorId}
                onClick={agregarProveedor}
                type="button"
              >
                Agregar
              </button>
            </div>
            {mensajeCampo(errorApi, 'proveedor') && (
              <small className="field-error" role="alert">{mensajeCampo(errorApi, 'proveedor')}</small>
            )}
            {catalogos.proveedores.length === 0 && (
              <p className="empty-state">No hay proveedores activos disponibles.</p>
            )}
            {!registro && !productoPersistido && (
              <small>Las asociaciones se guardan al guardar el producto.</small>
            )}
          </div>
        )}

        {tipo === 'productos' && detalleProducto && (
          <div className="modal-body modal-association-wrap">
            <div className="association-section">
              <h3 className="modal-section-heading">PRESENTACIONES Y FACTORES</h3>
              {detalleProducto.presentaciones?.length > 0 && (
                <ul className="association-list">
                  {detalleProducto.presentaciones.map((item) => (
                    <li key={item.id}>
                      <span>{item.nombre}{item.activo ? '' : ' (inactiva)'}</span>
                      <strong>1 = {item.factor_conversion} {detalleProducto.unidad}</strong>
                    </li>
                  ))}
                </ul>
              )}
              {catalogos.presentaciones.length > 0 ? (
                <form className="association-form" onSubmit={manejarGuardarPresentacion}>
                  <label className="form-field">
                    <span>Presentación</span>
                    <select
                      disabled={guardandoPresentacion}
                      onChange={(event) => setPresentacionId(event.target.value)}
                      required
                      value={presentacionId}
                    >
                      <option value="">Selecciona…</option>
                      {catalogos.presentaciones.map((item) => (
                        <option key={item.id} value={item.id}>{item.nombre}</option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Factor de conversión</span>
                    <input
                      disabled={guardandoPresentacion}
                      max="9999.9999"
                      min="0.0001"
                      onChange={(event) => setFactor(event.target.value)}
                      required
                      step="0.0001"
                      type="number"
                      value={factor}
                    />
                  </label>
                  <button className="secondary-button" disabled={guardandoPresentacion} type="submit">
                    {guardandoPresentacion ? 'Guardando…' : 'Guardar presentación'}
                  </button>
                </form>
              ) : (
                <p className="empty-state">No hay presentaciones activas en el catálogo.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Modal reutilizable para crear o editar productos, categorías, unidades, proveedores y presentaciones. */
export default function RegistroModal({
  abierto,
  tipo = 'productos',
  registro = null,
  ...props
}) {
  if (!abierto || !CONFIGURACIONES[tipo]) return null

  return (
    <RegistroModalContenido
      key={`${tipo}-${registro?.id ?? 'nuevo'}`}
      registro={registro}
      tipo={tipo}
      {...props}
    />
  )
}
