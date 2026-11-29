// Run against a local Next.js build started with the synthetic loopback configuration in the release notes.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'

const origin = 'http://127.0.0.1:3100'
const negocioId = '20000000-0000-4000-8000-000000000001'
const staffId = '40000000-0000-4000-8000-000000000001'
const servicioId = '30000000-0000-4000-8000-000000000001'
const token = 'a'.repeat(64)
const fecha = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
let mode = 'error'
let bookingCalls = 0
let historyCalls = 0
let onboardingCalls = 0
let exchanges = 0
const bookingMutations = []
let lifecycle
const ownerId = '10000000-0000-4000-8000-000000000001'
const otherCustomerId = '10000000-0000-4000-8000-000000000002'
const sessionCookie = access_token => 'sb-127-auth-token=base64-' + Buffer.from(JSON.stringify({
  access_token, refresh_token: 'synthetic-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600,
})).toString('base64url')
const verifierCookie = (name, value) => `sb-127-auth-token-${name}-code-verifier=base64-` +
  Buffer.from(JSON.stringify(value)).toString('base64url')

const database = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json')
  const path = new URL(req.url, origin).pathname
  if (path === '/auth/v1/user') {
    const account = { 'Bearer synthetic-customer': ownerId, 'Bearer synthetic-other': otherCustomerId }[req.headers.authorization]
    if (!account) { res.statusCode = 401; return res.end(JSON.stringify({ message: 'invalid session' })) }
    return res.end(JSON.stringify({ id: account, aud: 'authenticated', role: 'authenticated' }))
  }
  if (path === '/auth/v1/token' && new URL(req.url, origin).searchParams.get('grant_type') === 'pkce') {
    exchanges++
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      const { auth_code, code_verifier } = JSON.parse(body)
      const expectedVerifiers = { 'signup-code': 'signup-verifier', 'recovery-code': 'recovery-verifier' }
      if (!Object.hasOwn(expectedVerifiers, auth_code) || code_verifier !== expectedVerifiers[auth_code]) {
        res.statusCode = 400
        return res.end(JSON.stringify({ message: 'invalid or expired code', code: 'bad_code_verifier' }))
      }
      res.end(JSON.stringify({
        access_token: 'synthetic-customer', refresh_token: 'synthetic-refresh', expires_in: 3600,
        token_type: 'bearer', user: { id: ownerId, aud: 'authenticated', role: 'authenticated' },
      }))
    })
    return
  }
  if (path === '/rest/v1/rpc/turnly_server_customer_history') {
    historyCalls++
    if (req.headers.authorization !== 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.statusCode = 403
      return res.end(JSON.stringify({ message: 'service role required' }))
    }
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      const args = JSON.parse(body)
      const own = args.customer_id === ownerId && (!args.booking_id || args.booking_id === negocioId)
      res.end(JSON.stringify(own ? [{ id: negocioId, fecha, hora: '10:30', estado: 'confirmado', negocio_nombre: 'Comercio de prueba', servicio_nombre: 'Servicio de prueba' }] : []))
    })
    return
  }
  if (path === '/rest/v1/rpc/turnly_open_business') {
    onboardingCalls++
    if (req.headers.authorization !== 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.statusCode = 403
      return res.end(JSON.stringify({ message: 'service role required' }))
    }
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      const args = JSON.parse(body)
      if (args.p_owner !== ownerId || args.p_trial_hasta !== null || args.p_slug !== 'local-de-prueba') {
        res.statusCode = 400
        return res.end(JSON.stringify({ message: 'unexpected onboarding arguments' }))
      }
      if (onboardingCalls > 1) {
        res.statusCode = 409
        return res.end(JSON.stringify({ code: '23505', message: 'synthetic duplicate' }))
      }
      return res.end(JSON.stringify(negocioId))
    })
    return
  }
  if (path === '/rest/v1/config') {
    if (mode === 'disconnect') return req.socket.destroy()
    if (mode === 'error') {
      res.statusCode = 503
      return res.end(JSON.stringify({ message: 'synthetic outage' }))
    }
    return res.end(JSON.stringify({ valor: mode === 'invalid' ? '' : mode === 'lifecycle' ? '[]' : '["1123456789"]' }))
  }
  if (mode === 'lifecycle' && path.startsWith('/rest/v1/rpc/')) {
    if (req.headers.authorization !== 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.statusCode = 403
      return res.end(JSON.stringify({ message: 'service role required' }))
    }
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      const args = JSON.parse(body)
      const operation = path.split('/').at(-1)
      bookingMutations.push([operation, args])
      if (operation === 'turnly_book_with_policy' && !lifecycle && !args.p_pagar_sena) {
        lifecycle = 'booked'
        return res.end(JSON.stringify([{ turno_id: negocioId, manage_token: token, obligatoria: false }]))
      }
      if (operation === 'turnly_reschedule_public_booking' && lifecycle === 'booked'
        && args.p_turno_id === negocioId && args.p_token === token) {
        lifecycle = 'rescheduled'
        return res.end('true')
      }
      if (operation === 'turnly_cancel_public_booking' && lifecycle === 'rescheduled'
        && args.p_turno_id === negocioId && args.p_token === token) {
        lifecycle = 'canceled'
        return res.end('true')
      }
      res.statusCode = 400
      return res.end(JSON.stringify({ message: 'unexpected fixture transition' }))
    })
    return
  }
  if (path.includes('/rpc/')) bookingCalls++
  res.statusCode = 503
  res.end(JSON.stringify({ message: 'unexpected synthetic request' }))
})

await new Promise((resolve, reject) => {
  database.once('error', reject)
  database.listen(54321, '127.0.0.1', resolve)
})

try {
  async function send(path, method, payload, status, text) {
    const response = await fetch(origin + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    })
    assert.equal(response.status, status)
    assert.match((await response.json()).error, text)
  }

  const data = { negocioId, staffId, servicioId, fecha, hora: '10:30', nombre: 'Cliente QA', telefono: '1123456789', email: 'test@example.com' }
  await send('/api/notificar', 'POST', null, 400, /Reserva inválida/)
  await send('/api/pago-local', 'POST', null, 400, /Turno inválido/)
  await send('/api/sena', 'POST', null, 400, /Reserva inválida/)
  await send('/api/checkout', 'POST', null, 400, /Solicitud inválida/)
  const invalidWebhook = await fetch(origin + '/api/webhooks/mercadopago', { method: 'POST', body: 'null' })
  assert.equal(invalidWebhook.status, 400)
  await send('/api/public/reservas', 'POST', { ...data, fecha: '2026-02-30' }, 400, /Revisá/)
  for (const failure of ['error', 'disconnect', 'invalid']) {
    mode = failure
    await send('/api/public/reservas', 'POST', data, 503, /No se pudo validar/)
  }
  mode = 'blocked'
  await send('/api/public/reservas', 'POST', data, 403, /no está disponible/)
  await send('/api/public/reservas/' + negocioId + '?token=' + token, 'PUT', null, 400, /inválidos/)
  await send('/api/suscripcion', 'POST', { plan: 'pro', amount: 1 }, 400, /inválida/)
  await send('/api/suscripcion', 'POST', { action: 'change_plan', plan: 'pro', amount: 1 }, 401, /Iniciá sesión/)
  await send('/api/webhooks/suscripcion', 'POST', { type: 'payment', data: { id: 42 } }, 503, /deshabilitada/)
  await send('/api/cron/billing', 'POST', {}, 401, /No autorizado/)
  const setup = {
    nombre: 'Local de prueba', slug: 'local-de-prueba', apertura: '09:00', cierre: '18:00',
    owner_id: otherCustomerId, p_owner: otherCustomerId, trial_hasta: '2099-01-01',
  }
  await send('/api/onboarding', 'POST', setup, 401, /No autenticado/)
  async function onboard(payload) {
    return fetch(origin + '/api/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: sessionCookie('synthetic-customer') },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    })
  }
  assert.equal((await onboard({ ...setup, cierre: '08:00' })).status, 400)
  assert.equal(onboardingCalls, 0)
  const opened = await onboard(setup)
  assert.equal(opened.status, 201)
  assert.deepEqual(await opened.json(), { id: negocioId })
  assert.equal((await onboard(setup)).status, 409)
  assert.equal(onboardingCalls, 2)
  const signupFlow = 'turnly-signup'
  const recoveryFlow = 'turnly-recovery'
  const requestCallback = (code, next, cookie, flow) => {
    const query = new URLSearchParams({ code, next })
    if (flow) query.set('sb_flow_id', flow)
    return fetch(origin + '/auth/callback?' + query, { headers: { cookie }, redirect: 'manual' })
  }
  const signupVerifier = verifierCookie('flow-' + signupFlow, 'signup-verifier')
  const recoveryVerifier = verifierCookie('flow-' + recoveryFlow, 'recovery-verifier')
  const bothVerifiers = signupVerifier + '; ' + recoveryVerifier
  const legacyVerifier = 'sb-127-auth-token-code-verifier=base64-' +
    Buffer.from(JSON.stringify('signup-verifier')).toString('base64url')

  const missing = await requestCallback('signup-code', '/onboarding', recoveryVerifier, signupFlow)
  assert.equal(new URL(missing.headers.get('location'), origin).pathname, '/login')
  assert.equal(exchanges, 0)
  for (const [code, target, expected, cookie, flow] of [
    ['signup-code', '/onboarding', '/onboarding', bothVerifiers, signupFlow],
    ['recovery-code', '/recuperar/restablecer', '/recuperar/restablecer', bothVerifiers, recoveryFlow],
    ['signup-code', '/accesos-equipo', '/accesos-equipo', bothVerifiers, signupFlow],
    ['signup-code', '//outside.example.test', '/dashboard', bothVerifiers, signupFlow],
    ['signup-code', '/onboarding', '/onboarding', legacyVerifier],
  ]) {
    const callback = await requestCallback(code, target, cookie, flow)
    assert.equal(callback.status, 307)
    assert.equal(new URL(callback.headers.get('location'), origin).href, origin + expected)
    assert.ok(callback.headers.getSetCookie().some(cookie => cookie.startsWith('sb-127-auth-token=base64-')))
  }
  const expired = await requestCallback('expired-code', '/onboarding', signupVerifier, signupFlow)
  assert.equal(new URL(expired.headers.get('location'), origin).pathname, '/login')
  assert.equal(exchanges, 6)
  const team = await fetch(origin + '/accesos-equipo', { redirect: 'manual' })
  assert.equal(new URL(team.headers.get('location'), origin).searchParams.get('next'), '/accesos-equipo')
  const employeeSignup = await fetch(origin + '/accesos-equipo/registro')
  assert.equal(employeeSignup.status, 200)
  assert.match(await employeeSignup.text(), /Crear cuenta de empleado/)
  const recovery = await fetch(origin + '/recuperar')
  assert.equal(recovery.status, 200)
  assert.match(await recovery.text(), /for="recovery-email"/)
  const reset = await fetch(origin + '/recuperar/restablecer')
  assert.equal(reset.status, 200)
  const resetForm = await reset.text()
  assert.match(resetForm, /for="new-password"/)
  assert.match(resetForm, /for="confirm-password"/)
  assert.equal(bookingCalls, 0)
  const redirectChecks = new Map([
    ['/agenda', '/turnos?vista=semana'],
    ['/mis-reservas', '/mis-turnos'],
    ['/legal/politica-de-privacidad', '/privacidad'],
    ['/legal/terminos-y-condiciones', '/terminos'],
    ['/dashboard/lista-negra', '/login'],
    ['/reserva/confirmada/' + negocioId + '?token=' + token, '/cancelar/' + negocioId + '?token=' + token],
  ])
  for (const [from, to] of redirectChecks) {
    const response = await fetch(origin + from, { redirect: 'manual' })
    assert.equal(response.status, 307, from)
    assert.equal(new URL(response.headers.get('location'), origin).href, origin + to, from)
  }

  const retired = [
    ['/api/reservas/confirmar', 'POST'], ['/api/reserva/confirmacion', 'POST'],
    ['/api/email/confirmacion', 'POST'], ['/api/cron/send-reminders', 'GET'],
    ['/api/cron/recordatorios', 'GET'], ['/api/suscripcion/webhook', 'POST'],
    ['/api/suscripcion/checkout', 'POST'],
  ]
  for (const [path, method] of retired) {
    const response = await fetch(origin + path, { method })
    assert.equal(response.status, 404, path)
  }
  const legacyReceipt = await fetch(origin + '/reserva/confirmada/' + negocioId)
  assert.match(await legacyReceipt.text(), /Ingresá a tu cuenta o abrí el enlace de gestión/)
  assert.equal((await fetch(origin + '/api/customer/reservations')).status, 401)
  const headers = { cookie: sessionCookie('synthetic-customer') }
  const history = await fetch(origin + '/api/customer/reservations?customer_id=' + otherCustomerId, { headers })
  assert.equal(history.status, 200)
  assert.equal((await history.json()).reservations[0].id, negocioId)
  const other = { cookie: sessionCookie('synthetic-other') }
  const foreign = await fetch(origin + '/api/customer/reservations?customer_id=' + ownerId, { headers: other })
  assert.deepEqual(await foreign.json(), { reservations: [] })
  const receipt = await fetch(origin + '/reserva/confirmada/' + negocioId, { headers })
  assert.equal(receipt.status, 200)
  assert.match(await receipt.text(), /Comercio de prueba/)
  assert.equal((await fetch(origin + '/reserva/confirmada/' + negocioId, { headers: other })).status, 404)
  assert.equal(historyCalls, 4)
  assert.equal(bookingCalls, 0)
  mode = 'lifecycle'
  const booking = await fetch(origin + '/api/public/reservas', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, clienteId: ownerId }),
  })
  assert.equal(booking.status, 201)
  assert.deepEqual(await booking.json(), { id: negocioId, manageToken: token, obligatoria: false })
  const management = origin + '/api/public/reservas/' + negocioId + '?token=' + token
  const rescheduled = await fetch(management, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fecha, hora: '11:30', staffId }) })
  assert.equal(rescheduled.status, 200)
  assert.deepEqual(await rescheduled.json(), { rescheduled: true })
  const canceled = await fetch(management, { method: 'DELETE' })
  assert.equal(canceled.status, 200)
  assert.deepEqual(await canceled.json(), { cancelled: true })
  assert.equal(lifecycle, 'canceled')
  assert.equal(bookingMutations.length, 3)
  assert.equal(bookingMutations[0][1].p_cliente_id, null)
  assert.equal(bookingMutations[1][1].p_hora, '11:30:00')
  console.log('HTTP local: reservas, reprogramación, cancelación, suscripciones, recuperación e historial aprobados contra fixture de loopback.')
} finally {
  database.close()
}
