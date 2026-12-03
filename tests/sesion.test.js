import assert from 'node:assert/strict'
import test from 'node:test'
import { ErrorApi } from '../src/api/cliente.js'
import { esErrorAutenticacion, esErrorPermiso, mensajeParaError, reportarError } from '../src/inventario/errores.js'

test('401 limpia la sesión mediante onUnauthorized sin mostrar error local', () => {
  let unauthorized = null
  let mensaje = null
  const error = new ErrorApi('Autenticación requerida.', { status: 401 })

  const manejado = reportarError(error, (e) => { unauthorized = e }, (m) => { mensaje = m })

  assert.equal(manejado, true)
  assert.equal(unauthorized, error)
  assert.equal(mensaje, null)
  assert.equal(esErrorAutenticacion(error), true)
  assert.equal(esErrorPermiso(error), false)
  assert.equal(mensajeParaError(error), 'Autenticación requerida.')
  assert.match(mensajeParaError(new ErrorApi('', { status: 401 })), /sesión/i)
})

test('403 muestra error de permiso sin cerrar la sesión', () => {
  let unauthorized = false
  let mensaje = ''
  const error = new ErrorApi('Acceso denegado.', { status: 403 })

  const manejado = reportarError(error, () => { unauthorized = true }, (m) => { mensaje = m })

  assert.equal(manejado, true)
  assert.equal(unauthorized, false)
  assert.match(mensaje, /permiso/i)
  assert.equal(esErrorPermiso(error), true)
  assert.equal(esErrorAutenticacion(error), false)
})

test('errores de validación 400 conservan el mensaje del servidor', () => {
  let mensaje = ''
  const error = new ErrorApi('Saldo insuficiente.', { status: 400 })

  const manejado = reportarError(error, () => assert.fail('no debe cerrar sesión'), (m) => { mensaje = m })

  assert.equal(manejado, false)
  assert.equal(mensaje, 'Saldo insuficiente.')
})

test('AbortError no muestra error ni cierra sesión', () => {
  const error = new Error('aborted')
  error.name = 'AbortError'
  let llamado = false

  const manejado = reportarError(error, () => { llamado = true }, () => { llamado = true })

  assert.equal(manejado, false)
  assert.equal(llamado, false)
})
