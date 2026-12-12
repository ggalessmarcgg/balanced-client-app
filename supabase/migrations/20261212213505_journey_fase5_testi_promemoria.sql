-- BOZZA, NON APPLICATA. Fase 5 della nuova customer journey · testi dei promemoria di consulenze e visite di controllo
-- (decisione di Alessandro del 12/12/2026). Preparata da Claude Code il 12/12/2026: la applica la chat di progetto via
-- MCP solo dopo l'approvazione esplicita di Alessandro; il file che entrerà nel repo deve restare identico allo script
-- applicato.
--
-- COSA CAMBIA
-- Solo il body della riga scritta in client_notifications dalle due funzioni della migrazione
-- 20261212212518_journey_fase5_promemoria_visite.sql. Per tutti e quattro i tipi diventa:
--   "Alle 16:00 in videochiamata con Camilla."
-- Prima: giorno prima "… con Camilla. Il link lo trovi nell'app." (consulenza) / "… con Camilla. Tieni a portata di mano
-- le misure." (controllo); un'ora prima "Alle 16:00 con Camilla: entra dall'app quando è il momento.".
-- Titoli invariati. Tutto il resto delle due funzioni è identico (selezione, finestre, telefoni, doppioni, permessi: i
-- revoke sono ripetuti). Nessun trigger, nessun job, nessuna funzione nuova: visit_reminder_first_name,
-- notify_push_on_client_notification e le due programmazioni pg_cron non si toccano.
--
-- EFFETTI A VALLE
-- - Cambia solo il testo salvato nelle righe create da qui in avanti; le righe già scritte restano com'erano.
-- - La push: il server degli agenti compone titolo e testo da sé, mai da title/body della riga. Perché push e riga
--   coincidano, lo stesso testo va usato nel server (balanced-client-agents, src/notifiche/core.js).
-- - Chi vede il body della riga: la campanella della web app (tutti i tipi) e le build dell'app già distribuite, che non
--   hanno ancora i quattro tipi tra quelli esclusi. La build nuova non li mostra.
-- - Senza nome della nutrizionista il testo è "Alle 16:00 in videochiamata con la tua nutrizionista.".

create or replace function public.queue_visit_reminders_day_before()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_inseriti integer;
begin
  -- Gira alle 16:00 e alle 17:00 UTC: agisce solo quando in Italia sono le 18 (ora legale e solare)
  if extract(hour from (now() at time zone 'Europe/Rome')) <> 18 then
    return 0;
  end if;

  insert into client_notifications
    (client_id, user_id, notification_type, reference_id, reference_table, title, body)
  select c.id, c.user_id, v.tipo, v.id, v.tabella,
         case v.tabella when 'appointments' then 'Domani la tua consulenza'
                        else 'Domani la tua visita di controllo' end,
         'Alle ' || to_char(v.start_time, 'HH24:MI') || ' in videochiamata con '
           || public.visit_reminder_first_name(np.full_name) || '.'
  from (
    select 'consultation_reminder_day_before'::text as tipo, 'appointments'::text as tabella,
           a.id, a.client_id, a.nutritionist_id, a.appointment_date as giorno, a.start_time
    from appointments a
    where a.status = 'scheduled'
      and a.client_id is not null
      and a.appointment_date = v_oggi + 1
    union all
    select 'control_visit_reminder_day_before', 'control_visits',
           cv.id, cv.client_id, cv.nutritionist_id, cv.scheduled_date, cv.start_time
    from control_visits cv
    join clients cc on cc.id = cv.client_id and cc.status = 'subscribed'
    where cv.status = 'scheduled'
      and cv.scheduled_date = v_oggi + 1
  ) v
  join clients c on c.id = v.client_id
  left join nutritionist_profiles np on np.id = v.nutritionist_id
  where c.user_id is not null
    and ((v.giorno + v.start_time) at time zone 'Europe/Rome') > now()
    and exists (select 1 from client_devices d
                where d.client_id = c.id and d.disabled_at is null and d.permission_status = 'granted')
    and not exists (select 1 from client_notifications n
                    where n.user_id = c.user_id
                      and n.notification_type = v.tipo
                      and n.reference_id = v.id
                      and n.created_at >= (v_oggi::timestamp at time zone 'Europe/Rome')
                      and n.created_at < ((v_oggi + 1)::timestamp at time zone 'Europe/Rome'));

  get diagnostics v_inseriti = row_count;
  return v_inseriti;
end;
$$;

revoke execute on function public.queue_visit_reminders_day_before() from public, anon, authenticated;

create or replace function public.queue_visit_reminders_hour_before()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_adesso timestamptz := now();
  v_oggi date := (v_adesso at time zone 'Europe/Rome')::date;
  v_inseriti integer;
begin
  insert into client_notifications
    (client_id, user_id, notification_type, reference_id, reference_table, title, body)
  select c.id, c.user_id, v.tipo, v.id, v.tabella,
         case v.tabella when 'appointments' then 'Tra un''ora la tua consulenza'
                        else 'Tra un''ora la tua visita di controllo' end,
         'Alle ' || to_char(v.start_time, 'HH24:MI') || ' in videochiamata con '
           || public.visit_reminder_first_name(np.full_name) || '.'
  from (
    select 'consultation_reminder_hour_before'::text as tipo, 'appointments'::text as tabella,
           a.id, a.client_id, a.nutritionist_id, a.start_time,
           ((a.appointment_date + a.start_time) at time zone 'Europe/Rome') as inizio
    from appointments a
    where a.status = 'scheduled'
      and a.client_id is not null
      -- la visita di un'ora dopo può cadere domani (esecuzioni dopo le 23:00): due giorni bastano
      and a.appointment_date between v_oggi and v_oggi + 1
    union all
    select 'control_visit_reminder_hour_before', 'control_visits',
           cv.id, cv.client_id, cv.nutritionist_id, cv.start_time,
           ((cv.scheduled_date + cv.start_time) at time zone 'Europe/Rome')
    from control_visits cv
    join clients cc on cc.id = cv.client_id and cc.status = 'subscribed'
    where cv.status = 'scheduled'
      and cv.scheduled_date between v_oggi and v_oggi + 1
  ) v
  join clients c on c.id = v.client_id
  left join nutritionist_profiles np on np.id = v.nutritionist_id
  where c.user_id is not null
    and v.inizio > v_adesso + interval '50 minutes'
    and v.inizio <= v_adesso + interval '60 minutes'
    and exists (select 1 from client_devices d
                where d.client_id = c.id and d.disabled_at is null and d.permission_status = 'granted')
    and not exists (select 1 from client_notifications n
                    where n.user_id = c.user_id
                      and n.notification_type = v.tipo
                      and n.reference_id = v.id
                      and n.created_at >= (v_oggi::timestamp at time zone 'Europe/Rome')
                      and n.created_at < ((v_oggi + 1)::timestamp at time zone 'Europe/Rome'));

  get diagnostics v_inseriti = row_count;
  return v_inseriti;
end;
$$;

revoke execute on function public.queue_visit_reminders_hour_before() from public, anon, authenticated;
