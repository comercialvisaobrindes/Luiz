import { useState, useRef } from "react";
import {
  Settings, Globe, Wifi, Users, Inbox,
  ToggleLeft, ToggleRight, Save, Check, Upload, Image,
  Plus, Pencil, Trash2, X, Eye, EyeOff, ChevronDown, Zap, Search,
} from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import {
  useGetSettings, useUpdateSettings,
  useListWhatsappConnections,
  useListUsers, useCreateUser, useUpdateUser, useDeleteUser,
  useListQueues, useCreateQueue, useUpdateQueue, useDeleteQueue,
  useListQuickReplies, getListQuickRepliesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const token = () => localStorage.getItem("crm_token") || "";

const SECTIONS = [
  { id: "geral", label: "Geral", icon: Globe },
  { id: "baileys", label: "WhatsApp", icon: Wifi },
  { id: "usuarios", label: "Usuários", icon: Users },
  { id: "setores", label: "Setores / Filas", icon: Inbox },
  { id: "respostas", label: "Respostas Rápidas", icon: Zap },
];

const QUEUE_COLORS = ["#128c7e", "#22c55e", "#3b82f6", "#a855f7", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${value ? "bg-[#22c55e]/20 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
      {value ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
      {value ? "Ativo" : "Inativo"}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-zinc-400 block mb-1.5">{label}</label>
      {children}
    </div>
  );
}

// ─── Geral ───────────────────────────────────────────────────────────────────

function GeralSection() {
  const { data: settings } = useGetSettings();
  const update = useUpdateSettings();
  const { logo, setLogo } = useTheme();
  const s = settings as any || {};
  const [form, setForm] = useState({ companyName: s.companyName || "", maxUsers: s.maxUsers || 40, maxConnections: s.maxConnections || 3, hoursCloseTickets: s.hoursCloseTickets || 24, allowSignup: s.allowSignup || false });
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { setLogo(ev.target?.result as string); };
    reader.readAsDataURL(file);
  };

  const isDefaultLogo = !localStorage.getItem("visao_crm_logo");

  const handleSave = async () => {
    await update.mutateAsync({ data: form });
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">Configurações Gerais</h2>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Logo da Empresa</h3>
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-xl bg-[#111214] border border-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
            {logo ? <img src={logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <Image className="h-6 w-6 text-zinc-600" />}
          </div>
          <div>
            <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
              <Upload className="h-3.5 w-3.5" /> {logo ? "Trocar Logo" : "Enviar Logo"}
            </button>
            {!isDefaultLogo && (
              <button onClick={() => setLogo(null)} className="block mt-1.5 text-xs text-zinc-500 hover:text-red-400 transition-colors">Restaurar logo padrão</button>
            )}
            <p className="text-xs text-zinc-600 mt-1">PNG, JPG ou SVG. Máx. 2MB.</p>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Empresa</h3>
        <Field label="Nome da empresa"><input className="input-base" value={form.companyName} onChange={e => setForm({...form, companyName: e.target.value})} placeholder="Visão CRM" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Fuso horário"><select className="input-base"><option>America/Sao_Paulo</option><option>America/Manaus</option><option>America/Fortaleza</option></select></Field>
          <Field label="Idioma"><select className="input-base"><option>Português (BR)</option><option>English</option></select></Field>
        </div>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Limites e Automação</h3>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Máx. usuários"><input type="number" className="input-base" value={form.maxUsers} onChange={e => setForm({...form, maxUsers: Number(e.target.value)})} /></Field>
          <Field label="Máx. conexões WA"><input type="number" className="input-base" value={form.maxConnections} onChange={e => setForm({...form, maxConnections: Number(e.target.value)})} /></Field>
        </div>
        <Field label="Fechar tickets após inatividade (horas)">
          <input type="number" className="input-base" value={form.hoursCloseTickets} onChange={e => setForm({...form, hoursCloseTickets: Number(e.target.value)})} />
          <p className="text-xs text-zinc-600 mt-1">0 = nunca fechar automaticamente</p>
        </Field>
        <div className="flex items-center justify-between py-2 border-t border-white/5">
          <div><div className="text-sm text-white">Permitir cadastro de novos usuários</div><div className="text-xs text-zinc-500">Link público para self-signup</div></div>
          <Toggle value={form.allowSignup} onChange={v => setForm({...form, allowSignup: v})} />
        </div>
      </div>

      <button onClick={handleSave} disabled={update.isPending} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
        {saved ? <><Check className="h-4 w-4" /> Salvo!</> : <><Save className="h-4 w-4" /> Salvar</>}
      </button>
    </div>
  );
}

// ─── WhatsApp ─────────────────────────────────────────────────────────────────

function BaileysSection() {
  const { data: settings } = useGetSettings();
  const update = useUpdateSettings();
  const { data: connections } = useListWhatsappConnections();
  const s = settings as any || {};
  const connList = (connections as any) || [];
  const [form, setForm] = useState({ chatbotEnabled: s.chatbotEnabled || false, openAiKey: s.openAiKey || "", hoursCloseTickets: s.hoursCloseTickets || 24, ignoreGroups: s.ignoreGroups || false });
  const [saved, setSaved] = useState(false);
  const connected = connList.filter((c: any) => c.status === "CONNECTED").length;

  const handleSave = async () => {
    await update.mutateAsync({ data: form });
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">WhatsApp / Baileys</h2>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300">Status das Conexões</h3>
        <div className="flex items-center gap-3">
          <div className={`h-2.5 w-2.5 rounded-full ${connected > 0 ? "bg-[#22c55e] animate-pulse" : "bg-zinc-600"}`} />
          <span className="text-sm text-white">{connected}/{connList.length} conexões ativas</span>
        </div>
        {connList.map((c: any) => (
          <div key={c.id} className="flex items-center justify-between py-2 border-t border-white/5">
            <div className="flex items-center gap-2">
              <span className="text-lg">💬</span>
              <div>
                <div className="text-sm text-white">{c.name}</div>
                <div className="text-xs text-zinc-500">{c.phoneNumber || "Sem número"}</div>
              </div>
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full ${c.status === "CONNECTED" ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>{c.status === "CONNECTED" ? "Online" : "Offline"}</span>
          </div>
        ))}
        {connList.length === 0 && <div className="text-xs text-zinc-600 py-2">Nenhuma conexão. Configure em Canais.</div>}
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Comportamento do Baileys</h3>
        <Field label="Fechar tickets inativos (horas)">
          <input type="number" className="input-base" value={form.hoursCloseTickets} onChange={e => setForm({...form, hoursCloseTickets: Number(e.target.value)})} />
        </Field>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <div><div className="text-sm text-white">Ignorar mensagens de grupos</div><div className="text-xs text-zinc-500">Não criar tickets para mensagens de grupos do WhatsApp</div></div>
            <Toggle value={form.ignoreGroups} onChange={v => setForm({...form, ignoreGroups: v})} />
          </div>
        </div>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Inteligência Artificial (OpenAI)</h3>
        <div className="flex items-center justify-between py-2 border-b border-white/5">
          <div><div className="text-sm text-white">Chatbot com IA</div><div className="text-xs text-zinc-500">Usa GPT para responder automaticamente</div></div>
          <Toggle value={form.chatbotEnabled} onChange={v => setForm({...form, chatbotEnabled: v})} />
        </div>
        <Field label="Chave da API OpenAI">
          <input type="password" className="input-base" value={form.openAiKey} onChange={e => setForm({...form, openAiKey: e.target.value})} placeholder="sk-..." />
        </Field>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5">
        <h3 className="text-sm font-semibold text-zinc-300 mb-3">Reconexão Automática</h3>
        <p className="text-xs text-zinc-500 mb-3">O Baileys tenta reconectar automaticamente quando a conexão cai. Sessões autenticadas são restauradas ao reiniciar o servidor.</p>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <div className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
          Reconexão automática ativa
        </div>
      </div>

      <button onClick={handleSave} disabled={update.isPending} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
        {saved ? <><Check className="h-4 w-4" /> Salvo!</> : <><Save className="h-4 w-4" /> Salvar</>}
      </button>
    </div>
  );
}

// ─── Usuários ─────────────────────────────────────────────────────────────────

interface UserForm { name: string; email: string; password: string; profile: string; queueIds: number[]; }

function UserModal({ user, queues, onClose, onSaved }: { user?: any; queues: any[]; onClose: () => void; onSaved: () => void }) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const [form, setForm] = useState<UserForm>({ name: user?.name || "", email: user?.email || "", password: "", profile: user?.profile || "user", queueIds: user?.queueIds || [] });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const isEdit = !!user;

  const handleSave = async () => {
    setError("");
    if (!form.name || !form.email || (!isEdit && !form.password)) { setError("Preencha todos os campos obrigatórios"); return; }
    try {
      if (isEdit) {
        const body: any = { name: form.name, email: form.email, profile: form.profile, queueIds: form.queueIds };
        if (form.password) body.password = form.password;
        await updateUser.mutateAsync({ id: user.id, data: body });
      } else {
        await createUser.mutateAsync({ data: { name: form.name, email: form.email, password: form.password, profile: form.profile, queueIds: form.queueIds } } as any);
      }
      onSaved(); onClose();
    } catch (e: any) { setError(e?.error || "Erro ao salvar"); }
  };

  const toggleQueue = (qid: number) => {
    setForm(f => ({ ...f, queueIds: f.queueIds.includes(qid) ? f.queueIds.filter(q => q !== qid) : [...f.queueIds, qid] }));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[460px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">{isEdit ? "Editar Usuário" : "Novo Usuário"}</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5 space-y-3">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}
          <Field label="Nome *"><input className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="João Silva" /></Field>
          <Field label="E-mail *"><input type="email" className="input-base" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="joao@empresa.com" /></Field>
          <Field label={isEdit ? "Nova senha (deixe em branco para manter)" : "Senha *"}>
            <div className="relative">
              <input type={showPass ? "text" : "password"} className="input-base pr-10" value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="••••••••" />
              <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Field label="Perfil">
            <select className="input-base" value={form.profile} onChange={e => setForm({...form, profile: e.target.value})}>
              <option value="user">Agente</option>
              <option value="supervisor">Supervisor</option>
              <option value="admin">Administrador</option>
            </select>
          </Field>
          {queues.length > 0 && (
            <div>
              <label className="text-xs text-zinc-400 block mb-1.5">Filas / Setores</label>
              <div className="flex flex-wrap gap-1.5">
                {queues.map((q: any) => (
                  <button key={q.id} onClick={() => toggleQueue(q.id)} className={cn("flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors", form.queueIds.includes(q.id) ? "border-[#22c55e] text-[#22c55e] bg-[#22c55e]/10" : "border-white/10 text-zinc-400 hover:border-white/20")}>
                    <span className="h-2 w-2 rounded-full" style={{ background: q.color }} />
                    {q.name}
                    {form.queueIds.includes(q.id) && <Check className="h-3 w-3" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-white/5">
          <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Cancelar</button>
          <button onClick={handleSave} disabled={createUser.isPending || updateUser.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
            {(createUser.isPending || updateUser.isPending) ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function UsuariosSection() {
  const { data: usersData, refetch } = useListUsers();
  const { data: queuesData } = useListQueues();
  const deleteUser = useDeleteUser();
  const users: any[] = (usersData as any) || [];
  const queues: any[] = (queuesData as any) || [];
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<any>(null);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Excluir usuário "${name}"?`)) return;
    await deleteUser.mutateAsync({ id });
    refetch();
  };

  const statusColor = (s: string) => s === "online" ? "bg-[#22c55e]" : s === "busy" ? "bg-yellow-400" : "bg-zinc-500";
  const profileLabel = (p: string) => p === "admin" ? "Administrador" : p === "supervisor" ? "Supervisor" : "Agente";

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Usuários</h2>
        <button onClick={() => { setEditUser(null); setShowModal(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-4 w-4" /> Novo Usuário
        </button>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden">
        {users.length === 0 ? (
          <div className="text-center text-sm text-zinc-500 py-8">Nenhum usuário cadastrado</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Usuário</th>
                <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Perfil</th>
                <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Status</th>
                <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Filas</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id} className="border-b border-white/5 last:border-0 hover:bg-white/2 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-[#22c55e] font-bold text-sm flex-shrink-0">{u.name.charAt(0)}</div>
                      <div>
                        <div className="text-sm font-medium text-white">{u.name}</div>
                        <div className="text-xs text-zinc-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-300">{profileLabel(u.profile)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <div className={cn("h-2 w-2 rounded-full", statusColor(u.status))} />
                      <span className="text-xs text-zinc-400 capitalize">{u.status === "online" ? "Online" : u.status === "busy" ? "Ocupado" : "Offline"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(u.queueIds || []).slice(0, 3).map((qid: number) => {
                        const q = queues.find((q: any) => q.id === qid);
                        return q ? <span key={qid} className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: q.color + "22", color: q.color }}>{q.name}</span> : null;
                      })}
                      {(u.queueIds || []).length > 3 && <span className="text-[10px] text-zinc-500">+{u.queueIds.length - 3}</span>}
                      {(u.queueIds || []).length === 0 && <span className="text-xs text-zinc-600">—</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => { setEditUser(u); setShowModal(true); }} className="h-7 w-7 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => handleDelete(u.id, u.name)} className="h-7 w-7 flex items-center justify-center rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-400 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <UserModal user={editUser} queues={queues} onClose={() => setShowModal(false)} onSaved={() => refetch()} />
      )}
    </div>
  );
}

// ─── Setores / Filas ──────────────────────────────────────────────────────────

function QueueModal({ queue, onClose, onSaved }: { queue?: any; onClose: () => void; onSaved: () => void }) {
  const createQueue = useCreateQueue();
  const updateQueue = useUpdateQueue();
  const [form, setForm] = useState({ name: queue?.name || "", color: queue?.color || "#128c7e", greetingMessage: queue?.greetingMessage || "", outOfHoursMessage: queue?.outOfHoursMessage || "" });
  const [error, setError] = useState("");
  const isEdit = !!queue;

  const handleSave = async () => {
    if (!form.name) { setError("Nome é obrigatório"); return; }
    try {
      if (isEdit) await updateQueue.mutateAsync({ id: queue.id, data: form });
      else await createQueue.mutateAsync({ data: form } as any);
      onSaved(); onClose();
    } catch (e: any) { setError(e?.error || "Erro ao salvar"); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[460px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">{isEdit ? "Editar Setor" : "Novo Setor"}</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5 space-y-3">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}
          <Field label="Nome *"><input className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Vendas, Suporte..." /></Field>
          <div>
            <label className="text-xs text-zinc-400 block mb-1.5">Cor</label>
            <div className="flex items-center gap-2">
              <input type="color" className="h-9 w-9 rounded-lg cursor-pointer border-0 bg-transparent" value={form.color} onChange={e => setForm({...form, color: e.target.value})} />
              <div className="flex flex-wrap gap-1.5">
                {QUEUE_COLORS.map(c => (
                  <button key={c} onClick={() => setForm({...form, color: c})} className={cn("h-5 w-5 rounded-full border-2 transition-all", form.color === c ? "border-white" : "border-transparent hover:border-white/40")} style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>
          <Field label="Mensagem de boas-vindas">
            <textarea className="input-base resize-none h-20" value={form.greetingMessage} onChange={e => setForm({...form, greetingMessage: e.target.value})} placeholder="Olá! Seja bem-vindo(a)..." />
          </Field>
          <Field label="Mensagem fora do horário">
            <textarea className="input-base resize-none h-20" value={form.outOfHoursMessage} onChange={e => setForm({...form, outOfHoursMessage: e.target.value})} placeholder="No momento estamos fora do horário..." />
          </Field>
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-white/5">
          <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Cancelar</button>
          <button onClick={handleSave} disabled={createQueue.isPending || updateQueue.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
            {(createQueue.isPending || updateQueue.isPending) ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SetoresSection() {
  const { data: queuesData, refetch } = useListQueues();
  const deleteQueue = useDeleteQueue();
  const queues: any[] = (queuesData as any) || [];
  const [showModal, setShowModal] = useState(false);
  const [editQueue, setEditQueue] = useState<any>(null);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Excluir setor "${name}"?`)) return;
    await deleteQueue.mutateAsync({ id });
    refetch();
  };

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Setores / Filas</h2>
        <button onClick={() => { setEditQueue(null); setShowModal(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-4 w-4" /> Novo Setor
        </button>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden">
        {queues.length === 0 ? (
          <div className="text-center text-sm text-zinc-500 py-8">Nenhum setor cadastrado</div>
        ) : (
          <div className="divide-y divide-white/5">
            {queues.map((q: any) => (
              <div key={q.id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/2 transition-colors">
                <div className="h-8 w-8 rounded-full flex-shrink-0" style={{ backgroundColor: q.color + "33", border: `2px solid ${q.color}` }}>
                  <div className="h-full w-full rounded-full" style={{ background: q.color + "20" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white">{q.name}</div>
                  {q.greetingMessage && <div className="text-xs text-zinc-500 truncate">{q.greetingMessage}</div>}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => { setEditQueue(q); setShowModal(true); }} className="h-7 w-7 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
                  <button onClick={() => handleDelete(q.id, q.name)} className="h-7 w-7 flex items-center justify-center rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-400 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <QueueModal queue={editQueue} onClose={() => setShowModal(false)} onSaved={() => refetch()} />
      )}
    </div>
  );
}


// ─── Respostas Rápidas ────────────────────────────────────────────────────────

interface QuickReplyModalProps {
  reply?: any;
  onClose: () => void;
  onSaved: () => void;
}

function QuickReplyModal({ reply, onClose, onSaved }: QuickReplyModalProps) {
  const queryClient = useQueryClient();
  const isEdit = !!reply;
  const [form, setForm] = useState({ shortcut: reply?.shortcut || "", message: reply?.message || "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.shortcut.trim()) { setError("Atalho é obrigatório"); return; }
    if (!form.message.trim()) { setError("Mensagem é obrigatória"); return; }
    setSaving(true);
    try {
      const url = isEdit ? `/api/quick-replies/${reply.id}` : "/api/quick-replies";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ shortcut: form.shortcut.replace(/^\//, "").trim(), message: form.message.trim() }),
      });
      if (!res.ok) { const d = await res.json(); setError(d.error || "Erro ao salvar"); return; }
      queryClient.invalidateQueries({ queryKey: getListQuickRepliesQueryKey() });
      onSaved();
      onClose();
    } catch { setError("Erro de conexão"); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[480px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div>
            <h2 className="font-bold text-white text-base">{isEdit ? "Editar Resposta Rápida" : "Nova Resposta Rápida"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Use /<span className="text-zinc-300">atalho</span> no chat para inserir automaticamente</p>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Atalho</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-mono">/</span>
              <input
                autoFocus
                className="w-full bg-[#111214] border border-white/5 rounded-xl pl-7 pr-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors font-mono"
                placeholder="atalho-aqui"
                value={form.shortcut}
                onChange={e => { setError(""); setForm({ ...form, shortcut: e.target.value.replace(/^\//, "").replace(/\s/g, "-").toLowerCase() }); }}
              />
            </div>
            <p className="text-[11px] text-zinc-600 mt-1">Somente letras, números e hífens. Sem espaços.</p>
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Mensagem</label>
            <textarea
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none h-32"
              placeholder="Digite a mensagem que será inserida ao usar o atalho..."
              value={form.message}
              onChange={e => { setError(""); setForm({ ...form, message: e.target.value }); }}
            />
            <p className="text-[11px] text-zinc-600 mt-1">{form.message.length} caracteres</p>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {saving ? "Salvando..." : isEdit ? "Salvar Alterações" : "Criar Resposta"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RespostasSection() {
  const queryClient = useQueryClient();
  const { data: repliesData, isLoading } = useListQuickReplies();
  const replies: any[] = (repliesData as any) || [];
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{ reply?: any } | null>(null);

  const filtered = replies.filter(r =>
    !search || r.shortcut.toLowerCase().includes(search.toLowerCase()) || r.message.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: number, shortcut: string) => {
    if (!confirm(`Remover a resposta rápida "/${shortcut}"?`)) return;
    await fetch(`/api/quick-replies/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token()}` },
    });
    queryClient.invalidateQueries({ queryKey: getListQuickRepliesQueryKey() });
  };

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white">Respostas Rápidas</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Use <span className="text-zinc-300 font-mono">/atalho</span> no chat para inserir a mensagem</p>
        </div>
        <button
          onClick={() => setModal({})}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors"
        >
          <Plus className="h-4 w-4" /> Nova Resposta
        </button>
      </div>

      {replies.length > 4 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            className="w-full bg-[#1a1c1e] border border-white/5 rounded-xl pl-9 pr-4 py-2.5 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/30 transition-colors"
            placeholder="Buscar por atalho ou mensagem..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      )}

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden">
        {isLoading ? (
          <div className="space-y-px">
            {[1, 2, 3].map(i => <div key={i} className="h-16 bg-white/2 animate-pulse border-b border-white/5" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="h-12 w-12 rounded-xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Zap className="h-6 w-6 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm text-zinc-400 font-medium">{search ? "Nenhum resultado encontrado" : "Nenhuma resposta rápida cadastrada"}</p>
              {!search && <p className="text-xs text-zinc-600 mt-1">Crie atalhos para acelerar o atendimento</p>}
            </div>
            {!search && (
              <button onClick={() => setModal({})} className="flex items-center gap-1.5 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
                <Plus className="h-3.5 w-3.5" /> Criar Primeiro Atalho
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((r: any) => (
              <div key={r.id} className="flex items-start gap-3 px-4 py-3.5 hover:bg-white/2 transition-colors group">
                <div className="flex-shrink-0 mt-0.5">
                  <span className="inline-block bg-[#22c55e]/10 text-[#22c55e] text-xs font-mono font-semibold px-2.5 py-1 rounded-lg">/{r.shortcut}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-300 leading-relaxed line-clamp-2">{r.message}</p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={() => setModal({ reply: r })}
                    className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-white transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(r.id, r.shortcut)}
                    className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {replies.length > 0 && (
        <p className="text-xs text-zinc-600">{filtered.length} de {replies.length} respostas{search ? " filtradas" : ""}</p>
      )}

      {modal !== null && (
        <QuickReplyModal
          reply={modal.reply}
          onClose={() => setModal(null)}
          onSaved={() => setModal(null)}
        />
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function Configuracoes() {
  const [section, setSection] = useState("geral");

  return (
    <div className="flex h-full bg-[#0d0f10]">
      <div className="w-56 flex-shrink-0 border-r border-white/5 p-3 overflow-y-auto">
        <div className="flex items-center gap-2 mb-4 px-2 py-1">
          <Settings className="h-4 w-4 text-zinc-400" />
          <h2 className="text-sm font-semibold text-white">Configurações</h2>
        </div>
        <div className="space-y-0.5">
          {SECTIONS.map((s) => (
            <button key={s.id} onClick={() => setSection(s.id)} className={cn("w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left", section === s.id ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:bg-white/5 hover:text-white")}>
              <s.icon className="h-4 w-4 flex-shrink-0" /> {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 overflow-auto">
        {section === "geral" && <GeralSection />}
        {section === "baileys" && <BaileysSection />}
        {section === "usuarios" && <UsuariosSection />}
        {section === "setores" && <SetoresSection />}
        {section === "respostas" && <RespostasSection />}
      </div>

      <style>{`
        .input-base {
          width: 100%;
          background: #111214;
          border: 1px solid rgba(255,255,255,0.05);
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 14px;
          color: #d4d4d8;
          outline: none;
          transition: border-color 0.15s;
        }
        .input-base:focus {
          border-color: rgba(34,197,94,0.4);
        }
        .input-base::placeholder {
          color: #52525b;
        }
      `}</style>
    </div>
  );
}
