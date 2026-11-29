import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { sandboxBillingConfig, signedDelivery } from '../lib/server/mercadopago-saas.ts'

test('el Sandbox SaaS exige origen y referencia descartable explícitos y queda fuera de Preview y Production', () => {
  const ref = 'abcdefghijklmnopqrst'
  const env = {
    TURNLY_SAAS_BILLING: 'sandbox',
    TURNLY_SAAS_SANDBOX_SUPABASE_REF: ref,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    TURNLY_SAAS_SANDBOX_ORIGIN: 'https://sandbox.example.test',
    NEXT_PUBLIC_SITE_URL: 'https://sandbox.example.test',
    TURNLY_SAAS_MP_TEST_TOKEN: 'TEST-synthetic',
    TURNLY_SAAS_MP_WEBHOOK_SECRET: 'synthetic',
    TURNLY_SAAS_MP_APPLICATION_ID: '123',
    TURNLY_SAAS_MP_COLLECTOR_ID: '456',
  }
  assert.equal(sandboxBillingConfig(env)?.returnUrl, 'https://sandbox.example.test/upgrade')
  for (const blocked of ['hwrlimcunbenxsvfbklr', 'akpwhsizquuhhlwincqs']) {
    assert.equal(sandboxBillingConfig({
      ...env, TURNLY_SAAS_SANDBOX_SUPABASE_REF: blocked, NEXT_PUBLIC_SUPABASE_URL: `https://${blocked}.supabase.co`,
    }), null)
  }
  for (const overrides of [
    { VERCEL_ENV: 'production' }, { VERCEL_ENV: 'preview' },
    { TURNLY_SAAS_SANDBOX_SUPABASE_REF: undefined },
    { NEXT_PUBLIC_SUPABASE_URL: 'https://other.supabase.co' },
    { NEXT_PUBLIC_SITE_URL: 'https://sandbox.example.test/path' },
    { TURNLY_SAAS_MP_TEST_TOKEN: 'APP_USR-synthetic' },
  ]) {
    assert.equal(sandboxBillingConfig({ ...env, ...overrides }), null)
  }
})

test('notificaciones SaaS requieren id firmado en la URL, firma válida y timestamp vigente', () => {
  const ts = '1800000000'
  const now = Number(ts)*1000
  const hmac = createHmac('sha256','fixture').update('id:abc;request-id:sample;ts:'+ts+';').digest('hex')
  const url = new URL('https://sandbox.example.test/webhook?type=subscription_preapproval&data.id=ABC')
  const headers = new Headers({ 'x-request-id':'sample','x-signature':'ts='+ts+',v1='+hmac })
  assert.deepEqual(signedDelivery(url,headers,'fixture',now),{topic:'subscription_preapproval',resource:'ABC'})
  assert.equal(signedDelivery(url,headers,'other',now),null)
  assert.equal(signedDelivery(url,headers,'fixture',now+601_000),null)
  url.searchParams.append('data.id','ABC')
  assert.equal(signedDelivery(url,headers,'fixture',now),null)
  url.searchParams.delete('data.id')
  assert.equal(signedDelivery(url,headers,'fixture',now),null)
})
