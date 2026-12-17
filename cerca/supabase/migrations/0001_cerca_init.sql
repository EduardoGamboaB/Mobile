-- Cerca · esquema inicial
-- Principios:
--   * Solo mayores de 18 (validado en trigger, no solo en el cliente).
--   * Hetero y mutuo: solo ves a quien busca tu género y cuyo género buscas.
--   * Las coordenadas viven en una tabla sin políticas de lectura: nadie puede leerlas,
--     solo las funciones SECURITY DEFINER, que devuelven distancias redondeadas.
--   * La ubicación se ajusta a una cuadrícula de 250 m al guardarla (anti-triangulación).

create extension if not exists postgis with schema extensions;

create type public.gender as enum ('man', 'woman');
create type public.intent as enum ('chat', 'dates', 'relationship', 'friends');
create type public.message_kind as enum ('text', 'wink');

-- ───────────────────────── Tablas ─────────────────────────

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 2 and 30),
  birthdate     date not null,
  gender        public.gender not null,
  seeking       public.gender not null,
  bio           text not null default '' check (char_length(bio) <= 300),
  intent        public.intent not null default 'chat',
  tags          text[] not null default '{}' check (cardinality(tags) <= 5),
  height_cm     smallint check (height_cm between 120 and 230),
  photo_url     text,
  color         text not null default '#FF6B5A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  show_distance boolean not null default true,
  last_active   timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  constraint profiles_hetero check (gender <> seeking)
);

create table public.profile_locations (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  geo        extensions.geography(Point, 4326) not null,
  updated_at timestamptz not null default now()
);
create index profile_locations_geo_idx on public.profile_locations using gist (geo);

create table public.blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table public.reports (
  id         bigint generated always as identity primary key,
  reporter   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported   uuid not null references public.profiles (id) on delete cascade,
  reason     text not null check (char_length(reason) between 3 and 500),
  status     text not null default 'open' check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);

create table public.messages (
  id      uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_id   uuid not null references public.profiles (id) on delete cascade,
  kind    public.message_kind not null default 'text',
  body    text not null check (char_length(body) between 1 and 1000),
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  check (from_id <> to_id)
);
create index messages_to_idx on public.messages (to_id, sent_at desc);
create index messages_from_idx on public.messages (from_id, sent_at desc);

-- ───────────────────────── Reglas ─────────────────────────

create or replace function public.validate_profile() returns trigger
language plpgsql as $$
begin
  if new.birthdate > (current_date - interval '18 years') then
    raise exception 'Cerca es solo para mayores de 18 años' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.birthdate <> old.birthdate then
    raise exception 'La fecha de nacimiento no se puede cambiar' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_validate before insert or update on public.profiles
for each row execute function public.validate_profile();

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;

create or replace function public.are_compatible(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles pa join public.profiles pb on pb.id = b
    where pa.id = a and pa.seeking = pb.gender and pb.seeking = pa.gender
  );
$$;

create or replace function public.round_km(km double precision) returns double precision
language sql immutable as $$
  select case when km < 0.5 then 0.5 when km < 10 then ceil(km * 2) / 2 else round(km) end;
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.profiles enable row level security;
alter table public.profile_locations enable row level security; -- sin políticas: inaccesible directo
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.messages enable row level security;

-- Tu propio perfil completo. Los demás solo vía nearby_profiles() (sin fecha de nacimiento).
create policy profiles_self_select on public.profiles for select using (id = auth.uid());
create policy profiles_self_insert on public.profiles for insert with check (id = auth.uid());
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy blocks_own on public.blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());

create policy reports_insert on public.reports for insert with check (reporter = auth.uid());

create policy messages_read on public.messages for select using (auth.uid() in (from_id, to_id));
create policy messages_send on public.messages for insert with check (
  from_id = auth.uid()
  and not public.is_blocked_between(from_id, to_id)
  and public.are_compatible(from_id, to_id)
);
create policy messages_mark_read on public.messages for update using (to_id = auth.uid()) with check (to_id = auth.uid());
-- Solo se puede actualizar read_at (no editar mensajes ajenos).
revoke update on public.messages from authenticated, anon;
grant update (read_at) on public.messages to authenticated;

-- ───────────────────────── RPC ─────────────────────────

create or replace function public.update_my_location(lat double precision, lng double precision) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  step_lat double precision := 250.0 / 111320;
  step_lng double precision;
  snapped_lat double precision;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if lat not between -90 and 90 or lng not between -180 and 180 then
    raise exception 'coordenadas inválidas';
  end if;
  snapped_lat := round(lat / step_lat) * step_lat;
  step_lng := 250.0 / (111320 * greatest(cos(radians(snapped_lat)), 0.01));
  insert into public.profile_locations (profile_id, geo, updated_at)
  values (
    auth.uid(),
    st_setsrid(st_makepoint(round(lng / step_lng) * step_lng, snapped_lat), 4326)::geography,
    now()
  )
  on conflict (profile_id) do update set geo = excluded.geo, updated_at = now();
  update public.profiles set last_active = now() where id = auth.uid();
end $$;

-- La cuadrícula. Con only_id devuelve un solo perfil (pantalla de detalle / chat).
create or replace function public.nearby_profiles(
  max_km      double precision default 50,
  min_age     int default 18,
  max_age     int default 99,
  online_only boolean default false,
  want_intent public.intent default null,
  only_id     uuid default null,
  max_results int default 150
)
returns table (
  id uuid, name text, age int, gender public.gender, bio text, intent public.intent, tags text[],
  height_cm smallint, photo_url text, color text, last_active timestamptz, distance_km double precision
)
language sql stable security definer set search_path = public, extensions as $$
  with me as (
    select p.id as my_id, p.gender as my_gender, p.seeking as my_seeking, l.geo as my_geo
    from public.profiles p join public.profile_locations l on l.profile_id = p.id
    where p.id = auth.uid()
  )
  select o.id, o.name, date_part('year', age(o.birthdate))::int, o.gender, o.bio, o.intent, o.tags,
         o.height_cm, o.photo_url, o.color, o.last_active,
         case when o.show_distance then public.round_km(st_distance(me.my_geo, ol.geo) / 1000) end
  from me
  join public.profiles o on o.id <> me.my_id and o.gender = me.my_seeking and o.seeking = me.my_gender
  join public.profile_locations ol on ol.profile_id = o.id
  where (only_id is not null and o.id = only_id
         or only_id is null and st_dwithin(me.my_geo, ol.geo, least(max_km, 200) * 1000))
    and date_part('year', age(o.birthdate)) between greatest(min_age, 18) and max_age
    and (not online_only or o.last_active > now() - interval '10 minutes')
    and (want_intent is null or o.intent = want_intent)
    and not public.is_blocked_between(me.my_id, o.id)
  order by st_distance(me.my_geo, ol.geo), o.last_active desc
  limit least(max_results, 300);
$$;

create or replace function public.my_conversations()
returns table (
  other_id uuid, last_id uuid, last_from uuid, last_to uuid, last_kind public.message_kind,
  last_body text, last_sent_at timestamptz, unread bigint
)
language sql stable security invoker set search_path = public as $$
  with mine as (
    select m.*, case when m.from_id = auth.uid() then m.to_id else m.from_id end as other
    from public.messages m
    where auth.uid() in (m.from_id, m.to_id)
  ),
  last as (
    select distinct on (other) * from mine order by other, sent_at desc
  )
  select l.other, l.id, l.from_id, l.to_id, l.kind, l.body, l.sent_at,
         (select count(*) from mine u where u.other = l.other and u.to_id = auth.uid() and u.read_at is null)
  from last l
  where not public.is_blocked_between(auth.uid(), l.other)
  order by l.sent_at desc;
$$;

revoke execute on function public.update_my_location, public.nearby_profiles, public.my_conversations from public, anon;
grant execute on function public.update_my_location, public.nearby_profiles, public.my_conversations to authenticated;

-- Mensajes en tiempo real
alter publication supabase_realtime add table public.messages;
