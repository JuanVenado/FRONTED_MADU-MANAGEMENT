import { useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { reportarError } from '../inventario/errores.js'
import { filtrarAuditorias } from '../inventario/filtros.js'
import ViewShell from './ViewShell.jsx'

function mostrarFecha(valor) {
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(fecha)
}

export default function AuditView({ api, onUnauthorized, onNavigate, ...shellProps }) {
  const [auditorias, setAuditorias] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [meta, setMeta] = useState(null)
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(15)
  const [filtros, setFiltros] = useState({ usuario: '', operacion: '', desde: '', hasta: '' })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    const controlador = new AbortController()
    async function cargar() {
      try {
        const [resultado, listaUsuarios] = await Promise.all([
          api.auditorias.listar({ page: pagina, per_page: porPagina }, controlador.signal),
          api.usuarios.listar(controlador.signal),
        ])
        if (!Array.isArray(resultado.data) || !Number.isInteger(resultado.meta?.current_page)
          || !Number.isInteger(resultado.meta?.last_page) || !Number.isInteger(resultado.meta?.total)
          || !Array.isArray(listaUsuarios)) {
          throw new Error('La API devolvió un formato de paginación de auditorías inválido.')
        }
        if (!controlador.signal.aborted) {
          setAuditorias(resultado.data)
          setUsuarios(listaUsuarios)
          setMeta(resultado.meta)
        }
      } catch (requestError) {
        if (requestError?.name !== 'AbortError') {
          setAuditorias([])
          setUsuarios([])
          setMeta(null)
          reportarError(requestError, onUnauthorized, setError)
        }
      } finally {
        if (!controlador.signal.aborted) setCargando(false)
      }
    }

    void cargar()
    return () => controlador.abort()
  }, [api, onUnauthorized, pagina, porPagina, intento])

  const nombresPorUsuario = useMemo(() => new Map(usuarios.map((usuario) => [String(usuario.id), usuario.nombre])), [usuarios])
  const auditoriasFiltradas = filtrarAuditorias(auditorias.map((auditoria) => ({
    ...auditoria,
    usuario_nombre: nombresPorUsuario.get(String(auditoria.usuario)),
  })), filtros)

  function cambiarFiltro(event) {
    const { name, value } = event.target
    setFiltros((actuales) => ({ ...actuales, [name]: value }))
    setError('')
    if (pagina !== 1) {
      setCargando(true)
      setPagina(1)
    }
  }

  function cambiarPorPagina(event) {
    setPorPagina(Number(event.target.value))
    setPagina(1)
    setError('')
    setCargando(true)
  }

  function limpiarFiltros() {
    setFiltros({ usuario: '', operacion: '', desde: '', hasta: '' })
  }

  return (
    <ViewShell activeItem="Reportes y Auditoría" title="Auditoría" {...shellProps}>
      <section className="management-page">
        <header className="management-heading">
          <div>
            <span className="management-eyebrow">ADMINISTRACIÓN</span>
            <h1>Auditoría</h1>
            <p>Consulta quién realizó cada operación y qué registro fue afectado.</p>
          </div>
          <button
            aria-label="Actualizar auditorías"
            className="secondary-button"
            disabled={cargando}
            onClick={() => { setError(''); setCargando(true); setIntento((actual) => actual + 1) }}
            type="button"
          >
            <RefreshCw size={15} aria-hidden="true" />
            Actualizar
          </button>
          <button className="text-button" onClick={() => onNavigate?.('Reportes y Auditoría')} type="button">Volver a reportes</button>
        </header>

        {error && <p className="feedback-message error" role="alert">{error}</p>}

        <section className="management-card">
          <div className="audit-filters">
            <label className="form-field"><span>Usuario responsable</span><input aria-label="Filtrar por usuario responsable" name="usuario" onChange={cambiarFiltro} placeholder="ID o nombre" value={filtros.usuario} /></label>
            <label className="form-field"><span>Operación</span><select name="operacion" onChange={cambiarFiltro} value={filtros.operacion}><option value="">Todas</option>{[...new Set(auditorias.map((item) => item.operacion).filter(Boolean))].map((operacion) => <option key={operacion} value={operacion}>{operacion}</option>)}</select></label>
            <label className="form-field"><span>Desde</span><input name="desde" onChange={cambiarFiltro} type="date" value={filtros.desde} /></label>
            <label className="form-field"><span>Hasta</span><input name="hasta" onChange={cambiarFiltro} type="date" value={filtros.hasta} /></label>
            {Object.values(filtros).some(Boolean) && <button className="text-button" onClick={limpiarFiltros} type="button">Limpiar filtros</button>}
          </div>
          <p className="audit-filter-note">Los filtros se aplican a la página recibida y al cambiarlos se vuelve a la primera página. El contrato actual de la API admite paginación, pero no filtros globales.</p>

          {cargando ? <p className="empty-state" role="status">Cargando auditorías…</p> : auditoriasFiltradas.length === 0 ? (
            <p className="empty-state">{auditorias.length === 0 ? 'No hay registros de auditoría.' : 'No hay registros para los filtros seleccionados en esta página.'}</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Usuario responsable</th><th>Fecha y hora</th><th>Operación</th><th>Tabla afectada</th><th>ID del registro</th></tr></thead>
                <tbody>{auditoriasFiltradas.map((auditoria) => (
                  <tr key={auditoria.id}>
                    <td>{auditoria.usuario_nombre || `Usuario #${auditoria.usuario}`}</td>
                    <td>{mostrarFecha(auditoria.fecha)}</td>
                    <td><span className="status-pill">{auditoria.operacion}</span></td>
                    <td>{auditoria.tabla_afectada}</td>
                    <td>{auditoria.registro_afectado}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}

          {meta && (
            <div className="audit-pagination">
              <label className="filter-control"><span>Filas por página</span><select aria-label="Filas por página" onChange={cambiarPorPagina} value={porPagina}><option value={15}>15</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
              <span role="status">Página {meta.current_page} de {meta.last_page} · {meta.total} registros</span>
              <div>
                  <button className="secondary-button" disabled={cargando || pagina <= 1} onClick={() => { setError(''); setCargando(true); setPagina((actual) => actual - 1) }} type="button">Anterior</button>
                  <button className="secondary-button" disabled={cargando || pagina >= meta.last_page} onClick={() => { setError(''); setCargando(true); setPagina((actual) => actual + 1) }} type="button">Siguiente</button>
              </div>
            </div>
          )}
        </section>
      </section>
    </ViewShell>
  )
}
