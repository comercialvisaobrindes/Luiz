import { useState } from "react";
import { Plus, MoreVertical, Search, LayoutGrid } from "lucide-react";

type Deal = { id: number; title: string; value: number; contact: string };
type Column = { id: string; title: string; deals: Deal[] };

const INITIAL_COLUMNS: Column[] = [
  { id: "lead-novo", title: "Lead Novo", deals: [] },
  { id: "qualificado", title: "Qualificado", deals: [] },
  { id: "proposta", title: "Proposta", deals: [] },
  { id: "negociacao", title: "Negociação", deals: [] },
  { id: "fechado", title: "Fechado", deals: [] },
];

export default function Crm() {
  const [columns, setColumns] = useState<Column[]>(INITIAL_COLUMNS);
  const [search, setSearch] = useState("");

  const totalValue = columns.flatMap((c) => c.deals).reduce((sum, d) => sum + d.value, 0);
  const totalDeals = columns.flatMap((c) => c.deals).length;

  const addDeal = (colId: string) => {
    const title = prompt("Nome do negócio:");
    if (!title) return;
    const valueStr = prompt("Valor (R$):", "0");
    const value = parseFloat(valueStr || "0");
    const contact = prompt("Contato:", "") || "";
    setColumns((prev) =>
      prev.map((col) =>
        col.id === colId
          ? { ...col, deals: [...col.deals, { id: Date.now(), title, value, contact }] }
          : col
      )
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <LayoutGrid className="h-5 w-5 text-zinc-400" />
          <h1 className="font-bold text-white text-base">Pipeline</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-1.5 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none w-52"
              placeholder="Buscar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-4">
        <div className="flex gap-3 h-full min-w-max">
          {columns.map((col) => {
            const colTotal = col.deals.reduce((s, d) => s + d.value, 0);
            const filtered = col.deals.filter(
              (d) => !search || d.title.toLowerCase().includes(search.toLowerCase()) || d.contact.toLowerCase().includes(search.toLowerCase())
            );
            return (
              <div key={col.id} className="w-[260px] flex flex-col bg-[#1a1c1e] rounded-xl border border-white/5 flex-shrink-0">
                <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
                  <div>
                    <span className="text-sm font-semibold text-white">{col.title}</span>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      Total: R$ {colTotal.toFixed(2).replace(".", ",")} · {filtered.length} negócio{filtered.length !== 1 ? "s" : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => addDeal(col.id)} className="h-6 w-6 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button className="h-6 w-6 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[200px]">
                  {filtered.length === 0 ? (
                    <div className="flex items-center justify-center h-20 text-xs text-zinc-600 border border-dashed border-white/10 rounded-lg">
                      Arraste negócios aqui
                    </div>
                  ) : (
                    filtered.map((deal) => (
                      <div key={deal.id} className="bg-[#111214] rounded-lg p-3 border border-white/5 cursor-pointer hover:border-[#22c55e]/30 transition-colors">
                        <div className="text-sm font-medium text-white mb-1">{deal.title}</div>
                        {deal.contact && <div className="text-xs text-zinc-500 mb-2">{deal.contact}</div>}
                        <div className="text-xs font-semibold text-[#22c55e]">
                          R$ {deal.value.toFixed(2).replace(".", ",")}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button
                  onClick={() => addDeal(col.id)}
                  className="flex items-center gap-2 px-3 py-2.5 text-xs text-zinc-500 hover:text-[#22c55e] border-t border-white/5 transition-colors w-full"
                >
                  <Plus className="h-3.5 w-3.5" /> Adicionar negócio
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-6 py-2 border-t border-white/5 flex gap-4 text-xs text-zinc-500">
        <span>{totalDeals} negócios no total</span>
        <span>·</span>
        <span>R$ {totalValue.toFixed(2).replace(".", ",")} em pipeline</span>
      </div>
    </div>
  );
}
