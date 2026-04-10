import { useState, useRef } from "react";
import {
  Settings, Globe, Users, Layers, Zap, Tag, MessageSquare, Bot, 
  Plus, Trash2, Pencil, X, Check, RefreshCw, Wifi, Key, Bell,
  Clock, ToggleLeft, ToggleRight, Save, ChevronRight, Shield, Upload, Image,
} from "lucide-react";
import {
  useGetSettings, useUpdateSettings,
  useListUsers, useCreateUser, useUpdateUser, useDeleteUser,
  useListQueues, useCreateQueue, useUpdateQueue, useDeleteQueue,
  useListQuickReplies, useCreateQuickReply, useDeleteQuickReply,
  useListTags, useCreateTag, useDeleteTag,
  useListChatbots, useCreateChatbot, useUpdateChatbot, useDeleteChatbot,
  useListWhatsappConnections,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "geral", label: "Geral", icon: Globe },
  { id: "baileys", label: "WhatsApp / Baileys", icon: Wifi },
  { id: "usuarios", label: "Usuários", icon: Users },
  { id: "filas", label: "Filas", icon: Layers },
  { id: "respostas", label: "Mensagens Rápidas", icon: Zap },
  { id: "tags", label: "Tags", icon: Tag },
  { id: "chatbots", label: "Chatbots", icon: Bot },
];

const QUEUE_COLORS = ["#22c55e","#3b82f6","#a855f7","#f59e0b","#ef4444","#06b6d4","#ec4899","#84cc16","#f97316"];
const TAG_COLORS = ["#22c55e","#3b82f6","#a855f7","#f59e0b","#ef4444","#06b6d4","#ec4899","#84cc16","#f97316","#94a3b8"];

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${value ? "bg-[#22c55e]/20 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
      {value ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
      {value ? "Ativo" : "Inativo"}
    </button>
  );
}

// ─── Geral ───────────────────────────────────────────────────────────────────

const LOGO_KEY = "visao_crm_logo";

function GeralSection() {
  const { data: settings } = useGetSettings();
  const update = useUpdateSettings();
  const qc = useQueryClient();
  const s = settings as any || {};
  const [form, setForm] = useState({ companyName: s.companyName || "", maxUsers: s.maxUsers || 40, maxConnections: s.maxConnections || 3, hoursCloseTickets: s.hoursCloseTickets || 24, allowSignup: s.allowSignup || false });
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState<string | null>(() => localStorage.getItem(LOGO_KEY));
  const fileRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setLogo(dataUrl);
      localStorage.setItem(LOGO_KEY, dataUrl);
    };
    reader.readAsDataURL(file);
  };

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
            {logo && (
              <button onClick={() => { setLogo(null); localStorage.removeItem(LOGO_KEY); }} className="block mt-1.5 text-xs text-zinc-500 hover:text-red-400 transition-colors">
                Remover logo
              </button>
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

// ─── Baileys ─────────────────────────────────────────────────────────────────

function BaileysSection() {
  const { data: settings } = useGetSettings();
  const update = useUpdateSettings();
  const { data: connections } = useListWhatsappConnections();
  const s = settings as any || {};
  const connList = (connections as any) || [];
  const [form, setForm] = useState({ chatbotEnabled: s.chatbotEnabled || false, openAiKey: s.openAiKey || "", hoursCloseTickets: s.hoursCloseTickets || 24 });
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
          {[
            { key: "ignoreGroups", label: "Ignorar mensagens de grupos", desc: "Não criar tickets para mensagens de grupos" },
            { key: "ignoreUndefined", label: "Ignorar mensagens não identificadas", desc: "Ignorar contatos sem nome" },
          ].map(opt => (
            <div key={opt.key} className="flex items-center justify-between py-2 border-b border-white/5">
              <div><div className="text-sm text-white">{opt.label}</div><div className="text-xs text-zinc-500">{opt.desc}</div></div>
              <Toggle value={false} onChange={() => {}} />
            </div>
          ))}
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

function UsuariosSection() {
  const { data } = useListUsers();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();
  const qc = useQueryClient();
  const users = (data as any) || [];
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState<any>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", profile: "user" });

  const openAdd = () => { setForm({ name: "", email: "", password: "", profile: "user" }); setEditUser(null); setShowForm(true); };
  const openEdit = (u: any) => { setForm({ name: u.name, email: u.email, password: "", profile: u.profile }); setEditUser(u); setShowForm(true); };

  const handleSave = async () => {
    if (editUser) {
      await updateUser.mutateAsync({ id: editUser.id, data: { name: form.name, email: form.email, profile: form.profile, ...(form.password && { password: form.password }) } });
    } else {
      await createUser.mutateAsync({ data: form as any });
    }
    qc.invalidateQueries({ queryKey: ["/api/users"] });
    setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Excluir este usuário?")) return;
    await deleteUser.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: ["/api/users"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Usuários ({users.length})</h2>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-xs px-3 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-3.5 w-3.5" /> Novo Usuário
        </button>
      </div>

      <div className="space-y-2">
        {users.map((u: any) => (
          <div key={u.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-[#22c55e] font-bold text-sm flex-shrink-0">{u.name.charAt(0).toUpperCase()}</div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white">{u.name}</div>
              <div className="text-xs text-zinc-500">{u.email}</div>
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${u.profile === "admin" ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
              {u.profile === "admin" ? "Admin" : "Agente"}
            </span>
            <span className={`h-2 w-2 rounded-full flex-shrink-0 ${u.status === "online" ? "bg-[#22c55e]" : "bg-zinc-600"}`} />
            <div className="flex gap-1 flex-shrink-0">
              <button onClick={() => openEdit(u)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-white bg-white/5 rounded-lg transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={() => handleDelete(u.id)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        {users.length === 0 && <EmptyState icon={Users} label="Nenhum usuário cadastrado" />}
      </div>

      {showForm && (
        <Modal title={editUser ? "Editar Usuário" : "Novo Usuário"} onClose={() => setShowForm(false)}>
          <div className="space-y-3">
            <Field label="Nome"><input autoFocus className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></Field>
            <Field label="E-mail"><input type="email" className="input-base" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></Field>
            <Field label={editUser ? "Nova senha (opcional)" : "Senha"}><input type="password" className="input-base" value={form.password} onChange={e => setForm({...form, password: e.target.value})} /></Field>
            <Field label="Perfil">
              <select className="input-base" value={form.profile} onChange={e => setForm({...form, profile: e.target.value})}>
                <option value="user">Agente</option>
                <option value="admin">Administrador</option>
              </select>
            </Field>
          </div>
          <ModalFooter onClose={() => setShowForm(false)} onSave={handleSave} loading={createUser.isPending || updateUser.isPending} />
        </Modal>
      )}
    </div>
  );
}

// ─── Filas ────────────────────────────────────────────────────────────────────

function FilasSection() {
  const { data } = useListQueues();
  const create = useCreateQueue();
  const update = useUpdateQueue();
  const del = useDeleteQueue();
  const qc = useQueryClient();
  const queues = (data as any) || [];
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState({ name: "", color: "#22c55e", greetingMessage: "", outOfHoursMessage: "" });

  const openAdd = () => { setForm({ name: "", color: "#22c55e", greetingMessage: "", outOfHoursMessage: "" }); setEditItem(null); setShowForm(true); };
  const openEdit = (q: any) => { setForm({ name: q.name, color: q.color, greetingMessage: q.greetingMessage || "", outOfHoursMessage: q.outOfHoursMessage || "" }); setEditItem(q); setShowForm(true); };

  const handleSave = async () => {
    if (editItem) await update.mutateAsync({ id: editItem.id, data: form });
    else await create.mutateAsync({ data: form as any });
    qc.invalidateQueries({ queryKey: ["/api/queues"] });
    setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Excluir esta fila?")) return;
    await del.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: ["/api/queues"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Filas de Atendimento ({queues.length})</h2>
        <button onClick={openAdd} className="flex items-center gap-1.5 text-xs px-3 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova Fila
        </button>
      </div>
      <p className="text-xs text-zinc-500">Filas organizam como as conversas são distribuídas entre os agentes.</p>
      <div className="space-y-2">
        {queues.map((q: any) => (
          <div key={q.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex items-center gap-3">
            <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ background: q.color }} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white">{q.name}</div>
              {q.greetingMessage && <div className="text-xs text-zinc-500 truncate">"{q.greetingMessage}"</div>}
            </div>
            <div className="flex gap-1 flex-shrink-0">
              <button onClick={() => openEdit(q)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-white bg-white/5 rounded-lg transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={() => handleDelete(q.id)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        {queues.length === 0 && <EmptyState icon={Layers} label="Nenhuma fila configurada" />}
      </div>
      {showForm && (
        <Modal title={editItem ? "Editar Fila" : "Nova Fila"} onClose={() => setShowForm(false)}>
          <div className="space-y-3">
            <Field label="Nome da fila"><input autoFocus className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></Field>
            <Field label="Cor">
              <div className="flex flex-wrap gap-2 mt-1">
                {QUEUE_COLORS.map(c => (
                  <button key={c} onClick={() => setForm({...form, color: c})} className={`h-7 w-7 rounded-full border-2 transition-transform ${form.color === c ? "border-white scale-110" : "border-transparent"}`} style={{ background: c }} />
                ))}
              </div>
            </Field>
            <Field label="Mensagem de boas-vindas (opcional)">
              <textarea className="input-base resize-none h-20" value={form.greetingMessage} onChange={e => setForm({...form, greetingMessage: e.target.value})} placeholder="Olá! Você entrou na fila..." />
            </Field>
            <Field label="Mensagem fora do horário (opcional)">
              <textarea className="input-base resize-none h-20" value={form.outOfHoursMessage} onChange={e => setForm({...form, outOfHoursMessage: e.target.value})} placeholder="Estamos fora do horário de atendimento..." />
            </Field>
          </div>
          <ModalFooter onClose={() => setShowForm(false)} onSave={handleSave} loading={create.isPending || update.isPending} />
        </Modal>
      )}
    </div>
  );
}

// ─── Mensagens Rápidas ────────────────────────────────────────────────────────

function RespostasSection() {
  const { data } = useListQuickReplies();
  const create = useCreateQuickReply();
  const del = useDeleteQuickReply();
  const qc = useQueryClient();
  const replies = (data as any) || [];
  const [form, setForm] = useState({ shortcut: "", message: "" });
  const [showForm, setShowForm] = useState(false);

  const handleSave = async () => {
    if (!form.shortcut.trim() || !form.message.trim()) return;
    await create.mutateAsync({ data: form as any });
    qc.invalidateQueries({ queryKey: ["/api/quick-replies"] });
    setForm({ shortcut: "", message: "" }); setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    await del.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: ["/api/quick-replies"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white">Mensagens Rápidas</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Digite <span className="bg-zinc-800 px-1 rounded text-zinc-300 font-mono">/</span> no chat para usar</p>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs px-3 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova Resposta
        </button>
      </div>
      <div className="space-y-2">
        {replies.map((r: any) => (
          <div key={r.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-mono bg-[#22c55e]/10 text-[#22c55e] px-2 py-0.5 rounded">/{r.shortcut}</span>
              </div>
              <div className="text-sm text-zinc-300 line-clamp-2">{r.message}</div>
            </div>
            <button onClick={() => handleDelete(r.id)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors flex-shrink-0"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {replies.length === 0 && <EmptyState icon={Zap} label="Nenhuma resposta rápida configurada" />}
      </div>
      {showForm && (
        <Modal title="Nova Resposta Rápida" onClose={() => setShowForm(false)}>
          <div className="space-y-3">
            <Field label="Atalho (sem barra)"><input autoFocus className="input-base font-mono" value={form.shortcut} onChange={e => setForm({...form, shortcut: e.target.value.replace(/\s/g, "").replace("/", "")})} placeholder="ola, produto, preco..." /></Field>
            <Field label="Mensagem"><textarea className="input-base resize-none h-24" value={form.message} onChange={e => setForm({...form, message: e.target.value})} placeholder="Olá! Como posso ajudar você hoje?" /></Field>
          </div>
          <ModalFooter onClose={() => setShowForm(false)} onSave={handleSave} loading={create.isPending} />
        </Modal>
      )}
    </div>
  );
}

// ─── Tags ─────────────────────────────────────────────────────────────────────

function TagsSection() {
  const { data } = useListTags();
  const create = useCreateTag();
  const del = useDeleteTag();
  const qc = useQueryClient();
  const tags = (data as any) || [];
  const [form, setForm] = useState({ name: "", color: "#22c55e" });
  const [showForm, setShowForm] = useState(false);

  const handleSave = async () => {
    if (!form.name.trim()) return;
    await create.mutateAsync({ data: form as any });
    qc.invalidateQueries({ queryKey: ["/api/tags"] });
    setForm({ name: "", color: "#22c55e" }); setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Tags</h2>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs px-3 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-3.5 w-3.5" /> Nova Tag
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {tags.map((t: any) => (
          <div key={t.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-[#1a1c1e]" style={{ borderColor: t.color + "40" }}>
            <div className="h-2 w-2 rounded-full" style={{ background: t.color }} />
            <span className="text-sm text-white">{t.name}</span>
            <button onClick={() => del.mutateAsync({ id: t.id }).then(() => qc.invalidateQueries({ queryKey: ["/api/tags"] }))} className="text-zinc-600 hover:text-red-400 ml-0.5 transition-colors"><X className="h-3 w-3" /></button>
          </div>
        ))}
        {tags.length === 0 && <div className="text-sm text-zinc-600">Nenhuma tag criada</div>}
      </div>
      {showForm && (
        <Modal title="Nova Tag" onClose={() => setShowForm(false)}>
          <div className="space-y-3">
            <Field label="Nome"><input autoFocus className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></Field>
            <Field label="Cor">
              <div className="flex flex-wrap gap-2 mt-1">
                {TAG_COLORS.map(c => (
                  <button key={c} onClick={() => setForm({...form, color: c})} className={`h-7 w-7 rounded-full border-2 transition-transform ${form.color === c ? "border-white scale-110" : "border-transparent"}`} style={{ background: c }} />
                ))}
              </div>
            </Field>
          </div>
          <ModalFooter onClose={() => setShowForm(false)} onSave={handleSave} loading={create.isPending} />
        </Modal>
      )}
    </div>
  );
}

// ─── Chatbots ─────────────────────────────────────────────────────────────────

function ChatbotsSection() {
  const { data } = useListChatbots();
  const create = useCreateChatbot();
  const update = useUpdateChatbot();
  const del = useDeleteChatbot();
  const qc = useQueryClient();
  const chatbots = (data as any) || [];
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", greetingMessage: "", isActive: true });

  const handleSave = async () => {
    if (!form.name.trim()) return;
    await create.mutateAsync({ data: form as any });
    qc.invalidateQueries({ queryKey: ["/api/chatbots"] });
    setShowForm(false);
  };

  const toggleActive = async (bot: any) => {
    await update.mutateAsync({ id: bot.id, data: { isActive: !bot.isActive } });
    qc.invalidateQueries({ queryKey: ["/api/chatbots"] });
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Excluir este chatbot?")) return;
    await del.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: ["/api/chatbots"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white">Chatbots</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Automatize respostas com fluxos de atendimento</p>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs px-3 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-3.5 w-3.5" /> Novo Chatbot
        </button>
      </div>
      <div className="space-y-2">
        {chatbots.map((bot: any) => (
          <div key={bot.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#22c55e]/10 flex items-center justify-center flex-shrink-0"><Bot className="h-4 w-4 text-[#22c55e]" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white">{bot.name}</div>
              {bot.greetingMessage && <div className="text-xs text-zinc-500 truncate">"{bot.greetingMessage}"</div>}
            </div>
            <Toggle value={bot.isActive} onChange={() => toggleActive(bot)} />
            <button onClick={() => handleDelete(bot.id)} className="h-7 w-7 flex items-center justify-center text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors flex-shrink-0"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {chatbots.length === 0 && <EmptyState icon={Bot} label="Nenhum chatbot configurado" />}
      </div>
      {showForm && (
        <Modal title="Novo Chatbot" onClose={() => setShowForm(false)}>
          <div className="space-y-3">
            <Field label="Nome do chatbot"><input autoFocus className="input-base" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></Field>
            <Field label="Mensagem de saudação">
              <textarea className="input-base resize-none h-20" value={form.greetingMessage} onChange={e => setForm({...form, greetingMessage: e.target.value})} placeholder="Olá! Sou o assistente virtual..." />
            </Field>
            <div className="flex items-center justify-between py-2 border-t border-white/5">
              <div className="text-sm text-white">Ativar ao criar</div>
              <Toggle value={form.isActive} onChange={v => setForm({...form, isActive: v})} />
            </div>
          </div>
          <ModalFooter onClose={() => setShowForm(false)} onSave={handleSave} loading={create.isPending} />
        </Modal>
      )}
    </div>
  );
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-zinc-400 block mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[460px] max-h-[85vh] overflow-auto shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <h3 className="font-bold text-white">{title}</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ModalFooter({ onClose, onSave, loading }: { onClose: () => void; onSave: () => void; loading?: boolean }) {
  return (
    <div className="flex gap-3 mt-5">
      <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
      <button onClick={onSave} disabled={loading} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">{loading ? "Salvando..." : "Salvar"}</button>
    </div>
  );
}

function EmptyState({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 gap-2 border border-dashed border-white/5 rounded-xl">
      <Icon className="h-8 w-8 text-zinc-700" />
      <p className="text-sm text-zinc-600">{label}</p>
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
        {section === "filas" && <FilasSection />}
        {section === "respostas" && <RespostasSection />}
        {section === "tags" && <TagsSection />}
        {section === "chatbots" && <ChatbotsSection />}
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
