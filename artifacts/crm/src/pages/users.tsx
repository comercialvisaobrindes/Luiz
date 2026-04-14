import { useState } from "react";
import { useListUsers, useCreateUser, useDeleteUser, useUpdateUser, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, MoreVertical, Pencil, Trash2, X, Shield, UserCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { profileLabel, type UserProfile } from "@/lib/permissions";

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

export default function Users() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{ mode: "create" | "edit"; user?: any } | null>(null);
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
            <h1 className="font-bold text-white text-lg">Usuários</h1>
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
          <div className="max-w-3xl space-y-2">
            {/* Header */}
            <div className="flex items-center gap-4 px-4 py-2 text-xs text-zinc-600 font-medium">
              <span className="w-10" />
              <span className="flex-1">Nome / Email</span>
              <span className="w-24 text-center">Perfil</span>
              <span className="w-24 text-center">Status</span>
              <span className="w-16 text-center">Criado</span>
              <span className="w-8" />
            </div>
            {filtered.map(u => {
              const p = profileInfo(u.profile);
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
                      <div className="absolute right-0 top-8 bg-[#111214] border border-white/10 rounded-xl shadow-xl z-20 py-1 min-w-[130px]">
                        <button onClick={() => { setModal({ mode: "edit", user: u }); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
                          <Pencil className="h-3 w-3" /> Editar
                        </button>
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
    </div>
  );
}
