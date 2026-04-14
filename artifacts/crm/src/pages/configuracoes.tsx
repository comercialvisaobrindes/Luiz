import { useState, useRef, useEffect } from "react";
import {
  Settings, Globe, Wifi, Users, Inbox,
  ToggleLeft, ToggleRight, Save, Check, Upload, Image,
  Plus, Pencil, Trash2, X, Eye, EyeOff, Search,
  Clock, Bot, MessageSquare, Moon, UsersRound,
} from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import {
  useGetSettings,
  useListWhatsappConnections,
  useListUsers, useCreateUser, useUpdateUser, useDeleteUser,
  useListQueues, useCreateQueue, useUpdateQueue, useDeleteQueue,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const token = () => localStorage.getItem("crm_token") || "";
const authFetch = (url: string, opts?: RequestInit) =>
  fetch(`/api${url}`, { ...opts, headers: { Authorization: `Bearer ${token()}`, ...(opts?.headers || {}) } });

const SECTIONS = [
  { id: "geral",    label: "Geral",           icon: Globe },
  { id: "expediente", label: "Expediente",    icon: Clock },
  { id: "ia",       label: "Inteligência Artificial", icon: Bot },
  { id: "usuarios", label: "Usuários",        icon: Users },
  { id: "setores",  label: "Setores / Filas", icon: Inbox },
  { id: "grupos",   label: "Grupos",          icon: UsersRound },
];

const QUEUE_COLORS = ["#128c7e", "#22c55e", "#3b82f6", "#a855f7", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

const DAYS = [
  { id: "seg", label: "Segunda" },
  { id: "ter", label: "Terça" },
  { id: "qua", label: "Quarta" },
  { id: "qui", label: "Quinta" },
  { id: "sex", label: "Sexta" },
  { id: "sab", label: "Sábado" },
  { id: "dom", label: "Domingo" },
];

type DayHours = { enabled: boolean; open: string; close: string };
type BusinessHours = Record<string, DayHours>;

const DEFAULT_BH: BusinessHours = {
  seg: { enabled: true,  open: "08:00", close: "18:00" },
  ter: { enabled: true,  open: "08:00", close: "18:00" },
  qua: { enabled: true,  open: "08:00", close: "18:00" },
  qui: { enabled: true,  open: "08:00", close: "18:00" },
  sex: { enabled: true,  open: "08:00", close: "18:00" },
  sab: { enabled: false, open: "09:00", close: "13:00" },
  dom: { enabled: false, open: "09:00", close: "12:00" },
};

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
        value ? "bg-[#22c55e]/20 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"
      )}
    >
      {value ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
      {value ? "Ativo" : "Inativo"}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-zinc-400 block mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-xs text-zinc-600 mt-1">{hint}</p>}
    </div>
  );
}

function SaveBtn({ saved, pending, onClick }: { saved: boolean; pending: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={pending}
      className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors"
    >
      {saved ? <><Check className="h-4 w-4" /> Salvo!</> : <><Save className="h-4 w-4" /> Salvar</>}
    </button>
  );
}

// ─── Geral ───────────────────────────────────────────────────────────────────
function GeralSection() {
  const { data: settings, refetch } = useGetSettings();
  const { logo, setLogo } = useTheme();
  const s = settings as any || {};
  const [form, setForm] = useState({
    companyName: "",
    timezone: "America/Sao_Paulo",
    language: "pt-BR",
  });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (s.companyName) {
      setForm({
        companyName: s.companyName || "",
        timezone:    s.timezone    || "America/Sao_Paulo",
        language:    s.language    || "pt-BR",
      });
    }
  }, [s.companyName, s.timezone, s.language]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { setLogo(ev.target?.result as string); };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await authFetch("/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) { await refetch(); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    } finally { setSaving(false); }
  };

  const isDefaultLogo = !localStorage.getItem("visao_crm_logo");

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">Configurações Gerais</h2>

      {/* Logo */}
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

      {/* Empresa */}
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Empresa</h3>
        <Field label="Nome da empresa">
          <input className="input-base" value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} placeholder="Visão CRM" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Fuso horário">
            <select className="input-base" value={form.timezone} onChange={e => setForm({ ...form, timezone: e.target.value })}>
              <option value="America/Sao_Paulo">America/Sao_Paulo</option>
              <option value="America/Manaus">America/Manaus</option>
              <option value="America/Fortaleza">America/Fortaleza</option>
              <option value="America/Belem">America/Belem</option>
              <option value="America/Cuiaba">America/Cuiaba</option>
            </select>
          </Field>
          <Field label="Idioma">
            <select className="input-base" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
              <option value="pt-BR">Português (BR)</option>
              <option value="en">English</option>
            </select>
          </Field>
        </div>
      </div>

      <SaveBtn saved={saved} pending={saving} onClick={handleSave} />
    </div>
  );
}

// ─── Expediente ───────────────────────────────────────────────────────────────
function ExpedienteSection() {
  const { data: settings, refetch } = useGetSettings();
  const s = settings as any || {};
  const [businessHoursEnabled, setBusinessHoursEnabled] = useState(false);
  const [hours, setHours] = useState<BusinessHours>(DEFAULT_BH);
  const [absenceMessage, setAbsenceMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (s.businessHoursEnabled !== undefined) setBusinessHoursEnabled(!!s.businessHoursEnabled);
    if (s.businessHours) setHours({ ...DEFAULT_BH, ...s.businessHours });
    if (s.absenceMessage !== undefined) setAbsenceMessage(s.absenceMessage || "");
  }, [s.businessHoursEnabled, s.businessHours, s.absenceMessage]);

  const setDay = (day: string, field: keyof DayHours, value: any) => {
    setHours(h => ({ ...h, [day]: { ...h[day], [field]: value } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await authFetch("/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessHoursEnabled, businessHours: hours, absenceMessage }),
      });
      if (res.ok) { await refetch(); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">Expediente e Horários</h2>

      {/* Enable / disable toggle */}
      <div className={cn(
        "bg-[#1a1c1e] rounded-xl border p-4 flex items-center justify-between transition-colors",
        businessHoursEnabled ? "border-[#22c55e]/30" : "border-white/5"
      )}>
        <div>
          <p className="text-sm font-semibold text-white">Controle de Expediente</p>
          <p className="text-xs text-zinc-500 mt-0.5">
            {businessHoursEnabled
              ? "Ativo — mensagem de ausência será enviada fora do horário"
              : "Inativo — mensagens são recebidas a qualquer hora sem restrição"}
          </p>
        </div>
        <button
          onClick={() => setBusinessHoursEnabled(v => !v)}
          className={cn("flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors flex-shrink-0 ml-4",
            businessHoursEnabled
              ? "bg-[#22c55e]/20 text-[#22c55e] hover:bg-[#22c55e]/30"
              : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
          )}
        >
          {businessHoursEnabled ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
          {businessHoursEnabled ? "Ativado" : "Desativado"}
        </button>
      </div>

      <div className={cn("space-y-6 transition-opacity", !businessHoursEnabled && "opacity-40 pointer-events-none")}>
        <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-1">
          <h3 className="text-sm font-semibold text-zinc-300 mb-3">Horário de Funcionamento</h3>
          {DAYS.map(day => {
            const dh = hours[day.id] || DEFAULT_BH[day.id];
            return (
              <div key={day.id} className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
                <button
                  onClick={() => setDay(day.id, "enabled", !dh.enabled)}
                  className={cn("h-5 w-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors", dh.enabled ? "border-[#22c55e] bg-[#22c55e]" : "border-zinc-600 bg-transparent")}
                >
                  {dh.enabled && <Check className="h-3 w-3 text-black" />}
                </button>
                <span className={cn("text-sm w-20 flex-shrink-0", dh.enabled ? "text-white" : "text-zinc-600")}>{day.label}</span>
                {dh.enabled ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="time"
                      value={dh.open}
                      onChange={e => setDay(day.id, "open", e.target.value)}
                      className="bg-[#111214] border border-white/5 rounded-lg px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 transition-colors"
                    />
                    <span className="text-zinc-600 text-sm">até</span>
                    <input
                      type="time"
                      value={dh.close}
                      onChange={e => setDay(day.id, "close", e.target.value)}
                      className="bg-[#111214] border border-white/5 rounded-lg px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 transition-colors"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-zinc-600 flex-1">Fechado</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-300">Mensagem de Ausência</h3>
          </div>
          <p className="text-xs text-zinc-500">
            Enviada automaticamente quando um cliente escreve fora do horário de funcionamento.
            Para evitar spam, é enviada no máximo uma vez a cada 30 minutos por conversa.
          </p>
          <textarea
            rows={4}
            className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none"
            placeholder="Olá! No momento estamos fora do horário de atendimento. Retornaremos em breve!"
            value={absenceMessage}
            onChange={e => setAbsenceMessage(e.target.value)}
          />
        </div>
      </div>

      <SaveBtn saved={saved} pending={saving} onClick={handleSave} />
    </div>
  );
}

// ─── IA ───────────────────────────────────────────────────────────────────────
function IASection() {
  const { data: settings, refetch } = useGetSettings();
  const s = settings as any || {};
  const [form, setForm] = useState({
    chatbotEnabled: false,
    aiModel: "gpt-4",
    openAiKey: "",
    geminiKey: "",
    aiPrompt: "",
  });
  const [showOAI, setShowOAI] = useState(false);
  const [showGem, setShowGem] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (s.aiModel !== undefined) {
      setForm({
        chatbotEnabled: s.chatbotEnabled || false,
        aiModel:        s.aiModel        || "gpt-4",
        openAiKey:      s.openAiKey      || "",
        geminiKey:      s.geminiKey      || "",
        aiPrompt:       s.aiPrompt       || "",
      });
    }
  }, [s.aiModel, s.chatbotEnabled]);

  const AI_MODELS = [
    { id: "gpt-4",              label: "GPT-4",              provider: "OpenAI" },
    { id: "gpt-4o",             label: "GPT-4o",             provider: "OpenAI" },
    { id: "gpt-3.5-turbo",      label: "GPT-3.5 Turbo",      provider: "OpenAI" },
    { id: "gemini-1.5-pro",     label: "Gemini 1.5 Pro",     provider: "Google" },
    { id: "gemini-1.5-flash",   label: "Gemini 1.5 Flash",   provider: "Google" },
    { id: "gemini-pro",         label: "Gemini Pro",         provider: "Google" },
  ];

  const selectedModel = AI_MODELS.find(m => m.id === form.aiModel);
  const isGemini = selectedModel?.provider === "Google";
  const isOpenAI = selectedModel?.provider === "OpenAI";

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await authFetch("/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) { await refetch(); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="text-base font-bold text-white">Inteligência Artificial</h2>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <div className="flex items-center justify-between py-1">
          <div>
            <div className="text-sm font-medium text-white">Chatbot com IA</div>
            <div className="text-xs text-zinc-500">Responde automaticamente usando o modelo selecionado</div>
          </div>
          <Toggle value={form.chatbotEnabled} onChange={v => setForm({ ...form, chatbotEnabled: v })} />
        </div>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Modelo de IA</h3>
        <div className="grid grid-cols-2 gap-2">
          {AI_MODELS.map(m => (
            <button
              key={m.id}
              onClick={() => setForm({ ...form, aiModel: m.id })}
              className={cn(
                "flex flex-col items-start gap-0.5 px-3.5 py-3 rounded-xl border text-left transition-all",
                form.aiModel === m.id
                  ? "border-[#22c55e] bg-[#22c55e]/5 text-white"
                  : "border-white/5 text-zinc-400 hover:border-white/15 hover:text-zinc-300"
              )}
            >
              <span className="text-sm font-medium">{m.label}</span>
              <span className={cn("text-[11px]", form.aiModel === m.id ? "text-[#22c55e]" : "text-zinc-600")}>{m.provider}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">Chaves de API</h3>
        {isOpenAI && (
          <Field label="Chave da API OpenAI">
            <div className="relative">
              <input
                type={showOAI ? "text" : "password"}
                className="input-base pr-10"
                value={form.openAiKey}
                onChange={e => setForm({ ...form, openAiKey: e.target.value })}
                placeholder="sk-..."
              />
              <button type="button" onClick={() => setShowOAI(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showOAI ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
        )}
        {isGemini && (
          <Field label="Chave da API Google Gemini">
            <div className="relative">
              <input
                type={showGem ? "text" : "password"}
                className="input-base pr-10"
                value={form.geminiKey}
                onChange={e => setForm({ ...form, geminiKey: e.target.value })}
                placeholder="AIza..."
              />
              <button type="button" onClick={() => setShowGem(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showGem ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
        )}
        {!isOpenAI && !isGemini && (
          <p className="text-xs text-zinc-600">Selecione um modelo acima para configurar a chave de API.</p>
        )}
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300">Prompt do Sistema</h3>
        <p className="text-xs text-zinc-500">Define a personalidade, tom e regras de comportamento da IA.</p>
        <textarea
          rows={6}
          className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none leading-relaxed"
          placeholder="Você é um assistente de atendimento da [Empresa]. Responda sempre em português, de forma cordial e objetiva. Não divulgue informações confidenciais..."
          value={form.aiPrompt}
          onChange={e => setForm({ ...form, aiPrompt: e.target.value })}
        />
        <p className="text-xs text-zinc-600">{form.aiPrompt.length} caracteres</p>
      </div>

      <SaveBtn saved={saved} pending={saving} onClick={handleSave} />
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
          <Field label="Nome *"><input className="input-base" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="João Silva" /></Field>
          <Field label="E-mail *"><input type="email" className="input-base" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="joao@empresa.com" /></Field>
          <Field label={isEdit ? "Nova senha (deixe em branco para manter)" : "Senha *"}>
            <div className="relative">
              <input type={showPass ? "text" : "password"} className="input-base pr-10" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
              <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Field label="Perfil">
            <select className="input-base" value={form.profile} onChange={e => setForm({ ...form, profile: e.target.value })}>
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
          <Field label="Nome *"><input className="input-base" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Vendas, Suporte..." /></Field>
          <div>
            <label className="text-xs text-zinc-400 block mb-1.5">Cor</label>
            <div className="flex items-center gap-2">
              <input type="color" className="h-9 w-9 rounded-lg cursor-pointer border-0 bg-transparent" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} />
              <div className="flex flex-wrap gap-1.5">
                {QUEUE_COLORS.map(c => (
                  <button key={c} onClick={() => setForm({ ...form, color: c })} className={cn("h-5 w-5 rounded-full border-2 transition-all", form.color === c ? "border-white" : "border-transparent hover:border-white/40")} style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>
          <Field label="Mensagem de boas-vindas">
            <textarea className="input-base resize-none h-20" value={form.greetingMessage} onChange={e => setForm({ ...form, greetingMessage: e.target.value })} placeholder="Olá! Seja bem-vindo(a)..." />
          </Field>
          <Field label="Mensagem fora do horário">
            <textarea className="input-base resize-none h-20" value={form.outOfHoursMessage} onChange={e => setForm({ ...form, outOfHoursMessage: e.target.value })} placeholder="No momento estamos fora do horário..." />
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

// ─── Grupos ───────────────────────────────────────────────────────────────────
function GruposSection() {
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  const loadGroups = async () => {
    setLoading(true);
    const res = await authFetch("/whatsapp/groups");
    if (res.ok) setGroups(await res.json());
    setLoading(false);
  };

  useEffect(() => { loadGroups(); }, []);

  const toggle = async (group: any) => {
    setToggling(group.jid);
    const newBlocked = !group.isBlocked;
    const res = await authFetch("/whatsapp/groups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jid: group.jid, name: group.name, isBlocked: newBlocked }),
    });
    if (res.ok) {
      setGroups(prev => prev.map(g =>
        g.jid === group.jid ? { ...g, isBlocked: newBlocked } : g
      ));
    }
    setToggling(null);
  };

  const activeCount = groups.filter(g => !g.isBlocked).length;
  const inactiveCount = groups.filter(g => g.isBlocked).length;

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-base font-bold text-white">Filtro de Grupos</h2>
        <p className="text-sm text-zinc-500 mt-1">
          Grupos desativados não geram conversas nem notificações. Ative apenas os grupos que deseja monitorar.
        </p>
      </div>

      {!loading && groups.length > 0 && (
        <div className="flex gap-3">
          <div className="flex-1 bg-[#1a1c1e] rounded-xl border border-white/5 p-3 text-center">
            <p className="text-xl font-bold text-[#22c55e]">{activeCount}</p>
            <p className="text-xs text-zinc-500 mt-0.5">Ativos</p>
          </div>
          <div className="flex-1 bg-[#1a1c1e] rounded-xl border border-white/5 p-3 text-center">
            <p className="text-xl font-bold text-zinc-400">{inactiveCount}</p>
            <p className="text-xs text-zinc-500 mt-0.5">Inativos</p>
          </div>
          <div className="flex-1 bg-[#1a1c1e] rounded-xl border border-white/5 p-3 text-center">
            <p className="text-xl font-bold text-white">{groups.length}</p>
            <p className="text-xs text-zinc-500 mt-0.5">Total</p>
          </div>
        </div>
      )}

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5">
          <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Grupos do WhatsApp</span>
          <button onClick={loadGroups} className="text-xs text-zinc-600 hover:text-[#22c55e] transition-colors">
            Atualizar
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex flex-col items-center justify-center gap-3">
            <div className="h-6 w-6 border-2 border-[#22c55e]/30 border-t-[#22c55e] rounded-full animate-spin" />
            <p className="text-xs text-zinc-600">Buscando grupos do WhatsApp...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="p-10 text-center">
            <UsersRound className="h-9 w-9 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-400">Nenhum grupo encontrado</p>
            <p className="text-xs text-zinc-600 mt-1">
              Certifique-se de que o WhatsApp está conectado e que você participa de grupos.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/5 max-h-[480px] overflow-y-auto">
            {groups.map(group => (
              <div key={group.jid} className="flex items-center justify-between px-4 py-3 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors",
                    group.isBlocked ? "bg-zinc-800" : "bg-[#22c55e]/10"
                  )}>
                    <UsersRound className={cn("h-3.5 w-3.5", group.isBlocked ? "text-zinc-600" : "text-[#22c55e]")} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-sm truncate", group.isBlocked ? "text-zinc-500" : "text-white")}>
                      {group.name}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        <Wifi className="h-2.5 w-2.5" />
                        {group.connectionName}
                        {group.connectionPhone ? ` · ${group.connectionPhone}` : ""}
                      </span>
                      {group.participantCount > 0 && (
                        <span className="text-[10px] text-zinc-600">
                          {group.participantCount} participantes
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => toggle(group)}
                  disabled={toggling === group.jid}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex-shrink-0 ml-4",
                    !group.isBlocked
                      ? "bg-[#22c55e]/20 text-[#22c55e] hover:bg-[#22c55e]/30"
                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                  )}
                >
                  {toggling === group.jid ? (
                    <div className="h-3.5 w-3.5 border border-current/30 border-t-current rounded-full animate-spin" />
                  ) : !group.isBlocked ? (
                    <ToggleRight className="h-4 w-4" />
                  ) : (
                    <ToggleLeft className="h-4 w-4" />
                  )}
                  {!group.isBlocked ? "Ativo" : "Inativo"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex gap-3">
        <div className="text-[#22c55e] mt-0.5 flex-shrink-0">
          <MessageSquare className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-300">Como funciona</p>
          <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
            Quando um grupo está <span className="text-[#22c55e] font-medium">Ativo</span>, suas mensagens criam e atualizam conversas normalmente.
            Quando está <span className="text-zinc-300 font-medium">Inativo</span>, as mensagens são ignoradas completamente.
            A opção "Ignorar todos os grupos" nas configurações gerais tem prioridade sobre este filtro.
          </p>
        </div>
      </div>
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
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={cn(
                "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left",
                section === s.id ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <s.icon className="h-4 w-4 flex-shrink-0" /> {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 overflow-auto">
        {section === "geral"      && <GeralSection />}
        {section === "expediente" && <ExpedienteSection />}
        {section === "ia"         && <IASection />}
        {section === "usuarios"   && <UsuariosSection />}
        {section === "setores"    && <SetoresSection />}
        {section === "grupos"     && <GruposSection />}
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
