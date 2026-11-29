-- Agenda operators can change operational state. Only managers can record a
-- manual payment, and provider states come from the service-role webhook.
create function turnly_private.guard_booking_cash()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  status_changed boolean;
  method_changed boolean;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    status_changed := new.pago_estado is distinct from 'pendiente' and new.pago_estado is not null;
    method_changed := new.pago_tipo is not null;
  else
    status_changed := new.pago_estado is distinct from old.pago_estado;
    method_changed := new.pago_tipo is distinct from old.pago_tipo;
  end if;

  if (status_changed or method_changed)
    and not turnly_private.can_manage_business(new.negocio_id) then
    raise insufficient_privilege using message = 'Solo la administración del comercio puede modificar cobros';
  end if;

  if status_changed and (new.pago_estado is null or new.pago_estado not in ('pendiente', 'cobrado')) then
    raise insufficient_privilege using message = 'El estado del proveedor solo se registra por conciliación';
  end if;
  return new;
end;
$$;

revoke all on function turnly_private.guard_booking_cash() from public, anon, authenticated;

create trigger turno_guard_cash
before insert or update of pago_estado, pago_tipo on public.turno
for each row execute function turnly_private.guard_booking_cash();
