import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/server/supabase'
import { validUuid } from '@/lib/server/public-booking'
import { bookingPaymentReference, obtenerPagoMercadoPago, verificarFirmaMercadoPago, type MercadoPagoWebhookPayload } from '@/lib/webhooks/mercadopago-handler'
import { getBusinessAccessToken } from '@/lib/server/mercadopago-oauth'

export async function POST(request: NextRequest) {
  let body: MercadoPagoWebhookPayload
  try { body = await request.json() } catch { return NextResponse.json({ ok: false }, { status: 400 }) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ ok: false }, { status: 400 })
  const dataId = String(request.nextUrl.searchParams.get('data.id') ?? body.data?.id ?? '')
  if (!verificarFirmaMercadoPago(request.headers, dataId)) return NextResponse.json({ ok: false }, { status: 401 })
  if (body.type && body.type !== 'payment') return NextResponse.json({ ok: true })

  const admin = createAdminClient()
  const negocioId = request.nextUrl.searchParams.get('negocio')
  let businessToken: string | undefined
  if (negocioId !== null) {
    if (!validUuid(negocioId)) return NextResponse.json({ ok: false }, { status: 400 })
    businessToken = await getBusinessAccessToken(admin, negocioId) ?? undefined
    if (!businessToken) return NextResponse.json({ ok: false }, { status: 503 })
  }
  const payment = await obtenerPagoMercadoPago(dataId, businessToken).catch(() => undefined)
  if (payment === undefined) return NextResponse.json({ ok: false }, { status: 503 })
  const booking = bookingPaymentReference(payment?.external_reference, negocioId !== null)
  if (!payment || !booking || !validUuid(booking.turnoId) || !payment.status || !Number.isFinite(payment.transaction_amount) || !payment.currency_id) {
    return NextResponse.json({ ok: false }, { status: 422 })
  }
  const { turnoId, kind } = booking
  if (negocioId) {
    const { data: turno, error } = await admin.from('turno').select('id').eq('id', turnoId).eq('negocio_id', negocioId).maybeSingle()
    if (error) return NextResponse.json({ ok: false }, { status: 503 })
    if (!turno) return NextResponse.json({ ok: false }, { status: 422 })
  }
  const { data: applied, error } = await admin.rpc('turnly_apply_booking_payment', {
    p_event_key: `payment:${dataId}:${payment.status}`,
    p_payment_id: String(payment.id ?? dataId), p_turno_id: turnoId, p_kind: kind,
    p_status: payment.status, p_amount: payment.transaction_amount, p_currency: payment.currency_id,
  })
  if (error || applied !== true) return NextResponse.json({ ok: false }, { status: 422 })
  return NextResponse.json({ ok: true })
}

export async function GET() { return NextResponse.json({ status: 'Turnly MP Webhook activo' }) }
