import { Calendar, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type AgendaTab = "todos" | "pendentes" | "concluidos" | "cancelados";

export default function Agenda() {
  const [tab, setTab] = useState<AgendaTab>("todos");
  const [appointments] = useState<[]>([]);

  const tabs: { id: AgendaTab; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "pendentes", label: "Pendentes" },
    { id: "concluidos", label: "Concluídos" },
    { id: "cancelados", label: "Cancelados" },
  ];

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Agenda</h1>
        </div>
        <div className="flex items-center gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "text-sm px-4 py-2 rounded-lg font-medium transition-colors",
                tab === t.id
                  ? "bg-[#22c55e] text-black"
                  : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white"
              )}
            >
              {t.label}
            </button>
          ))}
          <button className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors ml-1">
            <Plus className="h-3.5 w-3.5" /> Novo
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <p className="text-sm text-zinc-500">Nenhum compromisso encontrado</p>
      </div>
    </div>
  );
}
