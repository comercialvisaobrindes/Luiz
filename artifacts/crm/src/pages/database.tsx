import { Database, Table2, Search } from "lucide-react";
import { useState } from "react";

const TABLES = ["users","contacts","tickets","messages","queues","whatsapp","chatbots","quick_replies","tags","settings"];

export default function DatabasePage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const filtered = TABLES.filter((t) => t.includes(search.toLowerCase()));

  return (
    <div className="flex h-full bg-[#0d0f10]">
      <div className="w-56 flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="p-3 border-b border-white/5">
          <div className="flex items-center gap-2 mb-3">
            <Database className="h-4 w-4 text-zinc-400" />
            <h2 className="text-sm font-semibold text-white">Database</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-2 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none" placeholder="Buscar tabela..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {filtered.map((t) => (
            <button key={t} onClick={() => setSelected(t)} className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors text-left ${selected === t ? "bg-[#22c55e]/10 text-[#22c55e]" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
              <Table2 className="h-3.5 w-3.5 flex-shrink-0" /> {t}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center">
        {!selected ? (
          <div className="text-center">
            <Database className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-500">Selecione uma tabela para visualizar</p>
          </div>
        ) : (
          <div className="w-full h-full p-6">
            <h2 className="text-lg font-bold text-white mb-4">{selected}</h2>
            <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-6 flex items-center justify-center h-48 text-sm text-zinc-600">
              Visualização de dados em desenvolvimento
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
