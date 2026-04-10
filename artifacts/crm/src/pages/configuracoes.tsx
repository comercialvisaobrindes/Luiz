import { useState, useRef } from "react";
import {
  Settings, Globe, Wifi,
  ToggleLeft, ToggleRight, Save, Check, Upload, Image,
} from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import {
  useGetSettings, useUpdateSettings,
  useListWhatsappConnections,
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "geral", label: "Geral", icon: Globe },
  { id: "baileys", label: "WhatsApp", icon: Wifi },
];


function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${value ? "bg-[#22c55e]/20 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
      {value ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
      {value ? "Ativo" : "Inativo"}
    </button>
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
              <button onClick={() => setLogo(null)} className="block mt-1.5 text-xs text-zinc-500 hover:text-red-400 transition-colors">
                Restaurar logo padrão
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


// ─── Shared UI ────────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-zinc-400 block mb-1.5">{label}</label>
      {children}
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
