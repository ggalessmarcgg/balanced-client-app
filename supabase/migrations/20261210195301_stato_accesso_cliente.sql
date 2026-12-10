-- Nuova customer journey (10/12/2026): regola di accesso unica, agganciata alla scheda del cliente.
-- Campo calcolato di PostgREST: select=...,stato_accesso sulla tabella clients (nessuna chiamata in più).
-- Solo letture, con i permessi di chi chiede (security invoker). Usata da app e server degli agenti.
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
    'situazione',   v_situazione,
    'app_completa', v_situazione in ('abbonato', 'consulenza_in_programma'),
    'consulenza',   v_consulenza,
    'calcolata_il', v_adesso
  );
end;
$$;

comment on function public.stato_accesso(public.clients) is
  'Regola di accesso della nuova customer journey (10/12/2026): situazione del cliente, app completa sì/no e ultima consulenza lunga. Campo calcolato di clients.';

revoke all on function public.stato_accesso(public.clients) from public, anon;
grant execute on function public.stato_accesso(public.clients) to authenticated, service_role;