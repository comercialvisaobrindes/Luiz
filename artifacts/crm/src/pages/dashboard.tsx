import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useGetDashboardStats, useListWhatsappConnections } from "@workspace/api-client-react";
import { MessageSquare, Users, TrendingUp, Clock, Radio, CheckCircle2, Inbox, UserCheck, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const token = () => localStorage.getItem("crm_token") || "";

function useDashboardExtra() {
  const [byQueue, setByQueue] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const headers = { Authorization: `Bearer ${token()}` };
    Promise.all([
      fetch("/api/dashboard/tickets-by-queue", { headers }).then(r => r.json()),
      fetch("/api/dashboard/agents-performance", { headers }).then(r => r.json()),
    ]).then(([q, a]) => {
      setByQueue(Array.isArray(q) ? q : []);
      setAgents(Array.isArray(a) ? a : []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return { byQueue, agents, loading };
}

function StatCard({ icon: Icon, value, label, color = "text-[#22c55e]", sub }: {
  icon: React.ElementType; value: string | number; label: string; color?: string; sub?: string;
}) {
  return (
    <div className="bg-[#1a1c1e] rounded-2xl p-5 border border-white/5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center", color.replace("text-", "bg-") + "/10")}>
          <Icon className={cn("h-4.5 w-4.5", color)} style={{ width: 18, height: 18 }} />
        </div>
        {sub && <span className="text-xs text-zinc-500 bg-white/5 px-2 py-0.5 rounded-full">{sub}</span>}
      </div>
      <div>
        <div className={cn("text-3xl font-bold", color)}>{value}</div>
        <div className="text-xs text-zinc-500 mt-0.5">{label}</div>
      </div>
    </div>
  );
}

function BarChart({ data }: { data: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="flex items-end gap-2 h-28 pt-2">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-white">{d.value}</span>
          <div
            className="w-full rounded-t-md transition-all"
            style={{ height: `${Math.max((d.value / max) * 80, 4)}px`, background: d.color || "#22c55e", opacity: 0.8 }}
          />
          <span className="text-[10px] text-zinc-500 truncate w-full text-center leading-tight">{d.label}</span>
        </div>
      ))}
      {data.length === 0 && (
        <div className="flex-1 flex items-center justify-center text-xs text-zinc-600">Sem dados</div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats } = useGetDashboardStats({ query: { refetchInterval: 30000 } } as any);
  const { data: conns } = useListWhatsappConnections({ query: { refetchInterval: 30000 } } as any);
  const { byQueue, agents } = useDashboardExtra();

  const s = stats as any || {};
  const connections = (conns as any) || [];
  const connectedWA = connections.filter((c: any) => c.status === "CONNECTED").length;

  const topAgents = [...agents]
    .sort((a, b) => b.closedTickets - a.closedTickets)
    .slice(0, 5);

  const queueChartData = byQueue.map((q: any) => ({
    label: q.queueName || "Sem fila",
    value: q.count,
    color: "#22c55e",
  }));

  const agentChartData = topAgents.map((a: any) => ({
    label: a.userName?.split(" ")[0] || "—",
    value: a.closedTickets,
    color: "#3b82f6",
  }));

  return (
    <div className="flex flex-col h-full overflow-auto bg-[#0d0f10] p-6">
      <div className="max-w-6xl w-full mx-auto space-y-5">

        {/* Boas vindas */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-zinc-500">Bem-vindo de volta,</p>
            <h1 className="text-2xl font-bold text-white">{user?.name || "Visão CRM"}</h1>
          </div>
          <div className="flex items-center gap-2 bg-[#1a1c1e] border border-white/5 rounded-xl px-4 py-2">
            <div className={cn("h-2 w-2 rounded-full", connectedWA > 0 ? "bg-[#22c55e] animate-pulse" : "bg-zinc-600")} />
            <span className="text-xs text-zinc-400">
              {connectedWA > 0 ? `${connectedWA} canal${connectedWA > 1 ? "is" : ""} WhatsApp online` : "Nenhum canal conectado"}
            </span>
          </div>
        </div>

        {/* Cards principais */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={MessageSquare} value={s.openTickets ?? 0} label="Conversas abertas" color="text-[#22c55e]" sub="Agora" />
          <StatCard icon={Inbox} value={s.pendingTickets ?? 0} label="Aguardando resposta" color="text-yellow-400" sub="Pendente" />
          <StatCard icon={CheckCircle2} value={s.ticketsToday ?? 0} label="Encerradas hoje" color="text-blue-400" sub="Hoje" />
          <StatCard icon={Users} value={s.totalContacts ?? 0} label="Total de contatos" color="text-purple-400" />
        </div>

        {/* Segunda linha */}
        <div className="grid grid-cols-3 gap-4">
          <StatCard icon={TrendingUp} value={s.totalTickets ?? 0} label="Tickets no total" color="text-zinc-300" />
          <StatCard icon={Radio} value={`${connectedWA}/${connections.length}`} label="Canais WhatsApp" color="text-[#22c55e]" sub={connectedWA > 0 ? "Online" : "Offline"} />
          <StatCard icon={UserCheck} value={agents.filter((a: any) => a.openTickets > 0).length} label="Agentes ativos" color="text-indigo-400" />
        </div>

        {/* Gráficos */}
        <div className="grid grid-cols-2 gap-4">
          {/* Por fila */}
          <div className="bg-[#1a1c1e] rounded-2xl p-5 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Conversas por Setor</h3>
              <span className="text-xs text-zinc-500">{byQueue.length} setores</span>
            </div>
            <BarChart data={queueChartData.slice(0, 6)} />
          </div>

          {/* Por agente */}
          <div className="bg-[#1a1c1e] rounded-2xl p-5 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Atendimentos Encerrados por Agente</h3>
              <span className="text-xs text-zinc-500">Top 5</span>
            </div>
            <BarChart data={agentChartData} />
          </div>
        </div>

        {/* Tabela de agentes */}
        <div className="bg-[#1a1c1e] rounded-2xl border border-white/5 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-zinc-400" />
              <h3 className="text-sm font-semibold text-white">Desempenho dos Agentes</h3>
            </div>
          </div>
          {agents.length === 0 ? (
            <div className="flex items-center justify-center h-20 text-sm text-zinc-600">Nenhum dado disponível</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left text-xs text-zinc-500 font-medium px-5 py-3">Agente</th>
                  <th className="text-center text-xs text-zinc-500 font-medium px-3 py-3">Abertos</th>
                  <th className="text-center text-xs text-zinc-500 font-medium px-3 py-3">Encerrados</th>
                  <th className="text-right text-xs text-zinc-500 font-medium px-5 py-3">Taxa</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a: any) => {
                  const total = a.openTickets + a.closedTickets;
                  const rate = total > 0 ? Math.round((a.closedTickets / total) * 100) : 0;
                  return (
                    <tr key={a.userId} className="border-b border-white/5 last:border-0 hover:bg-white/2 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-[#22c55e] text-xs font-bold flex-shrink-0">
                            {(a.userName || "?").charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm text-white">{a.userName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="text-sm font-semibold text-yellow-400">{a.openTickets}</span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="text-sm font-semibold text-[#22c55e]">{a.closedTickets}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${rate}%` }} />
                          </div>
                          <span className="text-xs text-zinc-400 w-8 text-right">{rate}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Canais WhatsApp */}
        {connections.length > 0 && (
          <div className="bg-[#1a1c1e] rounded-2xl border border-white/5 overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-white/5">
              <Radio className="h-4 w-4 text-zinc-400" />
              <h3 className="text-sm font-semibold text-white">Status dos Canais WhatsApp</h3>
            </div>
            <div className="divide-y divide-white/5">
              {connections.map((c: any) => (
                <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <div className={cn("h-2.5 w-2.5 rounded-full flex-shrink-0", c.status === "CONNECTED" ? "bg-[#22c55e] animate-pulse" : c.status === "qrcode" ? "bg-yellow-400" : "bg-zinc-600")} />
                  <span className="text-sm text-white flex-1">{c.name}</span>
                  <span className="text-xs text-zinc-500">{c.phoneNumber || "—"}</span>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", c.status === "CONNECTED" ? "bg-[#22c55e]/10 text-[#22c55e]" : c.status === "qrcode" ? "bg-yellow-500/10 text-yellow-400" : "bg-zinc-800 text-zinc-400")}>
                    {c.status === "CONNECTED" ? "Online" : c.status === "qrcode" ? "Aguard. QR" : "Offline"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Alerta sem canais */}
        {connections.length === 0 && (
          <div className="flex items-start gap-3 bg-yellow-500/5 border border-yellow-500/20 rounded-2xl px-5 py-4">
            <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-yellow-300">Nenhum canal WhatsApp configurado</div>
              <div className="text-xs text-zinc-400 mt-0.5">Acesse <span className="text-white font-medium">Canais</span> no menu lateral para conectar um número.</div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
