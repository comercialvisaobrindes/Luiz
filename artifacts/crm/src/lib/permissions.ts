export type UserProfile = "admin" | "supervisor" | "user";

export type PermissionKey =
  | "dashboard"
  | "conversas"
  | "contatos"
  | "agenda"
  | "crm"
  | "tags"
  | "chatbots"
  | "relatorios"
  | "canais"
  | "webhooks"
  | "database"
  | "configuracoes"
  | "usuarios";

export interface PermissionMeta {
  key: PermissionKey;
  label: string;
  description: string;
  group: string;
}

export const PERMISSION_GROUPS: { id: string; label: string }[] = [
  { id: "atendimento", label: "Atendimento" },
  { id: "vendas",      label: "Vendas & CRM" },
  { id: "automacao",   label: "Automação" },
  { id: "analytics",   label: "Relatórios" },
  { id: "admin",       label: "Administração" },
];

export const ALL_PERMISSIONS: PermissionMeta[] = [
  { key: "dashboard",     label: "Dashboard",        description: "Visualizar painel de métricas e resumo geral",          group: "atendimento" },
  { key: "conversas",     label: "Conversas",        description: "Acessar e responder atendimentos e tickets",             group: "atendimento" },
  { key: "contatos",      label: "Contatos",         description: "Visualizar e gerenciar cadastro de contatos",            group: "atendimento" },
  { key: "agenda",        label: "Agenda",           description: "Ver e criar compromissos e agendamentos",                group: "atendimento" },
  { key: "crm",           label: "CRM",              description: "Acessar pipeline de negócios e deals",                  group: "vendas" },
  { key: "tags",          label: "Tags",             description: "Criar e gerenciar etiquetas de atendimento",             group: "automacao" },
  { key: "chatbots",      label: "Chatbots",         description: "Criar e editar bots e fluxos de automação",             group: "automacao" },
  { key: "relatorios",    label: "Relatórios",       description: "Acessar métricas, gráficos e dados históricos",         group: "analytics" },
  { key: "canais",        label: "Canais",           description: "Configurar e gerenciar canais do WhatsApp",             group: "admin" },
  { key: "webhooks",      label: "Webhooks",         description: "Criar e gerenciar integrações via webhook",             group: "admin" },
  { key: "database",      label: "Banco de Dados",   description: "Acesso direto ao banco de dados do sistema",            group: "admin" },
  { key: "configuracoes", label: "Configurações",    description: "Alterar configurações gerais do sistema",               group: "admin" },
  { key: "usuarios",      label: "Usuários",         description: "Criar, editar e gerenciar permissões de agentes",       group: "admin" },
];

const PROFILE_DEFAULTS: Record<UserProfile, PermissionKey[]> = {
  admin: ALL_PERMISSIONS.map(p => p.key),
  supervisor: ["dashboard", "conversas", "contatos", "agenda", "crm", "tags", "chatbots", "relatorios"],
  user: ["conversas", "contatos", "agenda"],
};

export function can(
  profileOrUser: UserProfile | string | undefined | { profile: string; permissions?: string[] | PermissionKey[] },
  key: PermissionKey
): boolean {
  if (!profileOrUser) return false;
  if (typeof profileOrUser === "object") {
    if (profileOrUser.permissions && Array.isArray(profileOrUser.permissions)) {
      return (profileOrUser.permissions as string[]).includes(key);
    }
    const profile = profileOrUser.profile as UserProfile;
    const perms = PROFILE_DEFAULTS[profile];
    return perms ? perms.includes(key) : false;
  }
  const perms = PROFILE_DEFAULTS[profileOrUser as UserProfile];
  if (!perms) return false;
  return perms.includes(key);
}

export function profileLabel(profile: UserProfile | string | undefined): string {
  switch (profile) {
    case "admin": return "Administrador";
    case "supervisor": return "Supervisor";
    default: return "Agente";
  }
}

export function profileShortLabel(profile: UserProfile | string | undefined): string {
  switch (profile) {
    case "admin": return "Admin";
    case "supervisor": return "Supervisor";
    default: return "Agente";
  }
}

export function profileColor(profile: UserProfile | string | undefined): string {
  switch (profile) {
    case "admin": return "text-red-400";
    case "supervisor": return "text-yellow-400";
    default: return "text-[#22c55e]";
  }
}

export function getDefaultPermissions(profile: UserProfile | string): PermissionKey[] {
  return [...(PROFILE_DEFAULTS[profile as UserProfile] || PROFILE_DEFAULTS.user)];
}
