-- ==============================================================================
-- Migration 005: Perfis Customizáveis de Membros & Mural de Recados
-- ==============================================================================
-- 1. Adiciona public.profiles.profile_data (jsonb) para banner, moldura,
--    cores HEX, citação, bio rica, personagens vinculados, páginas favoritas
--    e conquistas em destaque.
-- 2. Endurece public.guard_profile_updates() para proteger identidade e cargo.
-- 3. Cria public.profile_wall_posts (Mural estilo Steam) com RLS estrita.
-- ==============================================================================

alter table public.profiles
  add column if not exists profile_data jsonb not null default '{}'::jsonb;

create or replace function public.guard_profile_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Bloqueia alteração de colunas imutáveis pelo cliente
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Colunas imutáveis do perfil não podem ser alteradas.';
  end if;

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

  -- Identidade e customização do perfil: apenas o próprio usuário ativo ou Admin
  if (new.display_name is distinct from old.display_name
      or new.avatar_url is distinct from old.avatar_url
      or new.profile_data is distinct from old.profile_data) then
    if not (((select auth.uid()) = old.id and old.status = 'active') or public.is_admin()) then
      raise exception 'Apenas o próprio membro ativo ou um Administrador pode personalizar este perfil.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_updates on public.profiles;
create trigger trg_guard_profile_updates
  before update on public.profiles
  for each row execute procedure public.guard_profile_updates();

-- ------------------------------------------------------------------------------
-- Mural de Recados do Perfil (estilo Steam)
-- ------------------------------------------------------------------------------

create table if not exists public.profile_wall_posts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profile_wall_posts_profile_created
  on public.profile_wall_posts (profile_id, created_at desc);

create index if not exists idx_profile_wall_posts_author
  on public.profile_wall_posts (author_id);

alter table public.profile_wall_posts enable row level security;

grant select, insert, update, delete on public.profile_wall_posts to authenticated;

drop policy if exists "profile_wall_posts_select_active" on public.profile_wall_posts;
create policy "profile_wall_posts_select_active" on public.profile_wall_posts
  for select to authenticated
  using (public.is_active_user());

drop policy if exists "profile_wall_posts_insert_self" on public.profile_wall_posts;
create policy "profile_wall_posts_insert_self" on public.profile_wall_posts
  for insert to authenticated
  with check (
    public.is_active_user()
    and author_id = (select auth.uid())
  );

drop policy if exists "profile_wall_posts_update_author" on public.profile_wall_posts;
create policy "profile_wall_posts_update_author" on public.profile_wall_posts
  for update to authenticated
  using (
    public.is_active_user()
    and author_id = (select auth.uid())
  )
  with check (
    public.is_active_user()
    and author_id = (select auth.uid())
  );

drop policy if exists "profile_wall_posts_delete_owner_author_or_staff" on public.profile_wall_posts;
create policy "profile_wall_posts_delete_owner_author_or_staff" on public.profile_wall_posts
  for delete to authenticated
  using (
    public.is_active_user()
    and (
      author_id = (select auth.uid())
      or profile_id = (select auth.uid())
      or public.is_gm_or_admin()
    )
  );
