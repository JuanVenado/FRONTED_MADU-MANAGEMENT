import { solicitar } from './cliente.js'

function rutaConFiltros(ruta, filtros = {}) {
  const parametros = new URLSearchParams()
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== '' && valor != null) parametros.set(clave, String(valor))
  })
  const query = parametros.toString()
  return query ? `${ruta}?${query}` : ruta
}

export function crearApiInventario(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new TypeError('Se requiere un token para consultar el inventario.')
  }

  const pedir = (ruta, opciones) => solicitar(ruta, { ...opciones, token })
  const rutaConId = (ruta, id) => `${ruta}/${encodeURIComponent(id)}`

  function recurso(ruta) {
    return {
      listar: (signal) => pedir(ruta, { signal }),
      obtener: (id, signal) => pedir(rutaConId(ruta, id), { signal }),
      crear: (datos) => pedir(ruta, { metodo: 'POST', datos }),
      actualizar: (id, datos) => pedir(rutaConId(ruta, id), { metodo: 'PUT', datos }),
      desactivar: (id) => pedir(rutaConId(ruta, id), { metodo: 'DELETE' }),
    }
  }

  function catalogo(ruta) {
    return {
      ...recurso(ruta),
      reactivar: (id) => pedir(rutaConId(ruta, id), { metodo: 'PATCH', datos: { activo: true } }),
    }
  }

  return {
    productos: {
      ...recurso('/productos'),
      buscar: (filtros, signal) => pedir(rutaConFiltros('/productos', filtros), { signal }),
      proveedores: (productoId, signal) => pedir(`${rutaConId('/productos', productoId)}/proveedores`, { signal }),
      asociarProveedor: (productoId, proveedorId) =>
        pedir(`${rutaConId('/productos', productoId)}/proveedores/${encodeURIComponent(proveedorId)}`, { metodo: 'PUT' }),
      retirarProveedor: (productoId, proveedorId) =>
        pedir(`${rutaConId('/productos', productoId)}/proveedores/${encodeURIComponent(proveedorId)}`, { metodo: 'DELETE' }),
      guardarPresentacion: (productoId, presentacionId, factor) =>
        pedir(`${rutaConId('/productos', productoId)}/presentaciones/${encodeURIComponent(presentacionId)}`, {
          metodo: 'PUT',
          datos: { factor_conversion: factor },
        }),
    },
    movimientos: {
      listar: (signal) => pedir('/movimientos', { signal }),
      buscar: (filtros, signal) => pedir(rutaConFiltros('/movimientos', filtros), { signal }),
      obtener: (id, signal) => pedir(rutaConId('/movimientos', id), { signal }),
      registrar: (datos) => pedir('/movimientos', { metodo: 'POST', datos }),
    },
    reportes: {
      inventario: (filtros, signal) =>
        pedir(rutaConFiltros('/reportes/inventario', filtros), { signal }),
    },
    auditorias: {
      listar: (filtros, signal) =>
        pedir(rutaConFiltros('/auditorias', filtros), { signal, incluirPaginacion: true }),
    },
    proveedores: {
      ...catalogo('/proveedores'),
      productos: (proveedorId, signal) => pedir(`${rutaConId('/proveedores', proveedorId)}/productos`, { signal }),
    },
    sesiones: {
      listar: (signal) => pedir('/sesiones', { signal }),
      cerrar: (id) => pedir(rutaConId('/sesiones', id), { metodo: 'DELETE' }),
      cerrarOtras: () => pedir('/sesiones/otras', { metodo: 'DELETE' }),
    },
    categorias: catalogo('/categorias'),
    unidades: catalogo('/unidades'),
    presentaciones: catalogo('/presentaciones'),
    roles: {
      listar: (signal) => pedir('/roles', { signal }),
    },
    usuarios: recurso('/usuarios'),
  }
}
