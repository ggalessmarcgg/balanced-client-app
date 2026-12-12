create or replace function public.rebook_free_appointment(
  p_client_id uuid, p_date date, p_start_time time
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $$
declare
  v_client  clients%rowtype;
  v_existing record;
  v_situazione text;
  v_nutr uuid;
  v_end time;
  v_now_rome timestamptz := now() at time zone 'Europe/Rome';
  v_day_count int;
  v_id uuid;
begin
  select * into v_client from clients where id = p_client_id;
  if not found then
    return jsonb_build_object('success', false, 'code', 'client_not_found');
  end if;
  if v_client.user_id is null or v_client.user_id is distinct from auth.uid() then
    return jsonb_build_object('success', false, 'code', 'not_authorized');
  end if;

  -- già in programma (idempotenza)
  select id, appointment_date, start_time, end_time into v_existing
  from appointments
  where client_id = p_client_id and status = 'scheduled'
    and ((appointment_date + start_time) at time zone 'Europe/Rome') + interval '24 hours' > now()
  order by appointment_date, start_time limit 1;
  if found then
    return jsonb_build_object('success', true, 'code', 'already_confirmed',
      'appointment', jsonb_build_object('id', v_existing.id, 'date', v_existing.appointment_date,
        'start_time', v_existing.start_time, 'end_time', v_existing.end_time));
  end if;

  -- idoneità: una sola regola
  v_situazione := public.stato_accesso(v_client)->>'situazione';
  if v_situazione is distinct from 'annullata_con_preavviso' then
    return jsonb_build_object('success', false, 'code', 'not_eligible', 'situazione', v_situazione);
  end if;

  v_nutr := v_client.nutritionist_id;
  if v_nutr is null or not exists (
    select 1 from nutritionist_profiles where id = v_nutr and is_active) then
    return jsonb_build_object('success', false, 'code', 'no_nutritionist');
  end if;

  if p_date is null or p_start_time is null then
    return jsonb_build_object('success', false, 'code', 'missing_parameters');
  end if;
  if p_date < v_now_rome::date or (p_date = v_now_rome::date and p_start_time <= v_now_rome::time) then
    return jsonb_build_object('success', false, 'code', 'slot_in_past');
  end if;

  perform pg_advisory_xact_lock(hashtext(v_nutr::text || '|' || p_date::text));
  perform pg_advisory_xact_lock(hashtext(v_nutr::text || '|' || p_date::text || '|' || p_start_time::text));

  select count(*) into v_day_count from appointments
  where nutritionist_id = v_nutr and appointment_date = p_date and status <> 'cancelled';
  if v_day_count >= 2 then
    return jsonb_build_object('success', false, 'code', 'day_full');
  end if;
  if check_appointment_conflict(v_nutr, p_date, p_start_time) then
    return jsonb_build_object('success', false, 'code', 'slot_taken');
  end if;
  if not (get_nutritionist_available_slots_v2(v_nutr) @> jsonb_build_array(
      jsonb_build_object('date', to_char(p_date, 'YYYY-MM-DD'), 'time', to_char(p_start_time, 'HH24:MI')))) then
    return jsonb_build_object('success', false, 'code', 'slot_unavailable');
  end if;

  v_end := p_start_time + interval '1 hour';
  insert into appointments (client_id, nutritionist_id, appointment_date, start_time, end_time, status)
  values (p_client_id, v_nutr, p_date, p_start_time, v_end, 'scheduled')
  returning id into v_id;

  return jsonb_build_object('success', true, 'code', 'confirmed',
    'appointment', jsonb_build_object('id', v_id, 'date', p_date, 'start_time', p_start_time, 'end_time', v_end));
end;
$$;

revoke all on function public.rebook_free_appointment(uuid, date, time) from public, anon;
grant execute on function public.rebook_free_appointment(uuid, date, time) to authenticated, service_role;
