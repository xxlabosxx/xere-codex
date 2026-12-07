# 🗺️ Wiki RPG Colaborativa (Open-Source & 100% Free-Tier)

Plataforma open-source para mesas de RPG construírem juntas um universo vivo — unindo **links e grafo estilo Obsidian**, **páginas com Infoboxes estilo Fandom** e um **Mapa Interativo clicável**, com privacidade por link de convite e páginas *Spoiler* protegidas no banco de dados.

> Para uma leitura rápida sobre a motivação e regras, veja [`CONTEXTO.MD`](CONTEXTO.MD). Toda a documentação técnica está em [`docs/`](docs/).

---

## ✨ Principais Recursos

- **Wiki Colaborativa com Histórico:** qualquer jogador aprovado cria e edita páginas livremente. Toda alteração gera revisão em `page_revisions` (com rollback) e log global em `audit_logs`. Apenas Mestres (`gm`) e Admins (`admin`) podem excluir (via soft delete).
- **Estilo Fandom + Obsidian:** 6 tipos de página (`Reino/Local`, `Personagem/NPC`, `Item`, `Facção/Organização`, `Evento/Sessão`, `Nota Livre`) com **Infobox lateral**, suporte a `[[wikilinks]]` (com autocomplete e preview no hover), `#tags`, callouts, backlinks e **Grafo Interativo** (`react-force-graph-2d`).
- **Importador do Obsidian:** envie um `.zip` ou arquivos `.md` do seu vault preservando pastas, YAML frontmatter, tags e conexões.
- **Mapa Interativo:** Mestres/Admins sobem uma imagem comum (PNG, JPG ou WebP — otimizada automaticamente para WebP), e jogadores/mestres navegam com zoom/pan e criam pins clicáveis ligados às páginas da wiki (Leaflet `L.CRS.Simple`).
- **Privacidade & Zero Vazamento de Spoilers:** acesso fechado por link de convite + aprovação manual; páginas Spoiler ficam ocultas em buscas, grafo, backlinks e pins do mapa via **Row Level Security (RLS)** no PostgreSQL, com liberação individual opcional para jogadores específicos.
- **White-label:** nome do mundo, descrição e convite configuráveis pelo Admin sem editar código.

---

## 🚀 Rodar Localmente (Modo Demo Instantâneo)

Você pode testar todas as telas (incluindo alternar entre `Admin`, `Mestre (GM)`, `Jogador` e `Pendente`) sem precisar configurar nenhum banco externo primeiro:

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`. Enquanto `NEXT_PUBLIC_SUPABASE_URL` não estiver configurada, a aplicação funciona em **Modo Demo Local** salvando alterações no navegador.

---

## ☁️ Deploy 100% Gratuito para o Seu Grupo (Vercel + Supabase)

Cada grupo de RPG hospeda sua própria instância isolada com **custo zero**:

### 1. Configurar o Supabase (Free Tier)
1. Crie uma conta gratuita em [supabase.com](https://supabase.com) e crie um novo projeto.
2. Abra o **SQL Editor** no painel do Supabase, cole todo o conteúdo de [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) e clique em **Run**.
   - Esse script cria as tabelas, triggers de proteção, bucket `wiki-assets` e todas as políticas RLS.
3. *(Opcional)* Em **Authentication → Providers**, ative **Discord** ou **Google** se quiser login social além de E-mail/Senha.
4. Em **Project Settings → API**, copie:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 2. Deploy na Vercel (Hobby Free Tier)
1. Faça um fork deste repositório no GitHub e importe-o na [vercel.com](https://vercel.com).
2. Adicione as variáveis de ambiente `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (conforme `.env.example`).
3. Faça o deploy e abra a URL gerada:
   - A **primeira conta criada** recebe automaticamente o cargo `admin`.
   - No painel **Admin**, personalize o nome do seu universo, copie o **Link de Convite** e envie para os seus jogadores!

---

## 🧪 Scripts Úteis

```bash
npm test       # Executa testes unitários (RBAC, spoilers, parser Markdown e Obsidian)
npm run typecheck  # Validação estrita de TypeScript
npm run build      # Build de produção Next.js
```
