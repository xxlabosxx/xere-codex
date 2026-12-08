-- Corrige a política RLS de leitura/edição na tabela public.pages para avaliar
-- diretamente as colunas da linha em vez de reconsultar public.pages via função STABLE
-- (que causava erro "new row violates row-level security policy for table pages" em INSERT ... RETURNING).

drop policy if exists "pages_select_readable" on public.pages;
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

drop policy if exists "pages_update_readable" on public.pages;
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
