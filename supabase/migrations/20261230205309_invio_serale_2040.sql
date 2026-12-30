-- Notifiche delle 20:40 per "Partire bene" e "Non fermarsi".
-- Il job nasce SPENTO: finche' non viene acceso non parte nulla.

-- 0) Sicurezza: se la funzione del trigger non e' piu' quella letta il 30/12, ci si ferma.
do $$
begin
  if (select md5(prosrc) from pg_proc
      where oid = 'public.notify_push_on_client_notification()'::regprocedure)
     <> '34dfb2582e190fbdd80623d5a434c52f' then
    raise exception 'notify_push_on_client_notification e'' cambiata: rileggere prima di applicare';
  end if;
end $$;

-- 1) Il trigger inoltra al server anche i cinque tipi nuovi. I dieci esistenti restano.
create or replace function public.notify_push_on_client_notification()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  IF NEW.notification_type NOT IN ('nutritionist_comment', 'review_sent', 'holiday_replacement', 'plan_sent', 'diary_reminder', 'measurement_update', 'consultation_reminder_day_before', 'consultation_reminder_hour_before', 'control_visit_reminder_day_before', 'control_visit_reminder_hour_before', 'diary_start_checkin', 'diary_start_value', 'diary_pause_restart', 'diary_pause_not_perfect', 'diary_pause_progress') THEN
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
$function$;

-- 2) L'invio: chi, quando e quale notifica lo decide percorso_diario().
--    Titolo e testo qui servono alla campanella; quelli della push stanno nel server e sono gli stessi.
create function public.queue_diary_journey_notifications()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_inseriti integer;
begin
  -- Gira alle 18:40 e alle 19:40 UTC: agisce solo quando in Italia sono le 20 (ora legale e solare)
  if extract(hour from (now() at time zone 'Europe/Rome')) <> 20 then
    return 0;
  end if;

  insert into client_notifications
    (client_id, user_id, notification_type, reference_id, reference_table, title, body)
  select p.client_id, p.user_id, p.notifica, p.client_id, 'clients', t.titolo, t.testo
  from percorso_diario(v_oggi) p
  join (values
    ('diary_start_checkin',     'Come va con il piano?',
     'Racconta la giornata alla tua nutrizionista, anche se non è perfetta.'),
    ('diary_start_value',       'Il tuo diario fa la differenza',
     'Condividere la giornata aiuta la tua nutrizionista a seguirti meglio.'),
    ('diary_pause_restart',     'Riparti da oggi!',
     'Condividi la giornata con la tua nutrizionista.'),
    ('diary_pause_not_perfect', 'Non serve essere perfetti!',
     'Riprendi a condividere, un po'' alla volta.'),
    ('diary_pause_progress',    'Una pausa non cancella i tuoi progressi',
     'Riprendi da oggi, ritroviamo insieme il ritmo.')
  ) as t (tipo, titolo, testo) on t.tipo = p.notifica
  -- Solo chi ha l'app con le notifiche attive
  where exists (select 1 from client_devices d
                where d.client_id = p.client_id and d.disabled_at is null and d.permission_status = 'granted')
    -- Mai due volte la stessa notifica nello stesso giorno
    and not exists (select 1 from client_notifications n
                    where n.client_id = p.client_id
                      and n.notification_type = p.notifica
                      and n.created_at >= (v_oggi::timestamp at time zone 'Europe/Rome'));

  get diagnostics v_inseriti = row_count;
  return v_inseriti;
end;
$function$;

comment on function public.queue_diary_journey_notifications() is
  'Notifiche delle 20:40 di Partire bene e Non fermarsi. Scrive per i clienti veri: non chiamarla a mano tra le 20:00 e le 20:59.';

revoke all on function public.queue_diary_journey_notifications() from public, anon, authenticated;

-- 3) Il job serale, creato e spento nella stessa operazione.
select cron.alter_job(
  job_id := cron.schedule('diary-journey-app-2040', '40 18,19 * * *',
                          'select public.queue_diary_journey_notifications()'),
  active := false
);
