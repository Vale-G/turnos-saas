alter table public.staff add constraint staff_id_negocio_key unique (id, negocio_id);
-- Preserve legacy rows during activation while rejecting new mismatched blocks.
alter table public.bloqueo add constraint bloqueo_staff_negocio_fkey
  foreign key (staff_id, negocio_id) references public.staff(id, negocio_id) not valid;

create table turnly_private.staff_assignment (
  staff_id uuid primary key,
  negocio_id uuid not null,
  user_id uuid not null references public.adminrol(user_id) on delete cascade,
  foreign key (staff_id, negocio_id) references public.staff(id, negocio_id) on delete cascade
);
alter table turnly_private.staff_assignment enable row level security;
revoke all on turnly_private.staff_assignment from public, anon, authenticated;
create index staff_assignment_user_idx on turnly_private.staff_assignment(user_id, negocio_id);

create table turnly_private.staff_invitation (
  staff_id uuid primary key,
  negocio_id uuid not null,
  email text not null,
  expires_at timestamptz not null,
  foreign key (staff_id, negocio_id) references public.staff(id, negocio_id) on delete cascade
);
alter table turnly_private.staff_invitation enable row level security;
revoke all on turnly_private.staff_invitation from public, anon, authenticated;
create index staff_invitation_email_idx on turnly_private.staff_invitation(email);

create function turnly_private.can_operate_professional(business uuid, professional uuid)
returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select turnly_private.can_manage_business(business) or exists (
    select 1 from turnly_private.staff_assignment a
    join public.adminrol ar on ar.user_id = a.user_id
      and ar.negocio_id = a.negocio_id and ar.role = 'staff'
    where a.user_id = (select auth.uid()) and a.negocio_id = business and a.staff_id = professional
  );
$$;
revoke all on function turnly_private.can_operate_professional(uuid,uuid) from public, anon;
grant execute on function turnly_private.can_operate_professional(uuid,uuid) to authenticated;

-- Managers propose access. Provisioning requires the employee's confirmation.
create function public.turnly_set_staff_assignment(business uuid, professional uuid, account_email text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  email_key text := lower(btrim(account_email));
begin
  if auth.uid() is null or not turnly_private.can_manage_business(business) then
    raise insufficient_privilege using message = 'Sin permiso para gestionar este equipo';
  end if;

  perform 1 from public.staff where id = professional and negocio_id = business for update;
  if not found then
    raise insufficient_privilege using message = 'Profesional fuera del equipo';
  end if;

  if account_email is null then
    delete from turnly_private.staff_assignment where staff_id = professional;
    delete from turnly_private.staff_invitation where staff_id = professional;
    return;
  end if;

  if length(email_key) > 254 or email_key !~ '^[^@[:space:]]+@[^@[:space:]]+$' then
    raise invalid_parameter_value using message = 'Correo inválido';
  end if;
  insert into turnly_private.staff_invitation(staff_id, negocio_id, email, expires_at)
    values (professional, business, email_key, now() + interval '7 days')
    on conflict (staff_id) do update set email = excluded.email, expires_at = excluded.expires_at;
end;
$$;

create function public.turnly_accept_staff_assignment(professional uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  employee uuid := auth.uid();
  business uuid;
begin
  if employee is null then
    raise insufficient_privilege using message = 'Sin sesión';
  end if;

  perform 1 from public.staff where id = professional for update;
  select i.negocio_id into business
    from turnly_private.staff_invitation i
    join auth.users u on u.id = employee and lower(u.email) = i.email and u.email_confirmed_at is not null
    where i.staff_id = professional and i.expires_at > now();
  if not found then
    raise insufficient_privilege using message = 'La invitación no está disponible';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(employee::text, 0));
  if exists (select 1 from public.negocio where owner_id = employee) then
    raise invalid_parameter_value using message = 'La cuenta no está disponible para vincular';
  end if;

  insert into public.adminrol(user_id, role, negocio_id)
    values (employee, 'staff', business) on conflict (user_id) do nothing;
  perform 1 from public.adminrol where user_id = employee and role = 'staff'
    and negocio_id = business for update;
  if not found then
    raise invalid_parameter_value using message = 'La cuenta no está disponible para vincular';
  end if;

  insert into turnly_private.staff_assignment(staff_id, negocio_id, user_id)
    values (professional, business, employee)
    on conflict (staff_id) do update set user_id = excluded.user_id;
  delete from turnly_private.staff_invitation where staff_id = professional;
end;
$$;

create function public.turnly_list_staff_assignments(business uuid)
returns table(staff_id uuid, email text, pending_email text) language sql stable security definer set search_path = pg_catalog as $$
  select s.id, u.email::text, i.email
  from public.staff s
  left join turnly_private.staff_assignment a on a.staff_id = s.id
  left join public.adminrol ar on ar.user_id = a.user_id and ar.negocio_id = a.negocio_id and ar.role = 'staff'
  left join auth.users u on u.id = ar.user_id
  left join turnly_private.staff_invitation i on i.staff_id = s.id and i.expires_at > now()
  where s.negocio_id = business and (select auth.uid()) is not null
    and turnly_private.can_manage_business(business) and (u.id is not null or i.staff_id is not null);
$$;

create function public.turnly_pending_staff_assignments()
returns table(staff_id uuid, professional text, business text) language sql stable security definer set search_path = pg_catalog as $$
  select i.staff_id, s.nombre, n.nombre from turnly_private.staff_invitation i
  join auth.users u on u.id = (select auth.uid()) and lower(u.email) = i.email and u.email_confirmed_at is not null
  join public.staff s on s.id = i.staff_id
  join public.negocio n on n.id = i.negocio_id
  where i.expires_at > now();
$$;

revoke all on function public.turnly_set_staff_assignment(uuid,uuid,text),
  public.turnly_list_staff_assignments(uuid), public.turnly_pending_staff_assignments(),
  public.turnly_accept_staff_assignment(uuid) from public, anon;
grant execute on function public.turnly_set_staff_assignment(uuid,uuid,text),
  public.turnly_list_staff_assignments(uuid), public.turnly_pending_staff_assignments(),
  public.turnly_accept_staff_assignment(uuid) to authenticated;

alter policy turno_tenant_select on public.turno
  using (turnly_private.can_operate_professional(negocio_id, staff_id) or cliente_id = (select auth.uid()));
alter policy turno_operator_insert on public.turno
  with check (turnly_private.can_operate_professional(negocio_id, staff_id));
alter policy turno_operator_update on public.turno
  using (turnly_private.can_operate_professional(negocio_id, staff_id))
  with check (turnly_private.can_operate_professional(negocio_id, staff_id));

alter policy bloqueo_operator_all on public.bloqueo
  using (turnly_private.can_operate_professional(negocio_id, staff_id))
  with check (turnly_private.can_operate_professional(negocio_id, staff_id));

alter policy bloquehorario_operator_all on public.bloquehorario
  using (turnly_private.can_manage_business(negocio_id))
  with check (turnly_private.can_manage_business(negocio_id));
create policy bloquehorario_team_read on public.bloquehorario for select to authenticated
  using (turnly_private.can_access_business(negocio_id));

alter policy clientenota_operator_all on public.clientenota
  using (turnly_private.can_manage_business(negocio_id))
  with check (turnly_private.can_manage_business(negocio_id));
