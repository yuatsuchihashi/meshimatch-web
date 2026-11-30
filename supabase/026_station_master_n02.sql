begin;
-- Versioned provenance; source codes are not app station IDs or operator station numbers.
create table public.transit_source_snapshots (
  id text primary key,
  as_of date not null,
  source_url text not null,
  license text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  feature_count integer not null check (feature_count > 0)
);

create table public.transit_station_source_records (
  snapshot_id text not null references public.transit_source_snapshots(id),
  external_station_code text not null,
  external_group_code text not null,
  station_id text not null,
  line_id text not null,
  primary key (snapshot_id, external_station_code),
  foreign key (station_id, line_id) references public.transit_station_lines(station_id, line_id)
);
create index transit_station_source_records_lookup
  on public.transit_station_source_records(station_id, line_id);

alter table public.transit_source_snapshots enable row level security;
alter table public.transit_station_source_records enable row level security;
commit;
