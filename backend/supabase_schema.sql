-- =============================================================================
--  ChatSphere Pro — Supabase Database Schema
--  Run this in: Supabase Dashboard → SQL Editor → New Query → Run
-- =============================================================================

-- ── Extensions ────────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- =============================================================================
--  PROFILES
--  One row per auth.users entry. Created automatically by a trigger.
-- =============================================================================
create table if not exists public.profiles (
    id           uuid primary key references auth.users(id) on delete cascade,
    username     text unique,
    full_name    text,
    avatar_url   text,
    bio          text,
    is_online    boolean not null default false,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);

-- Index for fast username search
create index if not exists profiles_username_idx on public.profiles (lower(username));

-- ── Trigger: auto-create profile on new signup ────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, username, full_name)
    values (
        new.id,
        coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
        coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();

-- ── Trigger: keep updated_at current ─────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger profiles_updated_at
    before update on public.profiles
    for each row execute procedure public.set_updated_at();

-- ── RLS — profiles ────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;

-- Anyone authenticated can read profiles (for search / DM / member lists)
create policy "Authenticated users can read all profiles"
    on public.profiles for select
    to authenticated
    using (true);

-- Only the owner can update their own profile
create policy "Users can update their own profile"
    on public.profiles for update
    to authenticated
    using (auth.uid() = id)
    with check (auth.uid() = id);


-- =============================================================================
--  CHANNELS
-- =============================================================================
create table if not exists public.channels (
    id           uuid primary key default uuid_generate_v4(),
    name         text not null,
    description  text,
    type         text not null default 'public'
                     check (type in ('public', 'private', 'direct')),
    created_by   uuid not null references public.profiles(id) on delete set null,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);

create index if not exists channels_type_idx   on public.channels (type);
create index if not exists channels_created_by on public.channels (created_by);

create trigger channels_updated_at
    before update on public.channels
    for each row execute procedure public.set_updated_at();

-- ── RLS — channels ────────────────────────────────────────────────────────────
alter table public.channels enable row level security;

-- Public channels are readable by all authenticated users
create policy "Public channels are visible to all"
    on public.channels for select
    to authenticated
    using (type = 'public');

-- Private/direct channels are visible only to members
create policy "Private and direct channels visible to members only"
    on public.channels for select
    to authenticated
    using (
        type in ('private', 'direct')
        and exists (
            select 1 from public.channel_members cm
            where cm.channel_id = id
              and cm.user_id = auth.uid()
        )
    );

-- Any authenticated user can create a channel
create policy "Authenticated users can create channels"
    on public.channels for insert
    to authenticated
    with check (auth.uid() = created_by);

-- Only owner can update/delete
create policy "Channel owner can update"
    on public.channels for update
    to authenticated
    using (
        exists (
            select 1 from public.channel_members cm
            where cm.channel_id = id
              and cm.user_id = auth.uid()
              and cm.role = 'owner'
        )
    );

create policy "Channel owner can delete"
    on public.channels for delete
    to authenticated
    using (
        exists (
            select 1 from public.channel_members cm
            where cm.channel_id = id
              and cm.user_id = auth.uid()
              and cm.role = 'owner'
        )
    );


-- =============================================================================
--  CHANNEL MEMBERS
-- =============================================================================
create table if not exists public.channel_members (
    id           uuid primary key default uuid_generate_v4(),
    channel_id   uuid not null references public.channels(id) on delete cascade,
    user_id      uuid not null references public.profiles(id) on delete cascade,
    role         text not null default 'member'
                     check (role in ('owner', 'admin', 'member')),
    joined_at    timestamptz not null default now(),
    unique (channel_id, user_id)
);

create index if not exists channel_members_channel_idx on public.channel_members (channel_id);
create index if not exists channel_members_user_idx    on public.channel_members (user_id);

-- ── RLS — channel_members ─────────────────────────────────────────────────────
alter table public.channel_members enable row level security;

create policy "Members can see membership list"
    on public.channel_members for select
    to authenticated
    using (
        exists (
            select 1 from public.channel_members cm2
            where cm2.channel_id = channel_id
              and cm2.user_id = auth.uid()
        )
    );

create policy "Owners and admins can add members"
    on public.channel_members for insert
    to authenticated
    with check (
        -- Joining a public channel yourself
        user_id = auth.uid()
        or
        -- Being added by an owner/admin
        exists (
            select 1 from public.channel_members cm
            where cm.channel_id = channel_id
              and cm.user_id = auth.uid()
              and cm.role in ('owner', 'admin')
        )
    );

create policy "Members can leave; owners/admins can remove"
    on public.channel_members for delete
    to authenticated
    using (
        user_id = auth.uid()
        or exists (
            select 1 from public.channel_members cm
            where cm.channel_id = channel_id
              and cm.user_id = auth.uid()
              and cm.role in ('owner', 'admin')
        )
    );


-- =============================================================================
--  MESSAGES
-- =============================================================================
create table if not exists public.messages (
    id                uuid primary key default uuid_generate_v4(),
    content           text not null,
    channel_id        uuid not null references public.channels(id) on delete cascade,
    user_id           uuid not null references public.profiles(id) on delete set null,
    parent_message_id uuid references public.messages(id) on delete cascade,
    is_edited         boolean not null default false,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now()
);

create index if not exists messages_channel_idx on public.messages (channel_id, created_at);
create index if not exists messages_user_idx    on public.messages (user_id);
create index if not exists messages_parent_idx  on public.messages (parent_message_id);

create trigger messages_updated_at
    before update on public.messages
    for each row execute procedure public.set_updated_at();

-- ── RLS — messages ────────────────────────────────────────────────────────────
alter table public.messages enable row level security;

create policy "Channel members can read messages"
    on public.messages for select
    to authenticated
    using (
        exists (
            select 1 from public.channel_members cm
            where cm.channel_id = channel_id
              and cm.user_id = auth.uid()
        )
    );

create policy "Channel members can send messages"
    on public.messages for insert
    to authenticated
    with check (
        auth.uid() = user_id
        and exists (
            select 1 from public.channel_members cm
            where cm.channel_id = channel_id
              and cm.user_id = auth.uid()
        )
    );

create policy "Authors can edit their messages"
    on public.messages for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

create policy "Authors can delete their messages"
    on public.messages for delete
    to authenticated
    using (auth.uid() = user_id);


-- =============================================================================
--  MESSAGE REACTIONS  (bonus — emoji reactions on messages)
-- =============================================================================
create table if not exists public.message_reactions (
    id         uuid primary key default uuid_generate_v4(),
    message_id uuid not null references public.messages(id) on delete cascade,
    user_id    uuid not null references public.profiles(id) on delete cascade,
    emoji      text not null,
    created_at timestamptz not null default now(),
    unique (message_id, user_id, emoji)
);

create index if not exists reactions_message_idx on public.message_reactions (message_id);

alter table public.message_reactions enable row level security;

create policy "Channel members can see reactions"
    on public.message_reactions for select
    to authenticated
    using (
        exists (
            select 1
            from public.messages m
            join public.channel_members cm on cm.channel_id = m.channel_id
            where m.id = message_id
              and cm.user_id = auth.uid()
        )
    );

create policy "Channel members can react"
    on public.message_reactions for insert
    to authenticated
    with check (auth.uid() = user_id);

create policy "Users can remove their own reactions"
    on public.message_reactions for delete
    to authenticated
    using (auth.uid() = user_id);


-- =============================================================================
--  REALTIME — enable live subscriptions for the frontend
-- =============================================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.channel_members;
alter publication supabase_realtime add table public.message_reactions;


-- =============================================================================
--  STORAGE BUCKET — avatars
--  Run in Dashboard → Storage → New Bucket (name: avatars, public: true)
--  OR uncomment the lines below if using the SQL API
-- =============================================================================
-- insert into storage.buckets (id, name, public)
-- values ('avatars', 'avatars', true)
-- on conflict do nothing;
--
-- create policy "Anyone can view avatars"
--     on storage.objects for select using (bucket_id = 'avatars');
--
-- create policy "Authenticated users can upload avatars"
--     on storage.objects for insert to authenticated
--     with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
--
-- create policy "Users can update their own avatar"
--     on storage.objects for update to authenticated
--     using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
