-- Percorso del cliente per gli esperimenti "Partire bene" e "Non fermarsi".
-- Unica fonte per card dell'app, notifiche delle 20:40 e promemoria delle 21:40.
-- Solo funzioni nuove: nessuna tabella, dato, trigger o job viene modificato.

-- 1) Il calcolo: una riga per ogni abbonato con accesso e primo piano ricevuto.
--    Senza search_path impostato di proposito: tutti i nomi sono completi e cosi'
--    un filtro su client_id usa gli indici (lettura di un solo cliente).
create function public.percorso_diario(
  p_oggi date default (now() at time zone 'Europe/Rome')::date
)
returns table (
  client_id            uuid,
  user_id              uuid,
  percorso             text,     -- partire_bene | non_fermarsi
  giorno               integer,  -- giorni dal primo piano, oppure giorni di pausa
  primo_piano          date,
  ultima_condivisione  date,     -- ultima dopo il primo piano
  card                 text,     -- messaggio della card in Oggi; null = card normale
  notifica             text,     -- notifica delle 20:40 di oggi; null = nessuna
  promemoria           boolean,  -- false = oggi niente promemoria delle 21:40
  ripresa_il           date      -- giorno della ripresa, per "Bello rivederti"
)
language sql
stable
as $$
  select
    c.id,
    c.user_id,
    x.percorso,
    x.giorno,
    pi.giorno,
    u.giorno,
    k.card,
    -- Con un diario di oggi, anche in bozza, la notifica non parte
    case when not exists (
      select 1 from public.daily_submissions s
      where s.client_id = c.id and s.submission_date = p_oggi
    ) then k.notifica end,
    k.promemoria,
    -- Ripresa: diario condiviso dal giorno 4 di pausa in poi
    case when x.giorno < 4 and u.giorno - pe.giorno >= 4 then u.giorno end
  from public.clients c
  cross join lateral (
    select (min(p.first_sent_at) at time zone 'Europe/Rome')::date as giorno
    from public.nutrition_plans p
    where p.client_id = c.id
  ) pi
  left join lateral (
    select s.submission_date as giorno
    from public.daily_submissions s
    where s.client_id = c.id and s.status = 'submitted'
      and s.submission_date between pi.giorno and p_oggi
    order by s.submission_date desc
    limit 1
  ) u on true
  left join lateral (
    select s.submission_date as giorno
    from public.daily_submissions s
    where s.client_id = c.id and s.status = 'submitted'
      and s.submission_date >= pi.giorno and s.submission_date < u.giorno
    order by s.submission_date desc
    limit 1
  ) pe on true
  cross join lateral (
    select
      case when u.giorno is null then 'partire_bene' else 'non_fermarsi' end as percorso,
      p_oggi - coalesce(u.giorno, pi.giorno) as giorno
  ) x
  -- Il calendario: giorni, card, notifica, promemoria. Si cambia solo qui.
  join (values
    ('partire_bene',  0,    2, 'inizia_piano', null,                      true),
    ('partire_bene',  3,    3, 'inizia_piano', 'diary_start_checkin',     false),
    ('partire_bene',  4,    9, 'inizia_piano', null,                      true),
    ('partire_bene', 10,   10, 'inizia_piano', 'diary_start_value',       false),
    ('partire_bene', 11, null, 'inizia_piano', null,                      true),
    ('non_fermarsi',  0,    3, null,           null,                      true),
    ('non_fermarsi',  4,    4, 'riparti',      'diary_pause_restart',     false),
    ('non_fermarsi',  5,    6, 'riparti',      null,                      false),
    ('non_fermarsi',  7,    7, 'non_perfetti', 'diary_pause_not_perfect', false),
    ('non_fermarsi',  8,   13, 'non_perfetti', null,                      false),
    ('non_fermarsi', 14,   14, 'progressi',    'diary_pause_progress',    false),
    ('non_fermarsi', 15,   19, 'progressi',    null,                      false),
    ('non_fermarsi', 20, null, 'progressi',    null,                      true)
  ) as k (percorso, dal, al, card, notifica, promemoria)
    on k.percorso = x.percorso
   and x.giorno >= k.dal
   and (k.al is null or x.giorno <= k.al)
  where c.status = 'subscribed'
    and c.user_id is not null
    and pi.giorno <= p_oggi
$$;

comment on function public.percorso_diario(date) is
  'Percorso del diario per abbonato (Partire bene / Non fermarsi): giorno, card, notifica delle 20:40, promemoria, ripresa. Sola lettura. Uso interno.';

revoke all on function public.percorso_diario(date) from public, anon, authenticated;
grant execute on function public.percorso_diario(date) to service_role;

-- 2) La finestra per l'app: ogni cliente vede solo il proprio percorso.
create function public.stato_percorso(public.clients)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'percorso',   p.percorso,
    'giorno',     p.giorno,
    'card',       p.card,
    'ripresa_il', p.ripresa_il
  )
  from public.percorso_diario() p
  where p.client_id = ($1).id
    and p.user_id = (select auth.uid())
$$;

comment on function public.stato_percorso(public.clients) is
  'Campo calcolato su clients per l''app: percorso, giorno, card e ripresa del cliente in sessione. Null per chiunque altro.';

revoke all on function public.stato_percorso(public.clients) from public, anon;
grant execute on function public.stato_percorso(public.clients) to authenticated, service_role;
