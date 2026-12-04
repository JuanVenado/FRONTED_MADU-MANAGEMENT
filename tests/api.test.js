import assert from 'node:assert/strict'
import test from 'node:test'
import { signIn, signOut, verificarMfa } from '../src/api/auth.js'
import { ErrorApi } from '../src/api/cliente.js'
import { crearApiInventario } from '../src/api/inventario.js'

test('el acceso conserva el contrato y el cierre tolera un token ya revocado', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    if (url === '/api/login') {
      assert.deepEqual(JSON.parse(opciones.body), { nombre: 'Operador', password: 'prueba' })
      return Response.json({
        success: true,
        data: { token: 'token-de-prueba', usuario: { nombre: 'Operador', rol: { id: 1, nombre: 'administrador' } } },
      })
    }

    assert.equal(url, '/api/logout')
    assert.equal(opciones.headers.Authorization, 'Bearer token-de-prueba')
    return Response.json({ success: false, message: 'Autenticación requerida.' }, { status: 401 })
  })

  const sesion = await signIn('Operador', 'prueba')
  assert.deepEqual(sesion, { token: 'token-de-prueba', nombre: 'Operador', rol: 'administrador' })
  await signOut(sesion.token)
  assert.equal(fetch.mock.callCount(), 2)
})

test('el alta de usuario envía el rol al recurso protegido', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    assert.equal(url, '/api/usuarios')
    assert.equal(opciones.method, 'POST')
    assert.equal(opciones.headers.Authorization, 'Bearer token-de-prueba')
    assert.deepEqual(JSON.parse(opciones.body), {
      nombre: 'Colaborador',
      password: 'password-seguro',
      rol: 'colaborador',
    })
    return Response.json({ success: true, data: { id: 8, nombre: 'Colaborador', rol: 'colaborador' } }, { status: 201 })
  })

  const usuario = await crearApiInventario('token-de-prueba').usuarios.crear({
    nombre: 'Colaborador',
    password: 'password-seguro',
    rol: 'colaborador',
  })
  assert.equal(usuario.rol, 'colaborador')
})

test('la asignación usa la ruta y el formato de Laravel con el token de la sesión', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    assert.equal(url, '/api/productos/3/presentaciones/5')
    assert.equal(opciones.method, 'PUT')
    assert.equal(opciones.headers.Authorization, 'Bearer token-de-prueba')
    assert.deepEqual(JSON.parse(opciones.body), { factor_conversion: '10.5000' })
    return Response.json({ success: true, data: { id: 14, presentacion_id: 5 } })
  })

  const api = crearApiInventario('token-de-prueba')
  assert.deepEqual(await api.productos.guardarPresentacion(3, 5, '10.5000'), { id: 14, presentacion_id: 5 })
})

test('el registro de movimiento conserva el saldo posterior devuelto por Laravel', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    assert.equal(url, '/api/movimientos')
    assert.equal(opciones.method, 'POST')
    assert.deepEqual(JSON.parse(opciones.body), {
      producto: 3,
      producto_presentacion: 14,
      tipo: 'entrada',
      cantidad: '2',
    })
    return Response.json({
      success: true,
      data: { id: 21, saldo_anterior: '5.00', saldo_posterior: '26.00' },
    }, { status: 201 })
  })

  const movimiento = await crearApiInventario('token-de-prueba').movimientos.registrar({
    producto: 3,
    producto_presentacion: 14,
    tipo: 'entrada',
    cantidad: '2',
  })
  assert.equal(movimiento.saldo_posterior, '26.00')
})

test('los catálogos usan los verbos de lectura, edición y baja de Laravel', async (t) => {
  const respuestas = [
    { success: true, data: [{ id: 2, nombre: 'Bebidas' }] },
    { success: true, data: { id: 2, nombre: 'Bebidas' } },
    { success: true, data: { id: 2, nombre: 'Abarrotes' } },
    { success: true, data: null },
  ]
  const llamadas = []
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    llamadas.push({ url, ...opciones })
    return Response.json(respuestas[llamadas.length - 1])
  })

  const categorias = crearApiInventario('token-de-prueba').categorias
  await categorias.listar()
  await categorias.crear({ nombre: 'Bebidas' })
  await categorias.actualizar(2, { nombre: 'Abarrotes' })
  await categorias.desactivar(2)

  assert.deepEqual(llamadas.map(({ url, method }) => [url, method ?? 'GET']), [
    ['/api/categorias', 'GET'],
    ['/api/categorias', 'POST'],
    ['/api/categorias/2', 'PUT'],
    ['/api/categorias/2', 'DELETE'],
  ])
})

test('los cuatro catálogos reactivan registros con un PATCH de estado', async (t) => {
  const llamadas = []
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    llamadas.push([url, opciones.method, JSON.parse(opciones.body)])
    return Response.json({ success: true, data: { id: 2, activo: true } })
  })

  const api = crearApiInventario('token-de-prueba')
  const catalogos = ['categorias', 'unidades', 'proveedores', 'presentaciones']
  for (const catalogo of catalogos) {
    await api[catalogo].reactivar(2)
  }

  assert.deepEqual(llamadas, catalogos.map((catalogo) => [`/api/${catalogo}/2`, 'PATCH', { activo: true }]))
})

test('las sesiones usan los endpoints documentados para listar y revocar tokens', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, method: options.method ?? 'GET', token: options.headers.Authorization })
    return Response.json({ success: true, data: url.endsWith('/sesiones') ? [] : null })
  })

  const sesiones = crearApiInventario('token-de-prueba').sesiones
  await sesiones.listar()
  await sesiones.cerrar(42)
  await sesiones.cerrarOtras()

  assert.deepEqual(calls, [
    { url: '/api/sesiones', method: 'GET', token: 'Bearer token-de-prueba' },
    { url: '/api/sesiones/42', method: 'DELETE', token: 'Bearer token-de-prueba' },
    { url: '/api/sesiones/otras', method: 'DELETE', token: 'Bearer token-de-prueba' },
  ])
})

test('los filtros de productos y movimientos se envían como query params documentados', async (t) => {
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url)
    return Response.json({ success: true, data: [] })
  })

  const api = crearApiInventario('token-de-prueba')
  await api.productos.buscar({ codigo: 'M-1', categoria_id: 3, estado: '' })
  await api.movimientos.buscar({ producto_id: 4, tipo: 'salida', fecha_inicio: '2026-12-01', fecha_fin: '2026-12-03' })

  assert.equal(urls[0], '/api/productos?codigo=M-1&categoria_id=3')
  assert.equal(urls[1], '/api/movimientos?producto_id=4&tipo=salida&fecha_inicio=2026-12-01&fecha_fin=2026-12-03')
})

test('la consulta paginada de auditorías conserva data, meta y links del contrato', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/auditorias?page=2&per_page=25')
    assert.equal(options.headers.Authorization, 'Bearer token-de-prueba')
    return Response.json({
      success: true,
      data: [{ id: 8, usuario: 2 }],
      meta: { current_page: 2, last_page: 4, per_page: 25, total: 76 },
      links: { previous: '/api/auditorias?page=1', next: '/api/auditorias?page=3' },
    })
  })

  const resultado = await crearApiInventario('token-de-prueba').auditorias.listar({ page: 2, per_page: 25 })
  assert.deepEqual(resultado, {
    data: [{ id: 8, usuario: 2 }],
    meta: { current_page: 2, last_page: 4, per_page: 25, total: 76 },
    links: { previous: '/api/auditorias?page=1', next: '/api/auditorias?page=3' },
  })
})

test('el resumen de inventario se consulta por el periodo documentado', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, '/api/reportes/inventario?fecha_inicio=2026-12-01&fecha_fin=2026-12-31')
    return Response.json({ success: true, data: { movimientos: { entradas: 2 } } })
  })

  const resultado = await crearApiInventario('token-de-prueba').reportes.inventario({
    fecha_inicio: '2026-12-01',
    fecha_fin: '2026-12-31',
  })
  assert.deepEqual(resultado, { movimientos: { entradas: 2 } })
})

test('las asociaciones proveedor-producto usan las rutas y verbos documentados', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options.method ?? 'GET'])
    return Response.json({ success: true, data: [] })
  })
  const api = crearApiInventario('token-de-prueba')
  await api.productos.proveedores(3)
  await api.productos.asociarProveedor(3, 5)
  await api.productos.retirarProveedor(3, 5)
  await api.proveedores.productos(5)

  assert.deepEqual(calls, [
    ['/api/productos/3/proveedores', 'GET'],
    ['/api/productos/3/proveedores/5', 'PUT'],
    ['/api/productos/3/proveedores/5', 'DELETE'],
    ['/api/proveedores/5/productos', 'GET'],
  ])
})

test('los errores de validación conservan el código HTTP y los mensajes por campo', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    success: false,
    data: { errors: { cantidad: ['Saldo insuficiente.'] } },
    message: 'Los datos de la solicitud no son válidos.',
  }, { status: 400 }))

  await assert.rejects(
    crearApiInventario('token-de-prueba').movimientos.registrar({ cantidad: 4 }),
    (error) => error instanceof ErrorApi && error.status === 400
      && error.message === 'Saldo insuficiente.' && error.errores.cantidad[0] === error.message,
  )
})

test('el reto MFA conserva el código como texto y solo entrega sesión después de verificar', async (t) => {
  const desafio = 'a'.repeat(64)
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    if (url === '/api/login') {
      return Response.json({ success: true, data: { requiere_mfa: true, desafio } }, { status: 202 })
    }

    assert.equal(url, '/api/mfa/verificar')
    assert.equal(opciones.method, 'POST')
    assert.equal(opciones.headers.Authorization, undefined)
    assert.deepEqual(JSON.parse(opciones.body), { desafio, codigo: '081804' })
    return Response.json({ success: true, data: { token: 'sesion-de-prueba', usuario: { nombre: 'Operador', rol: { nombre: 'administrador' } } } })
  })

  assert.deepEqual(await signIn('Operador', 'prueba'), { desafio })
  assert.deepEqual(await verificarMfa(desafio, '081804'), { token: 'sesion-de-prueba', nombre: 'Operador', rol: 'administrador' })
})

test('los errores de autenticación y permisos conservan 401 y 403', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const status = url.endsWith('/productos') ? 401 : 403
    const message = status === 401 ? 'Autenticación requerida.' : 'Acceso denegado.'
    return Response.json({ success: false, data: null, message }, { status })
  })

  const api = crearApiInventario('token-de-prueba')
  await assert.rejects(api.productos.listar(), (error) => error instanceof ErrorApi && error.status === 401
    && error.message === 'Autenticación requerida.')
  await assert.rejects(api.usuarios.listar(), (error) => error instanceof ErrorApi && error.status === 403
    && error.message === 'Acceso denegado.')
})
