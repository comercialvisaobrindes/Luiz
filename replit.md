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

## Navegação (Sidebar)

- **Início** `/` — Dashboard com stat cards, canais, pipeline, agenda e negócios
- **Relatórios** `/relatorios` — Filtros por data, abas Atendimento/Vendas CRM, clientes sem interação, gráficos
- **Conversas** `/conversas` — Chat 3 painéis (lista + mensagens + info), busca avançada, tabs ABERTAS/ENCERRADAS/GRUPOS, InfoPanel (contato, notas, agenda), emoji picker, transferência com busca, modal de encerramento com motivos, criação de card CRM, anexos (PC/banco), gravação de áudio, busca na conversa, spy mode
- **CRM** `/crm` — Kanban pipeline persistente no banco (colunas + deals + tags), drag-and-drop entre colunas
- **Contatos** `/contatos` — Tabela com Nome/Número/Email/Origem/Criado em, importar/exportar
- **Database** `/database` — Biblioteca de mídia: Mensagens, Fotos, Vídeos, Documentos, Gabaritos
- **Agenda** `/agenda` — Tabs Todos/Pendentes/Concluídos/Cancelados, lista de compromissos
- **Canais** `/canais` — Canais WhatsApp com abas Configuração/Visão Geral/Filas
- **Webhooks** `/webhooks` — Lista com Endpoints/Logs, copy/test/delete por item
- **Usuários / Meu Perfil** `/usuarios` — Painel unificado com 3 abas: Meu Perfil (self-edit: nome, senha, setores, permissões), Usuários (CRUD + permissões por usuário), Perfis de Acesso (tabela comparativa de perfis Admin/Supervisor/Agente). Visível para todos; abas Usuários e Perfis apenas para admins.
- **Configurações** `/configuracoes` — Geral, Expediente, IA, Usuários (CRUD inline), Setores/Filas (CRUD completo)

## Design System

- **Fundo**: `#0d0f10` (main), `#1a1c1e` (cards), `#111214` (sidebar/header)
- **Acento**: `#22c55e` (verde) — botões, itens ativos, badges
- **Texto**: branco para títulos, `zinc-400/500` para secundário
- **Sidebar**: 190px colapsável, com logo, tema Clássico/Dark, Configurações/Logout/Recolher no rodapé
- **Fonte**: sem serifas, cards com `border border-white/5`, `rounded-xl`

## Funcionalidades

- Painel de atendimento com chat em tempo real (tickets/conversas)
- Gerenciamento de contatos com tabela e ações inline
- Pipeline CRM tipo kanban
- Biblioteca de mídia (mensagens, fotos, vídeos, documentos, gabaritos)
- Agenda de compromissos
- Canais WhatsApp (múltiplos)
- Webhooks para integrações externas (Zapier, N8N, API interna)
- Gestão de usuários e perfis (admin/supervisor/user)
- Dashboard com estatísticas, pipeline e agendamentos
- Relatórios com filtros de data e gráficos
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
- `PATCH /api/tickets/:id/close` — Fechar ticket (aceita closeReason + closeObservation)
- `PATCH /api/tickets/:id/accept` — Aceitar ticket
- `PATCH /api/tickets/:id/reopen` — Reabrir ticket
- `GET/POST /api/tickets/:id/messages` — Mensagens
- `GET/POST/DELETE /api/tickets/:id/notes` — Notas internas do ticket
- `GET/POST/PATCH/DELETE /api/appointments` — Agendamentos (por contactId)
- `GET/POST/DELETE /api/close-reasons` — Motivos de encerramento
- `GET/POST/DELETE /api/ticket-files` — Biblioteca de arquivos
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
