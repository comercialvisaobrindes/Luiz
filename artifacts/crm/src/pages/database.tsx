import { useState, useRef } from "react";
import {
  MessageSquare, Image, Video, FileText, Clipboard,
  Search, Plus, X, Copy, Check, Pencil, Trash2,
  Download, Upload, FileIcon, AlertCircle, Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const TOKEN = () => localStorage.getItem("crm_token") || "";
const authFetch = (url: string, opts?: RequestInit) =>
  fetch(`/api${url}`, { ...opts, headers: { Authorization: `Bearer ${TOKEN()}`, ...(opts?.headers || {}) } });

type MediaTab = "mensagem" | "foto" | "video" | "documento" | "gabarito";

const TABS: { id: MediaTab; label: string; icon: React.ElementType; accept?: string }[] = [
  { id: "mensagem",   label: "Mensagens",   icon: MessageSquare },
  { id: "foto",       label: "Fotos",       icon: Image,    accept: "image/*" },
  { id: "video",      label: "Vídeos",      icon: Video,    accept: "video/*" },
  { id: "documento",  label: "Documentos",  icon: FileText, accept: ".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" },
  { id: "gabarito",   label: "Gabaritos",   icon: Clipboard, accept: ".cdr,.pdf,.ai,.eps,.svg,.png,.jpg" },
];

const VARIABLES = ["{{nome}}", "{{empresa}}", "{{telefone}}", "{{email}}", "{{protocolo}}"];

function formatSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function ItemIcon({ type, mimeType, size = 10 }: { type: string; mimeType?: string | null; size?: number }) {
  const cls = `h-${size} w-${size}`;
  if (type === "mensagem") return <MessageSquare className={cn(cls, "text-blue-400")} />;
  if (type === "foto" || mimeType?.startsWith("image/")) return <Image className={cn(cls, "text-pink-400")} />;
  if (type === "video" || mimeType?.startsWith("video/")) return <Video className={cn(cls, "text-purple-400")} />;
  if (type === "gabarito") return <Clipboard className={cn(cls, "text-orange-400")} />;
  return <FileText className={cn(cls, "text-sky-400")} />;
}

// ─── Create / Edit Modal ─────────────────────────────────────────────────────
function ItemFormModal({
  tab,
  item,
  onClose,
  onSaved,
}: {
  tab: MediaTab;
  item?: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(item?.title || "");
  const [shortcut, setShortcut] = useState(item?.shortcut || "");
  const [content, setContent] = useState(item?.content || "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const isEdit = !!item;
  const tabInfo = TABS.find(t => t.id === tab)!;

  const insertVariable = (v: string) => setContent(c => c + v);

  const handleSave = async () => {
    if (!title.trim()) { setError("Título é obrigatório"); return; }
    if (tab === "mensagem" && !content.trim()) { setError("Conteúdo é obrigatório"); return; }
    if (!isEdit && tab !== "mensagem" && !file) { setError("Selecione um arquivo"); return; }

    setSaving(true);
    setError("");
    try {
      if (isEdit) {
        const body: any = { title };
        if (tab === "mensagem") { body.content = content; body.shortcut = shortcut.replace(/^\//, "").trim() || null; }
        const res = await authFetch(`/database-items/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) { const d = await res.json(); setError(d.error || "Erro ao salvar"); return; }
      } else {
        if (tab === "mensagem") {
          const res = await authFetch("/database-items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: tab, title, content, shortcut: shortcut.replace(/^\//, "").trim() || null }),
          });
          if (!res.ok) { const d = await res.json(); setError(d.error || "Erro ao salvar"); return; }
        } else {
          const fd = new FormData();
          fd.append("type", tab);
          fd.append("title", title);
          fd.append("file", file!);
          const res = await authFetch("/database-items", { method: "POST", body: fd });
          if (!res.ok) { const d = await res.json(); setError(d.error || "Erro ao salvar"); return; }
        }
      }
      qc.invalidateQueries({ queryKey: ["database-items", tab] });
      onSaved();
      onClose();
    } catch { setError("Erro de conexão"); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[500px] shadow-2xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-[#22c55e]/10 flex items-center justify-center">
              <tabInfo.icon className="h-4 w-4 text-[#22c55e]" />
            </div>
            <div>
              <h2 className="font-bold text-white text-sm">{isEdit ? "Editar" : "Nova"} {tabInfo.label.slice(0, -1)}</h2>
              <p className="text-[11px] text-zinc-500">{isEdit ? "Atualizar informações" : `Adicionar à base de dados`}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" /> {error}
            </div>
          )}

          {/* Título */}
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Título <span className="text-zinc-600">(identificação interna)</span></label>
            <input
              autoFocus
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
              placeholder={`Ex: Boas-vindas ao cliente`}
              value={title}
              onChange={e => { setError(""); setTitle(e.target.value); }}
            />
          </div>

          {/* Atalho (apenas para mensagens) */}
          {tab === "mensagem" && (
            <div>
              <label className="text-xs text-zinc-400 font-medium block mb-1.5">
                Atalho <span className="text-zinc-600">(opcional — use /atalho no chat)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-mono">/</span>
                <input
                  className="w-full bg-[#111214] border border-white/5 rounded-xl pl-7 pr-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors font-mono"
                  placeholder="ex: boas-vindas"
                  value={shortcut}
                  onChange={e => setShortcut(e.target.value.replace(/^\//, "").replace(/\s/g, "-").toLowerCase())}
                />
              </div>
              <p className="text-[11px] text-zinc-600 mt-1">Somente letras, números e hífens. Sem espaços.</p>
            </div>
          )}

          {/* Mensagem: textarea + variáveis */}
          {tab === "mensagem" && (
            <div>
              <label className="text-xs text-zinc-400 font-medium block mb-1.5">Conteúdo da mensagem</label>
              <textarea
                rows={6}
                className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none leading-relaxed"
                placeholder="Digite a mensagem... Use variáveis para personalizar."
                value={content}
                onChange={e => { setError(""); setContent(e.target.value); }}
              />
              {/* Variáveis */}
              <div className="mt-2">
                <p className="text-[11px] text-zinc-600 mb-1.5">Inserir variável:</p>
                <div className="flex flex-wrap gap-1.5">
                  {VARIABLES.map(v => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => insertVariable(v)}
                      className="text-[11px] font-mono bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20 px-2 py-0.5 rounded-md hover:bg-[#22c55e]/20 transition-colors"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Arquivo */}
          {tab !== "mensagem" && (
            <div>
              <label className="text-xs text-zinc-400 font-medium block mb-1.5">
                Arquivo {isEdit && <span className="text-zinc-600">(deixe em branco para manter o atual)</span>}
              </label>
              {!isEdit || file ? (
                <div
                  onClick={() => fileRef.current?.click()}
                  className={cn(
                    "border-2 border-dashed rounded-xl px-4 py-6 flex flex-col items-center gap-2 cursor-pointer transition-colors",
                    file ? "border-[#22c55e]/40 bg-[#22c55e]/5" : "border-white/10 hover:border-white/20"
                  )}
                >
                  {file ? (
                    <>
                      <ItemIcon type={tab} mimeType={file.type} size={8} />
                      <p className="text-sm text-white font-medium">{file.name}</p>
                      <p className="text-xs text-zinc-500">{formatSize(file.size)}</p>
                      <button type="button" onClick={e => { e.stopPropagation(); setFile(null); }} className="text-xs text-zinc-500 hover:text-red-400 transition-colors mt-1">
                        Remover
                      </button>
                    </>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-zinc-600" />
                      <p className="text-sm text-zinc-400">Clique para selecionar arquivo</p>
                      <p className="text-xs text-zinc-600">{tabInfo.accept}</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3 bg-[#111214] border border-white/5 rounded-xl px-4 py-3">
                  <ItemIcon type={tab} mimeType={item?.mimeType} size={6} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-zinc-200 truncate">{item?.filename}</p>
                    <p className="text-xs text-zinc-500">{formatSize(item?.size)}</p>
                  </div>
                  <button type="button" onClick={() => fileRef.current?.click()} className="text-xs text-zinc-400 hover:text-white border border-white/10 rounded-lg px-2.5 py-1.5 transition-colors">
                    Trocar
                  </button>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept={tabInfo.accept}
                onChange={e => { const f = e.target.files?.[0]; if (f) setFile(f); e.target.value = ""; }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-white/5 flex-shrink-0">
          <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors"
          >
            {saving ? "Salvando..." : isEdit ? "Salvar Alterações" : "Adicionar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────
function ItemDetailModal({
  item,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}: {
  item: any;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyContent = () => {
    navigator.clipboard.writeText(item.content || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isImage = item.type === "foto" || item.mimeType?.startsWith("image/");

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[520px] shadow-2xl max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <ItemIcon type={item.type} mimeType={item.mimeType} size={5} />
            <div>
              <h2 className="font-bold text-white text-sm leading-tight">{item.title}</h2>
              <p className="text-[11px] text-zinc-500 capitalize">{item.type} · {new Date(item.createdAt).toLocaleDateString("pt-BR")}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Mensagem */}
          {item.type === "mensagem" && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Conteúdo</label>
                <button
                  onClick={copyContent}
                  className={cn(
                    "flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-colors",
                    copied
                      ? "bg-[#22c55e]/10 text-[#22c55e] border-[#22c55e]/30"
                      : "bg-white/5 text-zinc-400 border-white/10 hover:text-white hover:border-white/20"
                  )}
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copiado!" : "Copiar"}
                </button>
              </div>
              <div className="bg-[#111214] border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed">
                {item.content}
              </div>
              {/* Highlight variables */}
              {VARIABLES.some(v => item.content?.includes(v)) && (
                <p className="text-xs text-zinc-600 mt-2 flex items-center gap-1.5">
                  <AlertCircle className="h-3 w-3" />
                  Esta mensagem contém variáveis que serão substituídas ao enviar.
                </p>
              )}
            </div>
          )}

          {/* Image preview */}
          {isImage && item.url && (
            <div>
              <label className="text-xs text-zinc-500 font-medium uppercase tracking-wider block mb-2">Prévia</label>
              <img
                src={item.url}
                alt={item.title}
                className="w-full rounded-xl border border-white/5 max-h-72 object-contain bg-black/20"
              />
            </div>
          )}

          {/* File info */}
          {item.type !== "mensagem" && (
            <div className="flex items-center gap-4 bg-[#111214] border border-white/5 rounded-xl px-4 py-3">
              <ItemIcon type={item.type} mimeType={item.mimeType} size={8} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-200 truncate font-medium">{item.filename}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{item.mimeType || "—"} · {formatSize(item.size)}</p>
              </div>
              {item.url && (
                <a
                  href={item.url}
                  download={item.filename}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:text-white hover:border-white/20 transition-colors"
                  onClick={e => e.stopPropagation()}
                >
                  <Download className="h-3 w-3" /> Download
                </a>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        {isAdmin && (
          <div className="flex gap-3 px-6 py-4 border-t border-white/5 flex-shrink-0">
            <button
              onClick={onDelete}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm text-red-400 border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" /> Excluir
            </button>
            <button
              onClick={onEdit}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" /> Editar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DatabasePage() {
  const { user } = useAuth();
  const isAdmin = user?.profile === "admin";
  const qc = useQueryClient();

  const [tab, setTab] = useState<MediaTab>("mensagem");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["database-items", tab],
    queryFn: () => authFetch(`/database-items?type=${tab}`).then(r => r.json()),
  });

  const items: any[] = Array.isArray(data) ? data : [];
  const filtered = search.trim()
    ? items.filter(i => i.title.toLowerCase().includes(search.toLowerCase()) || i.content?.toLowerCase().includes(search.toLowerCase()))
    : items;

  const handleDelete = async (id: number) => {
    if (!confirm("Excluir este item permanentemente?")) return;
    setDeleting(id);
    try {
      await authFetch(`/database-items/${id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: ["database-items", tab] });
      setDetailItem(null);
    } finally { setDeleting(null); }
  };

  const tabInfo = TABS.find(t => t.id === tab)!;

  return (
    <div className="flex h-full bg-[#0d0f10]">
      {/* Left tabs */}
      <div className="w-[180px] flex-shrink-0 border-r border-white/5 flex flex-col pt-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setSearch(""); }}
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
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <tabInfo.icon className="h-4 w-4 text-[#22c55e]" />
            <div>
              <h1 className="font-bold text-white text-sm">{tabInfo.label}</h1>
              <p className="text-[11px] text-zinc-500">{filtered.length} item{filtered.length !== 1 ? "s" : ""}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
              <input
                className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 w-48 transition-colors"
                placeholder="Buscar..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            {isAdmin && (
              <button
                onClick={() => { setEditItem(null); setShowForm(true); }}
                className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20"
              >
                <Plus className="h-3.5 w-3.5" /> Nova {tabInfo.label.slice(0, -1)}
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-2 max-w-3xl">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-[#1a1c1e] rounded-xl animate-pulse border border-white/5" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
                <tabInfo.icon className="h-8 w-8 text-zinc-700" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-zinc-400">{search ? "Nenhum resultado para a busca" : `Nenhum item em ${tabInfo.label}`}</p>
                {!search && isAdmin && (
                  <p className="text-xs text-zinc-600 mt-1">Clique em "Nova {tabInfo.label.slice(0, -1)}" para adicionar</p>
                )}
              </div>
              {!search && isAdmin && (
                <button
                  onClick={() => { setEditItem(null); setShowForm(true); }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </button>
              )}
            </div>
          ) : (
            <div className="max-w-3xl space-y-2">
              {tab === "mensagem" ? (
                // Messages: card layout with text preview
                filtered.map((item: any) => (
                  <button
                    key={item.id}
                    onClick={() => setDetailItem(item)}
                    className="w-full text-left bg-[#1a1c1e] rounded-xl border border-white/5 px-4 py-3.5 hover:border-[#22c55e]/30 hover:bg-[#1e2225] transition-all group"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <MessageSquare className="h-4 w-4 text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                          {item.shortcut && (
                            <span className="text-[10px] bg-zinc-800 text-zinc-300 font-mono px-1.5 py-0.5 rounded-md flex-shrink-0">/{item.shortcut}</span>
                          )}
                          {VARIABLES.some((v: string) => item.content?.includes(v)) && (
                            <span className="text-[10px] bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20 px-1.5 py-0.5 rounded-md flex-shrink-0">vars</span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">{item.content}</p>
                      </div>
                      <Eye className="h-4 w-4 text-zinc-600 group-hover:text-zinc-400 transition-colors flex-shrink-0 mt-0.5" />
                    </div>
                  </button>
                ))
              ) : (
                // Files: grid layout
                <div className="grid grid-cols-2 gap-3">
                  {filtered.map((item: any) => {
                    const isImg = item.type === "foto" || item.mimeType?.startsWith("image/");
                    return (
                      <button
                        key={item.id}
                        onClick={() => setDetailItem(item)}
                        className="text-left bg-[#1a1c1e] rounded-xl border border-white/5 hover:border-[#22c55e]/30 hover:bg-[#1e2225] transition-all group overflow-hidden"
                      >
                        {/* Thumbnail area */}
                        <div className="h-36 bg-black/20 flex items-center justify-center relative overflow-hidden">
                          {isImg && item.url ? (
                            <img src={item.url} alt={item.title} className="w-full h-full object-cover" />
                          ) : (
                            <ItemIcon type={item.type} mimeType={item.mimeType} size={12} />
                          )}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <Eye className="h-6 w-6 text-white" />
                          </div>
                        </div>
                        {/* Info */}
                        <div className="px-3 py-2.5">
                          <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                          <p className="text-[11px] text-zinc-600 truncate mt-0.5">{item.filename || item.mimeType}</p>
                          <p className="text-[10px] text-zinc-700 mt-0.5">{formatSize(item.size)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showForm && (
        <ItemFormModal
          tab={tab}
          item={editItem}
          onClose={() => { setShowForm(false); setEditItem(null); }}
          onSaved={() => { setShowForm(false); setEditItem(null); }}
        />
      )}

      {detailItem && (
        <ItemDetailModal
          item={detailItem}
          isAdmin={isAdmin}
          onClose={() => setDetailItem(null)}
          onEdit={() => {
            setEditItem(detailItem);
            setDetailItem(null);
            setShowForm(true);
          }}
          onDelete={() => handleDelete(detailItem.id)}
        />
      )}
    </div>
  );
}
