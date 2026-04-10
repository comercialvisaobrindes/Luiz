import { useState } from "react";
import { useLocation } from "wouter";
import { Plus, MoreVertical, Search, LayoutGrid, X, MessageSquare, Phone, Mail, ArrowRight, Pencil, Trash2, Check, GripVertical, Tag, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useListTags } from "@workspace/api-client-react";

interface Deal {
  id: number;
  contactName: string;
  phone: string;
  email: string;
  value: number;
  origin: string;
  tagIds: number[];
  notes: string;
  columnId: string;
  createdAt: string;
}

interface Column {
  id: string;
  title: string;
  color: string;
}

const COLORS = ["#a855f7", "#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

const INITIAL_COLS: Column[] = [
  { id: "lead-novo", title: "Lead Novo", color: "#a855f7" },
  { id: "qualificado", title: "Qualificado", color: "#22c55e" },
  { id: "proposta", title: "Proposta", color: "#3b82f6" },
  { id: "negociacao", title: "Negociação", color: "#f59e0b" },
  { id: "fechado", title: "Fechado", color: "#22c55e" },
];

const SAMPLE_DEALS: Deal[] = [
  { id: 1, contactName: "Devconnectai", phone: "555199579150", email: "", value: 0, origin: "WhatsApp", tagIds: [], notes: "", columnId: "lead-novo", createdAt: "2026-04-09T21:12:15Z" },
];

function timeSince(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "hoje";
  return `${d}d`;
}

interface DealModalProps { deal: Deal; columns: Column[]; onClose: () => void; onUpdate: (d: Deal) => void; onDelete: (id: number) => void; onNavigateToConversas: (phone: string) => void; }

function DealModal({ deal, columns, onClose, onUpdate, onDelete, onNavigateToConversas }: DealModalProps) {
  const [tab, setTab] = useState<"info" | "agendamentos" | "anotacoes" | "historico">("info");
  const [editValue, setEditValue] = useState(false);
  const [value, setValue] = useState(deal.value);
  const [notes, setNotes] = useState(deal.notes);
  const [tagIds, setTagIds] = useState<number[]>(deal.tagIds);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const col = columns.find(c => c.id === deal.columnId);
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];

  const handleSaveValue = () => { onUpdate({ ...deal, value, notes, tagIds }); setEditValue(false); };
  const toggleTag = (id: number) => {
    const next = tagIds.includes(id) ? tagIds.filter(t => t !== id) : [...tagIds, id];
    setTagIds(next);
    onUpdate({ ...deal, tagIds: next });
  };
  const handleMoveColumn = (colId: string) => { onUpdate({ ...deal, columnId: colId }); onClose(); };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[540px] max-h-[85vh] overflow-auto shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between p-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#22c55e]/20 flex items-center justify-center text-[#22c55e] font-bold text-lg">
              {deal.contactName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="font-bold text-white text-base">{deal.contactName}</div>
              <div className="text-xs text-zinc-500">{col?.title || "—"}</div>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white mt-1"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex items-center gap-2 px-5 py-3 border-b border-white/5 overflow-x-auto">
          <button onClick={() => { onNavigateToConversas(deal.phone); onClose(); }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#22c55e] text-[#22c55e] hover:bg-[#22c55e]/10 transition-colors flex-shrink-0">
            <MessageSquare className="h-3.5 w-3.5" /> Conversa
          </button>
          {deal.phone && (
            <a href={`tel:${deal.phone}`} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:border-[#22c55e]/40 hover:text-white transition-colors flex-shrink-0">
              <Phone className="h-3.5 w-3.5" /> Ligar
            </a>
          )}
          {deal.email && (
            <a href={`mailto:${deal.email}`} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:border-[#22c55e]/40 hover:text-white transition-colors flex-shrink-0">
              <Mail className="h-3.5 w-3.5" /> Email
            </a>
          )}
          <div className="relative ml-auto flex-shrink-0">
            <select className="bg-[#111214] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-300 outline-none pr-6 appearance-none" onChange={(e) => e.target.value && handleMoveColumn(e.target.value)} defaultValue="">
              <option value="" disabled>→ Mover para</option>
              {columns.filter(c => c.id !== deal.columnId).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
        </div>

        <div className="flex gap-0 px-5 pt-3 border-b border-white/5">
          {(["info", "agendamentos", "anotacoes", "historico"] as const).map((t) => {
            const labels = { info: "Informações", agendamentos: "Agendamentos", anotacoes: "Anotações", historico: "Histórico" };
            return (
              <button key={t} onClick={() => setTab(t)} className={cn("text-xs px-4 py-2.5 font-medium transition-colors border-b-2", tab === t ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-400 hover:text-white")}>
                {labels[t]}
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {tab === "info" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Telefone</div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-white font-medium">{deal.phone || "—"}</div>
                    {deal.phone && <a href={`tel:${deal.phone}`} className="text-[#22c55e] hover:opacity-80"><Phone className="h-3.5 w-3.5" /></a>}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Email</div>
                  <div className="text-sm text-white">{deal.email || "—"}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Valor</div>
                  {editValue ? (
                    <div className="flex items-center gap-2">
                      <input type="number" className="bg-[#111214] border border-[#22c55e]/40 rounded px-2 py-1 text-sm text-white w-28 outline-none" value={value} onChange={(e) => setValue(Number(e.target.value))} autoFocus />
                      <button onClick={handleSaveValue} className="text-[#22c55e]"><Check className="h-4 w-4" /></button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-sm text-white font-medium">
                      R$ {value.toFixed(2).replace(".", ",")}
                      <button onClick={() => setEditValue(true)} className="text-zinc-600 hover:text-zinc-300"><Pencil className="h-3 w-3" /></button>
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Tempo no funil</div>
                  <div className="text-sm text-white font-medium">{timeSince(deal.createdAt)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Origem</div>
                  <div className="text-sm text-white">{deal.origin}</div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500 mb-1">Criado em</div>
                  <div className="text-sm text-white">{new Date(deal.createdAt).toLocaleString("pt-BR")}</div>
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 mb-2">Tags</div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {tagIds.map((id) => {
                    const t = allTags.find((t: any) => t.id === id);
                    if (!t) return null;
                    return (
                      <span key={id} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: t.color + "22", color: t.color, border: `1px solid ${t.color}44` }}>
                        {t.name}
                        <button onClick={() => toggleTag(id)} className="hover:opacity-60 ml-0.5"><X className="h-2.5 w-2.5" /></button>
                      </span>
                    );
                  })}
                </div>
                <div className="relative">
                  <button
                    onClick={() => setShowTagPicker(v => !v)}
                    className="flex items-center gap-1.5 text-xs px-2.5 py-1 bg-[#111214] border border-dashed border-zinc-600 rounded-full text-zinc-400 hover:border-[#22c55e]/50 hover:text-[#22c55e] transition-colors"
                  >
                    <Tag className="h-3 w-3" /> Adicionar tag <ChevronDown className="h-3 w-3" />
                  </button>
                  {showTagPicker && allTags.length > 0 && (
                    <div className="absolute top-8 left-0 z-50 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl p-2 min-w-[180px]">
                      {allTags.map((t: any) => (
                        <button
                          key={t.id}
                          onClick={() => toggleTag(t.id)}
                          className={cn("w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors hover:bg-white/5", tagIds.includes(t.id) && "bg-white/5")}
                        >
                          <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: t.color }} />
                          <span className="text-zinc-200">{t.name}</span>
                          {tagIds.includes(t.id) && <Check className="h-3 w-3 text-[#22c55e] ml-auto" />}
                        </button>
                      ))}
                    </div>
                  )}
                  {showTagPicker && allTags.length === 0 && (
                    <div className="absolute top-8 left-0 z-50 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl p-3 text-xs text-zinc-500">Nenhuma tag criada</div>
                  )}
                </div>
              </div>
            </div>
          )}
          {tab === "anotacoes" && (
            <div>
              <textarea className="w-full bg-[#111214] border border-white/5 rounded-xl px-3 py-3 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 resize-none h-40" placeholder="Adicione anotações..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              <button onClick={() => onUpdate({ ...deal, notes })} className="mt-2 px-4 py-2 bg-[#22c55e] text-black text-xs font-medium rounded-lg hover:bg-[#16a34a] transition-colors">Salvar</button>
            </div>
          )}
          {tab === "agendamentos" && (
            <div className="flex items-center justify-center h-24 text-sm text-zinc-600">Nenhum agendamento para este negócio</div>
          )}
          {tab === "historico" && (
            <div className="space-y-2">
              <div className="flex items-start gap-2 text-xs text-zinc-500">
                <div className="h-1.5 w-1.5 rounded-full bg-[#22c55e] mt-1.5 flex-shrink-0" />
                Negócio criado em {new Date(deal.createdAt).toLocaleString("pt-BR")}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-4 border-t border-white/5">
          <button onClick={() => { if (confirm("Excluir este negócio?")) { onDelete(deal.id); onClose(); } }} className="flex items-center gap-1.5 px-4 py-2 bg-red-500/10 text-red-400 text-sm font-medium rounded-lg hover:bg-red-500/20 transition-colors">
            <Trash2 className="h-3.5 w-3.5" /> Excluir
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Fechar</button>
        </div>
      </div>
    </div>
  );
}

interface AddDealFormProps { colId: string; onSave: (d: Omit<Deal, "id" | "createdAt" | "columnId">) => void; onClose: () => void; }
function AddDealForm({ colId, onSave, onClose }: AddDealFormProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [value, setValue] = useState("");
  return (
    <div className="bg-[#0d0f10] rounded-lg border border-[#22c55e]/30 p-3 space-y-2">
      <input autoFocus className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Nome do contato" value={name} onChange={e => setName(e.target.value)} />
      <input className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none" placeholder="Telefone" value={phone} onChange={e => setPhone(e.target.value)} />
      <input type="number" className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none" placeholder="Valor R$" value={value} onChange={e => setValue(e.target.value)} />
      <div className="flex gap-1.5">
        <button onClick={() => { if (name.trim()) onSave({ contactName: name, phone, email: "", value: Number(value) || 0, origin: "Manual", tagIds: [], notes: "", columnId: colId }); onClose(); }} className="flex-1 py-1.5 bg-[#22c55e] text-black text-xs font-medium rounded hover:bg-[#16a34a] transition-colors">Adicionar</button>
        <button onClick={onClose} className="px-3 py-1.5 bg-zinc-800 text-zinc-400 text-xs rounded hover:bg-zinc-700 transition-colors">✕</button>
      </div>
    </div>
  );
}

export default function Crm() {
  const [columns, setColumns] = useState<Column[]>(INITIAL_COLS);
  const [deals, setDeals] = useState<Deal[]>(SAMPLE_DEALS);
  const [search, setSearch] = useState("");
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [addingToCol, setAddingToCol] = useState<string | null>(null);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColTitle, setEditingColTitle] = useState("");
  const [showAddCol, setShowAddCol] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");
  const [draggingDealId, setDraggingDealId] = useState<number | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];

  const addDeal = (colId: string, data: Omit<Deal, "id" | "createdAt" | "columnId">) => {
    setDeals(prev => [...prev, { ...data, id: Date.now(), createdAt: new Date().toISOString(), columnId: colId }]);
  };

  const updateDeal = (d: Deal) => { setDeals(prev => prev.map(x => x.id === d.id ? d : x)); if (selectedDeal?.id === d.id) setSelectedDeal(d); };
  const deleteDeal = (id: number) => setDeals(prev => prev.filter(d => d.id !== id));
  const addColumn = () => { if (!newColTitle.trim()) return; setColumns(prev => [...prev, { id: `col-${Date.now()}`, title: newColTitle.trim(), color: COLORS[prev.length % COLORS.length] }]); setNewColTitle(""); setShowAddCol(false); };
  const deleteColumn = (id: string) => { if (!confirm("Remover esta coluna e todos os negócios?")) return; setColumns(c => c.filter(c => c.id !== id)); setDeals(d => d.filter(d => d.columnId !== id)); };
  const saveColTitle = (id: string) => { setColumns(c => c.map(col => col.id === id ? { ...col, title: editingColTitle } : col)); setEditingColId(null); };
  const totalValue = deals.reduce((s, d) => s + d.value, 0);

  // Drag and drop
  const handleDragStart = (dealId: number) => setDraggingDealId(dealId);
  const handleDragEnd = () => { setDraggingDealId(null); setDragOverColId(null); };
  const handleDragOver = (e: React.DragEvent, colId: string) => { e.preventDefault(); setDragOverColId(colId); };
  const handleDrop = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    if (draggingDealId !== null) {
      setDeals(prev => prev.map(d => d.id === draggingDealId ? { ...d, columnId: colId } : d));
    }
    setDraggingDealId(null);
    setDragOverColId(null);
  };

  const handleNavigateToConversas = (phone: string) => {
    navigate("/conversas");
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <h1 className="font-bold text-white text-lg">Pipeline</h1>
          <button className="text-zinc-500 hover:text-white"><LayoutGrid className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-1.5 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none w-44" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button onClick={() => setShowAddCol(true)} className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1a1c1e] border border-white/5 text-zinc-300 rounded-lg hover:text-white transition-colors">
            <Plus className="h-3.5 w-3.5" /> Coluna
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-4">
        <div className="flex gap-3 h-full min-w-max pb-2">
          {columns.map((col) => {
            const colDeals = deals.filter(d => d.columnId === col.id && (!search || d.contactName.toLowerCase().includes(search.toLowerCase()) || d.phone.includes(search)));
            const colTotal = colDeals.reduce((s, d) => s + d.value, 0);
            const isDragTarget = dragOverColId === col.id;
            return (
              <div
                key={col.id}
                className={cn(
                  "w-[260px] flex flex-col bg-[#1a1c1e] rounded-xl border border-white/5 flex-shrink-0 transition-colors overflow-hidden",
                  isDragTarget && "border-[#22c55e]/40"
                )}
                onDragOver={(e) => handleDragOver(e, col.id)}
                onDrop={(e) => handleDrop(e, col.id)}
                onDragLeave={() => setDragOverColId(null)}
              >
                {/* Colored accent bar — always visible in any theme */}
                <div className="h-[3px] w-full flex-shrink-0" style={{ background: `linear-gradient(90deg, ${col.color}cc, ${col.color}44)` }} />
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="flex-1 min-w-0">
                    {editingColId === col.id ? (
                      <input autoFocus className="bg-[#111214] border border-[#22c55e]/40 rounded px-2 py-0.5 text-sm text-white w-full outline-none" value={editingColTitle} onChange={e => setEditingColTitle(e.target.value)} onKeyDown={e => { if (e.key === "Enter") saveColTitle(col.id); if (e.key === "Escape") setEditingColId(null); }} onBlur={() => saveColTitle(col.id)} />
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: col.color }} />
                        <div className="text-sm font-semibold text-white truncate">{col.title}</div>
                        <span className="text-xs text-zinc-600 flex-shrink-0">({colDeals.length})</span>
                      </div>
                    )}
                    {colTotal > 0 && <div className="text-xs text-zinc-500 mt-0.5 pl-3.5">R$ {colTotal.toFixed(2).replace(".", ",")}</div>}
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button onClick={() => setAddingToCol(col.id)} className="h-6 w-6 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><Plus className="h-3.5 w-3.5" /></button>
                    <div className="relative group">
                      <button className="h-6 w-6 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><MoreVertical className="h-3.5 w-3.5" /></button>
                      <div className="absolute right-0 top-7 bg-[#111214] border border-white/10 rounded-lg shadow-xl z-10 hidden group-hover:block min-w-[130px]">
                        <button onClick={() => { setEditingColId(col.id); setEditingColTitle(col.title); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5"><Pencil className="h-3 w-3" /> Renomear</button>
                        <button onClick={() => deleteColumn(col.id)} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-white/5"><Trash2 className="h-3 w-3" /> Excluir</button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={cn("flex-1 overflow-y-auto px-2 pb-2 space-y-2 min-h-[160px] transition-colors rounded-b-xl", isDragTarget && "bg-[#22c55e]/5")}>
                  {addingToCol === col.id && (
                    <AddDealForm colId={col.id} onSave={(d) => addDeal(col.id, d)} onClose={() => setAddingToCol(null)} />
                  )}
                  {colDeals.length === 0 && addingToCol !== col.id && (
                    <div className={cn("flex items-center justify-center h-16 text-xs text-zinc-600 border border-dashed border-white/5 rounded-lg mx-0.5 transition-colors", isDragTarget && "border-[#22c55e]/30 text-[#22c55e]/50")}>
                      {isDragTarget ? "Soltar aqui" : "Vazio"}
                    </div>
                  )}
                  {colDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; handleDragStart(deal.id); }}
                      onDragEnd={handleDragEnd}
                      onClick={() => setSelectedDeal(deal)}
                      className={cn(
                        "w-full bg-[#111214] rounded-lg p-3 border border-white/5 hover:border-[var(--col-color)]/40 transition-all text-left cursor-pointer select-none",
                        draggingDealId === deal.id && "opacity-50 scale-95"
                      )}
                      style={{ "--col-color": col.color } as any}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <GripVertical className="h-3 w-3 text-zinc-700 flex-shrink-0 cursor-grab" />
                        <div className="h-6 w-6 rounded-full bg-[#22c55e]/20 flex items-center justify-center text-[#22c55e] font-bold text-xs flex-shrink-0">{deal.contactName.charAt(0).toUpperCase()}</div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{deal.contactName}</div>
                          {deal.phone && <div className="text-[11px] text-zinc-500 truncate">{deal.phone}</div>}
                        </div>
                        <span className="text-[10px] text-zinc-600 flex-shrink-0">{timeSince(deal.createdAt)}</span>
                      </div>
                      {deal.tagIds.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {deal.tagIds.slice(0, 3).map(id => {
                            const t = allTags.find((t: any) => t.id === id);
                            if (!t) return null;
                            return (
                              <span key={id} className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: t.color + "22", color: t.color }}>
                                {t.name}
                              </span>
                            );
                          })}
                          {deal.tagIds.length > 3 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-500">+{deal.tagIds.length - 3}</span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={e => { e.stopPropagation(); handleNavigateToConversas(deal.phone); }}
                            title="Abrir conversa"
                            className="text-zinc-600 hover:text-[#22c55e] transition-colors"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>
                          {deal.phone && (
                            <a
                              href={`tel:${deal.phone}`}
                              onClick={e => e.stopPropagation()}
                              title="Ligar"
                              className="text-zinc-600 hover:text-[#22c55e] transition-colors"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {deal.email && (
                            <a
                              href={`mailto:${deal.email}`}
                              onClick={e => e.stopPropagation()}
                              title="Enviar e-mail"
                              className="text-zinc-600 hover:text-[#22c55e] transition-colors"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        {deal.value > 0 && <span className="text-xs font-semibold text-[#22c55e]">R$ {deal.value.toFixed(2).replace(".", ",")}</span>}
                      </div>
                    </div>
                  ))}
                </div>

                <button onClick={() => setAddingToCol(col.id)} className="flex items-center gap-1.5 px-3 py-2.5 text-xs text-zinc-500 hover:text-[#22c55e] border-t border-white/5 transition-colors w-full">
                  <Plus className="h-3.5 w-3.5" /> Adicionar negócio
                </button>
              </div>
            );
          })}

          {showAddCol && (
            <div className="w-[200px] flex-shrink-0 bg-[#1a1c1e] rounded-xl border border-[#22c55e]/30 p-3 h-fit">
              <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded px-2 py-1.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 mb-2" placeholder="Nome da coluna" value={newColTitle} onChange={e => setNewColTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && addColumn()} />
              <div className="flex gap-1.5">
                <button onClick={addColumn} className="flex-1 py-1.5 bg-[#22c55e] text-black text-xs font-medium rounded hover:bg-[#16a34a] transition-colors">Adicionar</button>
                <button onClick={() => setShowAddCol(false)} className="px-3 py-1.5 bg-zinc-800 text-zinc-400 text-xs rounded">✕</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-5 py-2 border-t border-white/5 flex gap-4 text-xs text-zinc-500">
        <span>{deals.length} negócios · {columns.length} colunas</span>
        <span>·</span>
        <span>R$ {totalValue.toFixed(2).replace(".", ",")} em pipeline</span>
        {draggingDealId !== null && <span className="text-[#22c55e]">Arraste para outra coluna</span>}
      </div>

      {selectedDeal && (
        <DealModal deal={selectedDeal} columns={columns} onClose={() => setSelectedDeal(null)} onUpdate={updateDeal} onDelete={deleteDeal} onNavigateToConversas={handleNavigateToConversas} />
      )}
    </div>
  );
}
