-- ==============================================================================
-- Categorias Dinâmicas (CRUD) + Fallback "Sem categoria" (uncategorized)
-- ==============================================================================
-- Regras:
-- 1. Remove o CHECK fixo em public.pages.category para aceitar categorias
--    criadas pelos usuários e "uncategorized" ("Sem categoria").
-- 2. Cria public.wiki_categories com RLS:
--    - Leitura, criação e edição: qualquer membro ativo (is_active_user).
--    - Exclusão: APENAS Mestres e Admins (is_gm_or_admin).
-- ==============================================================================

alter table public.pages drop constraint if exists pages_category_check;

create table if not exists public.wiki_categories (
  id text primary key,
  label text not null,
  plural_label text not null,
  title_placeholder text not null default 'Título da página',
  color text not null default '#d97706',
  fields jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.wiki_categories enable row level security;

drop policy if exists "wiki_categories_select_active" on public.wiki_categories;
create policy "wiki_categories_select_active" on public.wiki_categories
  for select to authenticated
  using (public.is_active_user());

drop policy if exists "wiki_categories_insert_active" on public.wiki_categories;
create policy "wiki_categories_insert_active" on public.wiki_categories
  for insert to authenticated
  with check (public.is_active_user());

drop policy if exists "wiki_categories_update_active" on public.wiki_categories;
create policy "wiki_categories_update_active" on public.wiki_categories
  for update to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

drop policy if exists "wiki_categories_delete_staff" on public.wiki_categories;
create policy "wiki_categories_delete_staff" on public.wiki_categories
  for delete to authenticated
  using (public.is_gm_or_admin());

insert into public.wiki_categories (id, label, plural_label, title_placeholder, color, sort_order, fields)
values
  ('location', 'Reino / Local', 'Reinos e Locais', 'Nome do local', '#d97706', 0, '[
    {"key":"region","label":"Reino / Região","placeholder":"Nome do reino ou região"},
    {"key":"location_type","label":"Tipo","placeholder":"Tipo do local"},
    {"key":"ruler","label":"Governante / Líder","placeholder":"Nome do governante ou líder"},
    {"key":"population","label":"População","placeholder":"População estimada"},
    {"key":"factions","label":"Facções Presentes","placeholder":"Facções presentes no local"},
    {"key":"notable_places","label":"Pontos de Interesse","placeholder":"Pontos de interesse do local"},
    {"key":"status","label":"Status","placeholder":"Situação atual do local"}
  ]'::jsonb),
  ('character', 'Personagem / NPC', 'Personagens e NPCs', 'Nome do personagem', '#38bdf8', 1, '[
    {"key":"race","label":"Raça / Espécie","placeholder":"Raça ou espécie"},
    {"key":"class_or_role","label":"Classe / Ocupação","placeholder":"Classe ou ocupação"},
    {"key":"affiliation","label":"Afiliação","placeholder":"Facção ou organização"},
    {"key":"current_location","label":"Localização Atual","placeholder":"Localização atual"},
    {"key":"first_appearance","label":"Primeira Aparição","placeholder":"Sessão ou evento de estreia"},
    {"key":"player_name","label":"Jogador (se PJ)","placeholder":"Nome do jogador (deixe vazio para NPC)"},
    {"key":"status","label":"Status","placeholder":"Status atual do personagem"}
  ]'::jsonb),
  ('item', 'Item', 'Itens e Artefatos', 'Nome do item', '#a855f7', 2, '[
    {"key":"item_type","label":"Tipo","placeholder":"Tipo do item"},
    {"key":"rarity","label":"Raridade","placeholder":"Raridade do item"},
    {"key":"owner","label":"Portador Atual","placeholder":"Nome do portador atual"},
    {"key":"origin","label":"Origem","placeholder":"Origem do item"},
    {"key":"properties","label":"Propriedades","placeholder":"Resumo de efeitos ou habilidades"},
    {"key":"status","label":"Status","placeholder":"Status atual do item"}
  ]'::jsonb),
  ('faction', 'Facção / Organização', 'Facções e Organizações', 'Nome da facção', '#ef4444', 3, '[
    {"key":"leader","label":"Líder","placeholder":"Nome do líder"},
    {"key":"headquarters","label":"Sede","placeholder":"Local da sede"},
    {"key":"alignment_or_goal","label":"Objetivo / Natureza","placeholder":"Objetivo ou natureza da facção"},
    {"key":"allies","label":"Aliados","placeholder":"Facções ou grupos aliados"},
    {"key":"rivals","label":"Rivais","placeholder":"Facções ou grupos rivais"},
    {"key":"status","label":"Status","placeholder":"Status atual da facção"}
  ]'::jsonb),
  ('event', 'Evento / Sessão', 'Eventos e Sessões', 'Nome do evento ou sessão', '#10b981', 4, '[
    {"key":"campaign_or_oneshot","label":"Campanha / One-shot","placeholder":"Nome da campanha ou one-shot"},
    {"key":"gm_name","label":"Mestre Responsável","placeholder":"Nome do mestre da sessão"},
    {"key":"in_world_date","label":"Data no Mundo","placeholder":"Data no calendário do mundo"},
    {"key":"real_date","label":"Data Real","placeholder":"Data real da sessão"},
    {"key":"location","label":"Local","placeholder":"Local do evento"},
    {"key":"participants","label":"Participantes","placeholder":"Personagens ou grupos envolvidos"}
  ]'::jsonb),
  ('note', 'Nota Livre', 'Notas Gerais', 'Título da nota', '#94a3b8', 5, '[
    {"key":"status","label":"Classificação","placeholder":"Classificação da nota"}
  ]'::jsonb),
  ('other', 'Outros', 'Outros Temas', 'Título da página', '#14b8a6', 6, '[
    {"key":"subtype","label":"Subtipo / Tema","placeholder":"Subtipo ou tema"},
    {"key":"origin","label":"Origem / Relação","placeholder":"Origem ou relação"},
    {"key":"status","label":"Status","placeholder":"Status atual"}
  ]'::jsonb)
on conflict (id) do nothing;
