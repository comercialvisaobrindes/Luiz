# Visão CRM - Plataforma de Atendimento

## Visão Geral

Plataforma completa de CRM e atendimento baseada no Whaticket, com suporte a WhatsApp, múltiplos atendentes, filas, chatbot e relatórios em tempo real.

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24
- **Package manager**: pnpm
- **TypeScript**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validação**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui

## Credenciais de Acesso (Demo)

- **Admin**: admin@visaocrm.com.br / admin123
- **João Silva**: joao@visaocrm.com.br / 123456
- **Maria Santos**: maria@visaocrm.com.br / 123456
- **Carlos Lima**: carlos@visaocrm.com.br / 123456

## Funcionalidades

- Painel de atendimento com chat em tempo real (tickets)
- Gerenciamento de contatos
- Filas de atendimento
- Conexões WhatsApp (múltiplas)
- Respostas rápidas (atalhos)
- Chatbot com passos configuráveis
- Gestão de usuários e perfis (admin/supervisor/user)
- Tags para contatos e tickets
- Dashboard com estatísticas e performance de agentes
- Configurações do sistema

## Serviços

- **Frontend CRM**: `artifacts/crm` → `http://localhost/`
- **API Server**: `artifacts/api-server` → `http://localhost/api`

## Comandos Principais

- `pnpm run typecheck` — verificação de tipos completa
- `pnpm run build` — build de todos os pacotes
- `pnpm --filter @workspace/api-spec run codegen` — regerar hooks e schemas da API
- `pnpm --filter @workspace/db run push` — aplicar mudanças no banco
- `pnpm --filter @workspace/api-server run dev` — rodar API server local
- `pnpm --filter @workspace/crm run dev` — rodar frontend local

## Estrutura de Rotas da API

- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Usuário autenticado
- `GET/POST /api/users` — Usuários
- `GET/POST /api/contacts` — Contatos
- `GET/POST /api/tickets` — Tickets
- `PATCH /api/tickets/:id/close` — Fechar ticket
- `PATCH /api/tickets/:id/accept` — Aceitar ticket
- `GET/POST /api/tickets/:id/messages` — Mensagens
- `GET/POST /api/queues` — Filas
- `GET/POST /api/whatsapp` — Conexões WhatsApp
- `GET/POST /api/quick-replies` — Respostas rápidas
- `GET/POST /api/tags` — Tags
- `GET/POST /api/chatbots` — Chatbots
- `GET /api/dashboard/stats` — Estatísticas
- `GET /api/dashboard/recent-activity` — Atividade recente
- `GET/PATCH /api/settings` — Configurações

## Segurança

- Autenticação via JWT (Bearer Token) armazenado em localStorage
- Hash de senhas com SHA-256 + salt
- Middleware de autenticação em todas as rotas protegidas

## Origem

Baseado no sistema Whaticket (open-source), adaptado para o Replit com:
- Remoção de travas de licença e limitações de desenvolvedor anterior
- Banco PostgreSQL próprio do Replit
- Frontend React moderno com design profissional
