-- Nuova customer journey · Fase 2 (10/12/2026): diari condivisi fuori dal percorso.
-- Solo aggiuntiva: nessuna funzione o codice del CRM modificati.

-- 1. Nuovo stato ammesso della giornata.
alter table public.daily_submissions drop constraint if exists daily_submissions_status_check;
alter table public.daily_submissions add constraint daily_submissions_status_check
  check (status = any (array['draft'::text, 'submitted'::text, 'outside_path'::text]));

-- 2. Regola di accesso: indicazione "diario nel percorso" (vera solo per gli abbonati).
create or replace function public.stato_accesso(c public.clients)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  -- Soglie della regola (modificabili qui senza nuove build dell'app)
  v_paracadute  constant interval := interval '24 hours'; -- in programma oltre questo tempo dall'inizio = svolta
  v_blocco      constant interval := interval '30 days';  -- dopo la consulenza svolta: app bloccata, poi percorso concluso
  v_preavviso   constant interval := interval '24 hours'; -- annullamento con almeno questo preavviso = riprenotazione gratuita
  v_tz          constant text     := 'Europe/Rome';
  v_adesso      timestamptz := now();
  v_app         public.appointments%rowtype;
  v_inizio      timestamptz;
  v_fine        timestamptz;
  v_lead_inizio timestamptz;
  v_situazione  text;
  v_consulenza  jsonb := null;
begin
  -- Ultima consulenza lunga: una ancora in programma ha la precedenza; altrimenti l'ultima per data e ora.
  select a.* into v_app
  from public.appointments a
  where a.client_id = c.id
    and a.status = 'scheduled'
    and ((a.appointment_date + a.start_time) at time zone v_tz) + v_paracadute > v_adesso
  order by a.appointment_date, a.start_time
  limit 1;

  if v_app.id is null then
    select a.* into v_app
    from public.appointments a
    where a.client_id = c.id
    order by a.appointment_date desc, a.start_time desc, a.created_at desc
    limit 1;
  end if;

  if v_app.id is not null then
    v_inizio := (v_app.appointment_date + v_app.start_time) at time zone v_tz;
    v_fine   := (v_app.appointment_date + v_app.end_time) at time zone v_tz;
    v_consulenza := jsonb_build_object(
      'id',           v_app.id,
      'data',         v_app.appointment_date,
      'ora_inizio',   v_app.start_time,
      'ora_fine',     v_app.end_time,
      'inizio',       v_inizio,
      'fine',         v_fine,
      'stato',        v_app.status,
      'link',         v_app.meeting_url,
      'annullata_il', v_app.cancelled_at
    );
  end if;

  if c.status = 'subscribed' then
    v_situazione := 'abbonato';
  elsif c.status = 'churned' then
    v_situazione := 'ex_abbonato';
  elsif c.status = 'not_confirmed' then
    select (l.desired_date + l.desired_start_time) at time zone v_tz
      into v_lead_inizio
    from public.consultation_leads_v2 l
    where l.id = c.consultation_lead_v2_id;
    v_situazione := case when v_lead_inizio > v_adesso then 'da_confermare' else 'da_confermare_orario_passato' end;
  elsif c.status = 'booked' then
    if v_app.id is null then
      v_situazione := 'percorso_concluso';
    elsif v_app.status = 'scheduled' and v_adesso < v_inizio + v_paracadute then
      v_situazione := 'consulenza_in_programma';
    elsif v_app.status in ('scheduled', 'completed') then
      v_situazione := case when v_adesso < v_inizio + v_blocco then 'consulenza_svolta' else 'percorso_concluso' end;
    elsif v_app.status = 'no_show' then
      v_situazione := 'consulenza_non_svolta';
    elsif v_app.status = 'cancelled' then
      v_situazione := case
        when v_app.cancelled_at is null or v_app.cancelled_at <= v_inizio - v_preavviso then 'annullata_con_preavviso'
        else 'annullata_tardi'
      end;
    else
      v_situazione := 'percorso_concluso';
    end if;
  else
    v_situazione := 'sconosciuta';
  end if;

  return jsonb_build_object(
    'situazione',          v_situazione,
    'app_completa',        v_situazione in ('abbonato', 'consulenza_in_programma'),
    'diario_nel_percorso', v_situazione = 'abbonato',
    'consulenza',          v_consulenza,
    'calcolata_il',        v_adesso
  );
end;
$$;

-- 3. Alla condivisione: fuori percorso se il diario non è nel percorso; poi fuori percorso per sempre.
create or replace function public.daily_submission_outside_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client public.clients%rowtype;
begin
  -- Permanenza: una giornata fuori percorso non cambia più stato.
  if tg_op = 'UPDATE' and OLD.status = 'outside_path' then
    if NEW.status is distinct from 'outside_path' then
      NEW.status := 'outside_path';
      if NEW.submitted_at is null then
        NEW.submitted_at := OLD.submitted_at;
      end if;
    end if;
    return NEW;
  end if;

  -- Trasformazione: la giornata sta per diventare condivisa.
  if NEW.status = 'submitted' and (tg_op = 'INSERT' or OLD.status is distinct from 'submitted') then
    select * into v_client from public.clients where id = NEW.client_id;
    if found and not coalesce((public.stato_accesso(v_client) ->> 'diario_nel_percorso')::boolean, false) then
      NEW.status := 'outside_path';
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_daily_submission_outside_path on public.daily_submissions;
create trigger trg_daily_submission_outside_path
  before insert or update of status on public.daily_submissions
  for each row execute function public.daily_submission_outside_path();

-- 4. Contatore "Giornate condivise": conta anche le giornate fuori percorso (+1 una volta sola).
create or replace function public.count_outside_path_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.status = 'outside_path' and (tg_op = 'INSERT' or OLD.status is distinct from 'outside_path') then
    update public.clients
       set total_submissions = coalesce(total_submissions, 0) + 1,
           updated_at = now()
     where id = NEW.client_id;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_count_outside_path_submission on public.daily_submissions;
create trigger trg_count_outside_path_submission
  after insert or update of status on public.daily_submissions
  for each row execute function public.count_outside_path_submission();

revoke all on function public.daily_submission_outside_path() from public, anon, authenticated;
revoke all on function public.count_outside_path_submission() from public, anon, authenticated;

-- 5. Il cliente può modificare i pasti delle proprie giornate fuori percorso (e passare da bozza a fuori percorso).
drop policy if exists "Clients can edit their own outside-path entries" on public.daily_submissions;
create policy "Clients can edit their own outside-path entries"
  on public.daily_submissions
  for update
  using (has_role(auth.uid(), 'client'::app_role) and user_id = auth.uid() and status = any (array['draft'::text, 'outside_path'::text]))
  with check (has_role(auth.uid(), 'client'::app_role) and user_id = auth.uid() and status = 'outside_path');

comment on column public.daily_submissions.status is
  'draft = bozza; submitted = condivisa nel percorso; outside_path = condivisa fuori dal percorso (cliente non abbonato al momento della condivisione, decisione del 10/12/2026): niente revisioni, code o CRM, per sempre.';
