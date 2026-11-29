import assert from 'node:assert/strict'
import test from 'node:test'
import { requestBusinessPreference } from '../lib/server/mercadopago-business-preference.mjs'

test('usa la URL del ambiente solicitado y conserva el ID de la preferencia', async t => {
  const payload = { external_reference: 'reserva|sena' }
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    id: 'synthetic-preference',
    sandbox_init_point: 'https://sandbox.example.invalid',
    init_point: 'https://live.example.invalid',
  }))

  assert.deepEqual(await requestBusinessPreference('TEST-synthetic', payload), {
    id: 'synthetic-preference', url: 'https://sandbox.example.invalid',
  })
  assert.deepEqual(await requestBusinessPreference('APP-synthetic', payload), {
    id: 'synthetic-preference', url: 'https://live.example.invalid',
  })
  const [url, options] = fetchMock.mock.calls[0].arguments
  assert.equal(url, 'https://api.mercadopago.com/checkout/preferences')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.Authorization, 'Bearer TEST-synthetic')
  assert.deepEqual(JSON.parse(options.body), payload)
  assert.ok(options.signal instanceof AbortSignal)
})

test('rechaza respuestas inválidas, fallos del proveedor y ausencia de URL Sandbox', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ id: 'synthetic-preference', init_point: 'https://live.example.invalid' }))
  assert.equal(await requestBusinessPreference('TEST-synthetic', {}), null)

  fetchMock.mock.mockImplementation(async () => new Response('invalid JSON'))
  assert.equal(await requestBusinessPreference('TEST-synthetic', {}), null)

  fetchMock.mock.mockImplementation(async () => new Response('', { status: 503 }))
  assert.equal(await requestBusinessPreference('TEST-synthetic', {}), null)

  fetchMock.mock.mockImplementation(async () => { throw new TypeError('synthetic disconnect') })
  assert.equal(await requestBusinessPreference('TEST-synthetic', {}), null)
})
