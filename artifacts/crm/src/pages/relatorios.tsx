import { useState } from "react";
import { useGetDashboardStats, useListTickets, useListContacts } from "@workspace/api-client-react";
import { MessageSquare, Clock, Users, Radio, Download, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Relatorios() {
  const [tab, setTab] = useState<"atendimento" | "vendas">("atendimento");
  const { data: stats } = useGetDashboardStats();
  const { data: ticketsData } = useListTickets({ pageNumber: "1", pageSize: "100" });
  const { data: contactsData } = useListContacts({ pageNumber: "1" });

  const openTickets = (stats as any)?.openTickets ?? 0;
  const tickets = (ticketsData as any)?.data || ticketsData || [];
  const contacts = (contactsData as any)?.data || contactsData || [];
  const totalContacts = Array.isArray(contacts) ? contacts.length : 0;
  const ticketList = Array.isArray(tickets) ? tickets : [];
  const today = new Date().toLocaleDateString("pt-BR");

  const staleTickets = ticketList.filter((t: any) => t.status === "pending").slice(0, 5);

  return (
    <div className="flex flex-col h-full overflow-auto bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-[#22c55e]/10 flex items-center justify-center">
            <MessageSquare className="h-4 w-4 text-[#22c55e]" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base">Relatórios</h1>
            <p className="text-xs text-zinc-500">01/01/2026 - {today}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 text-xs px-3 py-2 bg-[#1a1c1e] border border-white/5 rounded-lg text-zinc-400 hover:text-white transition-colors">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button className="flex items-center gap-2 text-xs px-3 py-2 bg-[#1a1c1e] border border-white/5 rounded-lg text-zinc-400 hover:text-white transition-colors">
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2">
            <span className="text-xs text-zinc-400">Período:</span>
            <input type="date" defaultValue="2026-01-01" className="bg-transparent text-xs text-zinc-300 outline-none" />
            <span className="text-zinc-600">—</span>
            <input type="date" defaultValue={new Date().toISOString().split("T")[0]} className="bg-transparent text-xs text-zinc-300 outline-none" />
          </div>
          <button className="text-xs text-[#22c55e] hover:text-[#16a34a]">Restaurar filtros</button>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab("atendimento")} className={cn("text-xs px-4 py-2 rounded-lg font-medium transition-colors", tab === "atendimento" ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white bg-[#1a1c1e] border border-white/5")}>
            Atendimento
          </button>
          <button onClick={() => setTab("vendas")} className={cn("text-xs px-4 py-2 rounded-lg font-medium transition-colors", tab === "vendas" ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white bg-[#1a1c1e] border border-white/5")}>
            Vendas / CRM
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5">
        <div className="grid grid-cols-4 gap-4">
          {[
            { icon: MessageSquare, label: "Conversas abertas", value: openTickets },
            { icon: Clock, label: "Mensagens hoje", value: 0 },
            { icon: Users, label: "Contatos", value: totalContacts },
            { icon: Radio, label: "Canais ativos", value: "0 / 0" },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-zinc-500">{label}</span>
                <Icon className="h-4 w-4 text-[#22c55e]" />
              </div>
              <div className="text-2xl font-bold text-white">{value}</div>
            </div>
          ))}
        </div>

        <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
            <h3 className="font-semibold text-white text-sm">Clientes sem interação</h3>
            <span className="ml-auto text-xs text-zinc-500">{staleTickets.length} conversas</span>
          </div>
          {staleTickets.length === 0 ? (
            <div className="text-center py-6 text-sm text-zinc-600">Nenhum cliente sem interação</div>
          ) : (
            <div className="space-y-2">
              {staleTickets.map((t: any) => {
                const name = t.contact?.name || t.contact?.number || `#${t.id}`;
                const phone = t.contact?.number || "";
                return (
                  <div key={t.id} className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
                    <div className="h-8 w-8 rounded-full bg-zinc-800 flex items-center justify-center text-sm text-zinc-300 font-medium flex-shrink-0">
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm text-white font-medium">{name}</div>
                      <div className="text-xs text-zinc-500">{phone}</div>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <span className="text-xs text-zinc-500">há 4h</span>
                      <span className="text-xs px-2 py-0.5 bg-[#22c55e]/10 text-[#22c55e] rounded-full">Recente</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <h3 className="font-semibold text-white text-sm mb-4">Mensagens por canal</h3>
            <div className="flex items-center justify-center h-32 text-sm text-zinc-600">Nenhum canal configurado</div>
          </div>
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <h3 className="font-semibold text-white text-sm mb-4">Contatos por origem</h3>
            <div className="flex items-center justify-center h-32">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-[6px] border-[#22c55e]" />
                <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">0%</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
