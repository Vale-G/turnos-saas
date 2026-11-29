import test from 'node:test'
import assert from 'node:assert/strict'
import { bookingPaymentReference } from '../lib/webhooks/mercadopago-handler.ts'

test('las referencias de seña y saldo requieren el contexto del comercio', () => {
  const id = '20000000-0000-4000-8000-000000000001'
  assert.deepEqual(bookingPaymentReference(id, false), { turnoId: id, kind: 'full' })
  assert.deepEqual(bookingPaymentReference(id + '|sena', true), { turnoId: id, kind: 'sena' })
  assert.deepEqual(bookingPaymentReference(id + '|local', true), { turnoId: id, kind: 'full' })
  for (const [reference, scoped] of [
    [id, true], [id + '|sena', false], [id + '|local', false],
    [id + '|otro', true], [id + '|sena|local', true], [null, false],
  ]) {
    assert.equal(bookingPaymentReference(reference, scoped), null)
  }
})
