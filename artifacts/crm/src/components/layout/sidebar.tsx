import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useListTickets, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Home,
  BarChart2,
  MessageSquare,
  Briefcase,
  Users,
  Database,
  Calendar,
  Radio,
  Webhook,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Bot,
  Tag,
  Circle,
  ChevronDown,
  X,
  Eye,
  EyeOff,
  UserCircle2,
  Check,
  Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home, exact: true },
  { href: "/relatorios", label: "Relatórios", icon: BarChart2 },
  { href: "/conversas", label: "Conversas", icon: MessageSquare, showUnread: true },
  { href: "/chatbots", label: "Chatbots", icon: Bot },
  { href: "/crm", label: "CRM", icon: Briefcase },
  { href: "/contatos", label: "Contatos", icon: Users },
  { href: "/tags", label: "Tags", icon: Tag },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/canais", label: "Canais", icon: Radio },
  { href: "/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/database", label: "Database", icon: Database },
];

const STATUS_OPTIONS = [
  { value: "online", label: "Online", color: "#22c55e" },
  { value: "away", label: "Ausente", color: "#f59e0b" },
  { value: "offline", label: "Offline", color: "#6b7280" },
];

// ─── Profile Modal ─────────────────────────────────────────────────────────────

function ProfileModal({ user, onClose }: { user: any; onClose: () => void }) {
  const queryClient = useQueryClient();
  const token = () => localStorage.getItem("crm_token") || "";

  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string }>({ msg: "" });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const setField = (field: string, value: string) => {
    setError({ msg: "" });
    setForm(f => ({ ...f, [field]: value }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) { setError({ msg: "Nome é obrigatório", field: "name" }); return; }
    if (!form.email.trim()) { setError({ msg: "E-mail é obrigatório", field: "email" }); return; }
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      setError({ msg: "As senhas não coincidem", field: "confirmPassword" }); return;
    }
    if (form.newPassword && form.newPassword.length < 6) {
      setError({ msg: "A nova senha deve ter no mínimo 6 caracteres", field: "newPassword" }); return;
    }

    setSaving(true);
    try {
      const body: any = { name: form.name.trim(), email: form.email.trim() };
      if (form.newPassword) {
        body.currentPassword = form.currentPassword;
        body.newPassword = form.newPassword;
      }

      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError({ msg: data.error || "Erro ao salvar", field: data.field }); return; }

      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setSaved(true);
      setForm(f => ({ ...f, currentPassword: "", newPassword: "", confirmPassword: "" }));
      setTimeout(() => setSaved(false), 2500);
    } catch { setError({ msg: "Erro de conexão" }); } finally { setSaving(false); }
  };

  const initials = (user?.name || "?").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();

  const fieldClass = (field: string) => cn(
    "w-full bg-[#111214] border rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none transition-colors",
    error.field === field ? "border-red-500/50 focus:border-red-500/70" : "border-white/5 focus:border-[#22c55e]/40"
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100]" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[440px] shadow-2xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center text-[#22c55e] font-bold text-sm">
              {initials}
            </div>
            <div>
              <h2 className="font-bold text-white text-sm">Meu Perfil</h2>
              <p className="text-[11px] text-zinc-500">{user?.profile === "admin" ? "Administrador" : "Agente"}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error.msg && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5">{error.msg}</div>
          )}
          {saved && (
            <div className="flex items-center gap-2 text-xs text-[#22c55e] bg-[#22c55e]/10 border border-[#22c55e]/20 rounded-xl px-3 py-2.5">
              <Check className="h-3.5 w-3.5" /> Perfil atualizado com sucesso
            </div>
          )}

          {/* Informações básicas */}
          <div>
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">Informações</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome</label>
                <input
                  className={fieldClass("name")}
                  placeholder="Seu nome"
                  value={form.name}
                  onChange={e => setField("name", e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">E-mail</label>
                <input
                  type="email"
                  className={fieldClass("email")}
                  placeholder="seu@email.com"
                  value={form.email}
                  onChange={e => setField("email", e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Alterar senha */}
          <div>
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">Alterar Senha <span className="normal-case font-normal text-zinc-600">(opcional)</span></p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Senha atual</label>
                <div className="relative">
                  <input
                    type={showCurrent ? "text" : "password"}
                    className={cn(fieldClass("currentPassword"), "pr-10")}
                    placeholder="••••••••"
                    value={form.currentPassword}
                    onChange={e => setField("currentPassword", e.target.value)}
                  />
                  <button type="button" onClick={() => setShowCurrent(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nova senha</label>
                <div className="relative">
                  <input
                    type={showNew ? "text" : "password"}
                    className={cn(fieldClass("newPassword"), "pr-10")}
                    placeholder="Mínimo 6 caracteres"
                    value={form.newPassword}
                    onChange={e => setField("newPassword", e.target.value)}
                  />
                  <button type="button" onClick={() => setShowNew(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Confirmar nova senha</label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    className={cn(fieldClass("confirmPassword"), "pr-10")}
                    placeholder="Repita a nova senha"
                    value={form.confirmPassword}
                    onChange={e => setField("confirmPassword", e.target.value)}
                  />
                  <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Botões */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors"
            >
              {saving ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sidebar ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { theme, setTheme, logo } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userStatus, setUserStatus] = useState<string>(user?.status || "offline");
  const isAdmin = user?.profile === "admin";

  const { data: unreadData } = useListTickets(
    { status: "open,pending", isGroup: "false", unread: "true", limit: 1 } as any,
    { query: { refetchInterval: 15000 } }
  );
  const unreadCount = (unreadData as any)?.total || 0;

  const token = () => localStorage.getItem("crm_token") || "";

  const updateStatus = async (status: string) => {
    setUserStatus(status);
    setShowStatusMenu(false);
    try {
      await fetch("/api/users/me/status", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    } catch { /* silent */ }
  };

  const currentStatusOpt = STATUS_OPTIONS.find(s => s.value === userStatus) || STATUS_OPTIONS[2];

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location === href;
    return location.startsWith(href);
  };

  const initials = (user?.name || "?").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <div
        className={cn(
          "flex h-screen flex-col border-r border-white/5 transition-all duration-200 flex-shrink-0",
          "sidebar-bg",
          collapsed ? "w-[60px]" : "w-[190px]"
        )}
      >
        {/* Logo area */}
        <div className="flex flex-col items-center gap-2.5 px-3 pt-5 pb-3 border-b border-white/5">
          <img
            src={logo}
            alt="Logo"
            className={cn(
              "object-contain",
              collapsed ? "h-10 w-10 rounded-lg" : "h-12 max-w-[150px]"
            )}
          />
          {!collapsed && (
            <div className="flex items-center rounded-full bg-zinc-800 p-0.5">
              <button
                onClick={() => setTheme("classic")}
                className={cn(
                  "text-[10px] px-3 py-0.5 rounded-full transition-colors",
                  theme === "classic"
                    ? "bg-zinc-200 text-black font-medium"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Clássico
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={cn(
                  "text-[10px] px-3 py-0.5 rounded-full transition-colors",
                  theme === "dark"
                    ? "bg-[#22c55e] text-black font-medium"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Dark
              </button>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
          {NAV_ITEMS.filter(item => !(item as any).adminOnly || isAdmin).map((item) => {
            const active = isActive(item.href, (item as any).exact);
            const showBadge = (item as any).showUnread && unreadCount > 0;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer relative",
                    active
                      ? "bg-[#22c55e] text-black font-medium"
                      : "text-zinc-400 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <div className="relative flex-shrink-0">
                    <item.icon className="h-4 w-4" />
                    {showBadge && (
                      <span className={cn(
                        "absolute -top-1.5 -right-1.5 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold",
                        active ? "bg-black text-[#22c55e]" : "bg-[#22c55e] text-black"
                      )}>
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </div>
                  {!collapsed && <span>{item.label}</span>}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-white/5 px-1.5 py-2 space-y-0.5">

          {/* User card — click to open profile */}
          <button
            onClick={() => setShowProfileModal(true)}
            className="w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors group"
            title="Meu Perfil"
          >
            <div className="h-6 w-6 rounded-full bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center text-[#22c55e] text-[10px] font-bold flex-shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs font-medium text-zinc-200 truncate leading-tight">{user?.name || "Usuário"}</p>
                  <p className="text-[10px] text-zinc-600 truncate leading-tight">{user?.profile === "admin" ? "Admin" : "Agente"}</p>
                </div>
                <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" />
              </>
            )}
          </button>

          {/* Status selector */}
          <div className="relative">
            <button
              onClick={() => setShowStatusMenu(v => !v)}
              className="w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
              title={`Status: ${currentStatusOpt.label}`}
            >
              <Circle className="h-3 w-3 flex-shrink-0 fill-current" style={{ color: currentStatusOpt.color }} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left text-sm">{currentStatusOpt.label}</span>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </>
              )}
            </button>
            {showStatusMenu && (
              <div className="absolute bottom-full left-0 right-0 mb-1 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl overflow-hidden z-50">
                {STATUS_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => updateStatus(opt.value)}
                    className={cn("w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors hover:bg-white/5", userStatus === opt.value ? "text-white" : "text-zinc-400")}
                  >
                    <Circle className="h-2.5 w-2.5 flex-shrink-0 fill-current" style={{ color: opt.color }} />
                    <span>{opt.label}</span>
                    {userStatus === opt.value && <span className="ml-auto text-[10px] text-zinc-500">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Link href="/configuracoes">
            <div
              className={cn(
                "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer",
                location === "/configuracoes" && "bg-[#22c55e] text-black font-medium"
              )}
            >
              <Settings className="h-4 w-4 flex-shrink-0" />
              {!collapsed && <span>Configurações</span>}
            </div>
          </Link>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 flex-shrink-0" />
            ) : (
              <PanelLeftClose className="h-4 w-4 flex-shrink-0" />
            )}
            {!collapsed && <span>Recolher</span>}
          </button>
        </div>
      </div>

      {showProfileModal && (
        <ProfileModal user={user} onClose={() => setShowProfileModal(false)} />
      )}
    </>
  );
}
