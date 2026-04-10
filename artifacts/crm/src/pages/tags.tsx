import { useState, useMemo } from "react";
import { useCreateTag, useDeleteTag, listTags } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Tag, Plus, Pencil, Trash2, X, Check, Search,
  MessageSquare, Briefcase, Hash, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TAG_COLORS = [
  "#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
  "#ec4899", "#14b8a6", "#f97316", "#6366f1", "#84cc16",
  "#06b6d4", "#a855f7", "#f43f5e", "#64748b", "#0ea5e9",
  "#10b981", "#e11d48", "#7c3aed", "#b45309", "#0f172a",
];

interface TagRow {
  id: number;
  name: string;
  color: string;
  ticketCount: number;
  dealCount: number;
  totalCount: number;
}

interface TagModalProps {
  mode: "create" | "edit";
  tag?: TagRow;
  onClose: () => void;
  onSaved: () => void;
}

function TagModal({ mode, tag, onClose, onSaved }: TagModalProps) {
  const createTag = useCreateTag();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: tag?.name || "",
    color: tag?.color || TAG_COLORS[0],
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    setSaving(true);
    try {
      if (mode === "create") {
        await createTag.mutateAsync({ name: form.name.trim(), color: form.color } as any);
      } else if (tag) {
        const token = localStorage.getItem("crm_token");
        const res = await fetch(`/api/tags/${tag.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ name: form.name.trim(), color: form.color }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setError(err.error || "Erro ao atualizar tag");
          return;
        }
      }
      queryClient.invalidateQueries();
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao salvar tag");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[440px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: form.color + "20", border: `1.5px solid ${form.color}50` }}
            >
              <Tag className="h-3.5 w-3.5" style={{ color: form.color }} />
            </div>
            <div>
              <h2 className="font-bold text-white text-sm">{mode === "create" ? "Nova Tag" : "Editar Tag"}</h2>
              <p className="text-[11px] text-zinc-500">Configure nome e cor da tag</p>
            </div>
          </div>
          <button onClick={onClose} className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-white/5">
            <X className="h-4 w-4 text-zinc-400" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome da tag</label>
            <input
              autoFocus
              className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/50 transition-colors"
              placeholder="Ex: Urgente, VIP, Suporte, Lead..."
              value={form.name}
              onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }}
              onKeyDown={e => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Cor da tag</label>
            <div className="flex gap-2 flex-wrap">
              {TAG_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn(
                    "h-7 w-7 rounded-full transition-all relative hover:scale-110",
                    form.color === c && "ring-2 ring-white ring-offset-2 ring-offset-[#1a1c1e]"
                  )}
                  style={{ backgroundColor: c }}
                  title={c}
                >
                  {form.color === c && <Check className="h-3.5 w-3.5 text-white absolute inset-0 m-auto drop-shadow" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 py-1 px-3 bg-white/3 border border-white/5 rounded-xl">
            <span className="text-[11px] text-zinc-500">Preview:</span>
            <span
              className="text-xs px-3 py-1 rounded-full font-medium"
              style={{ backgroundColor: form.color + "20", color: form.color, border: `1px solid ${form.color}40` }}
            >
              {form.name || "Nome da tag"}
            </span>
          </div>

          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.name.trim()}
              className="flex-1 py-2.5 text-black text-sm font-semibold rounded-xl disabled:opacity-40 transition-all hover:brightness-110"
              style={{ backgroundColor: form.color }}
            >
              {saving ? "Salvando..." : mode === "create" ? "Criar Tag" : "Salvar alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DeleteConfirmProps {
  tag: TagRow;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
}

function DeleteConfirm({ tag, onClose, onConfirm, loading }: DeleteConfirmProps) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[380px] shadow-2xl p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0">
            <Trash2 className="h-5 w-5 text-red-400" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Excluir tag</h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">Esta ação não pode ser desfeita</p>
          </div>
        </div>
        <p className="text-sm text-zinc-400 mb-2">
          Tem certeza que deseja excluir a tag{" "}
          <span className="font-semibold px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: tag.color + "20", color: tag.color }}>
            {tag.name}
          </span>?
        </p>
        {tag.totalCount > 0 && (
          <div className="flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-3 py-2 mb-4">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
            Essa tag está sendo usada em {tag.totalCount} registro{tag.totalCount !== 1 ? "s" : ""}.
            Ela será removida de todos eles.
          </div>
        )}
        <div className="flex gap-3 mt-4">
          <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? "Excluindo..." : "Excluir tag"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TagsPage() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; tag?: TagRow } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TagRow | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const { data: tagsData, isLoading } = useQuery({
    queryKey: ["/api/tags"],
    queryFn: () => listTags(),
  });
  const allTags: TagRow[] = useMemo(() => {
    if (!tagsData) return [];
    return Array.isArray(tagsData) ? (tagsData as any[]) : [];
  }, [tagsData]);

  const filtered = useMemo(() => {
    if (!search.trim()) return allTags;
    return allTags.filter((t: TagRow) => t.name.toLowerCase().includes(search.toLowerCase()));
  }, [allTags, search]);

  const deleteTag = useDeleteTag();
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await deleteTag.mutateAsync({ id: deleteTarget.id } as any);
      queryClient.invalidateQueries();
      setDeleteTarget(null);
    } finally {
      setDeletingId(null);
    }
  };

  const totalTickets = allTags.reduce((s, t) => s + (t.ticketCount || 0), 0);
  const totalDeals = allTags.reduce((s, t) => s + (t.dealCount || 0), 0);

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center">
            <Tag className="h-4.5 w-4.5 text-[#22c55e]" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base">Tags</h1>
            <p className="text-[11px] text-zinc-500">
              {allTags.length} tag{allTags.length !== 1 ? "s" : ""} · aplicadas em {totalTickets} ticket{totalTickets !== 1 ? "s" : ""} e {totalDeals} deal{totalDeals !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <button
          onClick={() => setModal({ mode: "create" })}
          className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20"
        >
          <Plus className="h-4 w-4" /> Nova Tag
        </button>
      </div>

      {/* Stats bar */}
      {allTags.length > 0 && (
        <div className="flex gap-4 px-6 py-3 border-b border-white/5 bg-white/2">
          <div className="flex items-center gap-2">
            <Hash className="h-3.5 w-3.5 text-zinc-600" />
            <span className="text-xs text-zinc-400"><span className="text-white font-semibold">{allTags.length}</span> tags criadas</span>
          </div>
          <div className="w-px bg-white/5" />
          <div className="flex items-center gap-2">
            <MessageSquare className="h-3.5 w-3.5 text-blue-400" />
            <span className="text-xs text-zinc-400"><span className="text-white font-semibold">{totalTickets}</span> tickets</span>
          </div>
          <div className="w-px bg-white/5" />
          <div className="flex items-center gap-2">
            <Briefcase className="h-3.5 w-3.5 text-purple-400" />
            <span className="text-xs text-zinc-400"><span className="text-white font-semibold">{totalDeals}</span> deals CRM</span>
          </div>
        </div>
      )}

      {/* Search */}
      {allTags.length > 0 && (
        <div className="px-6 py-3 border-b border-white/5">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-600" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar tag..."
              className="w-full bg-white/3 border border-white/8 rounded-xl pl-9 pr-4 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-3.5 w-3.5 text-zinc-600 hover:text-zinc-400" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="bg-[#1a1c1e] rounded-xl h-[68px] border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : allTags.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Tag className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-zinc-300">Nenhuma tag criada</p>
              <p className="text-xs text-zinc-600 mt-1">Use tags para classificar contatos, tickets e deals do CRM</p>
            </div>
            <button
              onClick={() => setModal({ mode: "create" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"
            >
              <Plus className="h-4 w-4" /> Criar primeira tag
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 gap-3">
            <Search className="h-8 w-8 text-zinc-700" />
            <p className="text-sm text-zinc-500">Nenhuma tag encontrada para "<span className="text-zinc-300">{search}</span>"</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 max-w-2xl">
            {filtered.map((tag: TagRow) => (
              <div
                key={tag.id}
                className="bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-3.5 hover:border-white/10 transition-all group flex items-center gap-4"
              >
                {/* Icon */}
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: tag.color + "20", border: `1.5px solid ${tag.color}40` }}
                >
                  <Tag className="h-4 w-4" style={{ color: tag.color }} />
                </div>

                {/* Name + color */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span
                      className="text-sm px-3 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: tag.color + "18", color: tag.color, border: `1px solid ${tag.color}35` }}
                    >
                      {tag.name}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-700">{tag.color}</span>
                  </div>
                  {/* Usage stats */}
                  <div className="flex items-center gap-3">
                    {(tag.ticketCount || 0) > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-zinc-600">
                        <MessageSquare className="h-2.5 w-2.5" />
                        {tag.ticketCount} ticket{tag.ticketCount !== 1 ? "s" : ""}
                      </span>
                    )}
                    {(tag.dealCount || 0) > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-zinc-600">
                        <Briefcase className="h-2.5 w-2.5" />
                        {tag.dealCount} deal{tag.dealCount !== 1 ? "s" : ""}
                      </span>
                    )}
                    {(tag.ticketCount || 0) === 0 && (tag.dealCount || 0) === 0 && (
                      <span className="text-[10px] text-zinc-700">Não aplicada</span>
                    )}
                  </div>
                </div>

                {/* Total badge */}
                {(tag.totalCount || 0) > 0 && (
                  <div className="flex-shrink-0 hidden group-hover:hidden sm:flex">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-zinc-500">
                      {tag.totalCount} uso{tag.totalCount !== 1 ? "s" : ""}
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={() => setModal({ mode: "edit", tag })}
                    className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors"
                    title="Editar"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(tag)}
                    disabled={deletingId === tag.id}
                    className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-colors disabled:opacity-50"
                    title="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info footer */}
      <div className="px-6 pb-4">
        <div className="flex items-start gap-2 bg-[#22c55e]/5 border border-[#22c55e]/10 rounded-xl px-4 py-3 max-w-2xl">
          <Tag className="h-3.5 w-3.5 text-[#22c55e] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            As tags classificam <span className="text-zinc-300">tickets de atendimento</span>, <span className="text-zinc-300">contatos</span> e <span className="text-zinc-300">deals do CRM</span>.
            Use-as para segmentar clientes, priorizar atendimentos e filtrar registros por categoria.
          </p>
        </div>
      </div>

      {modal && (
        <TagModal
          mode={modal.mode}
          tag={modal.tag}
          onClose={() => setModal(null)}
          onSaved={() => queryClient.invalidateQueries()}
        />
      )}

      {deleteTarget && (
        <DeleteConfirm
          tag={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          loading={deletingId === deleteTarget.id}
        />
      )}
    </div>
  );
}
