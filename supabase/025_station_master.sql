-- Independent rail catalog. No changes to restaurant or survey tables.
begin;

create table public.transit_operators (
  id text primary key,
  name_ja text not null check (btrim(name_ja) <> '')
);

create table public.transit_lines (
  id text primary key,
  operator_id text not null references public.transit_operators(id),
  name_ja text not null check (btrim(name_ja) <> ''),
  unique (operator_id, id)
);

create table public.transit_stations (
  id text primary key,
  operator_id text not null references public.transit_operators(id),
  name_ja text not null check (btrim(name_ja) <> ''),
  name_en text,
  unique (operator_id, id)
);
create index transit_stations_name_ja_idx on public.transit_stations (name_ja);

create table public.transit_station_lines (
  operator_id text not null,
  station_id text not null,
  line_id text not null,
  station_code text check (btrim(station_code) <> ''),
  source_url text not null check (source_url like 'https://%'),
  verified_on date not null,
  primary key (station_id, line_id),
  unique (line_id, station_code),
  foreign key (operator_id, station_id) references public.transit_stations (operator_id, id),
  foreign key (operator_id, line_id) references public.transit_lines (operator_id, id)
);

-- No client policies yet; an app integration can add narrowly scoped read access later.
alter table public.transit_operators enable row level security;
alter table public.transit_lines enable row level security;
alter table public.transit_stations enable row level security;
alter table public.transit_station_lines enable row level security;

commit;
