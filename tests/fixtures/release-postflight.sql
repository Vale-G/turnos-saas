-- Synthetic data for the isolated release-manifest test.
begin;
insert into auth.users(id,email,email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000002','owner-b@example.test',now()),
  ('10000000-0000-4000-8000-000000000003','employee-a@example.test',now()),
  ('10000000-0000-4000-8000-000000000004','customer@example.test',now());
insert into public.negocio(id,owner_id,nombre,slug) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Comercio B','ensayo-b');
update public.negocio set dias_laborales=array[0,1,2,3,4,5,6]::smallint[], hora_apertura='08:00',hora_cierre='20:00'
  where id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002');
insert into public.staff(id,negocio_id,nombre) values
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Profesional A1'),
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Profesional A2'),
  ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','Profesional B');
insert into public.servicio(id,negocio_id,nombre,precio,duracion) values
  ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Consulta A',1000,30),
  ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Consulta B',1000,30);
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select public.turnly_set_staff_assignment('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','employee-a@example.test');
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select public.turnly_accept_staff_assignment('30000000-0000-4000-8000-000000000001');
set local role service_role;
select turno_id as booking_a, manage_token as token_a from public.turnly_book_with_policy(
  '20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
  current_date+2,'10:00','10000000-0000-4000-8000-000000000004','Cliente QA','+5491112345678','customer@example.test',false) \gset
select turno_id from public.turnly_book_with_policy(
  '20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002',
  current_date+2,'10:00',null,'Cliente QA','+5491112345678','customer@example.test',false);
select turno_id from public.turnly_book_with_policy(
  '20000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003',
  current_date+2,'10:00',null,'Cliente QA','+5491112345678','customer@example.test',false);
select set_config('turnly.test_booking', :'booking_a', true) as ignored \gset
set local role authenticated;
do $$
begin
  if (select count(*) from public.turno) <> 1 or not exists (
    select 1 from public.turno where id=current_setting('turnly.test_booking')::uuid
  ) then raise exception 'Aislamiento del empleado incorrecto'; end if;
  begin
    update public.turno set pago_estado='cobrado' where id=current_setting('turnly.test_booking')::uuid;
    raise exception 'El empleado pudo cobrar';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
do $$
begin
  if (select count(*) from public.turno) <> 1 or exists (
    select 1 from public.turno where id=current_setting('turnly.test_booking')::uuid
  ) then raise exception 'Aislamiento entre propietarios incorrecto'; end if;
end $$;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000004';
do $$
begin
  if (select count(*) from public.turno) <> 1 or not exists (
    select 1 from public.turno where id=current_setting('turnly.test_booking')::uuid
  ) then raise exception 'Acceso del cliente incorrecto'; end if;
end $$;
set local role service_role;
select public.turnly_reschedule_public_booking(:'booking_a', :'token_a', current_date+2, '11:00',
  '30000000-0000-4000-8000-000000000001') as moved \gset
\if :moved
\else
  do $$ begin raise exception 'Falló la reprogramación pública'; end $$;
\endif
select public.turnly_cancel_public_booking(:'booking_a', :'token_a') as cancelled \gset
\if :cancelled
\else
  do $$ begin raise exception 'Falló la cancelación pública'; end $$;
\endif
rollback;
