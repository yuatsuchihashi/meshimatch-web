begin;

alter table public.restaurants add column visit_mode text
  check (visit_mode in ('cafe', 'meal', 'both'));

-- Factual observations, never signals of endorsement or promotion.
create table public.restaurant_fact_evidence (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  source_kind text not null check (source_kind in ('official_site','venue_confirmation','staff_observation','member_report')),
  checked_on date not null,
  source_url text check (source_url like 'https://%'),
  checked_by uuid references public.profiles(id),
  note text,
  unique (restaurant_id,id),
  check (source_kind <> 'official_site' or source_url is not null),
  check (source_kind <> 'member_report' or checked_by is not null)
);

-- Local wall-clock minutes (Asia/Tokyo for this pilot); >1440 crosses midnight.
-- A dated entry replaces the weekly entry; no applicable row is unknown.
create table public.restaurant_visit_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  evidence_id uuid not null,
  weekday smallint check (weekday between 0 and 6),
  local_date date,
  closed boolean not null,
  opens_min smallint,
  closes_min smallint,
  food_last_order_min smallint,
  drink_last_order_min smallint,
  foreign key (restaurant_id,evidence_id) references public.restaurant_fact_evidence(restaurant_id,id),
  check (num_nonnulls(weekday, local_date) = 1),
  check ((closed and num_nonnulls(opens_min,closes_min,food_last_order_min,drink_last_order_min) = 0)
    or (not closed and opens_min is not null and closes_min is not null
      and opens_min between 0 and 1439 and closes_min > opens_min and closes_min <= 2880
      and (food_last_order_min is null or food_last_order_min between opens_min and closes_min)
      and (drink_last_order_min is null or drink_last_order_min between opens_min and closes_min)))
);
create index restaurant_visit_hours_lookup on public.restaurant_visit_hours(restaurant_id,weekday,local_date);

create table public.restaurant_visit_charges (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  evidence_id uuid not null,
  charge_key text not null,
  charge_kind text not null check (charge_kind in ('minimum_order','seat_fee','other')),
  unit text not null check (unit in ('per_person','per_table')),
  amount_yen integer check (amount_yen >= 0),
  minimum_quantity smallint check (minimum_quantity > 0),
  mandatory boolean not null,
  applies_to text not null check (btrim(applies_to) <> ''),
  unique (restaurant_id,charge_key),
  foreign key (restaurant_id,evidence_id) references public.restaurant_fact_evidence(restaurant_id,id),
  check (minimum_quantity is null or charge_kind = 'minimum_order')
);

-- One evidence record per asserted capacity or feature; no row means unknown.
create table public.restaurant_capacity_facts (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  evidence_id uuid not null,
  fact_key text not null check (fact_key in ('total_seats','max_party_together')),
  scope text not null default 'general' check (scope in ('general','reservation_only','walk_in')),
  seat_count integer not null check (seat_count > 0),
  primary key (restaurant_id,fact_key,scope),
  foreign key (restaurant_id,evidence_id) references public.restaurant_fact_evidence(restaurant_id,id)
);

create table public.restaurant_feature_facts (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  evidence_id uuid not null,
  feature_key text not null check (feature_key ~ '^[a-z][a-z0-9_]*$'),
  available boolean not null,
  primary key (restaurant_id,feature_key),
  foreign key (restaurant_id,evidence_id) references public.restaurant_fact_evidence(restaurant_id,id)
);

create table public.restaurant_station_access (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  evidence_id uuid not null,
  station_id text not null references public.transit_stations(id),
  exit_label text,
  walk_minutes smallint check (walk_minutes between 0 and 180),
  foreign key (restaurant_id,evidence_id) references public.restaurant_fact_evidence(restaurant_id,id)
);
create unique index restaurant_station_access_lookup
  on public.restaurant_station_access (restaurant_id,station_id,coalesce(exit_label,''));

alter table public.restaurant_fact_evidence enable row level security;
alter table public.restaurant_visit_hours enable row level security;
alter table public.restaurant_visit_charges enable row level security;
alter table public.restaurant_capacity_facts enable row level security;
alter table public.restaurant_feature_facts enable row level security;
alter table public.restaurant_station_access enable row level security;
commit;
