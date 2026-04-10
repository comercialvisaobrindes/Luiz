import { useState } from "react";
import { MessageSquare, Image, Video, FileText, Clipboard, Search, Plus, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type MediaTab = "mensagens" | "fotos" | "videos" | "documentos" | "gabaritos";

const TABS: { id: MediaTab; label: string; icon: React.ElementType }[] = [
  { id: "mensagens", label: "Mensagens", icon: MessageSquare },
  { id: "fotos", label: "Fotos", icon: Image },
  { id: "videos", label: "Vídeos", icon: Video },
  { id: "documentos", label: "Documentos", icon: FileText },
  { id: "gabaritos", label: "Gabaritos", icon: Clipboard },
];

const LABELS: Record<MediaTab, string> = {
  mensagens: "mensagem",
  fotos: "foto",
  videos: "vídeo",
  documentos: "documento",
  gabaritos: "gabarito",
};

export default function DatabasePage() {
  const [tab, setTab] = useState<MediaTab>("mensagens");
  const [search, setSearch] = useState("");

  return (
    <div className="flex h-full bg-[#0d0f10]">
      {/* Left sidebar */}
      <div className="w-[180px] flex-shrink-0 border-r border-white/5 flex flex-col pt-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-3 px-4 py-3 text-sm transition-colors text-left",
              tab === t.id
                ? "bg-white/5 text-white border-l-2 border-[#22c55e]"
                : "text-zinc-400 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
            )}
          >
            <t.icon className="h-4 w-4 flex-shrink-0" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 w-56"
              placeholder="Buscar item"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Nova {LABELS[tab].charAt(0).toUpperCase() + LABELS[tab].slice(1)}
          </button>
        </div>

        {/* Info banner */}
        <div className="mx-4 mt-3 flex items-start gap-3 bg-[#22c55e]/10 border border-[#22c55e]/20 rounded-xl p-3">
          <div className="h-7 w-7 rounded-full bg-[#22c55e]/20 flex items-center justify-center flex-shrink-0 mt-0.5">
            <MessageSquare className="h-3.5 w-3.5 text-[#22c55e]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">Clique em uma {LABELS[tab]} para ver detalhes!</div>
            <div className="text-xs text-zinc-400 mt-0.5">Veja o conteúdo completo e opções de envio, edição e duplicação.</div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
          Nenhuma {LABELS[tab]} encontrada.
        </div>
      </div>
    </div>
  );
}
