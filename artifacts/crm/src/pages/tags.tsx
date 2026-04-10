import { useState } from "react";
import { useListTags, useCreateTag, useDeleteTag } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Tag, Plus, Pencil, Trash2, X, Check, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";

const TAG_COLORS = [
  "#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
  "#ec4899", "#14b8a6", "#f97316", "#6366f1", "#84cc16",
  "#06b6d4", "#a855f7", "#f43f5e", "#64748b", "#0ea5e9",
];

interface TagModalProps {
  mode: "create" | "edit";
  tag?: { id: number; name: string; color: string };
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
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[400px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div>
            <h2 className="font-bold text-white text-base">{mode === "create" ? "Nova Tag" : "Editar Tag"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Configure o nome e a cor da tag</p>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome da tag</label>
            <div className="flex items-center gap-3">
              <div
                className="h-9 w-9 rounded-xl flex-shrink-0 flex items-center justify-center"
                style={{ backgroundColor: form.color + "25", border: `1.5px solid ${form.color}50` }}
              >
                <Tag className="h-4 w-4" style={{ color: form.color }} />
              </div>
              <input
                autoFocus
                className="flex-1 bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
                placeholder="Ex: Urgente, VIP, Follow-up..."
                value={form.name}
                onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }}
                onKeyDown={e => e.key === "Enter" && handleSave()}
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Cor da tag</label>
            <div className="flex gap-2 flex-wrap">
              {TAG_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn("h-8 w-8 rounded-full transition-all relative", form.color === c && "ring-2 ring-white ring-offset-2 ring-offset-[#1a1c1e]")}
                  style={{ backgroundColor: c }}
                >
                  {form.color === c && <Check className="h-4 w-4 text-white absolute inset-0 m-auto" />}
                </button>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="flex items-center gap-2 py-2">
            <span className="text-xs text-zinc-500">Preview:</span>
            <span
              className="text-xs px-2.5 py-1 rounded-full font-medium"
              style={{ backgroundColor: form.color + "20", color: form.color, border: `1px solid ${form.color}40` }}
            >
              {form.name || "Nome da tag"}
            </span>
          </div>

          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 text-black text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors"
              style={{ backgroundColor: form.color }}
            >
              {saving ? "Salvando..." : mode === "create" ? "Criar Tag" : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TagsPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const isAdmin = user?.profile === "admin";
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; tag?: any } | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const { data: tagsData, isLoading } = useListTags() as any;
  const allTags: any[] = tagsData?.tags || tagsData?.data || (Array.isArray(tagsData) ? tagsData : []);

  const deleteTag = useDeleteTag();
  const handleDelete = async (tag: any) => {
    if (!confirm(`Excluir a tag "${tag.name}"? Ela será removida de todos os contatos.`)) return;
    setDeletingId(tag.id);
    try {
      await deleteTag.mutateAsync({ id: tag.id } as any);
      queryClient.invalidateQueries();
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAdmin && user) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 bg-[#0d0f10]">
        <div className="h-16 w-16 rounded-2xl bg-red-500/5 border border-red-500/10 flex items-center justify-center">
          <ShieldAlert className="h-8 w-8 text-red-500/50" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-zinc-400">Acesso restrito</p>
          <p className="text-xs text-zinc-600 mt-1">Apenas administradores podem gerenciar tags</p>
        </div>
        <button onClick={() => navigate("/")} className="text-xs px-4 py-2 bg-[#1a1c1e] border border-white/5 rounded-lg text-zinc-400 hover:text-white transition-colors">
          Voltar ao início
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Tag className="h-5 w-5 text-[#22c55e]" />
          <div>
            <h1 className="font-bold text-white text-lg">Tags</h1>
            <p className="text-xs text-zinc-500">
              {allTags.length} tag{allTags.length !== 1 ? "s" : ""} configurada{allTags.length !== 1 ? "s" : ""}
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

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="bg-[#1a1c1e] rounded-xl h-16 border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : allTags.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Tag className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-zinc-400">Nenhuma tag criada</p>
              <p className="text-xs text-zinc-600 mt-1">Use tags para classificar contatos, tickets e conversas</p>
            </div>
            <button
              onClick={() => setModal({ mode: "create" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"
            >
              <Plus className="h-4 w-4" /> Criar Primeira Tag
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 max-w-2xl">
            {allTags.map((tag: any) => (
              <div
                key={tag.id}
                className="bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-3.5 hover:border-white/10 transition-colors group flex items-center gap-4"
              >
                {/* Color dot + tag chip preview */}
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: tag.color + "20", border: `1.5px solid ${tag.color}40` }}
                >
                  <Tag className="h-4 w-4" style={{ color: tag.color }} />
                </div>

                <div className="flex-1 min-w-0 flex items-center gap-3">
                  <span
                    className="text-sm px-3 py-1 rounded-full font-medium"
                    style={{ backgroundColor: tag.color + "18", color: tag.color, border: `1px solid ${tag.color}35` }}
                  >
                    {tag.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
                    <span className="text-xs text-zinc-600 font-mono">{tag.color}</span>
                  </div>
                </div>

                {/* Actions — appear on hover */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={() => setModal({ mode: "edit", tag })}
                    className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors"
                    title="Editar"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(tag)}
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
          <Tag className="h-4 w-4 text-[#22c55e] flex-shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-400">
            As tags são usadas para classificar contatos e tickets. Elas aparecem nos modais de contato, permitindo filtrar e organizar o atendimento.
            Apenas administradores podem criar, editar ou excluir tags.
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
    </div>
  );
}
