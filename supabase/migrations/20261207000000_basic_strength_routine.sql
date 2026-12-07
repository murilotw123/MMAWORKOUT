-- =============================================================================
-- PROJECT 15 — rotina "Força Básica para Lutadores" como rotina inicial de novas contas.
-- Upper/Lower 4x/semana (agachamento, supino, terra, desenvolvimento + barras,
-- remadas, carregada e core), PSE máx. 8, cadência nas notas de cada exercício.
-- Contas existentes não são alteradas: use "Ver e aplicar" em Treinos → Rotina.
-- =============================================================================

create or replace function public.seed_project15(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tpl uuid;
  v_ex record;
  v_pos int;
  v_ex_id uuid;
  v_plan jsonb := '[
  {
    "name": "A · Agachamento",
    "weekday": 2,
    "items": [
      [
        "Agachamento livre",
        "Quadríceps",
        "Barra",
        4,
        5,
        6,
        180,
        "Exercício principal · Cadência 3010 · PSE 8"
      ],
      [
        "Leg press",
        "Quadríceps",
        "Máquina",
        3,
        10,
        12,
        90,
        "Cadência 2010 · PSE 8 · joelhos a ~90°, lombar no encosto"
      ],
      [
        "Mesa flexora",
        "Posteriores",
        "Máquina",
        3,
        10,
        12,
        75,
        "Cadência 2011 · PSE 8"
      ],
      [
        "Panturrilha",
        "Panturrilhas",
        "Máquina",
        3,
        12,
        15,
        60,
        "Cadência 2011 · PSE 7"
      ],
      [
        "Prancha",
        "Abdômen",
        "Peso corporal",
        3,
        30,
        45,
        60,
        "Reps = segundos · PSE 7"
      ]
    ]
  },
  {
    "name": "B · Supino",
    "weekday": 4,
    "items": [
      [
        "Supino reto com barra",
        "Peito",
        "Barra",
        4,
        5,
        6,
        180,
        "Exercício principal · Cadência 3010 · PSE 8"
      ],
      [
        "Barra fixa",
        "Costas",
        "Peso corporal",
        4,
        5,
        8,
        120,
        "Cadência 2010 · PSE 8 · use assistência (máquina/elástico) se precisar"
      ],
      [
        "Supino inclinado com halteres",
        "Peito",
        "Halteres",
        3,
        8,
        10,
        90,
        "Cadência 2010 · PSE 8"
      ],
      [
        "Remada curvada com barra",
        "Costas",
        "Barra",
        3,
        8,
        10,
        90,
        "Cadência 2011 · PSE 8 · coluna neutra"
      ],
      [
        "Rosca direta",
        "Bíceps",
        "Barra",
        2,
        10,
        12,
        60,
        "Cadência 2010 · PSE 7"
      ],
      [
        "Tríceps na polia",
        "Tríceps",
        "Polia",
        2,
        10,
        12,
        60,
        "Cadência 2010 · PSE 7"
      ]
    ]
  },
  {
    "name": "C · Terra",
    "weekday": 5,
    "items": [
      [
        "Levantamento terra",
        "Posteriores",
        "Barra",
        4,
        4,
        5,
        180,
        "Exercício principal · Cadência 20X1 (subida explosiva) · PSE 8"
      ],
      [
        "Hack squat",
        "Quadríceps",
        "Máquina",
        3,
        8,
        10,
        120,
        "Cadência 2010 · PSE 8"
      ],
      [
        "Levantamento terra romeno",
        "Posteriores",
        "Barra",
        3,
        8,
        10,
        90,
        "Stiff · Cadência 3010 · PSE 7"
      ],
      [
        "Farmer''s walk",
        "Pegada e core",
        "Halteres",
        3,
        30,
        40,
        90,
        "Reps = metros · halter pesado em cada mão · PSE 7"
      ],
      [
        "Abdominal na polia",
        "Abdômen",
        "Polia",
        3,
        10,
        12,
        60,
        "Cadência 2010 · PSE 7 · alternativa: elevação de pernas"
      ]
    ]
  },
  {
    "name": "D · Desenvolvimento",
    "weekday": 6,
    "items": [
      [
        "Desenvolvimento militar em pé",
        "Ombros",
        "Barra",
        4,
        5,
        6,
        150,
        "Exercício principal · Cadência 2010 · PSE 8"
      ],
      [
        "Remada unilateral com halter",
        "Costas",
        "Halteres",
        4,
        8,
        10,
        90,
        "Cada lado · Cadência 2011 · PSE 8"
      ],
      [
        "Puxada frontal",
        "Costas",
        "Polia",
        3,
        8,
        10,
        90,
        "Cadência 2011 · PSE 8"
      ],
      [
        "Supino com halteres",
        "Peito",
        "Halteres",
        3,
        8,
        10,
        90,
        "Cadência 2010 · PSE 8"
      ],
      [
        "Elevação lateral",
        "Ombros",
        "Halteres",
        3,
        12,
        15,
        60,
        "Cadência 2011 · PSE 7"
      ],
      [
        "Hiperextensão lombar",
        "Lombar",
        "Banco romano",
        3,
        12,
        15,
        60,
        "Cadência 2011 · PSE 7"
      ]
    ]
  }
]'::jsonb;
  v_t jsonb;
  v_item jsonb;
begin
  insert into public.profiles (
    id, project_name, height_cm, reference_weight_kg, reference_weight_is_estimate,
    estimated_body_fat_pct, target_body_fat_pct, sports, fight_sessions_per_week,
    strength_days, protein_target_min_g, protein_target_max_g, plan_months, nutrition_phase
  ) values (
    p_user, 'PROJECT 15', 165, 65, true, 20, 15, array['bjj', 'muay_thai'], 5,
    array[2, 4, 5, 6]::smallint[], 120, 140, 9, 'observation'
  ) on conflict (id) do nothing;

  -- Evita duplicar se já houver dados
  if exists (select 1 from public.exercises where user_id = p_user) then
    return;
  end if;

  foreach v_t in array (select array_agg(e) from jsonb_array_elements(v_plan) e) loop
    insert into public.workout_templates (user_id, name, weekday, position)
    values (p_user, v_t->>'name', (v_t->>'weekday')::smallint, (v_t->>'weekday')::smallint)
    returning id into v_tpl;

    v_pos := 0;
    for v_item in select * from jsonb_array_elements(v_t->'items') loop
      select id into v_ex_id from public.exercises where user_id = p_user and name = v_item->>0;
      if v_ex_id is null then
        insert into public.exercises (user_id, name, muscle_group, equipment)
        values (p_user, v_item->>0, v_item->>1, v_item->>2)
        returning id into v_ex_id;
      end if;
      insert into public.template_exercises (user_id, template_id, exercise_id, position, sets, rep_min, rep_max, rest_seconds, notes)
      values (p_user, v_tpl, v_ex_id, v_pos, (v_item->>3)::smallint, (v_item->>4)::smallint, (v_item->>5)::smallint, (v_item->>6)::smallint, v_item->>7);
      v_pos := v_pos + 1;
    end loop;
  end loop;

  insert into public.body_measurements (user_id, measured_on, metric, value, unit, method, is_estimate, notes) values
    (p_user, current_date, 'height', 165, 'cm', 'Autodeclarado', false, 'Dado inicial do perfil.'),
    (p_user, current_date, 'weight', 65, 'kg', 'Autodeclarado (aproximado)', true, 'Referência inicial aproximada — não é uma pesagem.'),
    (p_user, current_date, 'body_fat', 20, '%', 'Estimativa autodeclarada', true, 'Estimativa inicial — não é uma medição.');

  insert into public.goals (user_id, title, description, category, horizon, metric, unit, direction, start_value, target_value, start_date, due_date) values
    (p_user, 'Aproximar-se de ~15% de gordura corporal',
     'Meta principal, priorizando saúde, desempenho nas lutas e sustentabilidade. Valor inicial (20%) é uma estimativa, não uma medição.',
     'primary', '9m', 'body_fat', '%', 'decrease', 20, 15, current_date, current_date + interval '9 months'),
    (p_user, 'Fase de observação alimentar',
     'Registrar a alimentação em pelo menos 5 dias por semana durante 30 dias, sem déficit calórico, para conhecer a ingestão habitual.',
     'secondary', '30d', 'food_logged_days', 'dias', 'increase', 0, 21, current_date, current_date + interval '30 days'),
    (p_user, 'Medir a circunferência abdominal',
     'A cintura ainda não foi medida. Registrar a primeira medição com fita métrica, na altura do umbigo, em jejum.',
     'secondary', '7d', 'waist_measured', 'medições', 'increase', 0, 1, current_date, current_date + interval '7 days');
end;
$$;

revoke all on function public.seed_project15(uuid) from public, anon, authenticated;
