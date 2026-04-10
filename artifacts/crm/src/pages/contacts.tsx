import { useState } from "react";
import { useListContacts, useCreateContact, useUpdateContact, useDeleteContact, useListTags, getListContactsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Search, Upload, Download, Plus, Phone, MessageSquare, Mail, Tag, Trash2, X, Pencil, ChevronDown, CheckSquare, Square, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

const ORIGINS = ["WhatsApp", "Facebook", "Instagram", "E-mail", "Indicação", "Site", "Outro"];

function AddContactModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const createContact = useCreateContact();
  const [form, setForm] = useState({ name: "", number: "", email: "", origin: "WhatsApp" });
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<"name" | "number" | "">("");

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); setErrorField("name"); return; }
    if (!form.number.trim()) { setError("Telefone é obrigatório"); setErrorField("number"); return; }
    try {
      await createContact.mutateAsync({
        name: form.name.trim(),
        number: form.number.replace(/\D/g, ""),
        email: form.email.trim() || undefined,
        extraInfo: JSON.stringify({ origin: form.origin }),
        isGroup: false,
      } as any);
      onSaved();
      onClose();
    } catch (err: any) {
      const body = err?.data || err?.response?.data || {};
      const msg = body?.error || err?.message || "Erro ao salvar contato";
      const field = body?.field || "";
      setError(msg);
      setErrorField(field as any);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[420px] shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Adicionar Contato</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-3">
          {error && <div className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">{error}</div>}
          <input
            autoFocus
            className={cn("w-full bg-[#111214] border rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none transition-colors",
              errorField === "name" ? "border-red-500 focus:border-red-500" : "border-[#22c55e]/50 focus:border-[#22c55e]"
            )}
            placeholder="Nome completo"
            value={form.name}
            onChange={e => { setError(""); setErrorField(""); setForm({ ...form, name: e.target.value }); }}
          />
          <input
            className={cn("w-full bg-[#111214] border rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none transition-colors",
              errorField === "number" ? "border-red-500 focus:border-red-500" : "border-white/5 focus:border-[#22c55e]/40"
            )}
            placeholder="Telefone (ex: 5511999999999)"
            value={form.number}
            onChange={e => { setError(""); setErrorField(""); setForm({ ...form, number: e.target.value }); }}
          />
          <input
            className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
          />
          <div>
            <label className="text-xs text-zinc-500 block mb-1.5">Origem do contato</label>
            <div className="relative">
              <select
                className="w-full appearance-none bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 transition-colors"
                value={form.origin}
                onChange={e => setForm({ ...form, origin: e.target.value })}
              >
                {ORIGINS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={createContact.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {createContact.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContactInfoModal({ contact, onClose, onSaved, onDeleted }: { contact: any; onClose: () => void; onSaved: () => void; onDeleted: () => void }) {
  const updateContact = useUpdateContact();
  const deleteContact = useDeleteContact();
  const { data: tagsData } = useListTags() as any;
  const allTags = tagsData?.tags || tagsData?.data || (Array.isArray(tagsData) ? tagsData : []);

  const extraInfo = (() => { try { return JSON.parse(contact.extraInfo || "{}"); } catch { return {}; } })();
  const [form, setForm] = useState({
    name: contact.name || "",
    number: contact.number || "",
    email: contact.email || "",
    origin: extraInfo.origin || "WhatsApp",
    tagIds: contact.tagIds || [],
  });
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<"name" | "number" | "">("");

  const handleSave = async () => {
    try {
      await updateContact.mutateAsync({
        id: contact.id,
        data: {
          name: form.name,
          number: form.number.replace(/\D/g, ""),
          email: form.email || undefined,
          extraInfo: JSON.stringify({ origin: form.origin }),
          tagIds: form.tagIds,
        } as any,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      const body = err?.data || err?.response?.data || {};
      const msg = body?.error || err?.message || "Erro ao salvar contato";
      const field = body?.field || "";
      setError(msg);
      setErrorField(field as any);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Excluir o contato "${contact.name}"?`)) return;
    await deleteContact.mutateAsync({ id: contact.id } as any);
    onDeleted();
    onClose();
  };

  const toggleTag = (tagId: number) => {
    setForm(f => ({
      ...f,
      tagIds: f.tagIds.includes(tagId) ? f.tagIds.filter((id: number) => id !== tagId) : [...f.tagIds, tagId],
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[460px] max-h-[85vh] overflow-auto shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Informações do Contato</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-3">
          {error && <div className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg border border-red-500/20">{error}</div>}
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Nome</label>
            <input className={cn("w-full bg-[#111214] border rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors", errorField === "name" ? "border-red-500 focus:border-red-500" : "border-[#22c55e]/50 focus:border-[#22c55e]")} value={form.name} onChange={e => { setError(""); setErrorField(""); setForm({ ...form, name: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Telefone</label>
            <input className={cn("w-full bg-[#111214] border rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors", errorField === "number" ? "border-red-500 focus:border-red-500" : "border-white/5 focus:border-[#22c55e]/40")} value={form.number} onChange={e => { setError(""); setErrorField(""); setForm({ ...form, number: e.target.value }); }} />
          </div>
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Email</label>
            <input type="email" className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 transition-colors" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Origem</label>
            <div className="relative">
              <select className="w-full appearance-none bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 transition-colors" value={form.origin} onChange={e => setForm({ ...form, origin: e.target.value })}>
                {ORIGINS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="text-xs text-zinc-500 block mb-2">Tags</label>
            {allTags.length === 0 ? (
              <p className="text-xs text-zinc-600">Nenhuma tag. Crie em Configurações → Tags.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag: any) => (
                  <button
                    key={tag.id}
                    onClick={() => toggleTag(tag.id)}
                    className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors", form.tagIds.includes(tag.id) ? "border-transparent text-white" : "border-white/10 text-zinc-400 hover:text-white")}
                    style={form.tagIds.includes(tag.id) ? { background: tag.color + "30", borderColor: tag.color + "80", color: tag.color } : {}}
                  >
                    <div className="h-2 w-2 rounded-full" style={{ background: tag.color }} />
                    {tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/5 pt-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs text-zinc-500">📅</span>
              <span className="text-xs text-zinc-400 font-medium">Criado em</span>
              <span className="text-xs text-zinc-600">{contact.createdAt ? new Date(contact.createdAt).toLocaleString("pt-BR") : "—"}</span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleDelete} disabled={deleteContact.isPending} className="px-4 py-2.5 bg-red-500/10 text-red-400 text-sm font-medium rounded-lg hover:bg-red-500/20 disabled:opacity-50 transition-colors">
              Excluir
            </button>
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={updateContact.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {updateContact.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BulkDeleteConfirmModal({
  count,
  onConfirm,
  onClose,
  loading,
}: {
  count: number;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[400px] shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-red-500/15 flex items-center justify-center">
              <Trash2 className="h-4 w-4 text-red-400" />
            </div>
            <h2 className="font-bold text-white text-base">Excluir em massa</h2>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">
          <p className="text-sm text-zinc-300 mb-1">
            Você está prestes a excluir <span className="font-semibold text-white">{count} contato{count !== 1 ? "s" : ""}</span>.
          </p>
          <p className="text-xs text-zinc-500 mb-5">
            Todos os tickets e conversas relacionados também serão removidos. Esta ação é <span className="text-red-400 font-medium">irreversível</span>.
          </p>
          <div className="flex gap-3">
            <button onClick={onClose} disabled={loading} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 disabled:opacity-50 transition-colors">
              Cancelar
            </button>
            <button onClick={onConfirm} disabled={loading} className="flex-1 py-2.5 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors">
              {loading ? "Excluindo..." : `Excluir ${count}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Contacts() {
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.profile === "admin";

  const { data } = useListContacts({ searchParam: search, pageNumber: "1", pageSize: "100" } as any);
  const rawData = data as any;
  const contactList: any[] = rawData?.contacts || rawData?.data || (Array.isArray(rawData) ? rawData : []);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
    setSelectedIds(new Set());
  };

  const allSelected = contactList.length > 0 && contactList.every(c => selectedIds.has(c.id));
  const someSelected = selectedIds.size > 0;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(contactList.map(c => c.id)));
    }
  };

  const toggleSelect = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    try {
      const token = localStorage.getItem("crm_token");
      const apiBase = import.meta.env.VITE_API_URL || "/api";
      const res = await fetch(`${apiBase}/contacts/bulk`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Erro ao excluir contatos");
        return;
      }
      setShowBulkDeleteConfirm(false);
      refresh();
    } finally {
      setBulkDeleting(false);
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <h1 className="font-bold text-white text-lg">
          Contatos <span className="text-zinc-500 font-normal text-base">({contactList.length})</span>
        </h1>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white transition-colors">
            <Upload className="h-3.5 w-3.5" /> Importar
          </button>
          <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white transition-colors">
            <Download className="h-3.5 w-3.5" /> Exportar
          </button>
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Adicionar
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-white/5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 w-64 transition-colors"
            placeholder="Pesquisar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] border border-white/5 text-zinc-400 hover:text-white transition-colors">
          <Tag className="h-3.5 w-3.5" /> Filtro por Tags <ChevronDown className="h-3.5 w-3.5 ml-1 text-zinc-600" />
        </button>
      </div>

      {/* Bulk Action Bar — admin only, shows when items are selected */}
      {isAdmin && someSelected && (
        <div className="flex items-center gap-3 px-6 py-2.5 bg-[#22c55e]/8 border-b border-[#22c55e]/20">
          <div className="flex items-center gap-2 flex-1">
            <CheckSquare className="h-4 w-4 text-[#22c55e]" />
            <span className="text-sm font-medium text-white">
              {selectedIds.size} contato{selectedIds.size !== 1 ? "s" : ""} selecionado{selectedIds.size !== 1 ? "s" : ""}
            </span>
            <button
              onClick={toggleSelectAll}
              className="text-xs text-zinc-400 hover:text-white ml-2 transition-colors underline underline-offset-2"
            >
              {allSelected ? "Desmarcar todos" : `Selecionar todos (${contactList.length})`}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowBulkDeleteConfirm(true)}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir selecionados
            </button>
            <button
              onClick={clearSelection}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-colors"
              title="Limpar seleção"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="sticky top-0 bg-[#111214] border-b border-white/5">
            <tr>
              {isAdmin && (
                <th className="px-4 py-3 w-10">
                  <button
                    onClick={toggleSelectAll}
                    className="flex items-center justify-center text-zinc-500 hover:text-[#22c55e] transition-colors"
                    title={allSelected ? "Desmarcar todos" : "Selecionar todos"}
                  >
                    {allSelected ? (
                      <CheckSquare className="h-4 w-4 text-[#22c55e]" />
                    ) : someSelected ? (
                      <div className="h-4 w-4 rounded border-2 border-[#22c55e] bg-[#22c55e]/20 flex items-center justify-center">
                        <div className="h-1.5 w-1.5 rounded-sm bg-[#22c55e]" />
                      </div>
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
              )}
              <th className="text-left text-xs text-zinc-500 font-medium px-6 py-3">Nome</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Número</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Email</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Origem</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Criado em</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {contactList.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="text-center py-16 text-sm text-zinc-600">
                  Nenhum contato encontrado
                </td>
              </tr>
            ) : (
              contactList.map((contact: any) => {
                const name = contact.name || contact.number || "+";
                const initial = name.charAt(0).toUpperCase();
                const extraInfo = (() => { try { return JSON.parse(contact.extraInfo || "{}"); } catch { return {}; } })();
                const origin = extraInfo.origin || "WhatsApp";
                const createdAt = contact.createdAt ? new Date(contact.createdAt).toLocaleString("pt-BR") : "";
                const phoneHref = `tel:+${contact.number}`;
                const mailHref = contact.email ? `mailto:${contact.email}` : null;
                const isSelected = selectedIds.has(contact.id);

                return (
                  <tr
                    key={contact.id}
                    className={cn(
                      "border-b border-white/5 transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[#22c55e]/5 hover:bg-[#22c55e]/8"
                        : "hover:bg-white/[0.02]"
                    )}
                    onClick={() => setSelectedContact(contact)}
                  >
                    {isAdmin && (
                      <td className="px-4 py-3 w-10" onClick={e => toggleSelect(contact.id, e)}>
                        <button className="flex items-center justify-center text-zinc-500 hover:text-[#22c55e] transition-colors">
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-[#22c55e]" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                    )}
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors",
                          isSelected ? "bg-[#22c55e]/30 text-[#22c55e]" : "bg-[#22c55e]/20 text-[#22c55e]"
                        )}>
                          {initial}
                        </div>
                        <span className="text-sm text-white font-medium">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-400">{contact.number}</td>
                    <td className="px-4 py-3 text-sm text-zinc-500">{contact.email || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#22c55e]/10 text-[#22c55e]">{origin}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-500">{createdAt}</td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <a
                          href={phoneHref}
                          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors"
                          title="Ligar"
                          onClick={e => e.stopPropagation()}
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                        <button
                          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors"
                          title="Conversar"
                          onClick={e => { e.stopPropagation(); navigate("/conversas"); }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        {mailHref ? (
                          <a
                            href={mailHref}
                            className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors"
                            title="Email"
                            onClick={e => e.stopPropagation()}
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <button className="h-7 w-7 flex items-center justify-center rounded-lg text-zinc-700 cursor-not-allowed" title="Sem email" disabled>
                            <Mail className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-white transition-colors"
                          title="Editar"
                          onClick={e => { e.stopPropagation(); setSelectedContact(contact); }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Admin badge — non-admin notice */}
      {!isAdmin && (
        <div className="px-6 py-2 border-t border-white/5 flex items-center gap-2">
          <ShieldAlert className="h-3.5 w-3.5 text-zinc-600" />
          <span className="text-xs text-zinc-600">Ações em massa disponíveis apenas para administradores</span>
        </div>
      )}

      {showAdd && (
        <AddContactModal
          onClose={() => setShowAdd(false)}
          onSaved={refresh}
        />
      )}

      {selectedContact && (
        <ContactInfoModal
          contact={selectedContact}
          onClose={() => setSelectedContact(null)}
          onSaved={refresh}
          onDeleted={refresh}
        />
      )}

      {showBulkDeleteConfirm && (
        <BulkDeleteConfirmModal
          count={selectedIds.size}
          onConfirm={handleBulkDelete}
          onClose={() => setShowBulkDeleteConfirm(false)}
          loading={bulkDeleting}
        />
      )}
    </div>
  );
}
