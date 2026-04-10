import { Radio, Plus, Settings, LayoutGrid, Layers } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type CanaisTab = "configuracao" | "visao-geral" | "filas";

export default function Canais() {
  const [tab, setTab] = useState<CanaisTab>("configuracao");

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Radio className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Canais de Atendimento</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab("configuracao")}
            className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "configuracao" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}
          >
            <Settings className="h-3.5 w-3.5" /> Configuração
          </button>
          <button
            onClick={() => setTab("visao-geral")}
            className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "visao-geral" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Visão Geral
          </button>
          <button
            onClick={() => setTab("filas")}
            className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "filas" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}
          >
            <Layers className="h-3.5 w-3.5" /> Filas
          </button>
          <button className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Novo Canal
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center">
        {tab === "configuracao" && (
          <p className="text-sm text-zinc-500">Nenhum canal configurado. Clique em "Novo Canal" para começar.</p>
        )}
        {tab === "visao-geral" && (
          <div className="text-center">
            <LayoutGrid className="h-10 w-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-500">Nenhum canal ativo</p>
          </div>
        )}
        {tab === "filas" && (
          <div className="text-center">
            <Layers className="h-10 w-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-500">Nenhuma fila configurada</p>
          </div>
        )}
      </div>
    </div>
  );
}
