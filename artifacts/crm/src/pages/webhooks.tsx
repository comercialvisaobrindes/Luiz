import { useState } from "react";
import { Webhook, Plus, Copy, Play, Trash2, Terminal, List } from "lucide-react";
import { cn } from "@/lib/utils";

type Hook = { id: number; name: string; url: string; event: string; date: string; active: boolean };

const SAMPLE: Hook[] = [
  { id: 1, name: "Novo Lead → Zapier", url: "https://hooks.zapier.com/hooks/catch/123/abc", event: "Novo contato", date: "05/04/2026 10:30", active: true },
  { id: 2, name: "CRM Stage → N8N", url: "https://n8n.empresa.com/webhook/crm-stage", event: "Mudança de etapa (CRM)", date: "03/04/2026 14:15", active: true },
  { id: 3, name: "Mensagem → API interna", url: "https://api.empresa.com/webhook/msg", event: "Nova mensagem", date: "01/04/2026 09:00", active: false },
];

export default function Webhooks() {
  const [hooks, setHooks] = useState<Hook[]>(SAMPLE);
  const [activeTab, setActiveTab] = useState<"endpoints" | "logs">("endpoints");

  const add = () => {
    const name = prompt("Nome do webhook:");
    if (!name) return;
    const url = prompt("URL:");
    if (!url) return;
    const event = prompt("Evento (ex: Nova mensagem):", "Nova mensagem") || "Nova mensagem";
    const now = new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    setHooks((prev) => [...prev, { id: Date.now(), name, url, event, date: now, active: true }]);
  };

  const remove = (id: number) => {
    if (confirm("Remover este webhook?")) setHooks((prev) => prev.filter((h) => h.id !== id));
  };

  const copy = (url: string) => navigator.clipboard.writeText(url).then(() => alert("URL copiada!"));

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Webhook className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Webhooks</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("endpoints")}
            className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", activeTab === "endpoints" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}
          >
            <List className="h-3.5 w-3.5" /> Endpoints
          </button>
          <button
            onClick={() => setActiveTab("logs")}
            className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", activeTab === "logs" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}
          >
            <Terminal className="h-3.5 w-3.5" /> Logs
          </button>
          <button
            onClick={add}
            className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Novo Webhook
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-5">
        {activeTab === "endpoints" ? (
          hooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3">
              <Webhook className="h-10 w-10 text-zinc-700" />
              <p className="text-sm text-zinc-500">Nenhum webhook configurado</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {hooks.map((h) => (
                <div key={h.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-4 flex items-center gap-4 hover:border-white/10 transition-colors">
                  <div className="h-9 w-9 rounded-lg bg-[#22c55e]/10 flex items-center justify-center flex-shrink-0">
                    <Webhook className="h-4 w-4 text-[#22c55e]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white">{h.name}</div>
                    <div className="text-xs text-zinc-500 truncate mt-0.5">{h.url}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-[11px] px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded-full">{h.event}</span>
                      <span className="text-[11px] text-zinc-600">{h.date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={() => copy(h.url)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-zinc-300 transition-colors" title="Copiar URL">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors" title="Testar">
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => remove(h.id)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-red-400 transition-colors" title="Remover">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-2">
            <div className="text-xs text-zinc-500 mb-4">Últimas execuções dos webhooks</div>
            <div className="flex items-center justify-center h-40 text-sm text-zinc-600">Nenhum log disponível</div>
          </div>
        )}
      </div>
    </div>
  );
}
