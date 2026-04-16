import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, MoreVertical, Search, LayoutGrid, X, MessageSquare, Phone, Mail, ArrowRight, Pencil, Trash2, Check, GripVertical, Tag, ChevronDown, Bell, Calendar, Users, Loader2, CheckCircle2, Clock, Video, AlignLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useListTags } from "@workspace/api-client-react";

const TOKEN = () => localStorage.getItem("crm_token") || "";
const API = (path: string) => `/api${path}`;

async function authFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(API(path), {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!res.ok) { const err = await res.json().catch(() => ({})); throw err; }
  if (res.status === 204) return null;
  return res.json();
}

function useColumns() {
  return useQuery({ queryKey: ["crm-columns"], queryFn: () => authFetch("/crm/columns"), staleTime: 30000 });
}

const COLORS = ["#a855f7", "#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

function timeSince(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "hoje";
  return `${d}d`;
}

interface Column { id: number; title: string; color: string; position: number; deals: Deal[]; }
interface Deal { id: number; contactName: string; phone: string; email: string; value: number; origin: string; notes: string; columnId: number; tagIds: number[]; createdAt: string; }

type DealActivity = {
  id: number;
  dealId: number;
  type: string;
  subject: string;
  assignedTo: string;
  assignedUserId: number | null;
  scheduledAt: string | null;
  duration: string;
  completedAt: string | null;
  createdAt: string;
};

const ACTIVITY_TYPES = [
  { value: "lembrete", label: "Lembrete", icon: Bell },
  { value: "reuniao", label: "Reunião", icon: Video },
  { value: "ligacao", label: "Ligação", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
  { value: "tarefa", label: "Tarefa", icon: AlignLeft },
];

function ActivityIcon({ type }: { type: string }) {
  const found = ACTIVITY_TYPES.find(t => t.value === type);
  const Icon = found?.icon || Bell;
  return <Icon className="h-3.5 w-3.5" />;
}

function timeSinceActivity(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}m atrás`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h atrás`;
  return `${Math.floor(diff / 86400)}d atrás`;
}

function ActivitiesTab({ deal }: { deal: Deal }) {
  const [actType, setActType] = useState("lembrete");
  const [subject, setSubject] = useState("");
  const [assignedUserId, setAssignedUserId] = useState<number | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [duration, setDuration] = useState("");
  const [saving, setSaving] = useState(false);
  const [activities, setActivities] = useState<DealActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<{ id: number; name: string; profile: string } | null>(null);
  const [users, setUsers] = useState<{ id: number; name: string }[]>([]);
  const [editingAct, setEditingAct] = useState<DealActivity | null>(null);

  useEffect(() => {
    authFetch("/auth/me").then((data: any) => {
      setMe(data);
      if (data?.profile !== "admin") setAssignedUserId(data.id);
    }).catch(() => {});
    authFetch("/users").then((data: any) => {
      setUsers(Array.isArray(data) ? data : []);
    }).catch(() => {});
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await authFetch(`/crm/deals/${deal.id}/activities`);
      setActivities(Array.isArray(data) ? data : []);
    } catch {
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [deal.id]);

  const startEdit = (act: DealActivity) => {
    setEditingAct(act);
    setActType(act.type);
    setSubject(act.subject || "");
    setAssignedUserId(act.assignedUserId || null);
    setScheduledAt(act.scheduledAt ? new Date(act.scheduledAt).toISOString().slice(0, 16) : "");
    setDuration(act.duration || "");
  };

  const cancelEdit = () => {
    setEditingAct(null);
    setActType("lembrete");
    setSubject("");
    if (me?.profile === "admin") setAssignedUserId(null);
    setScheduledAt("");
    setDuration("");
  };

  const handleCreate = async () => {
    if (!actType) return;
    setSaving(true);
    try {
      await authFetch(`/crm/deals/${deal.id}/activities`, {
        method: "POST",
        body: JSON.stringify({ type: actType, subject, assignedUserId, scheduledAt: scheduledAt || null, duration }),
      });
      setSubject(""); setScheduledAt(""); setDuration(""); setActType("lembrete");
      if (me?.profile === "admin") setAssignedUserId(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingAct) return;
    setSaving(true);
    try {
      await authFetch(`/crm/activities/${editingAct.id}`, {
        method: "PATCH",
        body: JSON.stringify({ type: actType, subject, assignedUserId, scheduledAt: scheduledAt || null, duration }),
      });
      cancelEdit();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (act: DealActivity) => {
    await authFetch(`/crm/activities/${act.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completedAt: act.completedAt ? null : new Date().toISOString() }),
    });
    await load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Excluir esta atividade? Ela também será removida da Agenda.")) return;
    await authFetch(`/crm/activities/${id}`, { method: "DELETE" });
    if (editingAct?.id === id) cancelEdit();
    await load();
  };

  const planned = activities.filter(a => !a.completedAt);
  const done = activities.filter(a => a.completedAt);

  const rightPanelIsEdit = !!editingAct;

  return (
    <div className="flex gap-4 h-full">
      {/* Left: History */}
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-zinc-300 mb-3">Histórico de Atividades</div>
        {loading ? (
          <div className="flex items-center justify-center h-20"><Loader2 className="h-4 w-4 animate-spin text-zinc-500" /></div>
        ) : (
          <div className="space-y-3">
            {planned.length > 0 && (
              <div>
                <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/20 mb-2">Planejado</span>
                {planned.map(act => (
                  <div key={act.id} className={cn("flex items-start gap-2 p-2.5 rounded-lg border mb-2 group transition-colors", editingAct?.id === act.id ? "bg-[#22c55e]/5 border-[#22c55e]/30" : "bg-[#111214] border-white/5")}>
                    <div className="h-7 w-7 rounded-full flex items-center justify-center bg-[#22c55e]/10 text-[#22c55e] flex-shrink-0 mt-0.5">
                      <ActivityIcon type={act.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-zinc-200">{ACTIVITY_TYPES.find(t => t.value === act.type)?.label || act.type}</div>
                      {act.subject && <div className="text-[11px] text-zinc-400 truncate">{act.subject}</div>}
                      {act.assignedTo && <div className="text-[11px] text-zinc-500">{act.assignedTo}</div>}
                      {act.scheduledAt && (
                        <div className="flex items-center gap-1 text-[11px] text-zinc-500 mt-0.5">
                          <Calendar className="h-3 w-3" />
                          {new Date(act.scheduledAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          {act.duration && <span className="ml-1">· {act.duration}</span>}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <button onClick={() => editingAct?.id === act.id ? cancelEdit() : startEdit(act)} title={editingAct?.id === act.id ? "Cancelar" : "Editar"} className={cn("h-5 w-5 flex items-center justify-center rounded transition-colors", editingAct?.id === act.id ? "bg-[#22c55e]/20 text-[#22c55e]" : "hover:bg-white/10 text-zinc-500 hover:text-zinc-200")}>
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button onClick={() => handleComplete(act)} title="Concluir" className="h-5 w-5 flex items-center justify-center rounded hover:bg-[#22c55e]/20 text-zinc-500 hover:text-[#22c55e] transition-colors">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => handleDelete(act.id)} title="Excluir" className="h-5 w-5 flex items-center justify-center rounded hover:bg-red-500/20 text-zinc-500 hover:text-red-400 transition-colors">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {done.length > 0 && (
              <div>
                <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#22c55e]/15 text-[#22c55e] border border-[#22c55e]/20 mb-2">Concluído</span>
                {done.map(act => (
                  <div key={act.id} className="flex items-start gap-2 p-2.5 rounded-lg bg-[#111214] border border-white/5 mb-2 group opacity-60">
                    <div className="h-7 w-7 rounded-full flex items-center justify-center bg-zinc-700/20 text-zinc-500 flex-shrink-0 mt-0.5">
                      <ActivityIcon type={act.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-zinc-400 line-through">{ACTIVITY_TYPES.find(t => t.value === act.type)?.label || act.type}</div>
                      {act.subject && <div className="text-[11px] text-zinc-500 truncate">{act.subject}</div>}
                    </div>
                    <button onClick={() => handleDelete(act.id)} title="Excluir" className="h-5 w-5 flex items-center justify-center rounded hover:bg-red-500/20 text-zinc-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {activities.length === 0 && (
              <div className="text-xs text-zinc-600 py-2">Nenhuma atividade criada ainda.</div>
            )}
          </div>
        )}
      </div>

      {/* Right: Create / Edit form */}
      <div className="w-[220px] flex-shrink-0 border-l border-white/5 pl-4">
        <div className="flex items-center justify-between mb-3">
          <div className={cn("text-xs font-semibold", rightPanelIsEdit ? "text-yellow-400" : "text-[#22c55e]")}>
            {rightPanelIsEdit ? "Editar atividade" : "Criar atividade"}
          </div>
          {rightPanelIsEdit && (
            <button onClick={cancelEdit} className="text-zinc-500 hover:text-white transition-colors" title="Cancelar edição">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="space-y-3">
          <div>
            <div className={cn("text-[11px] mb-1", rightPanelIsEdit ? "text-yellow-400" : "text-[#22c55e]")}>Tipo</div>
            <div className="relative">
              <select
                value={actType}
                onChange={e => setActType(e.target.value)}
                className={cn("w-full bg-transparent rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none appearance-none pr-8 border", rightPanelIsEdit ? "border-yellow-400/40 focus:border-yellow-400" : "border-[#22c55e]/40 focus:border-[#22c55e]")}
              >
                {ACTIVITY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <Bell className={cn("absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none", rightPanelIsEdit ? "text-yellow-400" : "text-[#22c55e]")} />
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 mb-1">Responsável</div>
            {me?.profile === "admin" ? (
              <select
                className="w-full bg-[#0d0f10] border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/50 appearance-none"
                value={assignedUserId ?? ""}
                onChange={e => setAssignedUserId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Selecionar usuário...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            ) : (
              <div className="w-full bg-[#0d0f10]/60 border border-white/5 rounded-lg px-3 py-2 text-sm text-zinc-400 select-none">
                {me?.name || "—"}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 mb-1">Assunto</div>
            <input
              className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/50"
              placeholder="Assunto"
              value={subject}
              onChange={e => setSubject(e.target.value)}
            />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 mb-1">Agendar para</div>
            <div className="relative">
              <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" />
              <input
                type="datetime-local"
                className="w-full bg-transparent border border-white/10 rounded-lg pl-7 pr-2 py-2 text-xs text-zinc-200 outline-none focus:border-[#22c55e]/50 [color-scheme:dark]"
                value={scheduledAt}
                onChange={e => setScheduledAt(e.target.value)}
              />
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 mb-1">Duração</div>
            <input
              className="w-full bg-transparent border border-white/10 rounded-lg px-2 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/50"
              placeholder="ex: 30min, 1h"
              value={duration}
              onChange={e => setDuration(e.target.value)}
            />
          </div>
          {rightPanelIsEdit ? (
            <div className="flex gap-2">
              <button
                onClick={cancelEdit}
                className="flex-1 py-2 bg-zinc-800 text-zinc-300 text-xs font-medium rounded-lg hover:bg-zinc-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="flex-1 py-2 bg-yellow-500 text-black text-xs font-semibold rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Salvar
              </button>
            </div>
          ) : (
            <button
              onClick={handleCreate}
              disabled={saving}
              className="w-full py-2.5 bg-[#22c55e] text-black text-xs font-semibold rounded-lg hover:bg-[#16a34a] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Criar Atividade
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function DealModal({ deal, columns, onClose, onSaved, onDeleted, onNavigateToConversas, initialTab }: { deal: Deal; columns: Column[]; onClose: () => void; onSaved: (d: Deal) => void; onDeleted: (id: number) => void; onNavigateToConversas: (phone: string) => void; initialTab?: string }) {
  const [tab, setTab] = useState<"info" | "atividades" | "anotacoes" | "historico">(initialTab as any || "info");
  const [contactName, setContactName] = useState(deal.contactName);
  const [phone, setPhone] = useState(deal.phone || "");
  const [email, setEmail] = useState(deal.email || "");
  const [origin, setOrigin] = useState(deal.origin || "");
  const [value, setValue] = useState(deal.value);
  const [notes, setNotes] = useState(deal.notes);
  const [tagIds, setTagIds] = useState<number[]>(deal.tagIds);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const col = columns.find(c => c.id === deal.columnId);
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];

  const isDirty =
    contactName !== deal.contactName ||
    phone !== (deal.phone || "") ||
    email !== (deal.email || "") ||
    origin !== (deal.origin || "") ||
    value !== deal.value ||
    notes !== deal.notes;

  const save = async (patch: Partial<Deal> = {}) => {
    setSaving(true);
    const updated = await authFetch(`/crm/deals/${deal.id}`, { method: "PATCH", body: JSON.stringify({ contactName, phone, email, origin, value, notes, tagIds, ...patch }) });
    setSaving(false);
    onSaved({ ...deal, contactName, phone, email, origin, value, notes, tagIds, ...patch, ...updated });
  };

  const toggleTag = async (id: number) => {
    const next = tagIds.includes(id) ? tagIds.filter(t => t !== id) : [...tagIds, id];
    setTagIds(next);
    const updated = await authFetch(`/crm/deals/${deal.id}`, { method: "PATCH", body: JSON.stringify({ tagIds: next }) });
    onSaved({ ...deal, tagIds: next, ...updated });
  };

  const handleMoveColumn = async (colId: number) => {
    const updated = await authFetch(`/crm/deals/${deal.id}`, { method: "PATCH", body: JSON.stringify({ columnId: colId }) });
    onSaved({ ...deal, columnId: colId, ...updated });
    onClose();
  };

  const handleDelete = async () => {
    if (!confirm("Excluir este negócio?")) return;
    await authFetch(`/crm/deals/${deal.id}`, { method: "DELETE" });
    onDeleted(deal.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[700px] max-h-[90vh] overflow-y-auto overflow-x-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between p-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#22c55e]/20 flex items-center justify-center text-[#22c55e] font-bold text-lg flex-shrink-0">{contactName.charAt(0).toUpperCase()}</div>
            <div>
              <div className="font-bold text-white text-base">{contactName}</div>
              <div className="text-xs text-zinc-500">{col?.title || "—"}</div>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white mt-1"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex items-center gap-2 px-5 py-3 border-b border-white/5 overflow-x-auto">
          <button onClick={() => { onNavigateToConversas(deal.phone); onClose(); }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#22c55e] text-[#22c55e] hover:bg-[#22c55e]/10 transition-colors flex-shrink-0">
            <MessageSquare className="h-3.5 w-3.5" /> Conversa
          </button>
          {deal.phone && <a href={`tel:${deal.phone}`} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:border-[#22c55e]/40 hover:text-white transition-colors flex-shrink-0"><Phone className="h-3.5 w-3.5" /> Ligar</a>}
          {deal.email && <a href={`mailto:${deal.email}`} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-zinc-300 hover:border-[#22c55e]/40 hover:text-white transition-colors flex-shrink-0"><Mail className="h-3.5 w-3.5" /> Email</a>}
          <div className="relative ml-auto flex-shrink-0">
            <select className="bg-[#111214] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-300 outline-none pr-6 appearance-none" onChange={(e) => e.target.value && handleMoveColumn(Number(e.target.value))} defaultValue="">
              <option value="" disabled>→ Mover para</option>
              {columns.filter(c => c.id !== deal.columnId).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
        </div>

        <div className="flex gap-0 px-5 pt-3 border-b border-white/5">
          {(["info", "atividades", "anotacoes", "historico"] as const).map((t) => {
            const labels = { info: "Informações", atividades: "Atividades", anotacoes: "Anotações", historico: "Histórico" };
            return <button key={t} onClick={() => setTab(t)} className={cn("text-xs px-4 py-2.5 font-medium transition-colors border-b-2", tab === t ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-400 hover:text-white")}>{labels[t]}</button>;
          })}
        </div>

        <div className={cn("p-5", tab === "atividades" && "min-h-[320px]")}>
          {tab === "info" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Nome do contato</label>
                  <input className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[#22c55e]/40 transition-colors" value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Nome do contato" />
                </div>
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Origem</label>
                  <input className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[#22c55e]/40 transition-colors" value={origin} onChange={e => setOrigin(e.target.value)} placeholder="Ex: WhatsApp, Indicação..." />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Telefone</label>
                  <div className="flex items-center gap-2">
                    <input className="flex-1 bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[#22c55e]/40 transition-colors" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+55 11 99999-9999" />
                    {phone && <a href={`tel:${phone}`} className="text-[#22c55e] hover:opacity-80 flex-shrink-0"><Phone className="h-3.5 w-3.5" /></a>}
                  </div>
                </div>
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Email</label>
                  <input type="email" className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[#22c55e]/40 transition-colors" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@exemplo.com" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Valor</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 font-medium">R$</span>
                    <input type="number" min="0" step="0.01" className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-white outline-none focus:border-[#22c55e]/40 transition-colors" value={value} onChange={e => setValue(Number(e.target.value))} placeholder="0,00" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-zinc-500 mb-1 block">Tempo no funil</label>
                  <div className="bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-zinc-400">{timeSince(deal.createdAt)}</div>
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
                  <button onClick={() => setShowTagPicker(v => !v)} className="flex items-center gap-1.5 text-xs px-2.5 py-1 bg-[#111214] border border-dashed border-zinc-600 rounded-full text-zinc-400 hover:border-[#22c55e]/50 hover:text-[#22c55e] transition-colors">
                    <Tag className="h-3 w-3" /> Adicionar tag <ChevronDown className="h-3 w-3" />
                  </button>
                  {showTagPicker && allTags.length > 0 && (
                    <div className="absolute top-8 left-0 z-50 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl p-2 min-w-[180px]">
                      {allTags.map((t: any) => (
                        <button key={t.id} onClick={() => toggleTag(t.id)} className={cn("w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors hover:bg-white/5", tagIds.includes(t.id) && "bg-white/5")}>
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
          {tab === "atividades" && <ActivitiesTab deal={deal} />}
          {tab === "anotacoes" && (
            <div>
              <textarea className="w-full bg-[#111214] border border-white/5 rounded-xl px-3 py-3 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 resize-none h-40" placeholder="Adicione anotações sobre este negócio..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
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
          <button onClick={handleDelete} className="flex items-center gap-1.5 px-4 py-2 bg-red-500/10 text-red-400 text-sm font-medium rounded-lg hover:bg-red-500/20 transition-colors">
            <Trash2 className="h-3.5 w-3.5" /> Excluir
          </button>
          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="text-xs text-yellow-400/70 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-yellow-400 animate-pulse inline-block" />
                Alterações não salvas
              </span>
            )}
            <button onClick={onClose} className="px-4 py-2 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Fechar</button>
            {isDirty && (
              <button onClick={() => save()} disabled={saving} className="px-5 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors flex items-center gap-1.5">
                {saving ? (
                  <>
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-black/30 border-t-black animate-spin inline-block" />
                    Salvando...
                  </>
                ) : (
                  <><Check className="h-3.5 w-3.5" /> Salvar Alterações</>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AddDealForm({ columnId, onSave, onClose }: { columnId: number; onSave: (d: Deal) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const deal = await authFetch("/crm/deals", { method: "POST", body: JSON.stringify({ contactName: name, phone, value: Number(value) || 0, columnId }) });
    setSaving(false);
    onSave(deal);
    onClose();
  };

  return (
    <div className="bg-[#0d0f10] rounded-lg border border-[#22c55e]/30 p-3 space-y-2">
      <input autoFocus className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Nome do contato" value={name} onChange={e => setName(e.target.value)} />
      <input className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none" placeholder="Telefone" value={phone} onChange={e => setPhone(e.target.value)} />
      <input type="number" className="w-full bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none" placeholder="Valor R$" value={value} onChange={e => setValue(e.target.value)} />
      <div className="flex gap-1.5">
        <button onClick={handleSave} disabled={saving || !name.trim()} className="flex-1 py-1.5 bg-[#22c55e] text-black text-xs font-medium rounded hover:bg-[#16a34a] transition-colors disabled:opacity-50">{saving ? "..." : "Adicionar"}</button>
        <button onClick={onClose} className="px-3 py-1.5 bg-zinc-800 text-zinc-400 text-xs rounded hover:bg-zinc-700 transition-colors">✕</button>
      </div>
    </div>
  );
}

export default function Crm() {
  const [search, setSearch] = useState("");
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [selectedDealInitialTab, setSelectedDealInitialTab] = useState<string>("info");
  const [addingToCol, setAddingToCol] = useState<number | null>(null);
  const [editingColId, setEditingColId] = useState<number | null>(null);
  const [editingColTitle, setEditingColTitle] = useState("");
  const [showAddCol, setShowAddCol] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");
  const [draggingDealId, setDraggingDealId] = useState<number | null>(null);
  const [dragFromColId, setDragFromColId] = useState<number | null>(null);
  const [dragOverColId, setDragOverColId] = useState<number | null>(null);
  const [openMenuColId, setOpenMenuColId] = useState<number | null>(null);
  const [, navigate] = useLocation();
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];
  const queryClient = useQueryClient();

  const { data: colsData, isLoading } = useColumns();
  const columns: Column[] = (colsData as any) || [];
  const allDeals: Deal[] = columns.flatMap(c => c.deals);
  const totalValue = allDeals.reduce((s, d) => s + d.value, 0);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["crm-columns"] });

  const addColumn = async () => {
    if (!newColTitle.trim()) return;
    const color = COLORS[columns.length % COLORS.length];
    await authFetch("/crm/columns", { method: "POST", body: JSON.stringify({ title: newColTitle.trim(), color }) });
    setNewColTitle(""); setShowAddCol(false); invalidate();
  };

  const deleteColumn = async (id: number) => {
    if (!confirm("Remover esta coluna e todos os negócios?")) return;
    await authFetch(`/crm/columns/${id}`, { method: "DELETE" });
    invalidate();
  };

  const saveColTitle = async (id: number) => {
    await authFetch(`/crm/columns/${id}`, { method: "PATCH", body: JSON.stringify({ title: editingColTitle }) });
    setEditingColId(null); invalidate();
  };

  const handleDealSaved = (updated: Deal) => {
    if (selectedDeal?.id === updated.id) setSelectedDeal(updated);
    invalidate();
  };

  const handleDealDeleted = () => { setSelectedDeal(null); invalidate(); };

  const handleDrop = async (_e: React.DragEvent, colId: number) => {
    _e.preventDefault();
    const movingId = draggingDealId;
    const fromColId = dragFromColId;
    setDraggingDealId(null); setDragFromColId(null); setDragOverColId(null);
    if (movingId !== null && movingId !== -1 && fromColId !== colId) {
      const deal = allDeals.find(d => d.id === movingId);
      await authFetch(`/crm/deals/${movingId}`, { method: "PATCH", body: JSON.stringify({ columnId: colId }) });
      await invalidate();
      if (deal) {
        setSelectedDealInitialTab("atividades");
        setSelectedDeal({ ...deal, columnId: colId });
      }
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-full text-zinc-500 text-sm">Carregando pipeline...</div>;
  }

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
          {columns.map((col, colIdx) => {
            const colDeals = col.deals.filter(d => !search || d.contactName.toLowerCase().includes(search.toLowerCase()) || d.phone.includes(search));
            const colTotal = col.deals.reduce((s, d) => s + d.value, 0);
            const isDragTarget = dragOverColId === col.id && dragFromColId !== col.id;
            const isDragSource = dragFromColId === col.id;
            const nextCol: Column | undefined = columns[colIdx + 1];
            return (
              <div
                key={col.id}
                className={cn(
                  "w-[200px] flex flex-col rounded-xl border flex-shrink-0 transition-all duration-150 overflow-hidden",
                  isDragTarget
                    ? "border-[#22c55e]/60 bg-[#22c55e]/5 shadow-[0_0_0_2px_#22c55e33]"
                    : isDragSource
                    ? "border-white/5 bg-[#1a1c1e] opacity-80"
                    : "border-white/5 bg-[#1a1c1e]"
                )}
                onDragOver={(e) => { e.preventDefault(); setDragOverColId(col.id); }}
                onDrop={(e) => handleDrop(e, col.id)}
                onDragLeave={(e) => {
                  // Only clear if leaving the column entirely (not entering a child element)
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverColId(null);
                }}
              >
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
                    <div className="relative">
                      <button
                        onClick={(e) => { e.stopPropagation(); setOpenMenuColId(openMenuColId === col.id ? null : col.id); }}
                        className="h-6 w-6 flex items-center justify-center rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openMenuColId === col.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setOpenMenuColId(null)} />
                          <div className="absolute right-0 top-7 bg-[#111214] border border-white/10 rounded-lg shadow-xl z-20 min-w-[130px]">
                            <button
                              onClick={() => { setEditingColId(col.id); setEditingColTitle(col.title); setOpenMenuColId(null); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 rounded-t-lg"
                            >
                              <Pencil className="h-3 w-3" /> Renomear
                            </button>
                            <button
                              onClick={() => { setOpenMenuColId(null); deleteColumn(col.id); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-white/5 rounded-b-lg"
                            >
                              <Trash2 className="h-3 w-3" /> Excluir
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className={cn("flex-1 overflow-y-auto px-2 pb-2 space-y-2 min-h-[160px] transition-colors rounded-b-xl", isDragTarget && "bg-[#22c55e]/5")}>
                  {addingToCol === col.id && (
                    <AddDealForm columnId={col.id} onSave={(d) => { invalidate(); setAddingToCol(null); }} onClose={() => setAddingToCol(null)} />
                  )}
                  {colDeals.length === 0 && addingToCol !== col.id && (
                    <div className={cn("flex items-center justify-center h-16 text-xs text-zinc-600 border border-dashed border-white/5 rounded-lg mx-0.5 transition-colors", isDragTarget && "border-[#22c55e]/30 text-[#22c55e]/50")}>
                      {isDragTarget ? "Soltar aqui" : "Vazio"}
                    </div>
                  )}
                  {colDeals.map((deal) => {
                    const isBeingDragged = draggingDealId === deal.id;
                    return (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => {
                        // Custom drag image: transparent 1x1 pixel so browser doesn't show default ghost
                        const ghost = document.createElement("div");
                        ghost.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:180px;padding:8px;background:#1a2a1a;border:1.5px solid #22c55e;border-radius:8px;color:#22c55e;font-size:11px;font-weight:600;box-shadow:0 4px 24px #0008;";
                        ghost.textContent = deal.contactName;
                        document.body.appendChild(ghost);
                        e.dataTransfer.setDragImage(ghost, 90, 20);
                        setTimeout(() => document.body.removeChild(ghost), 0);
                        e.dataTransfer.effectAllowed = "move";
                        setDraggingDealId(deal.id);
                        setDragFromColId(col.id);
                      }}
                      onDragEnd={() => { setDraggingDealId(null); setDragFromColId(null); setDragOverColId(null); }}
                      onClick={() => { if (!draggingDealId) { setSelectedDealInitialTab("info"); setSelectedDeal(deal); } }}
                      className={cn(
                        "w-full rounded-lg p-3 border transition-all duration-150 text-left cursor-grab select-none",
                        isBeingDragged
                          ? "opacity-40 border-dashed border-[#22c55e]/40 bg-[#22c55e]/5 scale-95"
                          : "bg-[#111214] border-white/5 hover:border-[var(--col-color)]/40 cursor-pointer"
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
                            return <span key={id} className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: t.color + "22", color: t.color }}>{t.name}</span>;
                          })}
                          {deal.tagIds.length > 3 && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-500">+{deal.tagIds.length - 3}</span>}
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button onClick={e => { e.stopPropagation(); navigate("/conversas"); }} title="Abrir conversa" className="text-zinc-600 hover:text-[#22c55e] transition-colors"><MessageSquare className="h-3.5 w-3.5" /></button>
                          {deal.phone && <a href={`tel:${deal.phone}`} onClick={e => e.stopPropagation()} title="Ligar" className="text-zinc-600 hover:text-[#22c55e] transition-colors"><Phone className="h-3.5 w-3.5" /></a>}
                          {deal.email && <a href={`mailto:${deal.email}`} onClick={e => e.stopPropagation()} title="Email" className="text-zinc-600 hover:text-[#22c55e] transition-colors"><Mail className="h-3.5 w-3.5" /></a>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {deal.value > 0 && <span className="text-xs font-semibold text-[#22c55e]">R$ {deal.value.toFixed(2).replace(".", ",")}</span>}
                          {nextCol && (
                            <button
                              onClick={async e => {
                                e.stopPropagation();
                                await authFetch(`/crm/deals/${deal.id}`, { method: "PATCH", body: JSON.stringify({ columnId: nextCol.id }) });
                                invalidate();
                              }}
                              title={`Avançar para: ${nextCol.title}`}
                              className="h-5 w-5 flex items-center justify-center rounded bg-white/5 hover:bg-[#22c55e]/20 text-zinc-500 hover:text-[#22c55e] transition-colors flex-shrink-0"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                  })}

                  {/* Drop placeholder — visible only in the TARGET column while dragging */}
                  {isDragTarget && draggingDealId !== null && (
                    <div className="w-full rounded-lg border-2 border-dashed border-[#22c55e]/60 bg-[#22c55e]/10 h-16 flex items-center justify-center gap-2 text-xs text-[#22c55e]/80 font-medium animate-pulse">
                      <ArrowRight className="h-3.5 w-3.5" />
                      Soltar aqui
                    </div>
                  )}
                </div>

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
        <span>{allDeals.length} negócios · {columns.length} colunas</span>
        <span>·</span>
        <span>R$ {totalValue.toFixed(2).replace(".", ",")} em pipeline</span>
        {draggingDealId !== null && <span className="text-[#22c55e]">Arraste para outra coluna</span>}
      </div>

      {selectedDeal && (
        <DealModal
          key={`${selectedDeal.id}-${selectedDealInitialTab}`}
          deal={selectedDeal}
          columns={columns}
          onClose={() => { setSelectedDeal(null); setSelectedDealInitialTab("info"); }}
          onSaved={handleDealSaved}
          onDeleted={handleDealDeleted}
          onNavigateToConversas={() => navigate("/conversas")}
          initialTab={selectedDealInitialTab}
        />
      )}
    </div>
  );
}
