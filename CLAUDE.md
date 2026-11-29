# Julis Leal Gestão

Sistema de gestão empresarial para Julis Leal Fotografia.

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4 (`@theme inline` syntax, NOT tailwind.config)
- Supabase (PostgreSQL, Auth, Storage) — placeholders until connected
- Netlify for hosting

## Architecture

- Route groups: `(auth)` for login, `(dashboard)` for all authenticated pages
- Local state via React hooks (12 hooks in `src/hooks/`) until Supabase connected
- Design system: brand blue `#2554b8`, dark sidebar
- All dates use `useEffect` pattern to avoid Next.js 16 prerender errors

## Key conventions

- Tabs component: uses `id` field (not `value`) and `onChange` (not `onTabChange`)
- Currency: BRL format via `formatCurrency()` from `src/lib/utils.ts`
- Dates: pt-BR format via `formatDate()` from `src/lib/utils.ts`
- Constants: all options/colors in `src/lib/constants.ts`
- Types: all interfaces in `src/types/database.ts`

## Modules (15 pages)

Dashboard, Leads (CRM kanban), Clientes, Casamentos, Propostas, Contratos (template editor), Financeiro, Agenda (calendar), Produção (kanban), Equipe, Arquivos (file manager), Entregas, Relatórios, Configurações, Login

## Database

21 tables defined in `supabase/migrations/001_initial_schema.sql` with RLS policies.

## Security constraints

- Never store private credentials in frontend or repository
- Signed contract ≠ payment received
- Received receipt ≠ confirmed payment
- Signed contracts preserve original version
- Do not activate real integrations without authorization
- Do not connect real WhatsApp number
