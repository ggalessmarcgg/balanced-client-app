-- BOZZA, NON APPLICATA. Fase 5 della nuova customer journey · promemoria push di consulenze e visite di controllo
-- (contratto delle notifiche v0.4, decisioni di Alessandro del 12/12/2026; censimento
-- ~/Desktop/censimenti-app/censimento-fase5-promemoria-push.md). Preparata da Claude Code il 12/12/2026: la applica la
-- chat di progetto via MCP solo dopo l'approvazione esplicita di Alessandro; il file che entrerà nel repo
-- (supabase/migrations/<versione>_promemoria_visite.sql) deve restare identico allo script applicato.
-- Solo additiva: nessuna tabella o colonna nuova, nessun drop, nessuna modifica a funzioni o job esistenti tranne
-- l'elenco dei tipi nel trigger che inoltra le righe al server degli agenti (punto 4).
--
-- COSA FA
-- 1. Quattro tipi nuovi di client_notifications (notification_type è testo libero, senza vincolo CHECK: non c'è nulla
--    da alterare, i tipi nascono con le righe):
--      consultation_reminder_day_before, consultation_reminder_hour_before,
--      control_visit_reminder_day_before, control_visit_reminder_hour_before.
-- 2. queue_visit_reminders_day_before(): alle 18:00 italiane una riga per ogni consulenza (appointments, scheduled,
--    con client_id) e per ogni visita di controllo (control_visits scheduled, solo clienti subscribed) di DOMANI.
-- 3. queue_visit_reminders_hour_before(): ogni 10 minuti una riga per ogni consulenza e visita di controllo che inizia
--    tra 50 e 60 minuti (oltre 50, fino a 60 compresi).
--    Per entrambe: solo clienti con user_id e almeno un telefono attivo con il permesso concesso (client_devices); solo
--    visite con data e ora future; nessun doppione (stesso tipo, stesso riferimento, stesso giorno italiano);
--    reference_table / reference_id = la visita; title e body = il testo della push (contratto §2) con il nome di
--    battesimo della nutrizionista DELLA VISITA e l'orario d'inizio; per i controlli sempre "visita di controllo",
--    anche per il primo (is_initial).
-- 4. I quattro tipi aggiunti all'elenco di notify_push_on_client_notification (solo l'elenco: il resto della funzione
--    è identico a quello in produzione, riletto il 12/12/2026).
-- 5. Due programmazioni pg_cron create SPENTE (active = false): si accendono a parte, dopo server e app.
--
-- OGGETTI TOCCATI E CONSUMATORI DI client_notifications (verifica in sola lettura del 12/12/2026)
-- - Trigger sulla tabella: uno solo, trg_notify_push_on_client_notification (AFTER INSERT) → POST /v1/notifiche/evento
--   del server degli agenti. Con questa migrazione inoltra anche i quattro tipi. FINCHÉ IL SERVER NON LI CONOSCE
--   (balanced-client-agents, src/notifiche/core.js: TIPI e componiPush) risponde `senza_push`: nessuna push, nessuna
--   riga in push_delivery_events. Il server compone il testo da sé (mai title/body della riga): deve leggere la visita
--   (orario, nutrizionista) e produrre gli stessi testi scritti qui.
-- - Policy RLS: invariate. Il cliente legge e aggiorna (viewed_at, clicked_at) le proprie righe; le funzioni scrivono
--   come SECURITY DEFINER, come queue_native_diary_reminders.
-- - Catena delle push web (queue_push_notifications → send-push-notification → push_subscriptions): NON parte da
--   client_notifications. La chiamano in modo esplicito i trigger delle tabelle di origine (daily_submissions,
--   client_reviews, nutritionist_holidays, holiday_replacements, goal_comments, meal_plan_food_suggestions) e le
--   funzioni dei promemoria (weight-reminder, measurements-reminder, daily-diary-reminder). Queste righe non producono
--   alcuna push web.
-- - Campanella della web app (Lovable, src/hooks/useNotifications.ts): legge TUTTI i tipi degli ultimi 7 giorni, senza
--   elenco, e mostra title e body della riga; un tipo che non conosce non porta da nessuna parte al tocco. Chi usa
--   anche la web app vedrà quindi queste righe nella sua campanella (come già oggi diary_reminder e
--   measurement_update), con il pallino dei non letti.
-- - Campanella dell'app nativa: le build già distribuite (fino alla 1.0.0 attuale) mostrano un tipo sconosciuto con
--   title e body della riga e accendono il pallino; la build con i quattro tipi tra quelli esclusi le nasconde.
--   Al tocco della push le build già distribuite aprono solo l'app (destinazione "appuntamenti" sconosciuta).
-- - queue_native_diary_reminders: il suo controllo dei doppioni guarda solo diary_reminder; nessun effetto.
-- - get_diario_stats: legge client_notifications (conteggi del diario); queste righe hanno altri tipi.
-- - CRM e dashboard: nessuna lettura di client_notifications nei due repo.
-- - appointments e control_visits: solo lette. Nessun segno d'invio sulle visite: la guardia è la riga stessa.
--
-- EFFETTI A VALLE E LIMITI NOTI
-- - Volume (numeri del 12/12): 22 consulenze e 150 visite di controllo nei prossimi 14 giorni, di cui 2 e 65 con un
--   telefono attivo → circa 5 righe al giorno per tipo di promemoria, altrettante chiamate pg_net al server.
-- - Chi prenota dopo le 18:00 per il giorno dopo non riceve il promemoria del giorno prima; chi prenota o viene
--   spostato a meno di 50 minuti dall'inizio non riceve quello di un'ora prima.
-- - Visita spostata dopo il promemoria del giorno prima: alla nuova data il promemoria riparte (giorno diverso);
--   spostata nello stesso giorno dopo quello di un'ora prima: non riparte (stesso tipo, riferimento e giorno).
-- - Se un'esecuzione dei 10 minuti salta, le visite di quella finestra restano senza promemoria (nessun recupero).
-- - Il TTL dei promemoria sul server è 4 ore e la categoria Android "Promemoria" ha importanza normale: valgono anche
--   per "tra un'ora" finché il server non li distingue.
-- - Gli stati non bastano (molte righe scheduled con data passata): la selezione usa sempre data e ora.
-- - Nessun indice nuovo: il controllo dei doppioni filtra per user_id (indice idx_client_notifications_user_viewed).
--
-- ORDINE DI MESSA IN OPERA PROPOSTO: server degli agenti con i quattro tipi → build dell'app con i tipi esclusi dalla
-- campanella e la destinazione "appuntamenti" → questa migrazione → accensione dei due job (cron.alter_job, a parte).

-- ---------------------------------------------------------------------------------------------------------------------
-- 0. Nome di battesimo della nutrizionista: stessa regola del server (src/notifiche/core.js, nomeDiBattesimo): via il
--    titolo, prima parola; senza nome "la tua nutrizionista" (i testi lo usano dopo "con").
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.visit_reminder_first_name(p_full_name text)
returns text
language sql
immutable
set search_path = public
as $$
  select coalesce(
    (select t
       from unnest(regexp_split_to_array(btrim(coalesce(p_full_name, '')), '\s+')) with ordinality as u(t, i)
      where t <> '' and t !~* '^(dott\.?(ssa)?|dr\.?(ssa)?|prof\.?(ssa)?)$'
      order by i
      limit 1),
    'la tua nutrizionista');
$$;

revoke execute on function public.visit_reminder_first_name(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- 1. Promemoria del giorno prima (18:00 italiane)
-- ---------------------------------------------------------------------------------------------------------------------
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
           || public.visit_reminder_first_name(np.full_name)
           || case v.tabella when 'appointments' then '. Il link lo trovi nell''app.'
                             else '. Tieni a portata di mano le misure.' end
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

-- ---------------------------------------------------------------------------------------------------------------------
-- 2. Promemoria di un'ora prima (ogni 10 minuti): visite che iniziano tra 50 e 60 minuti da adesso
-- ---------------------------------------------------------------------------------------------------------------------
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
         'Alle ' || to_char(v.start_time, 'HH24:MI') || ' con '
           || public.visit_reminder_first_name(np.full_name)
           || ': entra dall''app quando è il momento.'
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

-- ---------------------------------------------------------------------------------------------------------------------
-- 3. Trigger che inoltra le righe al server degli agenti: SOLO i quattro tipi aggiunti all'elenco; il resto è la
--    definizione in produzione (migrazione 20261029200004 del repo degli agenti, riletta da pg_proc il 12/12/2026).
--    I permessi restano quelli di oggi (postgres, service_role).
-- ---------------------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_push_on_client_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  IF NEW.notification_type NOT IN ('nutritionist_comment', 'review_sent', 'holiday_replacement', 'plan_sent', 'diary_reminder', 'measurement_update', 'consultation_reminder_day_before', 'consultation_reminder_hour_before', 'control_visit_reminder_day_before', 'control_visit_reminder_hour_before') THEN
    RETURN NEW;
  END IF;
  BEGIN
    SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'notifiche_push_url' LIMIT 1;
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'notifiche_push_secret' LIMIT 1;
    IF v_url IS NULL OR v_secret IS NULL OR v_url = '' OR v_secret = '' THEN
      RAISE WARNING 'notify_push_on_client_notification: segreti notifiche_push_url/notifiche_push_secret assenti nel Vault, push non richiesta per %', NEW.id;
      RETURN NEW;
    END IF;
    PERFORM net.http_post(
      url := v_url,
      body := jsonb_build_object('notification_id', NEW.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'X-Notifiche-Secret', v_secret, 'X-Request-Id', 'cn-' || NEW.id::text),
      timeout_milliseconds := 30000
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_push_on_client_notification: chiamata non accodata per % (%)', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 4. Programmazioni pg_cron (1.6), create SPENTE nella stessa transazione: nessuna esecuzione finché non si accendono
--    con cron.alter_job(<jobid>, active := true), a parte e dopo approvazione.
-- ---------------------------------------------------------------------------------------------------------------------
select cron.schedule(
  'visit-reminder-day-before-1800',
  '0 16,17 * * *',
  $$select public.queue_visit_reminders_day_before()$$
);
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'visit-reminder-day-before-1800'),
  active := false
);

select cron.schedule(
  'visit-reminder-hour-before-10min',
  '*/10 * * * *',
  $$select public.queue_visit_reminders_hour_before()$$
);
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'visit-reminder-hour-before-10min'),
  active := false
);
