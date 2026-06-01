-- Planning Poker Schema for Supabase

create table if not exists rooms (
  id text primary key,
  name text not null,
  facilitator_id text not null,
  deck text not null default 'fibonacci',
  status text not null default 'voting' check (status in ('voting', 'revealed')),
  current_story text,
  created_at timestamptz default now()
);

create table if not exists participants (
  id text primary key,
  room_id text not null references rooms(id) on delete cascade,
  name text not null,
  is_spectator boolean default false,
  last_seen timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists votes (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references rooms(id) on delete cascade,
  participant_id text not null references participants(id) on delete cascade,
  story_index integer not null default 0,
  value text,
  created_at timestamptz default now(),
  unique(room_id, participant_id, story_index)
);

create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references rooms(id) on delete cascade,
  title text not null,
  index integer not null,
  final_estimate text,
  created_at timestamptz default now()
);

-- Enable realtime for all tables
alter publication supabase_realtime add table rooms;
alter publication supabase_realtime add table participants;
alter publication supabase_realtime add table votes;
alter publication supabase_realtime add table stories;

-- RLS: open access (room ID is the "password")
alter table rooms enable row level security;
alter table participants enable row level security;
alter table votes enable row level security;
alter table stories enable row level security;

create policy "rooms_open" on rooms for all using (true);
create policy "participants_open" on participants for all using (true);
create policy "votes_open" on votes for all using (true);
create policy "stories_open" on stories for all using (true);
