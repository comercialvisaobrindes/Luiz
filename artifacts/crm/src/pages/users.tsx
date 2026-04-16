import { useState } from "react";
import { useListUsers, useCreateUser, useDeleteUser, useUpdateUser, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, MoreVertical, Pencil, Trash2, X, Shield, UserCircle, Check, Lock, Unlock, ChevronRight, RotateCcw, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { profileLabel, type UserProfile, type PermissionKey, ALL_PERMISSIONS, PERMISSION_GROUPS, getDefaultPermissions } from "@/lib/permissions";

type Profile = UserProfile;

const PROFILES: { id: Profile; label: string; badgeClass: string }[] = [
  { id: "admin",      label: "Admin",      badgeClass: "bg-red-500/10 text-red-400 border border-red-500/20" },
  { id: "supervisor", label: "Supervisor", badgeClass: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" },
  { id: "user",       label: "Agente",     badgeClass: "bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20" },
];

const STATUS_COLORS: Record<string, string> = {
  online: "bg-[#22c55e]",
  busy: "bg-yellow-400",
  offline: "bg-zinc-500",
};

const STATUS_LABELS: Record<string, string> = {
  online: "Online",
  busy: "Ocupado",
  offline: "Offline",
};

function profileInfo(p: string) {
  return PROFILES.find(x => x.id === p) || PROFILES[2];
}

interface UserModalProps {
  mode: "create" | "edit";
  user?: any;
  onClose: () => void;
  onSaved: () => void;
}

function UserModal({ mode, user, onClose, onSaved }: UserModalProps) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    password: "",
    profile: (user?.profile as Profile) || "user" as Profile,
  });
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    if (!form.email.trim()) { setError("Email é obrigatório"); return; }
    if (mode === "create" && !form.password.trim()) { setError("Senha é obrigatória"); return; }

    try {
      if (mode === "create") {
        await createUser.mutateAsync({
          name: form.name,
          email: form.email,
          password: form.password,
          profile: form.profile,
        } as any);
      } else {
        const updates: any = { name: form.name, profile: form.profile };
        if (form.password) updates.password = form.password;
        await updateUser.mutateAsync({ id: user.id, data: updates });
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao salvar usuário");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[440px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div>
            <h2 className="font-bold text-white text-base">{mode === "create" ? "Novo Usuário" : "Editar Usuário"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">{mode === "create" ? "Adicione um agente ao sistema" : "Atualizar dados do agente"}</p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome completo</label>
            <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Ex: João Silva" value={form.name} onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Email</label>
            <input type="email" disabled={mode === "edit"} className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" placeholder="agente@empresa.com" value={form.email} onChange={e => { setError(""); setForm({ ...form, email: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">{mode === "edit" ? "Nova senha (deixe em branco para manter)" : "Senha"}</label>
            <input type="password" className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder={mode === "edit" ? "••••••••" : "Mínimo 6 caracteres"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Perfil de acesso</label>
            <div className="flex gap-2">
              {PROFILES.map(p => (
                <button key={p.id} onClick={() => setForm({ ...form, profile: p.id })} className={cn("flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium transition-all", form.profile === p.id ? "border-[#22c55e] bg-[#22c55e]/10 text-[#22c55e]" : "border-white/5 bg-[#111214] text-zinc-400 hover:border-white/10 hover:text-white")}>
                  {form.profile === p.id && <Check className="h-3 w-3" />}
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={createUser.isPending || updateUser.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {(createUser.isPending || updateUser.isPending) ? "Salvando..." : mode === "create" ? "Criar Usuário" : "Salvar Alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PermissionsModalProps {
  user: any;
  onClose: () => void;
  onSaved: () => void;
}

function PermissionsModal({ user, onClose, onSaved }: PermissionsModalProps) {
  const updateUser = useUpdateUser();
  const isAdmin = user.profile === "admin";

  const initialPerms: PermissionKey[] = user.rawPermissions
    ? user.rawPermissions
    : getDefaultPermissions(user.profile);

  const [selected, setSelected] = useState<Set<PermissionKey>>(new Set(initialPerms));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isCustom, setIsCustom] = useState(!!user.hasCustomPermissions);

  const toggle = (key: PermissionKey) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
    setIsCustom(true);
  };

  const resetToDefaults = () => {
    setSelected(new Set(getDefaultPermissions(user.profile)));
    setIsCustom(false);
  };

  const selectGroup = (groupId: string, value: boolean) => {
    const keys = ALL_PERMISSIONS.filter(p => p.group === groupId).map(p => p.key);
    const next = new Set(selected);
    keys.forEach(k => { if (value) next.add(k); else next.delete(k); });
    setSelected(next);
    setIsCustom(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const permissions = isCustom ? Array.from(selected) : null;
      await updateUser.mutateAsync({ id: user.id, data: { permissions } } as any);
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao salvar permissões");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[#111318] rounded-2xl border border-white/10 w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>

        {/* Header */}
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
              <p className="text-xs text-zinc-500 mt-0.5">
                Perfil: {profileLabel(user.profile)} · Configure o que este usuário pode acessar
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {/* Admin notice */}
        {isAdmin ? (
          <div className="mx-6 mt-4 px-4 py-3 rounded-xl bg-red-500/5 border border-red-500/10 flex items-start gap-2 flex-shrink-0">
            <Info className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-400">
              Administradores têm <span className="text-red-400 font-medium">acesso total</span> e suas permissões não podem ser alteradas. Para restringir o acesso, altere o perfil do usuário para Supervisor ou Agente.
            </p>
          </div>
        ) : (
          <div className="mx-6 mt-4 flex items-center justify-between flex-shrink-0">
            <p className="text-xs text-zinc-500">
              {isCustom
                ? "Permissões personalizadas estão ativas. As configurações do perfil padrão foram substituídas."
                : `Usando permissões padrão do perfil "${profileLabel(user.profile)}".`}
            </p>
            {isCustom && (
              <button onClick={resetToDefaults} className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-white/5">
                <RotateCcw className="h-3 w-3" /> Restaurar padrão
              </button>
            )}
          </div>
        )}

        {/* Permissions list */}
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-5">
          {PERMISSION_GROUPS.map(group => {
            const groupPerms = ALL_PERMISSIONS.filter(p => p.group === group.id);
            const allChecked = groupPerms.every(p => isAdmin || selected.has(p.key));
            const someChecked = groupPerms.some(p => selected.has(p.key));

            return (
              <div key={group.id}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{group.label}</h3>
                  {!isAdmin && (
                    <button
                      onClick={() => selectGroup(group.id, !allChecked)}
                      className="text-xs text-zinc-500 hover:text-[#22c55e] transition-colors"
                    >
                      {allChecked ? "Desmarcar todos" : "Marcar todos"}
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {groupPerms.map(perm => {
                    const enabled = isAdmin || selected.has(perm.key);
                    return (
                      <button
                        key={perm.key}
                        disabled={isAdmin}
                        onClick={() => !isAdmin && toggle(perm.key)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left",
                          isAdmin
                            ? "bg-[#1a1c1e]/50 border-white/5 opacity-60 cursor-not-allowed"
                            : enabled
                              ? "bg-[#22c55e]/5 border-[#22c55e]/20 hover:border-[#22c55e]/40 cursor-pointer"
                              : "bg-[#1a1c1e] border-white/5 hover:border-white/10 cursor-pointer"
                        )}
                      >
                        <div className={cn(
                          "h-5 w-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all",
                          isAdmin
                            ? "bg-[#22c55e]/20 border-[#22c55e]/40"
                            : enabled
                              ? "bg-[#22c55e] border-[#22c55e]"
                              : "bg-transparent border-zinc-600"
                        )}>
                          {(isAdmin || enabled) && <Check className="h-3 w-3 text-black font-bold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={cn("text-sm font-medium", enabled || isAdmin ? "text-white" : "text-zinc-400")}>
                              {perm.label}
                            </span>
                            {isAdmin && <Lock className="h-3 w-3 text-zinc-600" />}
                          </div>
                          <p className="text-xs text-zinc-600 mt-0.5">{perm.description}</p>
                        </div>
                        {!isAdmin && (
                          <div className={cn("text-xs px-2 py-0.5 rounded-full flex-shrink-0 font-medium", enabled ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-500")}>
                            {enabled ? "Permitido" : "Negado"}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        {!isAdmin && (
          <div className="px-6 py-4 border-t border-white/5 flex-shrink-0">
            {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2 mb-3">{error}</div>}
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-600">
                {selected.size} de {ALL_PERMISSIONS.length} permissões ativas
              </p>
              <div className="flex gap-2">
                <button onClick={onClose} className="px-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
                <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors flex items-center gap-2">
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

export default function Users() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{ mode: "create" | "edit"; user?: any } | null>(null);
  const [permModal, setPermModal] = useState<any | null>(null);
  const [menuOpen, setMenuOpen] = useState<number | null>(null);

  const { data: users, isLoading } = useListUsers();
  const deleteUser = useDeleteUser();

  const allUsers: any[] = (users as any) || [];
  const filtered = allUsers.filter(u => !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()));

  const handleDelete = async (id: number) => {
    if (!confirm("Remover este usuário?")) return;
    await deleteUser.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
    setMenuOpen(null);
  };

  const handleSaved = () => queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[#22c55e]" />
          <div>
            <h1 className="font-bold text-white text-lg">Usuários & Permissões</h1>
            <p className="text-xs text-zinc-500">{allUsers.length} agente{allUsers.length !== 1 ? "s" : ""} no sistema</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none w-48" placeholder="Buscar usuário..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20">
            <Plus className="h-4 w-4" /> Novo Usuário
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-[#1a1c1e] rounded-xl h-16 border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <UserCircle className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-zinc-400">{search ? "Nenhum resultado para a busca" : "Nenhum usuário cadastrado"}</p>
              {!search && <p className="text-xs text-zinc-600 mt-1">Adicione agentes para distribuir os atendimentos</p>}
            </div>
            {!search && (
              <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">
                <Plus className="h-4 w-4" /> Adicionar Usuário
              </button>
            )}
          </div>
        ) : (
          <div className="max-w-4xl space-y-2">
            <div className="flex items-center gap-4 px-4 py-2 text-xs text-zinc-600 font-medium">
              <span className="w-10" />
              <span className="flex-1">Nome / Email</span>
              <span className="w-24 text-center">Perfil</span>
              <span className="w-32 text-center">Permissões</span>
              <span className="w-24 text-center">Status</span>
              <span className="w-16 text-center">Criado</span>
              <span className="w-8" />
            </div>
            {filtered.map(u => {
              const p = profileInfo(u.profile);
              const permCount = u.permissions?.length || 0;
              const isAdminUser = u.profile === "admin";
              const hasCustom = u.hasCustomPermissions;
              return (
                <div key={u.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-3.5 hover:border-white/10 transition-colors flex items-center gap-4">
                  <div className="h-9 w-9 rounded-full bg-[#22c55e]/10 flex items-center justify-center font-bold text-[#22c55e] text-sm flex-shrink-0">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white">{u.name}</div>
                    <div className="text-xs text-zinc-500 truncate">{u.email}</div>
                  </div>
                  <span className={cn("w-24 text-center text-xs px-2 py-1 rounded-full font-medium", p.badgeClass)}>{p.label}</span>

                  {/* Permissions summary */}
                  <button
                    onClick={() => setPermModal(u)}
                    className="w-32 flex items-center justify-center gap-1.5 group"
                  >
                    {isAdminUser ? (
                      <span className="flex items-center gap-1 text-xs text-red-400/70">
                        <Lock className="h-3 w-3" /> Total
                      </span>
                    ) : hasCustom ? (
                      <span className="flex items-center gap-1 text-xs text-yellow-400/80 group-hover:text-yellow-300 transition-colors">
                        <Unlock className="h-3 w-3" /> {permCount} funções
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-zinc-500 group-hover:text-zinc-300 transition-colors">
                        <Shield className="h-3 w-3" /> Padrão
                      </span>
                    )}
                    {!isAdminUser && <ChevronRight className="h-3 w-3 text-zinc-600 group-hover:text-zinc-400 transition-colors" />}
                  </button>

                  <div className="w-24 flex items-center justify-center gap-1.5">
                    <div className={cn("h-2 w-2 rounded-full", STATUS_COLORS[u.status] || "bg-zinc-500")} />
                    <span className="text-xs text-zinc-400">{STATUS_LABELS[u.status] || u.status}</span>
                  </div>
                  <div className="w-16 text-center text-xs text-zinc-600">
                    {new Date(u.createdAt).toLocaleDateString("pt-BR")}
                  </div>
                  <div className="w-8 relative">
                    <button onClick={() => setMenuOpen(menuOpen === u.id ? null : u.id)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors">
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                    {menuOpen === u.id && (
                      <div className="absolute right-0 top-8 bg-[#111214] border border-white/10 rounded-xl shadow-xl z-20 py-1 min-w-[150px]">
                        <button onClick={() => { setModal({ mode: "edit", user: u }); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
                          <Pencil className="h-3 w-3" /> Editar dados
                        </button>
                        {!isAdminUser && (
                          <button onClick={() => { setPermModal(u); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
                            <Shield className="h-3 w-3" /> Permissões
                          </button>
                        )}
                        {u.profile !== "admin" && (
                          <button onClick={() => handleDelete(u.id)} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-white/5 transition-colors text-left">
                            <Trash2 className="h-3 w-3" /> Remover
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modal && <UserModal mode={modal.mode} user={modal.user} onClose={() => setModal(null)} onSaved={handleSaved} />}
      {permModal && <PermissionsModal user={permModal} onClose={() => setPermModal(null)} onSaved={handleSaved} />}
    </div>
  );
}
