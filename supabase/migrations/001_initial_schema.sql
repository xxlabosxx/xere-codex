-- ==============================================================================
-- Wiki RPG Colaborativa — Schema Inicial, Funções, Triggers e RLS
-- 100% compatível com Supabase Free Tier
-- ==============================================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. TABELAS PRINCIPAIS
-- ------------------------------------------------------------------------------

create table if not exists public.wiki_settings (
  id integer primary key default 1 check (id = 1),
  world_name text not null default 'Crônicas da Mesa',
  description text not null default 'Wiki colaborativa, grafo de conexões e mapa interativo do nosso universo de RPG.',
  logo_url text,
  invite_token text unique not null default encode(gen_random_bytes(16), 'hex'),
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  updated_at timestamptz not null default now()
);

insert into public.wiki_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null,
  avatar_url text,
  role text not null default 'player' check (role in ('admin', 'gm', 'player')),
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  folder_path text not null default '/',
  category text not null default 'note' check (category in ('location', 'character', 'item', 'faction', 'event', 'note', 'other')),
  content_md text not null default '',
  summary text not null default '',
  cover_image_url text,
  infobox_data jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  is_spoiler boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null
);

create index if not exists idx_pages_slug on public.pages (slug);
create index if not exists idx_pages_category on public.pages (category);
create index if not exists idx_pages_folder_path on public.pages (folder_path);
create index if not exists idx_pages_deleted_at on public.pages (deleted_at);
create index if not exists idx_pages_tags_gin on public.pages using gin (tags);
create index if not exists idx_pages_search_fts on public.pages using gin (
  to_tsvector('portuguese', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(content_md, ''))
);

create table if not exists public.page_revisions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  version_number integer not null,
  title text not null,
  content_md text not null,
  infobox_data jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  change_note text,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (page_id, version_number)
);

create index if not exists idx_page_revisions_page_id on public.page_revisions (page_id, version_number desc);

create table if not exists public.page_links (
  id uuid primary key default gen_random_uuid(),
  source_page_id uuid not null references public.pages(id) on delete cascade,
  target_page_id uuid references public.pages(id) on delete set null,
  target_title text not null,
  unique (source_page_id, target_title)
);

create index if not exists idx_page_links_source on public.page_links (source_page_id);
create index if not exists idx_page_links_target on public.page_links (target_page_id);

create table if not exists public.page_spoiler_access (
  page_id uuid not null references public.pages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);

create table if not exists public.maps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  image_url text not null,
  width integer not null,
  height integer not null,
  is_primary boolean not null default true,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.map_pins (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  page_id uuid references public.pages(id) on delete set null,
  label text not null,
  pin_type text not null default 'city' check (pin_type in ('capital', 'city', 'village', 'dungeon', 'landmark', 'port', 'camp', 'other')),
  x double precision not null,
  y double precision not null,
  short_description text not null default '',
  color text not null default '#d97706',
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null
);

create index if not exists idx_map_pins_map_id on public.map_pins (map_id);
create index if not exists idx_map_pins_page_id on public.map_pins (page_id);
create index if not exists idx_map_pins_deleted_at on public.map_pins (deleted_at);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null check (entity_type in ('page', 'map', 'pin', 'user', 'settings')),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

-- ------------------------------------------------------------------------------
-- 2. FUNÇÕES AUXILIARES DE SEGURANÇA (SECURITY DEFINER)
-- ------------------------------------------------------------------------------

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.is_gm_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role in ('admin', 'gm')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role = 'admin'
  );
$$;

create or replace function public.can_read_page(target_page_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pages p
    where p.id = target_page_id
      and public.is_active_user()
      and (p.deleted_at is null or public.is_gm_or_admin())
      and (
        p.is_spoiler = false
        or public.is_gm_or_admin()
        or exists (
          select 1
          from public.page_spoiler_access psa
          where psa.page_id = p.id
            and psa.user_id = auth.uid()
        )
      )
  );
$$;

-- Validação pública segura do link de convite sem expor a coluna invite_token
create or replace function public.validate_invite_token(token_input text)
returns table (valid boolean, world_name text, description text)
language sql
stable
security definer
set search_path = public
as $$
  select
    (ws.invite_token = token_input) as valid,
    case when ws.invite_token = token_input then ws.world_name else null end as world_name,
    case when ws.invite_token = token_input then ws.description else null end as description
  from public.wiki_settings ws
  where ws.id = 1;
$$;

-- Verifica se já existe ao menos 1 usuário (para permitir criação do Admin fundador no primeiro acesso)
create or replace function public.has_any_profiles()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles);
$$;

grant execute on function public.validate_invite_token(text) to anon, authenticated;
grant execute on function public.has_any_profiles() to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. TRIGGERS DE CRIAÇÃO DE PERFIL E PROTEÇÃO DE COLUNAS
-- ------------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_first_user boolean;
  derived_name text;
begin
  select not exists (select 1 from public.profiles) into is_first_user;

  derived_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'Aventureiro'), '@', 1)
  );

  insert into public.profiles (id, email, display_name, avatar_url, role, status, approved_at)
  values (
    new.id,
    new.email,
    derived_name,
    new.raw_user_meta_data->>'avatar_url',
    case when is_first_user then 'admin' else 'player' end,
    case when is_first_user then 'active' else 'pending' end,
    case when is_first_user then now() else null end
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.guard_profile_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Apenas admin altera cargos (role)
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Apenas administradores podem atribuir ou alterar cargos.';
  end if;

  -- Apenas admin ou gm alteram status/aprovação
  if (new.status is distinct from old.status
      or new.approved_by is distinct from old.approved_by
      or new.approved_at is distinct from old.approved_at) then
    if not public.is_gm_or_admin() then
      raise exception 'Sem permissão para aprovar ou revogar usuários.';
    end if;

    -- GM não pode revogar ou alterar outro GM/Admin
    if not public.is_admin() and (old.role in ('admin', 'gm') or new.status = 'revoked') then
      raise exception 'Mestres só podem aprovar novos jogadores.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_updates on public.profiles;
create trigger trg_guard_profile_updates
  before update on public.profiles
  for each row execute procedure public.guard_profile_updates();

create or replace function public.guard_page_mutations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_gm_or_admin() then
    if tg_op = 'INSERT' then
      if new.is_spoiler = true then
        raise exception 'Apenas Mestres e Admins podem criar páginas Spoiler.';
      end if;
      if new.deleted_at is not null or new.deleted_by is not null then
        raise exception 'Apenas Mestres e Admins podem excluir páginas.';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.is_spoiler is distinct from old.is_spoiler then
        raise exception 'Apenas Mestres e Admins podem alterar o status de Spoiler.';
      end if;
      if new.deleted_at is distinct from old.deleted_at or new.deleted_by is distinct from old.deleted_by then
        raise exception 'Apenas Mestres e Admins podem excluir ou restaurar páginas.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_page_mutations on public.pages;
create trigger trg_guard_page_mutations
  before insert or update on public.pages
  for each row execute procedure public.guard_page_mutations();

create or replace function public.guard_pin_mutations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_gm_or_admin() then
    if tg_op = 'INSERT' and (new.deleted_at is not null or new.deleted_by is not null) then
      raise exception 'Apenas Mestres e Admins podem excluir pins.';
    elsif tg_op = 'UPDATE' and (new.deleted_at is distinct from old.deleted_at or new.deleted_by is distinct from old.deleted_by) then
      raise exception 'Apenas Mestres e Admins podem excluir ou restaurar pins.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_pin_mutations on public.map_pins;
create trigger trg_guard_pin_mutations
  before insert or update on public.map_pins
  for each row execute procedure public.guard_pin_mutations();

-- ------------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
-- ------------------------------------------------------------------------------

alter table public.wiki_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.pages enable row level security;
alter table public.page_revisions enable row level security;
alter table public.page_links enable row level security;
alter table public.page_spoiler_access enable row level security;
alter table public.maps enable row level security;
alter table public.map_pins enable row level security;
alter table public.audit_logs enable row level security;

-- wiki_settings: apenas usuários ativos leem; apenas admin atualiza
create policy "wiki_settings_select_active" on public.wiki_settings
  for select to authenticated
  using (public.is_active_user());

create policy "wiki_settings_update_admin" on public.wiki_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles: pending/revoked só leem o próprio perfil; ativos leem todos;
-- usuário edita seu perfil ou GM/Admin gerenciam aprovação/cargos (via trigger)
create policy "profiles_select_self_or_active" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_active_user());

create policy "profiles_update_self_or_staff" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_gm_or_admin())
  with check (id = auth.uid() or public.is_gm_or_admin());

-- pages: leitura direta nas colunas da linha (evita conflito de snapshot em INSERT ... RETURNING);
-- criação/edição por ativos (com guard trigger)
create policy "pages_select_readable" on public.pages
  for select to authenticated
  using (
    public.is_active_user()
    and (deleted_at is null or public.is_gm_or_admin())
    and (
      is_spoiler = false
      or public.is_gm_or_admin()
      or exists (
        select 1
        from public.page_spoiler_access psa
        where psa.page_id = pages.id
          and psa.user_id = auth.uid()
      )
    )
  );

create policy "pages_insert_active" on public.pages
  for insert to authenticated
  with check (public.is_active_user());

create policy "pages_update_readable" on public.pages
  for update to authenticated
  using (
    public.is_active_user()
    and (deleted_at is null or public.is_gm_or_admin())
    and (
      is_spoiler = false
      or public.is_gm_or_admin()
      or exists (
        select 1
        from public.page_spoiler_access psa
        where psa.page_id = pages.id
          and psa.user_id = auth.uid()
      )
    )
  )
  with check (public.is_active_user());

-- page_revisions: leitura acompanha can_read_page; inserção por ativos com acesso à página
create policy "page_revisions_select_readable" on public.page_revisions
  for select to authenticated
  using (public.can_read_page(page_id));

create policy "page_revisions_insert_readable" on public.page_revisions
  for insert to authenticated
  with check (public.can_read_page(page_id));

-- page_links: zero leak de spoilers nos backlinks e no grafo
create policy "page_links_select_no_leak" on public.page_links
  for select to authenticated
  using (
    public.can_read_page(source_page_id)
    and (target_page_id is null or public.can_read_page(target_page_id))
  );

create policy "page_links_manage_readable_source" on public.page_links
  for all to authenticated
  using (public.can_read_page(source_page_id))
  with check (public.can_read_page(source_page_id));

-- page_spoiler_access: usuário vê o próprio acesso ou GM/Admin gerenciam tudo
create policy "spoiler_access_select" on public.page_spoiler_access
  for select to authenticated
  using (user_id = auth.uid() or public.is_gm_or_admin());

create policy "spoiler_access_manage_staff" on public.page_spoiler_access
  for all to authenticated
  using (public.is_gm_or_admin())
  with check (public.is_gm_or_admin());

-- maps: ativos leem; GM/Admin criam e atualizam
create policy "maps_select_active" on public.maps
  for select to authenticated
  using (public.is_active_user());

create policy "maps_insert_staff" on public.maps
  for insert to authenticated
  with check (public.is_gm_or_admin());

create policy "maps_update_staff" on public.maps
  for update to authenticated
  using (public.is_gm_or_admin())
  with check (public.is_gm_or_admin());

-- map_pins: oculta pins ligados a páginas Spoiler que o usuário não pode ler
create policy "map_pins_select_no_leak" on public.map_pins
  for select to authenticated
  using (
    public.is_active_user()
    and (deleted_at is null or public.is_gm_or_admin())
    and (page_id is null or public.can_read_page(page_id))
  );

create policy "map_pins_insert_active" on public.map_pins
  for insert to authenticated
  with check (
    public.is_active_user()
    and (page_id is null or public.can_read_page(page_id))
  );

create policy "map_pins_update_active" on public.map_pins
  for update to authenticated
  using (
    public.is_active_user()
    and (deleted_at is null or public.is_gm_or_admin())
    and (page_id is null or public.can_read_page(page_id))
  )
  with check (
    public.is_active_user()
    and (page_id is null or public.can_read_page(page_id))
  );

-- audit_logs: GM e Admin leem; usuários ativos podem gravar registros de suas próprias ações
create policy "audit_logs_select_staff" on public.audit_logs
  for select to authenticated
  using (public.is_gm_or_admin());

create policy "audit_logs_insert_active" on public.audit_logs
  for insert to authenticated
  with check (public.is_active_user() and actor_id = auth.uid());

-- ------------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKET (wiki-assets)
-- ------------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('wiki-assets', 'wiki-assets', false)
on conflict (id) do nothing;

create policy "wiki_assets_select_active" on storage.objects
  for select to authenticated
  using (bucket_id = 'wiki-assets' and public.is_active_user());

create policy "wiki_assets_insert_active" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wiki-assets' and public.is_active_user());

create policy "wiki_assets_update_staff" on storage.objects
  for update to authenticated
  using (bucket_id = 'wiki-assets' and public.is_gm_or_admin());

create policy "wiki_assets_delete_staff" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wiki-assets' and public.is_gm_or_admin());
