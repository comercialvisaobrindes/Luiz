import { useAuth } from "@/hooks/use-auth";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { MessageSquare, Briefcase, Users, TrendingUp, Wifi, WifiOff, Calendar, ArrowUpRight } from "lucide-react";

function MiniChart({ redTail = false }: { redTail?: boolean }) {
  const bars = [3, 5, 4, 7, 6, 8, 5, 9, 7, 10, 8, 6, 9, 7, 5];
  return (
    <div className="flex items-end gap-0.5 h-6">
      {bars.map((h, i) => (
        <div
          key={i}
          className="w-1 rounded-sm"
          style={{
            height: `${h * 2.2}px`,
            backgroundColor: redTail && i > 9 ? "#ef4444" : "#22c55e",
            opacity: 0.6 + (i / bars.length) * 0.4,
          }}
        />
      ))}
    </div>
  );
}

function StatCard({ icon: Icon, value, label, badge, badgeRed = false, redTail = false }: {
  icon: React.ElementType; value: string | number; label: string; badge?: string; badgeRed?: boolean; redTail?: boolean;
}) {
  return (
    <div className="bg-[#1a1c1e] rounded-xl p-4 flex flex-col gap-3 border border-white/5">
      <div className="flex items-start justify-between">
        <Icon className="h-5 w-5 text-zinc-400" />
        {badge !== undefined && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badgeRed ? "bg-red-950 text-red-400" : "bg-zinc-800 text-zinc-300"}`}>
            {badge}
          </span>
        )}
      </div>
      <div>
        <div className="text-3xl font-bold text-white">{value}</div>
        <div className="text-sm text-zinc-500 mt-0.5">{label}</div>
      </div>
      <MiniChart redTail={redTail} />
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats } = useGetDashboardStats();
  const openTickets = stats?.openTickets ?? 0;
  const totalContacts = stats?.totalContacts ?? 0;

  return (
    <div className="flex flex-col h-full overflow-auto bg-[#0d0f10] p-6">
      <div className="max-w-5xl w-full">
        <div className="mb-6">
          <p className="text-sm text-zinc-500">Bem-vindo de volta,</p>
          <h1 className="text-2xl font-bold text-white">{user?.name || "Visão Brindes"}</h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <StatCard icon={MessageSquare} value={openTickets} label="Conversas abertas" badge={String(openTickets)} />
          <StatCard icon={Briefcase} value={0} label="Negócios em aberto" badge="0" />
          <StatCard icon={Users} value={totalContacts} label="Contatos" badge={String(totalContacts)} />
          <StatCard icon={TrendingUp} value="R$ 0" label="Pipeline total" badge="Vazio" badgeRed redTail />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white text-sm">Canais de atendimento</h3>
              <div className="flex items-center gap-1">
                <button className="text-xs px-3 py-1 rounded-full bg-[#22c55e] text-black font-medium">Todos</button>
                <button className="text-xs px-3 py-1 rounded-full text-zinc-400 hover:text-white flex items-center gap-1"><Wifi className="h-3 w-3" /> Online</button>
                <button className="text-xs px-3 py-1 rounded-full text-zinc-400 hover:text-white flex items-center gap-1"><WifiOff className="h-3 w-3" /> Offline</button>
              </div>
            </div>
            <div className="flex items-center justify-center h-20 text-sm text-zinc-600">Nenhum canal configurado</div>
          </div>
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white text-sm">Pipeline — Resumo</h3>
            </div>
            <div className="flex items-center justify-between py-2.5 border-b border-white/5">
              <span className="text-sm text-zinc-300">Lead Novo</span>
              <span className="text-xs text-zinc-500">0 negócios · R$ 0</span>
            </div>
            <div className="flex items-center justify-center h-12 text-sm text-zinc-600">Nenhum negócio no pipeline</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Calendar className="h-4 w-4 text-zinc-400" /><h3 className="font-semibold text-white text-sm">Próximos Agendamentos</h3></div>
              <span className="text-xs text-zinc-500">0 total</span>
            </div>
            <div className="flex items-center justify-center h-20 text-sm text-zinc-600">Nenhum agendamento</div>
          </div>
          <div className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><ArrowUpRight className="h-4 w-4 text-zinc-400" /><h3 className="font-semibold text-white text-sm">Negócios Recentes</h3></div>
              <span className="text-xs text-zinc-500">0 no pipeline</span>
            </div>
            <div className="flex items-center justify-center h-20 text-sm text-zinc-600">Nenhum negócio no pipeline</div>
          </div>
        </div>
      </div>
    </div>
  );
}
