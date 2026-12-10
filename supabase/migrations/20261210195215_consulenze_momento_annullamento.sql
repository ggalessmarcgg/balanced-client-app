-- Nuova customer journey (10/12/2026): momento dell'annullamento della consulenza lunga.
-- Solo additiva: colonna nuova e timbro automatico nella stessa scrittura (nessun UPDATE in più).
alter table public.appointments add column if not exists cancelled_at timestamptz;

comment on column public.appointments.cancelled_at is
  'Momento in cui la consulenza è passata ad annullata, timbrato in automatico. Null per le annullate prima del 10/12/2026 (trattate come annullate con preavviso).';

create or replace function public.stamp_appointment_cancelled_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'cancelled' then
    if tg_op = 'INSERT' or old.status is distinct from 'cancelled' then
      new.cancelled_at := now();
    end if;
  else
    new.cancelled_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_stamp_appointment_cancelled_at on public.appointments;
create trigger trg_stamp_appointment_cancelled_at
  before insert or update of status on public.appointments
  for each row execute function public.stamp_appointment_cancelled_at();