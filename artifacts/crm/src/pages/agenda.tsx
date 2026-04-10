import { Calendar, Plus } from "lucide-react";

export default function Agenda() {
  const today = new Date();
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).getDay();

  return (
    <div className="flex flex-col h-full bg-[#0d0f10] p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Agenda</h1>
          <p className="text-sm text-zinc-500">{today.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
          <Plus className="h-4 w-4" /> Novo agendamento
        </button>
      </div>
      <div className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4">
        <div className="grid grid-cols-7 gap-1 mb-2">
          {["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map((d) => (
            <div key={d} className="text-center text-xs text-zinc-500 py-2 font-medium">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstDay }).map((_, i) => <div key={`e-${i}`} />)}
          {days.map((d) => (
            <button key={d} className={`aspect-square flex items-center justify-center rounded-lg text-sm transition-colors hover:bg-white/10 ${d === today.getDate() ? "bg-[#22c55e] text-black font-bold" : "text-zinc-300"}`}>
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 bg-[#1a1c1e] rounded-xl border border-white/5 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="h-4 w-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-white">Próximos agendamentos</h3>
        </div>
        <div className="flex items-center justify-center h-20 text-sm text-zinc-600">Nenhum agendamento</div>
      </div>
    </div>
  );
}
