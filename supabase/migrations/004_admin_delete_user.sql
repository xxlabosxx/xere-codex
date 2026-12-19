-- Migration 004: Permite que Administradores excluam permanentemente um usuário
-- (removendo de auth.users e, por cascade, de public.profiles), preservando todas as
-- páginas/revisões/pins criados por ele (FKs usam ON DELETE SET NULL) e liberando
-- o e-mail para um novo cadastro caso a confirmação anterior tenha falhado.

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete
  using (public.is_admin() and id <> auth.uid());

create or replace function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas Administradores podem excluir usuários.';
  end if;

  if target_user_id is null then
    raise exception 'Usuário inválido.';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'Você não pode excluir a própria conta.';
  end if;

  -- Remove do Supabase Auth; public.profiles é removido automaticamente via ON DELETE CASCADE.
  delete from auth.users where id = target_user_id;

  -- Caso exista perfil órfão em public.profiles, garante a limpeza.
  delete from public.profiles where id = target_user_id;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public;
grant execute on function public.admin_delete_user(uuid) to authenticated;
