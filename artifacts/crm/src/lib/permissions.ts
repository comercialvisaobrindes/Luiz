/**
 * Sistema de permissões do Visão CRM
 *
 * Perfis:
 *  admin      → acesso total
 *  supervisor → acesso intermediário (sem gestão de usuários, canais, configurações críticas)
 *  user       → apenas atendimento (conversas, contatos, agenda)
 */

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

const PERMISSIONS: Record<UserProfile, PermissionKey[]> = {
  admin: [
    "dashboard", "conversas", "contatos", "agenda",
    "crm", "tags", "chatbots", "relatorios",
    "canais", "webhooks", "database", "configuracoes", "usuarios",
  ],
  supervisor: [
    "dashboard", "conversas", "contatos", "agenda",
    "crm", "tags", "chatbots", "relatorios",
  ],
  user: [
    "conversas", "contatos", "agenda",
  ],
};

export function can(profile: UserProfile | string | undefined, key: PermissionKey): boolean {
  if (!profile) return false;
  const perms = PERMISSIONS[profile as UserProfile];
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
