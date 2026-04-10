import { useState } from "react";
import { Webhook, Plus, Copy, Trash2, Terminal, List, Check, ChevronDown, Globe, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

type Hook = { id: number; name: string; url: string; event: string; date: string; active: boolean };

const EVENTS = [
  "Nova mensagem recebida",
  "Ticket criado",
  "Ticket encerrado",
  "Ticket transferido",
  "Novo contato",
  "Mudança de etapa (CRM)",
  "Chatbot ativado",
];

function AddHookModal({ onClose, onSave }: { onClose: () => void; onSave: (h: Omit<Hook, "id" | "date">) => void }) {
  const [form, setForm] = useState({ name: "", url: "", event: EVENTS[0], active: true });
  const [error, setError] = useState("");

  const handle = () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    if (!form.url.trim()) { setError("URL é obrigatória"); return; }
    if (!form.url.startsWith("http")) { setError("URL deve começar com http:// ou https://"); return; }
    onSave(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[480px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div>
            <h2 className="font-bold text-white text-base">Novo Webhook</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Configure um endpoint para receber eventos</p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white text-xl leading-none">×</button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome</label>
            <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Ex: Notificar CRM interno" value={form.name} onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">URL do endpoint</label>
            <input className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors font-mono text-xs" placeholder="https://hooks.exemplo.com/webhook" value={form.url} onChange={e => { setError(""); setForm({ ...form, url: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Evento gatilho</label>
            <div className="relative">
              <select className="w-full appearance-none bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 pr-10 transition-colors" value={form.event} onChange={e => setForm({ ...form, event: e.target.value })}>
                {EVENTS.map(ev => <option key={ev} value={ev}>{ev}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center justify-between bg-[#111214] rounded-xl px-4 py-3 border border-white/5">
            <div>
              <div className="text-sm text-white font-medium">Ativo imediatamente</div>
              <div className="text-xs text-zinc-500">Disparar eventos ao salvar</div>
            </div>
            <button onClick={() => setForm(f => ({ ...f, active: !f.active }))} className={cn("h-6 w-11 rounded-full transition-colors flex items-center px-0.5", form.active ? "bg-[#22c55e]" : "bg-zinc-700")}>
              <div className={cn("h-5 w-5 rounded-full bg-white shadow transition-transform", form.active ? "translate-x-5" : "translate-x-0")} />
            </button>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handle} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">Criar Webhook</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Webhooks() {
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [activeTab, setActiveTab] = useState<"endpoints" | "logs">("endpoints");
  const [showAdd, setShowAdd] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);

  const add = (h: Omit<Hook, "id" | "date">) => {
    const now = new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    setHooks(prev => [...prev, { ...h, id: Date.now(), date: now }]);
  };

  const remove = (id: number) => { if (confirm("Remover este webhook?")) setHooks(prev => prev.filter(h => h.id !== id)); };

  const toggle = (id: number) => setHooks(prev => prev.map(h => h.id === id ? { ...h, active: !h.active } : h));

  const copy = (id: number, url: string) => {
    navigator.clipboard.writeText(url);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Webhook className="h-5 w-5 text-[#22c55e]" />
          <div>
            <h1 className="font-bold text-white text-lg">Webhooks</h1>
            <p className="text-xs text-zinc-500">{hooks.length} endpoint{hooks.length !== 1 ? "s" : ""} configurado{hooks.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-[#1a1c1e] border border-white/5 rounded-lg p-1 gap-1">
            <button onClick={() => setActiveTab("endpoints")} className={cn("flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md font-medium transition-colors", activeTab === "endpoints" ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white")}>
              <List className="h-3.5 w-3.5" /> Endpoints
            </button>
            <button onClick={() => setActiveTab("logs")} className={cn("flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md font-medium transition-colors", activeTab === "logs" ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white")}>
              <Terminal className="h-3.5 w-3.5" /> Logs
            </button>
          </div>
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20">
            <Plus className="h-4 w-4" /> Novo Webhook
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {activeTab === "endpoints" ? (
          hooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
                <Globe className="h-8 w-8 text-zinc-700" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-zinc-400">Nenhum webhook configurado</p>
                <p className="text-xs text-zinc-600 mt-1">Crie um endpoint para receber eventos em tempo real</p>
              </div>
              <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">
                <Plus className="h-4 w-4" /> Criar Primeiro Webhook
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-w-3xl">
              {hooks.map(h => (
                <div key={h.id} className={cn("bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-4 hover:border-white/10 transition-colors", !h.active && "opacity-60")}>
                  <div className="flex items-center gap-3">
                    <button onClick={() => toggle(h.id)} className={cn("h-5 w-9 rounded-full flex items-center px-0.5 transition-colors flex-shrink-0", h.active ? "bg-[#22c55e]" : "bg-zinc-700")}>
                      <div className={cn("h-4 w-4 rounded-full bg-white shadow transition-transform", h.active ? "translate-x-4" : "translate-x-0")} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white">{h.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <code className="text-xs text-zinc-500 font-mono truncate">{h.url}</code>
                        <button onClick={() => copy(h.id, h.url)} className="text-zinc-600 hover:text-zinc-300 flex-shrink-0 transition-colors">
                          {copied === h.id ? <Check className="h-3 w-3 text-[#22c55e]" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[11px] px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded-full">{h.event}</span>
                        <span className="text-[11px] text-zinc-600">{h.date}</span>
                      </div>
                    </div>
                    <button onClick={() => remove(h.id)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-colors flex-shrink-0">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Terminal className="h-10 w-10 text-zinc-700" />
            <p className="text-sm text-zinc-500">Nenhum log de webhook disponível</p>
            <p className="text-xs text-zinc-600">Os logs aparecerão aqui quando os webhooks forem disparados</p>
          </div>
        )}
      </div>

      {hooks.length > 0 && activeTab === "endpoints" && (
        <div className="px-6 pb-4">
          <div className="flex items-start gap-2 bg-[#22c55e]/5 border border-[#22c55e]/10 rounded-xl px-4 py-3 max-w-3xl">
            <Shield className="h-4 w-4 text-[#22c55e] flex-shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-400">Todos os webhooks são enviados via <span className="text-white font-mono">POST</span> com <span className="text-white font-mono">Content-Type: application/json</span>. Use HTTPS para segurança.</p>
          </div>
        </div>
      )}

      {showAdd && <AddHookModal onClose={() => setShowAdd(false)} onSave={add} />}
    </div>
  );
}
