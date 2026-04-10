import { Webhook, Plus, Trash2, ExternalLink } from "lucide-react";
import { useState } from "react";

type Hook = { id: number; name: string; url: string; event: string; active: boolean };

export default function Webhooks() {
  const [hooks, setHooks] = useState<Hook[]>([]);

  const add = () => {
    const name = prompt("Nome do webhook:");
    if (!name) return;
    const url = prompt("URL:");
    if (!url) return;
    const event = prompt("Evento (ex: ticket.created, message.sent):", "ticket.created") || "ticket.created";
    setHooks((prev) => [...prev, { id: Date.now(), name, url, event, active: true }]);
  };

  const remove = (id: number) => setHooks((prev) => prev.filter((h) => h.id !== id));
  const toggle = (id: number) => setHooks((prev) => prev.map((h) => h.id === id ? { ...h, active: !h.active } : h));

  return (
    <div className="flex flex-col h-full bg-[#0d0f10] p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Webhooks</h1>
          <p className="text-sm text-zinc-500">Integre com sistemas externos via HTTP</p>
        </div>
        <button onClick={add} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-4 w-4" /> Novo webhook
        </button>
      </div>
      {hooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-3">
          <Webhook className="h-12 w-12 text-zinc-700" />
          <p className="text-sm text-zinc-500">Nenhum webhook configurado</p>
          <button onClick={add} className="text-xs text-[#22c55e] hover:underline">Criar o primeiro webhook</button>
        </div>
      ) : (
        <div className="space-y-3">
          {hooks.map((h) => (
            <div key={h.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`h-2.5 w-2.5 rounded-full ${h.active ? "bg-[#22c55e]" : "bg-zinc-600"}`} />
                <div>
                  <div className="text-sm font-medium text-white">{h.name}</div>
                  <div className="text-xs text-zinc-500 flex items-center gap-1.5 mt-0.5">
                    <ExternalLink className="h-3 w-3" />{h.url}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-full">{h.event}</span>
                <button onClick={() => toggle(h.id)} className={`text-xs px-3 py-1 rounded-full transition-colors ${h.active ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
                  {h.active ? "Ativo" : "Inativo"}
                </button>
                <button onClick={() => remove(h.id)} className="text-zinc-600 hover:text-red-400 transition-colors"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
