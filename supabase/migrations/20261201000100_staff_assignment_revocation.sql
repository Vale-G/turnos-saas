-- Retire tenant access when a staff member loses their final professional assignment.
-- Existing assignments and owner/admin roles are preserved.
create or replace function public.turnly_set_staff_assignment(business uuid, professional uuid, account_email text)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  email_key text := lower(btrim(account_email));
  previous_employee uuid;
begin
  if auth.uid() is null or not turnly_private.can_manage_business(business) then
    raise insufficient_privilege using message = 'Sin permiso para gestionar este equipo';
  end if;

  perform 1 from public.staff where id = professional and negocio_id = business for update;
  if not found then
    raise insufficient_privilege using message = 'Profesional fuera del equipo';
  end if;

  if account_email is null then
    select a.user_id into previous_employee
    from turnly_private.staff_assignment a
    where a.staff_id = professional and a.negocio_id = business
    for update;

    if previous_employee is not null then
      perform pg_advisory_xact_lock(hashtextextended(previous_employee::text, 0));
    end if;

    delete from turnly_private.staff_assignment
    where staff_id = professional and negocio_id = business;
    delete from turnly_private.staff_invitation
    where staff_id = professional and negocio_id = business;

    if previous_employee is not null then
      delete from public.adminrol ar
      where ar.user_id = previous_employee
        and ar.negocio_id = business
        and ar.role = 'staff'
        and not exists (
          select 1
          from turnly_private.staff_assignment a
          where a.user_id = previous_employee and a.negocio_id = business
        );
    end if;
    return;
  end if;

  if length(email_key) > 254 or email_key !~ '^[^@[:space:]]+@[^@[:space:]]+$' then
    raise invalid_parameter_value using message = 'Correo inválido';
  end if;

  insert into turnly_private.staff_invitation(staff_id, negocio_id, email, expires_at)
    values (professional, business, email_key, now() + interval '7 days')
    on conflict (staff_id) do update
      set email = excluded.email, expires_at = excluded.expires_at;
end;
$$;

create or replace function public.turnly_accept_staff_assignment(professional uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  employee uuid := auth.uid();
  business uuid;
  previous_employee uuid;
begin
  if employee is null then
    raise insufficient_privilege using message = 'Sin sesión';
  end if;

  perform 1 from public.staff where id = professional for update;
  select i.negocio_id into business
  from turnly_private.staff_invitation i
  join auth.users u
    on u.id = employee
   and lower(u.email) = i.email
   and u.email_confirmed_at is not null
  where i.staff_id = professional and i.expires_at > now();

  if not found then
    raise insufficient_privilege using message = 'La invitación no está disponible';
  end if;

  select a.user_id into previous_employee
  from turnly_private.staff_assignment a
  where a.staff_id = professional and a.negocio_id = business
  for update;

  -- Lock both identities in deterministic order so cleanup cannot race with another
  -- acceptance/revocation for the same employee across different professionals.
  if previous_employee is null or previous_employee = employee then
    perform pg_advisory_xact_lock(hashtextextended(employee::text, 0));
  elsif employee::text < previous_employee::text then
    perform pg_advisory_xact_lock(hashtextextended(employee::text, 0));
    perform pg_advisory_xact_lock(hashtextextended(previous_employee::text, 0));
  else
    perform pg_advisory_xact_lock(hashtextextended(previous_employee::text, 0));
    perform pg_advisory_xact_lock(hashtextextended(employee::text, 0));
  end if;

  if exists (select 1 from public.negocio where owner_id = employee) then
    raise invalid_parameter_value using message = 'La cuenta no está disponible para vincular';
  end if;

  insert into public.adminrol(user_id, role, negocio_id)
    values (employee, 'staff', business)
    on conflict (user_id) do nothing;

  perform 1 from public.adminrol
  where user_id = employee and role = 'staff' and negocio_id = business
  for update;
  if not found then
    raise invalid_parameter_value using message = 'La cuenta no está disponible para vincular';
  end if;

  insert into turnly_private.staff_assignment(staff_id, negocio_id, user_id)
    values (professional, business, employee)
    on conflict (staff_id) do update set user_id = excluded.user_id;

  delete from turnly_private.staff_invitation where staff_id = professional;

  if previous_employee is not null and previous_employee <> employee then
    delete from public.adminrol ar
    where ar.user_id = previous_employee
      and ar.negocio_id = business
      and ar.role = 'staff'
      and not exists (
        select 1
        from turnly_private.staff_assignment a
        where a.user_id = previous_employee and a.negocio_id = business
      );
  end if;
end;
$$;

revoke all on function public.turnly_set_staff_assignment(uuid, uuid, text),
  public.turnly_accept_staff_assignment(uuid) from public, anon;
grant execute on function public.turnly_set_staff_assignment(uuid, uuid, text),
  public.turnly_accept_staff_assignment(uuid) to authenticated;
