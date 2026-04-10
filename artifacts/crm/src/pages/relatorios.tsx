import { useState } from "react";
import { useGetDashboardStats, useListTickets, useListContacts, useListWhatsappConnections } from "@workspace/api-client-react";
import { MessageSquare, Clock, Users, Radio, Download, AlertTriangle, Calendar, X } from "lucide-react";
import { cn } from "@/lib/utils";

function DateRangePicker({ from, to, onFromChange, onToChange, onReset }: {
  from: string; to: string;
  onFromChange: (v: string) => void;
  onToChange: (v: string) => void;
  onReset: () => void;
}) {
  const fmt = (d: string) => d ? new Date(d + "T12:00").toLocaleDateString("pt-BR") : "—";

  return (
    <div className="flex items-center gap-2 bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2">
      <Calendar className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
      <span className="text-xs text-zinc-400 flex-shrink-0">Período:</span>
      <div className="flex items-center gap-2">
        <label className="relative cursor-pointer">
          <span className="text-xs text-zinc-300 hover:text-white transition-colors">{fmt(from)}</span>
          <input
            type="date"
            value={from}
            onChange={e => onFromChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full cursor-pointer"
          />
        </label>
        <span className="text-zinc-600 text-xs">→</span>
        <label className="relative cursor-pointer">
          <span className="text-xs text-zinc-300 hover:text-white transition-colors">{fmt(to)}</span>
          <input
            type="date"
            value={to}
            onChange={e => onToChange(e.target.value)}
            className="absolute inset-0 opacity-0 w-full cursor-pointer"
          />
        </label>
      </div>
      <button onClick={onReset} className="text-zinc-600 hover:text-zinc-400 transition-colors ml-1" title="Limpar">
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

const defaultFrom = "2026-01-01";
const defaultTo = () => new Date().toISOString().split("T")[0];

export default function Relatorios() {
  const [tab, setTab] = useState<"atendimento" | "vendas">("atendimento");
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo());

  const { data: stats } = useGetDashboardStats();
  const { data: ticketsData } = useListTickets({ pageNumber: "1", pageSize: "100" });
  const { data: contactsData } = useListContacts({ pageNumber: "1" } as any);
  const { data: connectionsData } = useListWhatsappConnections();

  const openTickets = (stats as any)?.openTickets ?? 0;
  const rawTickets = (ticketsData as any);
  const tickets = rawTickets?.tickets || rawTickets?.data || (Array.isArray(rawTickets) ? rawTickets : []);
  const rawContacts = (contactsData as any);
  const contacts = rawContacts?.contacts || rawContacts?.data || (Array.isArray(rawContacts) ? rawContacts : []);
  const connections = (connectionsData as any) || [];
  const ticketList = Array.isArray(tickets) ? tickets : [];
  const totalContacts = Array.isArray(contacts) ? contacts.length : 0;
  const activeConnections = connections.filter((c: any) => c.status === "CONNECTED").length;

  const staleTickets = ticketList.filter((t: any) => t.status === "pending").slice(0, 5);

  const closedToday = ticketList.filter((t: any) => {
    if (t.status !== "closed") return false;
    const d = new Date(t.updatedAt);
    const today = new Date();
    return d.toDateString() === today.toDateString();
  }).length;

  return (
    <div className="flex flex-col h-full overflow-auto bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-[#22c55e]/10 flex items-center justify-center">
            <MessageSquare className="h-4 w-4 text-[#22c55e]" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base">Relatórios</h1>
            <p className="text-xs text-zinc-500">{new Date(from + "T12:00").toLocaleDateString("pt-BR")} — {new Date(to + "T12:00").toLocaleDateString("pt-BR")}</p>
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

      <div className="px-6 py-3 border-b border-white/5 flex items-center justify-between gap-3 flex-wrap">
        <DateRangePicker
          from={from}
          to={to}
          onFromChange={setFrom}
          onToChange={setTo}
          onReset={() => { setFrom(defaultFrom); setTo(defaultTo()); }}
        />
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
            { icon: MessageSquare, label: "Conversas abertas", value: openTickets, color: "text-[#22c55e]" },
            { icon: Clock, label: "Encerradas hoje", value: closedToday, color: "text-blue-400" },
            { icon: Users, label: "Contatos", value: totalContacts, color: "text-purple-400" },
            { icon: Radio, label: "Canais WhatsApp ativos", value: `${activeConnections} / ${connections.length}`, color: "text-[#22c55e]" },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-zinc-500">{label}</span>
                <Icon className={cn("h-4 w-4", color)} />
              </div>
              <div className={cn("text-2xl font-bold", color)}>{value}</div>
            </div>
          ))}
        </div>

        <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
            <h3 className="font-semibold text-white text-sm">Conversas sem resposta</h3>
            <span className="ml-auto text-xs text-zinc-500">{staleTickets.length} conversas pendentes</span>
          </div>
          {staleTickets.length === 0 ? (
            <div className="text-center py-6 text-sm text-zinc-600">Nenhuma conversa pendente 🎉</div>
          ) : (
            <div className="space-y-2">
              {staleTickets.map((t: any) => {
                const name = t.contact?.name || t.contact?.number || `#${t.id}`;
                const phone = t.contact?.number || "";
                const updatedAt = t.updatedAt ? new Date(t.updatedAt) : new Date();
                const diffH = Math.floor((Date.now() - updatedAt.getTime()) / 3600000);
                return (
                  <div key={t.id} className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
                    <div className="h-8 w-8 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-sm text-[#22c55e] font-medium flex-shrink-0">
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm text-white font-medium">{name}</div>
                      <div className="text-xs text-zinc-500">{phone}</div>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <span className="text-xs text-zinc-500">há {diffH}h</span>
                      <span className={cn("text-xs px-2 py-0.5 rounded-full", diffH < 4 ? "bg-[#22c55e]/10 text-[#22c55e]" : diffH < 24 ? "bg-yellow-500/10 text-yellow-400" : "bg-red-500/10 text-red-400")}>
                        {diffH < 4 ? "Recente" : diffH < 24 ? "Atenção" : "Urgente"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <h3 className="font-semibold text-white text-sm mb-4">Conexões WhatsApp</h3>
            {connections.length === 0 ? (
              <div className="flex items-center justify-center h-24 text-sm text-zinc-600">Nenhum canal configurado</div>
            ) : (
              <div className="space-y-2">
                {connections.map((c: any) => (
                  <div key={c.id} className="flex items-center gap-2 py-1.5">
                    <div className={cn("h-2 w-2 rounded-full", c.status === "CONNECTED" ? "bg-[#22c55e]" : "bg-zinc-600")} />
                    <span className="text-sm text-zinc-300 flex-1">{c.name}</span>
                    <span className="text-xs text-zinc-500">{c.phoneNumber || "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <h3 className="font-semibold text-white text-sm mb-4">Status dos Tickets</h3>
            <div className="space-y-3">
              {[
                { label: "Abertos", count: ticketList.filter((t: any) => t.status === "open").length, color: "#22c55e" },
                { label: "Pendentes", count: ticketList.filter((t: any) => t.status === "pending").length, color: "#f59e0b" },
                { label: "Encerrados", count: ticketList.filter((t: any) => t.status === "closed").length, color: "#6b7280" },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: s.color }} />
                  <span className="text-sm text-zinc-400 flex-1">{s.label}</span>
                  <span className="text-sm font-bold" style={{ color: s.color }}>{s.count}</span>
                  <div className="w-20 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ background: s.color, width: `${ticketList.length ? (s.count / ticketList.length * 100) : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
