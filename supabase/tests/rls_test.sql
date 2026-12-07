-- Teste de isolamento entre usuários. Falha com exceção se algo vazar.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.dev'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.dev');

do $$ begin
  assert (select count(*) from public.workout_templates where user_id = '11111111-1111-1111-1111-111111111111') = 4, 'seed templates';
  assert (select count(*) from public.template_exercises where user_id = '11111111-1111-1111-1111-111111111111') = 22, 'seed template exercises';
  assert (select count(*) from public.exercises where user_id = '11111111-1111-1111-1111-111111111111') = 22, 'seed exercises (dedup)';
  assert (select count(*) from public.body_measurements where user_id = '11111111-1111-1111-1111-111111111111' and is_estimate) = 2, 'estimates';
  assert (select height_cm from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 165, 'profile';
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
declare v_other uuid; v_sess uuid; v_ex uuid; n int;
begin
  assert (select count(*) from public.profiles) = 1, 'A sees only own profile';
  assert (select count(*) from public.exercises) = 22, 'A sees own exercises';
  assert (select count(*) from public.audit_log) > 0, 'A sees own audit';

  insert into public.workout_sessions (name) values ('Upper A') returning id into v_sess;
  select id into v_ex from public.exercises limit 1;
  insert into public.workout_sets (session_id, exercise_id, reps, weight_kg) values (v_sess, v_ex, 10, 40);
  update public.body_measurements set value = 66 where metric = 'weight';
  assert (select count(*) from public.audit_log where table_name = 'body_measurements' and action = 'update') = 1, 'update audited';

  -- não pode inserir em nome de outro usuário
  begin
    insert into public.water_logs (user_id, amount_ml) values ('22222222-2222-2222-2222-222222222222', 300);
    raise exception 'LEAK: inserted for other user';
  exception when insufficient_privilege then null; end;

  -- não pode escrever na auditoria
  begin
    insert into public.audit_log (user_id, table_name, action) values (auth.uid(), 'x', 'insert');
    raise exception 'LEAK: wrote audit';
  exception when insufficient_privilege then null; end;
end $$;

-- obtém um id do usuário B como superusuário para tentar referenciar
reset role;
create temp table b_ids as select (select id from public.exercises where user_id = '22222222-2222-2222-2222-222222222222' limit 1) ex_id;
grant select on b_ids to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
declare v_sess uuid; v_b uuid; n int;
begin
  select ex_id into v_b from b_ids;
  select id into v_sess from public.workout_sessions limit 1;
  -- FK composta impede referenciar exercício de outro usuário
  begin
    insert into public.workout_sets (session_id, exercise_id, reps) values (v_sess, v_b, 5);
    raise exception 'LEAK: referenced other user exercise';
  exception when foreign_key_violation then null; end;

  update public.exercises set name = 'hack' where id = v_b;
  get diagnostics n = row_count;
  assert n = 0, 'cannot update other user rows';
  delete from public.exercises where id = v_b;
  get diagnostics n = row_count;
  assert n = 0, 'cannot delete other user rows';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.workout_sessions) = 0, 'B cannot see A sessions';
  assert (select count(*) from public.workout_sets) = 0, 'B cannot see A sets';
  assert (select count(*) from public.exercises where name = 'hack') = 0, 'B rows untouched';
  assert (select count(*) from public.audit_log where table_name = 'workout_sessions') = 0, 'B cannot see A audit';
end $$;

-- storage
insert into storage.objects (bucket_id, name) values ('progress-photos', '22222222-2222-2222-2222-222222222222/2026/front.jpg');
do $$ begin
  begin
    insert into storage.objects (bucket_id, name) values ('progress-photos', '11111111-1111-1111-1111-111111111111/x.jpg');
    raise exception 'LEAK: storage write to other folder';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from storage.objects) = 0, 'A cannot list B photos';
end $$;

-- anon não vê nada
reset role;
set role anon;
do $$ begin
  begin
    perform 1 from public.profiles;
    raise exception 'LEAK: anon read profiles';
  exception when insufficient_privilege then null; end;
end $$;

-- exclusão de conta remove tudo
reset role;
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.exercises where user_id = '11111111-1111-1111-1111-111111111111') = 0, 'cascade delete';
  assert (select count(*) from public.audit_log where user_id = '11111111-1111-1111-1111-111111111111') = 0, 'cascade audit';
end $$;
select 'ALL RLS TESTS PASSED' as result;
