import { useState, useEffect } from "react";
import {
  UserCircle, Users, ShieldCheck, Search, Plus, Pencil, Trash2, X,
  Check, Shield, ChevronRight, Lock, Unlock, RotateCcw, Info,
  MoreVertical, Eye, EyeOff, KeyRound, Circle,
  Briefcase, BarChart2, MessageSquare, Bot, Tag, Calendar,
  Radio, Webhook, Database, Settings, Home, Inbox,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import {
  useListUsers, useCreateUser, useUpdateUser, useDeleteUser,
  useListQueues, getListUsersQueryKey, getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  profileLabel, type UserProfile, type PermissionKey,
  ALL_PERMISSIONS, PERMISSION_GROUPS, getDefaultPermissions,
} from "@/lib/permissions";

const token = () => localStorage.getItem("crm_token") || "";
const authFetch = (url: string, opts?: RequestInit) =>
  fetch(`/api${url}`, { ...opts, headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(opts?.headers || {}) } });

type Tab = "perfil" | "usuarios" | "perfis";

const PROFILES: { id: UserProfile; label: string; badgeClass: string; desc: string }[] = [
  { id: "admin",      label: "Administrador", badgeClass: "bg-red-500/10 text-red-400 border border-red-500/20",          desc: "Acesso total ao sistema" },
  { id: "supervisor", label: "Supervisor",    badgeClass: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20", desc: "Acesso operacional e relatórios" },
  { id: "user",       label: "Agente",        badgeClass: "bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20",    desc: "Atendimento básico" },
];

const STATUS_COLORS: Record<string, string> = { online: "#22c55e", away: "#f59e0b", offline: "#6b7280" };
const STATUS_LABELS: Record<string, string> = { online: "Online", away: "Ausente", offline: "Offline" };

const PERM_ICONS: Record<string, React.ElementType> = {
  dashboard: Home, conversas: MessageSquare, contatos: Users, agenda: Calendar,
  crm: Briefcase, tags: Tag, chatbots: Bot, relatorios: BarChart2,
  canais: Radio, webhooks: Webhook, database: Database,
  configuracoes: Settings, usuarios: UserCircle,
};

function profileBadge(p: string) {
  return PROFILES.find(x => x.id === p) || PROFILES[2];
}

// ─── Meu Perfil ──────────────────────────────────────────────────────────────
function MeuPerfilSection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: queues } = useListQueues();
  const allQueues: any[] = (queues as any) || [];

  const [name, setName] = useState(user?.name || "");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (user?.name) setName(user.name); }, [user?.name]);

  const myQueues = allQueues.filter((q: any) => (user as any)?.queueIds?.includes(q.id));
  const myPerms: string[] = (user as any)?.permissions || [];
  const pb = profileBadge(user?.profile);

  const handleSave = async () => {
    setError("");
    if (newPass && newPass.length < 6) { setError("A senha deve ter pelo menos 6 caracteres"); return; }
    if (newPass && newPass !== confirmPass) { setError("As senhas não coincidem"); return; }
    setSaving(true);
    try {
      const body: any = {};
      if (name.trim() && name !== user?.name) body.name = name;
      if (newPass) body.password = newPass;
      if (Object.keys(body).length === 0) { setSaved(true); setTimeout(() => setSaved(false), 2000); return; }
      const res = await authFetch("/users/me", { method: "PATCH", body: JSON.stringify(body) });
      if (!res.ok) { const d = await res.json(); setError(d.error || "Erro ao salvar"); return; }
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setNewPass(""); setConfirmPass("");
      setSaved(true); setTimeout(() => setSaved(false), 2000);
    } catch { setError("Erro de conexão"); } finally { setSaving(false); }
  };

  const initials = (user?.name || "?").split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">Meu Perfil</h2>

      {/* Avatar + Info */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/15 flex items-center justify-center font-bold text-[#22c55e] text-2xl flex-shrink-0 border border-[#22c55e]/20">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-bold text-white truncate">{user?.name}</div>
            <div className="text-sm text-zinc-400 truncate">{user?.email}</div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", pb.badgeClass)}>{pb.label}</span>
              <div className="flex items-center gap-1">
                <Circle className="h-2 w-2 fill-current" style={{ color: STATUS_COLORS[user?.status] || "#6b7280" }} />
                <span className="text-xs text-zinc-500">{STATUS_LABELS[user?.status] || "Offline"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Editar dados */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Dados Pessoais</h3>
        <div>
          <label className="text-xs text-zinc-400 block mb-1.5">Nome de exibição</label>
          <input
            className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Seu nome"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-400 block mb-1.5">E-mail <span className="text-zinc-600">(não editável)</span></label>
          <input
            disabled
            className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-600 outline-none opacity-60 cursor-not-allowed"
            value={user?.email || ""}
          />
        </div>
      </div>

      {/* Trocar senha */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-300">Alterar Senha</h3>
        </div>
        <p className="text-xs text-zinc-500">Deixe em branco para manter a senha atual. Mínimo 6 caracteres.</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1.5">Nova senha</label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 pr-10 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
                value={newPass}
                onChange={e => setNewPass(e.target.value)}
                placeholder="••••••••"
              />
              <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1.5">Confirmar senha</label>
            <input
              type="password"
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
              value={confirmPass}
              onChange={e => setConfirmPass(e.target.value)}
              placeholder="••••••••"
            />
          </div>
        </div>
      </div>

      {error && <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/15 rounded-xl px-4 py-3">{error}</div>}

      <button
        onClick={handleSave}
        disabled={saving}
        className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors"
      >
        {saved ? <><Check className="h-4 w-4" /> Salvo!</> : saving ? "Salvando..." : "Salvar Alterações"}
      </button>

      {/* Setores */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Inbox className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-300">Meus Setores</h3>
        </div>
        {myQueues.length === 0 ? (
          <p className="text-xs text-zinc-600">Você não está alocado em nenhum setor. Peça ao administrador para atribuí-lo.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {myQueues.map((q: any) => (
              <span key={q.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: (q.color || "#22c55e") + "20", color: q.color || "#22c55e", border: `1px solid ${q.color || "#22c55e"}30` }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: q.color || "#22c55e" }} />
                {q.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Minhas permissões */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-300">Minhas Permissões</h3>
          <span className="text-xs text-zinc-600">· {myPerms.length} ativas</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {ALL_PERMISSIONS.map(perm => {
            const active = myPerms.includes(perm.key);
            const Icon = PERM_ICONS[perm.key] || Shield;
            return (
              <div key={perm.key} className={cn("flex items-center gap-2 px-3 py-2 rounded-lg", active ? "bg-[#22c55e]/8 border border-[#22c55e]/15" : "bg-zinc-900/50 border border-white/3")}>
                <Icon className={cn("h-3.5 w-3.5 flex-shrink-0", active ? "text-[#22c55e]" : "text-zinc-700")} />
                <span className={cn("text-xs font-medium", active ? "text-zinc-300" : "text-zinc-600")}>{perm.label}</span>
                {!active && <Lock className="h-2.5 w-2.5 text-zinc-700 ml-auto" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Modal de Usuário ─────────────────────────────────────────────────────────
function UserModal({ mode, user, queues, onClose, onSaved }: { mode: "create" | "edit"; user?: any; queues: any[]; onClose: () => void; onSaved: () => void }) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    password: "",
    profile: (user?.profile as UserProfile) || "user" as UserProfile,
    queueIds: user?.queueIds || [] as number[],
  });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const isEdit = !!user;

  const handleSave = async () => {
    setError("");
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    if (!form.email.trim()) { setError("E-mail é obrigatório"); return; }
    if (!isEdit && !form.password.trim()) { setError("Senha é obrigatória"); return; }
    try {
      if (isEdit) {
        const body: any = { name: form.name, profile: form.profile, queueIds: form.queueIds };
        if (form.password) body.password = form.password;
        await updateUser.mutateAsync({ id: user.id, data: body });
      } else {
        await createUser.mutateAsync({ name: form.name, email: form.email, password: form.password, profile: form.profile, queueIds: form.queueIds } as any);
      }
      onSaved(); onClose();
    } catch (e: any) { setError(e?.error || e?.message || "Erro ao salvar"); }
  };

  const toggleQueue = (qid: number) => {
    setForm(f => ({ ...f, queueIds: f.queueIds.includes(qid) ? f.queueIds.filter((q: number) => q !== qid) : [...f.queueIds, qid] }));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-full max-w-[480px] shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 sticky top-0 bg-[#1a1c1e] z-10">
          <div>
            <h2 className="font-bold text-white text-base">{isEdit ? "Editar Usuário" : "Novo Usuário"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">{isEdit ? "Atualizar dados do agente" : "Adicionar agente ao sistema"}</p>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome completo *</label>
            <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="João Silva" value={form.name} onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }} />
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">E-mail *</label>
            <input type="email" disabled={isEdit} className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" placeholder="agente@empresa.com" value={form.email} onChange={e => { setError(""); setForm({ ...form, email: e.target.value }); }} />
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">{isEdit ? "Nova senha (deixe em branco para manter)" : "Senha *"}</label>
            <div className="relative">
              <input type={showPass ? "text" : "password"} className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 pr-10 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder={isEdit ? "••••••••" : "Mínimo 6 caracteres"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Perfil de acesso</label>
            <div className="flex gap-2">
              {PROFILES.map(p => (
                <button key={p.id} onClick={() => setForm({ ...form, profile: p.id })} className={cn("flex-1 flex flex-col items-center gap-0.5 py-2.5 rounded-xl border text-xs transition-all", form.profile === p.id ? "border-[#22c55e] bg-[#22c55e]/8 text-[#22c55e]" : "border-white/5 bg-[#111214] text-zinc-400 hover:border-white/10 hover:text-white")}>
                  {form.profile === p.id && <Check className="h-3 w-3 mb-0.5" />}
                  <span className="font-medium">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {queues.length > 0 && (
            <div>
              <label className="text-xs text-zinc-400 font-medium block mb-2">Setores</label>
              <div className="flex flex-wrap gap-1.5">
                {queues.map((q: any) => {
                  const active = form.queueIds.includes(q.id);
                  return (
                    <button key={q.id} onClick={() => toggleQueue(q.id)} className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all border", active ? "text-white border-transparent" : "bg-zinc-900 text-zinc-500 border-white/5 hover:border-white/10")} style={active ? { backgroundColor: q.color + "30", borderColor: q.color + "50", color: q.color } : {}}>
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: active ? q.color : "#6b7280" }} />
                      {q.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={createUser.isPending || updateUser.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {(createUser.isPending || updateUser.isPending) ? "Salvando..." : isEdit ? "Salvar Alterações" : "Criar Usuário"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal de Permissões ──────────────────────────────────────────────────────
function PermissionsModal({ user, onClose, onSaved }: { user: any; onClose: () => void; onSaved: () => void }) {
  const updateUser = useUpdateUser();
  const isAdmin = user.profile === "admin";
  const initialPerms: PermissionKey[] = user.rawPermissions ? user.rawPermissions : getDefaultPermissions(user.profile);
  const [selected, setSelected] = useState<Set<PermissionKey>>(new Set(initialPerms));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isCustom, setIsCustom] = useState(!!user.hasCustomPermissions);

  const toggle = (key: PermissionKey) => {
    const next = new Set(selected); if (next.has(key)) next.delete(key); else next.add(key);
    setSelected(next); setIsCustom(true);
  };
  const resetToDefaults = () => { setSelected(new Set(getDefaultPermissions(user.profile))); setIsCustom(false); };
  const selectGroup = (groupId: string, value: boolean) => {
    const keys = ALL_PERMISSIONS.filter(p => p.group === groupId).map(p => p.key);
    const next = new Set(selected); keys.forEach(k => { if (value) next.add(k); else next.delete(k); });
    setSelected(next); setIsCustom(true);
  };

  const handleSave = async () => {
    setSaving(true); setError("");
    try {
      const permissions = isCustom ? Array.from(selected) : null;
      await updateUser.mutateAsync({ id: user.id, data: { permissions } } as any);
      onSaved(); onClose();
    } catch (e: any) { setError(e?.message || "Erro ao salvar"); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[#111318] rounded-2xl border border-white/10 w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#22c55e]/10 flex items-center justify-center font-bold text-[#22c55e] text-sm flex-shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-bold text-white text-base flex items-center gap-2">
                Permissões — {user.name}
                {isCustom && <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 font-normal">Personalizado</span>}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">Perfil: {profileLabel(user.profile)}</p>
            </div>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>

        {isAdmin ? (
          <div className="mx-6 mt-4 px-4 py-3 rounded-xl bg-red-500/5 border border-red-500/10 flex items-start gap-2 flex-shrink-0">
            <Info className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-400">Administradores têm <span className="text-red-400 font-medium">acesso total</span> e suas permissões não podem ser alteradas.</p>
          </div>
        ) : (
          <div className="mx-6 mt-4 flex items-center justify-between flex-shrink-0">
            <p className="text-xs text-zinc-500">{isCustom ? "Permissões personalizadas ativas." : `Usando padrão do perfil "${profileLabel(user.profile)}".`}</p>
            {isCustom && <button onClick={resetToDefaults} className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-white/5"><RotateCcw className="h-3 w-3" /> Restaurar padrão</button>}
          </div>
        )}

        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-5">
          {PERMISSION_GROUPS.map(group => {
            const groupPerms = ALL_PERMISSIONS.filter(p => p.group === group.id);
            const allChecked = groupPerms.every(p => isAdmin || selected.has(p.key));
            return (
              <div key={group.id}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{group.label}</h3>
                  {!isAdmin && <button onClick={() => selectGroup(group.id, !allChecked)} className="text-xs text-zinc-500 hover:text-[#22c55e] transition-colors">{allChecked ? "Desmarcar todos" : "Marcar todos"}</button>}
                </div>
                <div className="space-y-1.5">
                  {groupPerms.map(perm => {
                    const enabled = isAdmin || selected.has(perm.key);
                    const Icon = PERM_ICONS[perm.key] || Shield;
                    return (
                      <button key={perm.key} disabled={isAdmin} onClick={() => !isAdmin && toggle(perm.key)} className={cn("w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left", isAdmin ? "bg-[#1a1c1e]/50 border-white/5 opacity-60 cursor-not-allowed" : enabled ? "bg-[#22c55e]/5 border-[#22c55e]/20 hover:border-[#22c55e]/40 cursor-pointer" : "bg-[#1a1c1e] border-white/5 hover:border-white/10 cursor-pointer")}>
                        <div className={cn("h-5 w-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all", isAdmin ? "bg-[#22c55e]/20 border-[#22c55e]/40" : enabled ? "bg-[#22c55e] border-[#22c55e]" : "bg-transparent border-zinc-600")}>
                          {(isAdmin || enabled) && <Check className="h-3 w-3 text-black" />}
                        </div>
                        <Icon className={cn("h-4 w-4 flex-shrink-0", enabled || isAdmin ? "text-zinc-400" : "text-zinc-700")} />
                        <div className="flex-1 min-w-0">
                          <span className={cn("text-sm font-medium", enabled || isAdmin ? "text-white" : "text-zinc-400")}>{perm.label}</span>
                          <p className="text-xs text-zinc-600 mt-0.5">{perm.description}</p>
                        </div>
                        {!isAdmin && <div className={cn("text-xs px-2 py-0.5 rounded-full flex-shrink-0 font-medium", enabled ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-500")}>{enabled ? "Permitido" : "Negado"}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {!isAdmin && (
          <div className="px-6 py-4 border-t border-white/5 flex-shrink-0">
            {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2 mb-3">{error}</div>}
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-600">{selected.size} de {ALL_PERMISSIONS.length} permissões ativas</p>
              <div className="flex gap-2">
                <button onClick={onClose} className="px-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
                <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
                  {saving ? "Salvando..." : "Salvar Permissões"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Lista de Usuários ────────────────────────────────────────────────────────
function UsuariosSection() {
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useListUsers();
  const { data: queues } = useListQueues();
  const deleteUser = useDeleteUser();
  const allQueues: any[] = (queues as any) || [];
  const allUsers: any[] = (users as any) || [];

  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{ mode: "create" | "edit"; user?: any } | null>(null);
  const [permModal, setPermModal] = useState<any | null>(null);
  const [menuOpen, setMenuOpen] = useState<number | null>(null);

  const filtered = allUsers.filter(u =>
    !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Remover o usuário "${name}"? Esta ação não pode ser desfeita.`)) return;
    await deleteUser.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
    setMenuOpen(null);
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Usuários & Agentes</h2>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="bg-[#1a1c1e] border border-white/5 rounded-xl pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none w-48 focus:border-[#22c55e]/40 transition-colors" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20">
            <Plus className="h-4 w-4" /> Novo Usuário
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[1, 2, 3].map(i => <div key={i} className="bg-[#1a1c1e] rounded-xl h-16 border border-white/5 animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
            <UserCircle className="h-8 w-8 text-zinc-700" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-zinc-400">{search ? "Nenhum resultado" : "Nenhum usuário cadastrado"}</p>
            {!search && <p className="text-xs text-zinc-600 mt-1">Adicione agentes para distribuir os atendimentos</p>}
          </div>
          {!search && <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"><Plus className="h-4 w-4" /> Adicionar Usuário</button>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-4 px-4 py-2 text-xs text-zinc-600 font-medium">
            <span className="w-10" />
            <span className="flex-1">Nome / Email</span>
            <span className="w-28 text-center">Perfil</span>
            <span className="w-32 text-center">Permissões</span>
            <span className="w-24 text-center">Status</span>
            <span className="w-8" />
          </div>
          {filtered.map(u => {
            const pb = profileBadge(u.profile);
            const isAdminUser = u.profile === "admin";
            const hasCustom = u.hasCustomPermissions;
            const permCount = u.permissions?.length || 0;
            return (
              <div key={u.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-3.5 hover:border-white/10 transition-colors flex items-center gap-4">
                <div className="h-9 w-9 rounded-full bg-[#22c55e]/10 flex items-center justify-center font-bold text-[#22c55e] text-sm flex-shrink-0">
                  {u.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-white">{u.name}</div>
                  <div className="text-xs text-zinc-500 truncate">{u.email}</div>
                </div>
                <span className={cn("w-28 text-center text-xs px-2 py-1 rounded-full font-medium", pb.badgeClass)}>{pb.label}</span>

                <button onClick={() => setPermModal(u)} className="w-32 flex items-center justify-center gap-1.5 group">
                  {isAdminUser ? (
                    <span className="flex items-center gap-1 text-xs text-red-400/70"><Lock className="h-3 w-3" /> Total</span>
                  ) : hasCustom ? (
                    <span className="flex items-center gap-1 text-xs text-yellow-400/80 group-hover:text-yellow-300 transition-colors"><Unlock className="h-3 w-3" /> {permCount} funções</span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-zinc-500 group-hover:text-zinc-300 transition-colors"><Shield className="h-3 w-3" /> Padrão</span>
                  )}
                  {!isAdminUser && <ChevronRight className="h-3 w-3 text-zinc-600 group-hover:text-zinc-400 transition-colors" />}
                </button>

                <div className="w-24 flex items-center justify-center gap-1.5">
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[u.status] || "#6b7280" }} />
                  <span className="text-xs text-zinc-400">{STATUS_LABELS[u.status] || "Offline"}</span>
                </div>

                <div className="w-8 relative">
                  <button onClick={() => setMenuOpen(menuOpen === u.id ? null : u.id)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {menuOpen === u.id && (
                    <div className="absolute right-0 top-8 bg-[#111214] border border-white/10 rounded-xl shadow-xl z-20 py-1 min-w-[160px]">
                      <button onClick={() => { setModal({ mode: "edit", user: u }); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left"><Pencil className="h-3 w-3" /> Editar dados</button>
                      {!isAdminUser && <button onClick={() => { setPermModal(u); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left"><Shield className="h-3 w-3" /> Permissões</button>}
                      {u.profile !== "admin" && <button onClick={() => handleDelete(u.id, u.name)} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-white/5 transition-colors text-left"><Trash2 className="h-3 w-3" /> Remover</button>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && <UserModal mode={modal.mode} user={modal.user} queues={allQueues} onClose={() => setModal(null)} onSaved={refresh} />}
      {permModal && <PermissionsModal user={permModal} onClose={() => setPermModal(null)} onSaved={refresh} />}
    </div>
  );
}

// ─── Perfis de Acesso ─────────────────────────────────────────────────────────
function PerfisSection() {
  const PROFILE_PERMS: Record<string, PermissionKey[]> = {
    admin: ALL_PERMISSIONS.map(p => p.key),
    supervisor: ["dashboard", "conversas", "contatos", "agenda", "crm", "tags", "chatbots", "relatorios"],
    user: ["conversas", "contatos", "agenda"],
  };

  const PROFILE_INFO = [
    { id: "admin",      label: "Administrador", badge: "bg-red-500/10 text-red-400 border-red-500/20",          icon: "🔴", desc: "Controle total do sistema. Pode criar usuários, alterar configurações e acessar todos os módulos." },
    { id: "supervisor", label: "Supervisor",    badge: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20", icon: "🟡", desc: "Acesso operacional amplo. Pode visualizar relatórios, gerenciar CRM e acompanhar a equipe." },
    { id: "user",       label: "Agente",        badge: "bg-[#22c55e]/10 text-[#22c55e] border-[#22c55e]/20",   icon: "🟢", desc: "Foco em atendimento ao cliente. Acessa conversas, contatos e agenda." },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-white">Perfis de Acesso</h2>
        <p className="text-xs text-zinc-500 mt-1">Cada perfil define um conjunto padrão de permissões. Permissões individuais podem ser ajustadas por usuário.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PROFILE_INFO.map(p => {
          const perms = PROFILE_PERMS[p.id] || [];
          return (
            <div key={p.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden">
              <div className="p-5 border-b border-white/5">
                <div className="flex items-center gap-3 mb-3">
                  <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center font-bold text-base border", p.badge)}>
                    {p.id === "admin" ? "A" : p.id === "supervisor" ? "S" : "G"}
                  </div>
                  <div>
                    <div className={cn("text-sm font-bold", p.id === "admin" ? "text-red-400" : p.id === "supervisor" ? "text-yellow-400" : "text-[#22c55e]")}>{p.label}</div>
                    <div className="text-xs text-zinc-600">{perms.length} permissões</div>
                  </div>
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">{p.desc}</p>
              </div>
              <div className="p-4 space-y-1">
                {ALL_PERMISSIONS.map(perm => {
                  const active = perms.includes(perm.key);
                  const Icon = PERM_ICONS[perm.key] || Shield;
                  return (
                    <div key={perm.key} className={cn("flex items-center gap-2 px-2.5 py-1.5 rounded-lg", active ? "text-zinc-300" : "text-zinc-700")}>
                      <div className={cn("h-4 w-4 rounded border flex items-center justify-center flex-shrink-0", active ? "bg-[#22c55e] border-[#22c55e]" : "border-zinc-700 bg-transparent")}>
                        {active && <Check className="h-2.5 w-2.5 text-black" />}
                      </div>
                      <Icon className={cn("h-3 w-3 flex-shrink-0", active ? "text-zinc-400" : "text-zinc-700")} />
                      <span className="text-xs">{perm.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-[#22c55e]/5 border border-[#22c55e]/10 rounded-xl p-4 flex items-start gap-3">
        <Info className="h-4 w-4 text-[#22c55e] flex-shrink-0 mt-0.5" />
        <p className="text-xs text-zinc-400">
          Para alterar as permissões de um usuário específico, acesse a aba <strong className="text-zinc-300">Usuários</strong>, clique no usuário e selecione <strong className="text-zinc-300">Permissões</strong>. Administradores sempre têm acesso total e não podem ser restringidos.
        </p>
      </div>
    </div>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────
export default function PainelUsuarios() {
  const { user } = useAuth();
  const isAdmin = user?.profile === "admin";
  const isSupervisor = user?.profile === "supervisor";
  const canManageUsers = isAdmin;

  const TABS: { id: Tab; label: string; icon: React.ElementType; adminOnly?: boolean }[] = [
    { id: "perfil",   label: "Meu Perfil",        icon: UserCircle },
    { id: "usuarios", label: "Usuários",           icon: Users,       adminOnly: true },
    { id: "perfis",   label: "Perfis de Acesso",   icon: ShieldCheck, adminOnly: true },
  ];

  const visibleTabs = TABS.filter(t => !t.adminOnly || canManageUsers);
  const [activeTab, setActiveTab] = useState<Tab>("perfil");

  // Ensure active tab is valid
  useEffect(() => {
    if (!visibleTabs.find(t => t.id === activeTab)) setActiveTab(visibleTabs[0]?.id || "perfil");
  }, [activeTab, visibleTabs]);

  return (
    <div className="flex h-full overflow-hidden bg-[#0d0f10]">
      {/* Left sidebar tabs */}
      <div className="w-[200px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="px-4 pt-5 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2">
            <UserCircle className="h-4 w-4 text-[#22c55e]" />
            <h1 className="text-sm font-bold text-white">Usuários</h1>
          </div>
          <p className="text-[11px] text-zinc-600 mt-0.5">Perfil & Gestão de Agentes</p>
        </div>
        <nav className="flex-1 py-3 px-2 space-y-0.5">
          {visibleTabs.map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors text-left",
                  active ? "bg-[#22c55e] text-black font-semibold" : "text-zinc-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <tab.icon className="h-4 w-4 flex-shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* User info at bottom */}
        <div className="border-t border-white/5 p-3">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <div className="h-7 w-7 rounded-full bg-[#22c55e]/15 flex items-center justify-center font-bold text-[#22c55e] text-xs flex-shrink-0">
              {(user?.name || "?").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-300 truncate">{user?.name}</div>
              <div className="text-[10px] text-zinc-600 truncate">{profileLabel(user?.profile)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-8">
        {activeTab === "perfil"   && <MeuPerfilSection />}
        {activeTab === "usuarios" && <UsuariosSection />}
        {activeTab === "perfis"   && <PerfisSection />}
      </div>
    </div>
  );
}
