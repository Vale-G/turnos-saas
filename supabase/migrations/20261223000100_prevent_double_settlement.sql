-- Prevent double settlement of the same booking payment concept (sena/full)
-- by distinct payment IDs, prevent payment ID reuse across bookings, and avoid
-- regressing an already-approved settlement from late/stale webhook events.
--
-- Additive migration: does not alter historical migrations or delete data.

create table if not exists turnly_private.booking_payment (
  turno_id uuid not null references public.turno(id) on delete cascade,
  kind text not null check (kind in ('sena', 'full')),
  payment_id text not null check (length(btrim(payment_id)) > 0),
  status text not null check (status in ('approved', 'pending', 'in_process', 'rejected', 'cancelled')),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  primary key (turno_id, kind, payment_id),
  constraint booking_payment_payment_id_key unique (payment_id)
);

-- At most one approved settlement per (turno_id, kind) enforced at DB level.
create unique index if not exists booking_payment_one_approved_per_kind_idx
  on turnly_private.booking_payment (turno_id, kind)
  where status = 'approved';

alter table turnly_private.booking_payment enable row level security;
revoke all on table turnly_private.booking_payment from public, anon, authenticated;
grant all on table turnly_private.booking_payment to service_role;

create or replace function public.turnly_apply_booking_payment(
  p_event_key text, p_payment_id text, p_turno_id uuid, p_kind text,
  p_status text, p_amount numeric, p_currency text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  expected numeric;
  expected_currency text;
  booking_estado text;
  booking_sena_pagada boolean;
  booking_saldo_mp numeric;
  booking_pago_estado text;
  inserted_event uuid;
  approved_payment_id text;
  existing_row turnly_private.booking_payment%rowtype;
  is_settled_by_other boolean := false;
begin
  if p_kind not in ('full', 'sena')
     or p_status not in ('approved', 'pending', 'in_process', 'rejected', 'cancelled')
     or nullif(btrim(p_event_key), '') is null
     or nullif(btrim(p_payment_id), '') is null
     or p_amount is null
     or p_amount <= 0
     or p_currency is null
     or p_currency !~ '^[A-Z]{3}$' then
    return false;
  end if;

  select
    case
      when p_kind = 'sena' then t.monto_sena
      else coalesce(t.precio_acordado, s.precio) - case when t.sena_pagada then coalesce(t.monto_sena, 0) else 0 end
    end,
    n.moneda,
    t.estado,
    t.sena_pagada,
    t.saldo_mp,
    t.pago_estado
  into
    expected,
    expected_currency,
    booking_estado,
    booking_sena_pagada,
    booking_saldo_mp,
    booking_pago_estado
  from public.turno t
  join public.servicio s on s.id = t.servicio_id
  join public.negocio n on n.id = t.negocio_id
  where t.id = p_turno_id
  for update of t;

  if not found or expected_currency is null or p_currency <> expected_currency then
    return false;
  end if;

  -- Lock/inspect existing payment record for this exact payment ID first.
  select *
    into existing_row
  from turnly_private.booking_payment bp
  where bp.payment_id = p_payment_id
  for update;

  -- A payment ID cannot be reused for a different booking or payment kind.
  if found and (existing_row.turno_id <> p_turno_id or existing_row.kind <> p_kind) then
    return false;
  end if;

  -- Check if this (turno_id, kind) already has an approved settlement.
  select bp.payment_id
    into approved_payment_id
  from turnly_private.booking_payment bp
  where bp.turno_id = p_turno_id
    and bp.kind = p_kind
    and bp.status = 'approved'
  limit 1;

  -- Replaying the same already-approved payment ID (even under a new event_key or
  -- late out-of-order status) is idempotent and must not regress state.
  if approved_payment_id = p_payment_id then
    insert into public.webhook_event(provider, event_key, payload, processed_at)
    values (
      'mercadopago',
      p_event_key,
      jsonb_build_object('payment_id', p_payment_id, 'status', p_status, 'kind', p_kind, 'ignored_regression', p_status <> 'approved'),
      now()
    )
    on conflict (provider, event_key) do nothing;
    return true;
  end if;

  -- Reject a distinct payment ID when the concept is already settled (either in
  -- booking_payment or from legacy fields / manual cash collection).
  if approved_payment_id is not null
     or (p_kind = 'sena' and booking_sena_pagada)
     or (p_kind = 'full' and booking_saldo_mp is not null)
     or booking_pago_estado = 'cobrado' then
    is_settled_by_other := true;
  end if;

  if is_settled_by_other then
    return false;
  end if;

  if expected is null or p_amount <> expected then
    return false;
  end if;

  -- Idempotency check by event key after verifying amount/currency/settlement rules.
  insert into public.webhook_event(provider, event_key, payload, processed_at)
  values (
    'mercadopago',
    p_event_key,
    jsonb_build_object('payment_id', p_payment_id, 'status', p_status, 'kind', p_kind),
    now()
  )
  on conflict (provider, event_key) do nothing
  returning id into inserted_event;

  if inserted_event is null then
    return true;
  end if;

  insert into turnly_private.booking_payment(turno_id, kind, payment_id, status, amount, currency, updated_at)
  values (p_turno_id, p_kind, p_payment_id, p_status, p_amount, p_currency, now())
  on conflict (turno_id, kind, payment_id) do update
    set status = case
          when turnly_private.booking_payment.status = 'approved' then 'approved'
          else excluded.status
        end,
        amount = excluded.amount,
        currency = excluded.currency,
        updated_at = now();

  update public.turno set
    saldo_mp = case
      when p_kind = 'full' and p_status = 'approved' then p_amount
      else saldo_mp
    end,
    pago_id = case
      when p_status = 'approved' then p_payment_id
      when sena_pagada or saldo_mp is not null then pago_id
      else p_payment_id
    end,
    pago_estado = case
      when p_status = 'approved' then p_status
      when sena_pagada or saldo_mp is not null then pago_estado
      else p_status
    end,
    sena_pagada = case
      when p_kind = 'sena' and p_status = 'approved' then true
      else sena_pagada
    end,
    estado = case
      when estado in ('cancelado', 'completado', 'no_asistio') then estado
      when p_status = 'approved' then 'confirmado'
      when p_status in ('rejected', 'cancelled') and p_kind = 'full' and estado = 'pendiente' and not sena_pagada and saldo_mp is null then 'cancelado'
      else estado
    end,
    updated_at = now()
  where id = p_turno_id;

  return found;
end;
$$;

revoke all on function public.turnly_apply_booking_payment(text, text, uuid, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.turnly_apply_booking_payment(text, text, uuid, text, text, numeric, text) to service_role;
