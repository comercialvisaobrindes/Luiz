import { useState, useRef, useEffect, useMemo } from "react";
import {
  useListTickets, useListMessages, useSendMessage, useListQuickReplies, useListUsers, useListQueues,
  useListTags, getListMessagesQueryKey, getListTicketsQueryKey, useListContacts,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search, MessageSquare, Send, Paperclip, Phone, ArrowLeftRight, X, Plus,
  Smile, ChevronRight, Calendar, Zap, BellOff, MoreVertical,
  CheckCheck, Clock, Inbox, XCircle, UserCheck, Bot, UsersRound, Tag, Check,
  ExternalLink, Trash2, Mic, MicOff, SearchCode, LayoutGrid, AlertTriangle,
  File,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import EmojiPicker from "emoji-picker-react";

type MainTab = "abertas" | "encerradas" | "grupos";

const TOKEN = () => localStorage.getItem("crm_token") || "";
const API = (path: string) => `/api${path}`;

function authFetch(path: string, init: RequestInit = {}) {
  return fetch(API(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN()}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
}

function authFetchRaw(path: string, init: RequestInit = {}) {
  return fetch(API(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN()}`,
      ...(init.headers || {}),
    },
  });
}

function timeStr(date: string) {
  try {
    const d = new Date(date);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
    return diff === 1 ? "ontem" : `${diff}d`;
  } catch { return ""; }
}

function ContactAvatar({ contactId, name, size = "md", unread = false }: { contactId?: number; name: string; size?: "sm" | "md" | "lg"; unread?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-16 w-16 text-2xl" : "h-9 w-9 text-sm";
  if (contactId && !imgFailed) {
    return (
      <div className={cn("rounded-full overflow-hidden flex-shrink-0 bg-[#22c55e]/20", sizeClass)}>
        <img src={`/api/contacts/${contactId}/profile-picture`} alt={name} className="w-full h-full object-cover" onError={() => setImgFailed(true)} />
      </div>
    );
  }
  return (
    <div className={cn("rounded-full flex items-center justify-center font-bold flex-shrink-0 text-black", sizeClass, unread ? "bg-[#22c55e]" : "bg-[#22c55e]/70")}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

// ─── New Contact Modal ────────────────────────────────────────────────────────
function NewContactModal({ onClose, onCreated }: { onClose: () => void; onCreated: (ticket: any) => void }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) { setError("Nome e telefone são obrigatórios"); return; }
    setSaving(true);
    setError("");
    try {
      // Create contact
      const cRes = await authFetch("/contacts", {
        method: "POST",
        body: JSON.stringify({ name: form.name.trim(), number: form.phone.replace(/\D/g, ""), email: form.email.trim() || undefined, extraInfo: JSON.stringify({ origin: "WhatsApp" }) }),
      });
      if (!cRes.ok) {
        const err = await cRes.json().catch(() => ({}));
        setError(err.error || "Erro ao criar contato");
        return;
      }
      const contact = await cRes.json();
      // Create ticket (opens a conversation)
      const tRes = await authFetch("/tickets", {
        method: "POST",
        body: JSON.stringify({ contactId: contact.id, channel: "whatsapp" }),
      });
      if (!tRes.ok) { setError("Contato criado, mas erro ao abrir conversa"); return; }
      const ticket = await tRes.json();
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      onCreated(ticket);
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro inesperado");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[420px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Nova Conversa</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5 space-y-4">
          {error && <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"><AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />{error}</div>}
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1">Nome *</label>
            <input autoFocus className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Nome do cliente" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1">Telefone *</label>
            <input className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="+55 11 99999-9999" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1">E-mail</label>
            <input className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="email@exemplo.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1">Origem</label>
            <div className="flex items-center gap-2 px-4 py-2.5 bg-[#22c55e]/5 border border-[#22c55e]/20 rounded-xl">
              <span className="text-xs text-[#22c55e] font-medium">WhatsApp</span>
              <span className="text-xs text-zinc-600">(detectada automaticamente)</span>
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {saving ? "Criando..." : "Criar e Abrir Conversa"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Close Reason Modal ───────────────────────────────────────────────────────
function CloseReasonModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: (reason: string, obs: string) => void }) {
  const { data: reasonsData } = useQuery({ queryKey: ["/api/close-reasons"], queryFn: () => authFetch("/close-reasons").then(r => r.json()) });
  const reasons: any[] = Array.isArray(reasonsData) ? reasonsData : [];
  const [selected, setSelected] = useState("");
  const [obs, setObs] = useState("");
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[400px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Encerrar Conversa</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Motivo do encerramento</label>
            <div className="space-y-1.5">
              {reasons.map((r: any) => (
                <button key={r.id} onClick={() => setSelected(r.name)} className={cn("w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors border", selected === r.name ? "bg-[#22c55e]/10 border-[#22c55e]/40 text-[#22c55e]" : "border-white/5 text-zinc-300 hover:bg-white/5")}>
                  {r.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Observação (opcional)</label>
            <textarea className="w-full bg-[#111214] border border-white/8 rounded-xl px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none resize-none focus:border-[#22c55e]/40 transition-colors" rows={3} placeholder="Registre informações sobre o encerramento..." value={obs} onChange={e => setObs(e.target.value)} />
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Cancelar</button>
            <button onClick={() => onConfirm(selected, obs)} disabled={!selected} className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-xl disabled:opacity-40 transition-colors">Encerrar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Create CRM Deal Modal ────────────────────────────────────────────────────
function CreateDealModal({ ticket, onClose }: { ticket: any; onClose: () => void }) {
  const { data: colsData } = useQuery({ queryKey: ["/api/crm/columns"], queryFn: () => authFetch("/crm/columns").then(r => r.json()) });
  const columns: any[] = (colsData as any)?.columns || (Array.isArray(colsData) ? colsData : []);
  const [form, setForm] = useState({ columnId: "", value: "" });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [, navigate] = useLocation();

  const handleSave = async () => {
    if (!form.columnId) return;
    setSaving(true);
    await authFetch("/crm/deals", {
      method: "POST",
      body: JSON.stringify({
        contactName: ticket.contact?.name || "",
        phone: ticket.contact?.number || "",
        email: ticket.contact?.email || "",
        value: form.value ? parseFloat(form.value) : 0,
        origin: ticket.channel || "whatsapp",
        columnId: parseInt(form.columnId, 10),
        contactId: ticket.contact?.id || null,
      }),
    });
    setSaving(false);
    setDone(true);
  };

  const selectedColumn = columns.find((c: any) => String(c.id) === form.columnId);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[400px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Criar Card no CRM</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5 space-y-4">
          {done ? (
            <>
              <div className="flex flex-col items-center gap-3 py-4">
                <div className="h-14 w-14 rounded-full bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center">
                  <Check className="h-7 w-7 text-[#22c55e]" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-white">Card criado com sucesso!</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {ticket.contact?.name || ticket.contact?.number} foi adicionado em{" "}
                    <span className="text-zinc-300 font-medium">{selectedColumn?.title}</span>
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={onClose} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">
                  Continuar conversa
                </button>
                <button onClick={() => { onClose(); navigate("/crm"); }} className="flex items-center gap-1.5 px-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors whitespace-nowrap">
                  Ver no CRM <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 p-3 bg-white/3 rounded-xl border border-white/5">
                <ContactAvatar contactId={ticket.contact?.id} name={ticket.contact?.name || "#"} size="sm" />
                <div>
                  <div className="text-sm font-medium text-white">{ticket.contact?.name || ticket.contact?.number}</div>
                  <div className="text-xs text-zinc-500">{ticket.contact?.number}</div>
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Etapa do funil *</label>
                <select className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40" value={form.columnId} onChange={e => setForm({ ...form, columnId: e.target.value })}>
                  <option value="">Selecione uma etapa...</option>
                  {columns.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1.5">Valor da negociação (R$)</label>
                <input type="number" className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="0,00" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} />
              </div>
              <div className="flex gap-3">
                <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Cancelar</button>
                <button onClick={handleSave} disabled={saving || !form.columnId} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-40 transition-colors">
                  {saving ? "Criando..." : "Criar Card"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── File Library Modal ───────────────────────────────────────────────────────
function FileLibraryModal({ onSelect, onClose }: { onSelect: (file: any) => void; onClose: () => void }) {
  const { data: filesData } = useQuery({ queryKey: ["/api/ticket-files"], queryFn: () => authFetch("/ticket-files").then(r => r.json()) });
  const files: any[] = Array.isArray(filesData) ? filesData : [];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[480px] max-h-[500px] shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
          <h2 className="font-bold text-white text-base">Arquivos do Sistema</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {files.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-2 text-zinc-600">
              <File className="h-8 w-8" />
              <p className="text-xs">Nenhum arquivo disponível. O admin pode fazer upload em Configurações.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {files.map((f: any) => (
                <button key={f.id} onClick={() => { onSelect(f); onClose(); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 border border-white/5 transition-colors text-left">
                  <File className="h-5 w-5 text-zinc-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white truncate">{f.name}</div>
                    <div className="text-xs text-zinc-500">{f.mimeType}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Transfer Modal ───────────────────────────────────────────────────────────
function TransferModal({ ticketId, onClose, onTransferred }: { ticketId: number; onClose: () => void; onTransferred: () => void }) {
  const { data: usersData } = useListUsers();
  const { data: queuesData } = useListQueues();
  const users: any[] = (usersData as any) || [];
  const queues: any[] = (queuesData as any) || [];
  const [mode, setMode] = useState<"agent" | "queue">("agent");
  const [selected, setSelected] = useState<number | null>(null);
  const [agentSearch, setAgentSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const filteredUsers = users.filter((u: any) => !agentSearch || u.name.toLowerCase().includes(agentSearch.toLowerCase()));

  const handleTransfer = async () => {
    if (!selected) return;
    setLoading(true);
    const body = mode === "agent" ? { userId: selected, status: "open" } : { queueId: selected };
    await authFetch(`/tickets/${ticketId}`, { method: "PATCH", body: JSON.stringify(body) });
    setLoading(false);
    onTransferred();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[400px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Transferir Conversa</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-5">
          <div className="flex gap-2 mb-3">
            <button onClick={() => { setMode("agent"); setSelected(null); setAgentSearch(""); }} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-colors", mode === "agent" ? "bg-[#22c55e] text-black" : "bg-zinc-800 text-zinc-400 hover:text-white")}>Agente</button>
            <button onClick={() => { setMode("queue"); setSelected(null); }} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-colors", mode === "queue" ? "bg-[#22c55e] text-black" : "bg-zinc-800 text-zinc-400 hover:text-white")}>Fila</button>
          </div>
          {mode === "agent" && (
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
              <input className="w-full bg-[#111214] border border-white/8 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Buscar agente..." value={agentSearch} onChange={e => setAgentSearch(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {mode === "agent" && filteredUsers.map((u: any) => (
              <button key={u.id} onClick={() => setSelected(u.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors", selected === u.id ? "bg-[#22c55e]/10 border border-[#22c55e]/30" : "hover:bg-white/5 border border-transparent")}>
                <div className="h-8 w-8 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-[#22c55e] font-bold text-sm flex-shrink-0">{u.name.charAt(0)}</div>
                <div><div className="text-sm font-medium text-white">{u.name}</div><div className="text-xs text-zinc-500">{u.profile}</div></div>
                <div className={cn("h-2 w-2 rounded-full ml-auto flex-shrink-0", u.status === "online" ? "bg-[#22c55e]" : u.status === "busy" ? "bg-yellow-400" : "bg-zinc-500")} />
              </button>
            ))}
            {mode === "queue" && queues.map((q: any) => (
              <button key={q.id} onClick={() => setSelected(q.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors", selected === q.id ? "bg-[#22c55e]/10 border border-[#22c55e]/30" : "hover:bg-white/5 border border-transparent")}>
                <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: q.color || "#22c55e" }} />
                <div className="text-sm font-medium text-white">{q.name}</div>
              </button>
            ))}
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Cancelar</button>
            <button onClick={handleTransfer} disabled={!selected || loading} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
              {loading ? "Transferindo..." : "Confirmar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Info Panel ───────────────────────────────────────────────────────────────
function InfoPanel({ ticket, onClose, onTagsChanged }: { ticket: any; onClose: () => void; onTagsChanged?: () => void }) {
  const contact = ticket?.contact;
  const [tab, setTab] = useState<"contact" | "notes" | "schedule">("contact");
  const [tagIds, setTagIds] = useState<number[]>(ticket?.tagIds || []);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];
  const name = contact?.name || contact?.number || "";
  const [, navigate] = useLocation();

  // Notes
  const [notes, setNotes] = useState<any[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Schedule
  const [appts, setAppts] = useState<any[]>([]);
  const [showApptForm, setShowApptForm] = useState(false);
  const [apptForm, setApptForm] = useState({ title: "", description: "", date: "", time: "" });
  const [savingAppt, setSavingAppt] = useState(false);

  useEffect(() => {
    if (tab === "notes") loadNotes();
    if (tab === "schedule") loadAppts();
  }, [tab, ticket?.id]);

  const loadNotes = async () => {
    const res = await authFetch(`/tickets/${ticket.id}/notes`);
    if (res.ok) setNotes(await res.json());
  };

  const saveNote = async () => {
    if (!noteInput.trim()) return;
    setSavingNote(true);
    const res = await authFetch(`/tickets/${ticket.id}/notes`, { method: "POST", body: JSON.stringify({ body: noteInput.trim() }) });
    if (res.ok) { setNoteInput(""); await loadNotes(); }
    setSavingNote(false);
  };

  const deleteNote = async (id: number) => {
    await authFetch(`/tickets/${ticket.id}/notes/${id}`, { method: "DELETE" });
    setNotes(prev => prev.filter((n: any) => n.id !== id));
  };

  const loadAppts = async () => {
    if (!contact?.id) return;
    const res = await authFetch(`/appointments?contactId=${contact.id}`);
    if (res.ok) setAppts(await res.json());
  };

  const saveAppt = async () => {
    if (!apptForm.title || !apptForm.date || !apptForm.time) return;
    setSavingAppt(true);
    await authFetch("/appointments", {
      method: "POST",
      body: JSON.stringify({ ...apptForm, contactId: contact?.id }),
    });
    setApptForm({ title: "", description: "", date: "", time: "" });
    setShowApptForm(false);
    await loadAppts();
    setSavingAppt(false);
  };

  const deleteAppt = async (id: number) => {
    await authFetch(`/appointments/${id}`, { method: "DELETE" });
    setAppts(prev => prev.filter((a: any) => a.id !== id));
  };

  const toggleTag = async (tagId: number) => {
    const next = tagIds.includes(tagId) ? tagIds.filter(t => t !== tagId) : [...tagIds, tagId];
    setTagIds(next);
    await authFetch(`/tickets/${ticket.id}`, { method: "PATCH", body: JSON.stringify({ tagIds: next }) });
    onTagsChanged?.();
  };

  return (
    <div className="w-[295px] flex-shrink-0 border-l border-white/5 bg-[#111214] flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex gap-1">
          {[{ id: "contact", label: "Contato" }, { id: "notes", label: "Notas" }, { id: "schedule", label: "Agenda" }].map(t => (
            <button key={t.id} onClick={() => setTab(t.id as any)} className={cn("text-[11px] font-medium px-2.5 py-1 rounded-md transition-colors", tab === t.id ? "text-white bg-white/10" : "text-zinc-500 hover:text-white")}>
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
      </div>

      {/* ── CONTACT TAB ── */}
      {tab === "contact" && (
        <>
          <div className="flex flex-col items-center py-5 px-4 border-b border-white/5 relative">
            <ContactAvatar contactId={contact?.id} name={name} size="lg" />
            {contact?.id && (
              <button onClick={() => navigate(`/contatos?id=${contact.id}`)} className="absolute top-3 right-3 h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-600 hover:text-[#22c55e] transition-colors" title="Ver no cadastro de contatos">
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="text-sm font-semibold text-white mt-2">{name}</div>
            <div className="text-xs text-zinc-500 mt-0.5">{ticket?.channel === "whatsapp" ? "WhatsApp" : ticket?.channel}</div>
            {ticket?.queue && <div className="mt-1.5 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: (ticket.queue.color || "#22c55e") + "20", color: ticket.queue.color || "#22c55e" }}>{ticket.queue.name}</div>}
          </div>
          <div className="px-4 py-3 border-b border-white/5 space-y-2.5">
            <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">Agente</div><div className="text-sm text-white">{ticket?.user?.name || "Não atribuído"}</div></div>
            <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">Telefone</div><div className="text-sm text-white">{contact?.number || "—"}</div></div>
            <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">E-mail</div><div className="text-sm text-white">{contact?.email || "—"}</div></div>
            {contact?.extraInfo && (() => {
              try {
                const extra = JSON.parse(contact.extraInfo);
                return extra?.origin ? <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">Origem</div><div className="text-sm text-white">{extra.origin}</div></div> : null;
              } catch { return null; }
            })()}
          </div>
          <div className="px-4 py-3">
            <div className="text-[10px] text-zinc-600 mb-1.5 uppercase tracking-wider">Tags</div>
            <div className="flex flex-wrap gap-1 mb-2">
              {tagIds.map((id) => {
                const t = allTags.find((t: any) => t.id === id);
                if (!t) return null;
                return (
                  <span key={id} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: t.color + "22", color: t.color, border: `1px solid ${t.color}44` }}>
                    {t.name}
                    <button onClick={() => toggleTag(id)} className="hover:opacity-60"><X className="h-2.5 w-2.5" /></button>
                  </span>
                );
              })}
            </div>
            <div className="relative">
              <button onClick={() => setShowTagPicker(v => !v)} className="flex items-center gap-1 text-xs px-2.5 py-1 border border-dashed border-zinc-600 rounded-full text-zinc-400 hover:border-[#22c55e]/50 hover:text-[#22c55e] transition-colors">
                <Tag className="h-3 w-3" /> Adicionar tag
              </button>
              {showTagPicker && (
                <div className="absolute top-8 left-0 z-50 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl p-2 min-w-[160px]">
                  {allTags.length === 0 ? (
                    <div className="text-xs text-zinc-500 px-2 py-1">Nenhuma tag</div>
                  ) : allTags.map((t: any) => (
                    <button key={t.id} onClick={() => toggleTag(t.id)} className={cn("w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors hover:bg-white/5", tagIds.includes(t.id) && "bg-white/5")}>
                      <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: t.color }} />
                      <span className="text-zinc-200">{t.name}</span>
                      {tagIds.includes(t.id) && <Check className="h-3 w-3 text-[#22c55e] ml-auto" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── NOTES TAB ── */}
      {tab === "notes" && (
        <div className="flex-1 flex flex-col p-4">
          <div className="flex-1 space-y-2 mb-3 overflow-y-auto">
            {notes.length === 0 && <div className="text-xs text-zinc-600 italic text-center py-4">Nenhuma nota ainda</div>}
            {notes.map((n: any) => (
              <div key={n.id} className="bg-[#1a1c1e] border border-white/5 rounded-xl p-3 group relative">
                <p className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">{n.body}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-zinc-600">{n.user?.name || "Agente"} · {timeStr(n.createdAt)}</span>
                  <button onClick={() => deleteNote(n.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-600 hover:text-red-400">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <textarea className="w-full bg-[#1a1c1e] border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none resize-none focus:border-[#22c55e]/40 transition-colors mb-2" rows={3} placeholder="Nova nota interna..." value={noteInput} onChange={e => setNoteInput(e.target.value)} />
          <button onClick={saveNote} disabled={savingNote || !noteInput.trim()} className="w-full py-2 bg-[#22c55e] text-black text-xs font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-40 transition-colors">
            {savingNote ? "Salvando..." : "Adicionar Nota"}
          </button>
        </div>
      )}

      {/* ── SCHEDULE TAB ── */}
      {tab === "schedule" && (
        <div className="flex-1 flex flex-col p-4">
          <div className="flex-1 space-y-2 mb-3 overflow-y-auto">
            {appts.length === 0 && <div className="text-xs text-zinc-600 italic text-center py-4">Nenhum agendamento</div>}
            {appts.map((a: any) => (
              <div key={a.id} className="bg-[#1a1c1e] border border-white/5 rounded-xl p-3 group">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-medium text-white">{a.title}</div>
                    {a.description && <div className="text-[11px] text-zinc-500 mt-0.5">{a.description}</div>}
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <Calendar className="h-3 w-3 text-[#22c55e]" />
                      <span className="text-[10px] text-zinc-400">{a.date} às {a.time}</span>
                    </div>
                  </div>
                  <button onClick={() => deleteAppt(a.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-600 hover:text-red-400 flex-shrink-0">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {!showApptForm ? (
            <button onClick={() => setShowApptForm(true)} className="w-full py-2 border border-dashed border-zinc-600 text-zinc-400 text-xs rounded-xl hover:border-[#22c55e]/50 hover:text-[#22c55e] transition-colors flex items-center justify-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Novo Agendamento
            </button>
          ) : (
            <div className="space-y-2">
              <input className="w-full bg-[#1a1c1e] border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Título *" value={apptForm.title} onChange={e => setApptForm({ ...apptForm, title: e.target.value })} />
              <input className="w-full bg-[#1a1c1e] border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Descrição" value={apptForm.description} onChange={e => setApptForm({ ...apptForm, description: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" className="bg-[#1a1c1e] border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none focus:border-[#22c55e]/40" value={apptForm.date} onChange={e => setApptForm({ ...apptForm, date: e.target.value })} />
                <input type="time" className="bg-[#1a1c1e] border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none focus:border-[#22c55e]/40" value={apptForm.time} onChange={e => setApptForm({ ...apptForm, time: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setShowApptForm(false); setApptForm({ title: "", description: "", date: "", time: "" }); }} className="flex-1 py-1.5 bg-zinc-800 text-zinc-300 text-xs rounded-xl hover:bg-zinc-700">Cancelar</button>
                <button onClick={saveAppt} disabled={savingAppt || !apptForm.title || !apptForm.date || !apptForm.time} className="flex-1 py-1.5 bg-[#22c55e] text-black text-xs font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-40">
                  {savingAppt ? "..." : "Salvar"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Conversas() {
  const [search, setSearch] = useState("");
  const [mainTab, setMainTab] = useState<MainTab>("abertas");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showTicketMenu, setShowTicketMenu] = useState(false);
  const [showNewContact, setShowNewContact] = useState(false);
  const [showCloseReason, setShowCloseReason] = useState(false);
  const [showCreateDeal, setShowCreateDeal] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showFileLibrary, setShowFileLibrary] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [spyMode, setSpyMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  // SSE
  useEffect(() => {
    const token = TOKEN();
    if (!token) return;
    let es: EventSource | null = null;
    let retryTimeout: ReturnType<typeof setTimeout>;
    const connect = () => {
      es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
      es.addEventListener("ticket_message", (e) => {
        const data = JSON.parse((e as MessageEvent).data);
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
        if (data.ticketId === selectedIdRef.current) {
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(data.ticketId) });
        }
      });
      es.addEventListener("ticket_new", () => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }));
      es.addEventListener("contact_updated", () => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }));
      es.onerror = () => { es?.close(); retryTimeout = setTimeout(connect, 5000); };
    };
    connect();
    return () => { es?.close(); clearTimeout(retryTimeout); };
  }, [queryClient]);

  const { data: quickRepliesData } = useListQuickReplies();
  const allQuickReplies: any[] = (quickRepliesData as any) || [];
  const qrFilter = message.startsWith("/") ? message.slice(1).toLowerCase() : "";
  const filteredQR = showQuickReplies ? allQuickReplies.filter((r: any) => !qrFilter || r.shortcut.toLowerCase().includes(qrFilter) || r.message.toLowerCase().includes(qrFilter)) : [];

  // Ticket params per tab
  const ticketParams = (() => {
    if (mainTab === "abertas") return { status: "open,pending", isGroup: "false", limit: 50 } as any;
    if (mainTab === "encerradas") return { status: "closed", isGroup: "false", limit: 50 } as any;
    if (mainTab === "grupos") return { isGroup: "true", limit: 50 } as any;
    return {};
  })();

  const { data: ticketsData, isLoading: ticketsLoading } = useListTickets(ticketParams, { query: { refetchInterval: 8000 } });
  const rawTickets = ticketsData as any;
  const allTicketList: any[] = rawTickets?.tickets || rawTickets?.data || (Array.isArray(rawTickets) ? rawTickets : []);

  // For "abertas" merge open+pending
  const { data: pendingData } = useListTickets({ status: "pending", isGroup: "false", limit: 50 } as any, { query: { enabled: mainTab === "abertas", refetchInterval: 10000 } });
  const pendingRaw = pendingData as any;
  const pendingList: any[] = pendingRaw?.tickets || pendingRaw?.data || (Array.isArray(pendingRaw) ? pendingRaw : []);

  const { data: groupData } = useListTickets({ isGroup: "true", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const groupCount = (groupData as any)?.total || 0;
  const pendingCount = (pendingData as any)?.total || 0;

  // Merge open + pending for "abertas"
  const ticketList = useMemo(() => {
    if (mainTab !== "abertas") return allTicketList;
    const merged = [...allTicketList];
    pendingList.forEach((p: any) => { if (!merged.find((t: any) => t.id === p.id)) merged.push(p); });
    return merged.sort((a: any, b: any) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
  }, [allTicketList, pendingList, mainTab]);

  const { data: messagesData } = useListMessages(selectedId!, undefined, {
    query: { enabled: selectedId !== null, refetchInterval: selectedId !== null ? 5000 : false }
  });
  const rawMsgs = messagesData as any;
  const msgList: any[] = rawMsgs?.messages || rawMsgs?.data || (Array.isArray(rawMsgs) ? rawMsgs : []);

  const sendMsg = useSendMessage();
  const selectedTicket = ticketList.find((t: any) => t.id === selectedId)
    || (mainTab === "encerradas" ? allTicketList.find((t: any) => t.id === selectedId) : null);

  // Filter ticket list
  const filtered = ticketList.filter((t: any) => {
    if (!search) return true;
    const name = t.contact?.name || "";
    const num = t.contact?.number || "";
    const last = t.lastMessage || "";
    const q = search.toLowerCase();
    return name.toLowerCase().includes(q) || num.includes(q) || last.toLowerCase().includes(q);
  });

  // Filter messages for in-chat search
  const filteredMsgs = useMemo(() => {
    if (!chatSearch.trim()) return msgList;
    return msgList.filter((m: any) => m.body?.toLowerCase().includes(chatSearch.toLowerCase()));
  }, [msgList, chatSearch]);

  useEffect(() => {
    if (!chatSearch) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList.length, chatSearch]);

  const handleSend = async () => {
    if (!message.trim() || !selectedId) return;
    await sendMsg.mutateAsync({ ticketId: selectedId, data: { body: message, fromMe: true, mediaUrl: "" } } as any);
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMessage("");
    setShowQuickReplies(false);
    setShowEmoji(false);
  };

  const handleAccept = async () => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/accept`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMainTab("abertas");
    setSelectedId(null);
  };

  const handleClose = async (reason: string, obs: string) => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/close`, { method: "PATCH", body: JSON.stringify({ closeReason: reason, closeObservation: obs }) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setSelectedId(null);
    setShowInfo(false);
    setShowCloseReason(false);
  };

  const handleReopen = async () => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/reopen`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMainTab("abertas");
    setSelectedId(null);
  };

  const markUnread = async (ticketId: number) => {
    await authFetch(`/tickets/${ticketId}/mark-unread`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setShowTicketMenu(false);
  };

  const markRead = async (ticketId: number) => {
    queryClient.setQueriesData({ queryKey: getListTicketsQueryKey() }, (old: any) => {
      if (!old) return old;
      const patch = (list: any[]) => list.map((t: any) => t.id === ticketId ? { ...t, unreadMessages: 0 } : t);
      if (Array.isArray(old)) return patch(old);
      if (old?.tickets) return { ...old, tickets: patch(old.tickets) };
      if (old?.data) return { ...old, data: patch(old.data) };
      return old;
    });
    authFetch(`/tickets/${ticketId}/mark-read`, { method: "PATCH" }).then(() => {
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    });
  };

  const openTicket = (ticketId: number) => {
    // Toggle: clicking the selected ticket deselects it
    if (ticketId === selectedId) { setSelectedId(null); setShowInfo(false); return; }
    setSelectedId(ticketId);
    setShowInfo(false);
    setShowTicketMenu(false);
    setChatSearch("");
    setShowChatSearch(false);
    if (!spyMode) markRead(ticketId);
  };

  const handleMainTabChange = (t: MainTab) => {
    setMainTab(t);
    setSelectedId(null);
    setShowInfo(false);
  };

  const applyQuickReply = (msg: string) => { setMessage(msg); setShowQuickReplies(false); };

  // Audio recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = e => audioChunksRef.current.push(e.data);
      mr.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/ogg; codecs=opus" });
        stream.getTracks().forEach(t => t.stop());
        // Upload audio
        const formData = new FormData();
        formData.append("audio", blob, "audio.ogg");
        // For now show in UI as text indicator
        setMessage("[Áudio gravado — envie como arquivo]");
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
    } catch { alert("Permissão de microfone negada."); }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  // File send
  const handleFileUpload = async (file: File) => {
    if (!selectedId) return;
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`/api/tickets/${selectedId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN()}` },
      body: formData,
    });
    if (res.ok) {
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    }
  };

  const handleLibraryFile = async (file: any) => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body: `[Arquivo: ${file.name}](${file.url})`, fromMe: true, mediaUrl: file.url, mediaType: "document" }),
    });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
  };

  const displayMsgs = chatSearch.trim() ? filteredMsgs : msgList;

  return (
    <div className="flex h-full bg-[#0d0f10]" onClick={() => { showTicketMenu && setShowTicketMenu(false); showAttachMenu && setShowAttachMenu(false); showEmoji && setShowEmoji(false); }}>

      {/* Modals */}
      {showNewContact && <NewContactModal onClose={() => setShowNewContact(false)} onCreated={(t) => { setSelectedId(t.id); setMainTab("abertas"); }} />}
      {showCloseReason && <CloseReasonModal onClose={() => setShowCloseReason(false)} onConfirm={handleClose} />}
      {showCreateDeal && selectedTicket && <CreateDealModal ticket={selectedTicket} onClose={() => setShowCreateDeal(false)} />}
      {showFileLibrary && <FileLibraryModal onSelect={handleLibraryFile} onClose={() => setShowFileLibrary(false)} />}
      {showTransfer && selectedId && (
        <TransferModal ticketId={selectedId} onClose={() => setShowTransfer(false)} onTransferred={() => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })} />
      )}

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ""; }} />

      {/* ── LEFT PANEL ── */}
      <div className="w-[270px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
          <h2 className="font-semibold text-white text-base">Conversas</h2>
          <button onClick={() => setShowNewContact(true)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors" title="Nova conversa">
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 py-2 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40"
              placeholder="Buscar por nome, telefone ou mensagem..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Main tabs */}
        <div className="flex border-b border-white/5">
          {([
            { id: "abertas" as MainTab, label: "ABERTAS", icon: Inbox },
            { id: "encerradas" as MainTab, label: "ENCERRADAS", icon: CheckCheck },
            { id: "grupos" as MainTab, label: "GRUPOS", icon: UsersRound },
          ]).map(t => (
            <button
              key={t.id}
              onClick={() => handleMainTabChange(t.id)}
              className={cn("flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold tracking-wide transition-colors relative border-b-2",
                mainTab === t.id ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-500 hover:text-zinc-300"
              )}
            >
              <t.icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {t.id === "grupos" && groupCount > 0 && (
                <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-[#22c55e] text-black">{groupCount > 99 ? "99+" : groupCount}</span>
              )}
              {t.id === "abertas" && pendingCount > 0 && (
                <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-yellow-500 text-black">{pendingCount > 99 ? "99+" : pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* Ticket list */}
        <div className="flex-1 overflow-y-auto">
          {ticketsLoading ? (
            <div className="space-y-px">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex items-start gap-3 px-3 py-3 border-b border-white/5">
                  <div className="h-9 w-9 rounded-full bg-zinc-800 animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-1.5"><div className="h-3 bg-zinc-800 rounded animate-pulse w-24" /><div className="h-2.5 bg-zinc-800 rounded animate-pulse w-36" /></div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-2">
              <MessageSquare className="h-6 w-6 text-zinc-700" />
              <p className="text-xs text-zinc-600">
                {mainTab === "abertas" && "Nenhuma conversa aberta"}
                {mainTab === "encerradas" && "Nenhuma conversa encerrada"}
                {mainTab === "grupos" && "Nenhuma conversa de grupo"}
              </p>
            </div>
          ) : (
            filtered.map((ticket: any) => {
              const isGroup = ticket.isGroup;
              // For groups, always use the stored name (group name), not pushName
              const name = isGroup
                ? (ticket.contact?.name || `Grupo #${ticket.id}`)
                : (ticket.contact?.name || ticket.contact?.number || `#${ticket.id}`);
              const isSelected = selectedId === ticket.id;
              const unread = ticket.unreadMessages > 0;
              const isPending = ticket.status === "pending";
              return (
                <button
                  key={ticket.id}
                  onClick={() => openTicket(ticket.id)}
                  className={cn("w-full flex items-start gap-3 px-3 py-3 border-b border-white/5 hover:bg-white/[0.03] transition-colors text-left",
                    isSelected && "bg-white/5",
                    unread && !isSelected && "bg-yellow-500/[0.04]"
                  )}
                >
                  <div className="relative flex-shrink-0">
                    <ContactAvatar contactId={ticket.contact?.id} name={name} unread={unread} />
                    {ticket.whatsappId && (
                      <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 bg-[#25D366] rounded-full flex items-center justify-center">
                        <span className="text-white text-[7px] font-bold">W</span>
                      </div>
                    )}
                    {/* Spy badge on card */}
                    {spyMode && isSelected && (
                      <div className="absolute -top-0.5 -left-0.5 h-4 w-4 bg-purple-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-[7px]">👁</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs truncate", unread ? "font-bold text-white" : "font-semibold text-zinc-300")}>{name}</span>
                      <span className="text-[10px] text-zinc-500 flex-shrink-0 ml-1">{timeStr(ticket.updatedAt || ticket.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className={cn("text-[11px] truncate", unread ? "text-zinc-300" : "text-zinc-500")}>{ticket.lastMessage || "clique para ver"}</span>
                      {unread && !isPending && (
                        <span className="h-4 min-w-[16px] px-1 bg-yellow-500 rounded-full text-[10px] flex items-center justify-center text-black font-bold flex-shrink-0 ml-1">{ticket.unreadMessages}</span>
                      )}
                      {isPending && (
                        <span className="h-4 px-1.5 bg-orange-500 rounded-full text-[9px] flex items-center justify-center text-white font-bold flex-shrink-0 ml-1">AGUARD</span>
                      )}
                    </div>
                    {ticket.user && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <UserCheck className="h-2.5 w-2.5 text-zinc-600" />
                        <span className="text-[10px] text-zinc-600">{ticket.user.name}</span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ── CHAT AREA ── */}
      {!selectedTicket ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="h-20 w-20 rounded-full bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
            <MessageSquare className="h-9 w-9 text-[#22c55e]/30" />
          </div>
          <div className="text-center">
            <p className="text-sm text-zinc-500">Selecione uma conversa para começar</p>
            <p className="text-xs text-zinc-600 mt-1">{ticketList.length} conversa{ticketList.length !== 1 ? "s" : ""} disponíve{ticketList.length !== 1 ? "is" : "l"}</p>
          </div>
          {pendingCount > 0 && (
            <button onClick={() => handleMainTabChange("abertas")} className="flex items-center gap-2 px-4 py-2 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-yellow-400 text-sm hover:bg-yellow-500/20 transition-colors">
              <Clock className="h-4 w-4" /> {pendingCount} aguardando atendimento
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex-1 flex flex-col min-w-0">
            {/* Chat header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-[#0d0f10]">
              <button onClick={() => setShowInfo(!showInfo)} className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity text-left">
                <ContactAvatar contactId={selectedTicket.contact?.id} name={selectedTicket.contact?.name || "#"} />
                <div>
                  <div className="text-sm font-semibold text-white">
                    {selectedTicket.isGroup
                      ? (selectedTicket.contact?.name || `Grupo #${selectedTicket.id}`)
                      : (selectedTicket.contact?.name || selectedTicket.contact?.number || `Ticket #${selectedTicket.id}`)}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">{selectedTicket.contact?.number}</span>
                    {selectedTicket.queue && <span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: (selectedTicket.queue.color || "#22c55e") + "20", color: selectedTicket.queue.color || "#22c55e" }}>{selectedTicket.queue.name}</span>}
                    {spyMode && <span className="text-[10px] px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded-full">👁 Espiar</span>}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                {selectedTicket.status === "pending" && (
                  <button onClick={handleAccept} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22c55e] text-black text-xs font-semibold rounded-lg hover:bg-[#16a34a] transition-colors">
                    <UserCheck className="h-3.5 w-3.5" /> Aceitar
                  </button>
                )}

                {selectedTicket.status === "open" && (
                  <>
                    {/* Search in chat */}
                    <button onClick={() => { setShowChatSearch(!showChatSearch); if (showChatSearch) setChatSearch(""); }} className={cn("h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors", showChatSearch ? "text-[#22c55e] bg-white/5" : "text-zinc-400 hover:text-white")} title="Buscar na conversa">
                      <SearchCode className="h-4 w-4" />
                    </button>
                    {/* Create CRM deal */}
                    <button onClick={() => setShowCreateDeal(true)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Criar card no CRM">
                      <LayoutGrid className="h-4 w-4" />
                    </button>
                    {/* Transfer */}
                    <button onClick={() => setShowTransfer(true)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Transferir">
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                    {/* Call */}
                    <button onClick={() => selectedTicket.contact?.number && window.open(`tel:${selectedTicket.contact.number}`)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Ligar">
                      <Phone className="h-4 w-4" />
                    </button>
                    {/* Close */}
                    <button onClick={() => setShowCloseReason(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 text-white text-xs font-medium rounded-lg hover:bg-red-500 transition-colors">
                      <XCircle className="h-3.5 w-3.5" /> Encerrar
                    </button>
                  </>
                )}

                {selectedTicket.status === "closed" && (
                  <button onClick={handleReopen} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22c55e]/80 text-black text-xs font-semibold rounded-lg hover:bg-[#22c55e] transition-colors">Reabrir</button>
                )}

                {/* More options */}
                <div className="relative">
                  <button onClick={(e) => { e.stopPropagation(); setShowTicketMenu(v => !v); }} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Mais opções">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {showTicketMenu && (
                    <div className="absolute right-0 top-9 z-[200] bg-[#1a1c1e] border border-white/10 rounded-xl shadow-2xl py-1 min-w-[210px]" onClick={e => e.stopPropagation()}>
                      <button onClick={() => markUnread(selectedId!)} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors text-left">
                        <BellOff className="h-3.5 w-3.5 text-zinc-500" /> Marcar como não lida
                      </button>
                      <button onClick={() => { setSpyMode(v => !v); setShowTicketMenu(false); }} className={cn("w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors text-left", spyMode ? "text-purple-400 hover:bg-purple-500/5" : "text-zinc-300 hover:bg-white/5 hover:text-white")}>
                        <span className="text-xs">{spyMode ? "👁" : "👁"}</span>
                        {spyMode ? "Desativar modo espiar" : "Espiar (sem marcar lida)"}
                      </button>
                    </div>
                  )}
                </div>

                <button onClick={() => setShowInfo(!showInfo)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                  <ChevronRight className={cn("h-4 w-4 transition-transform", showInfo && "rotate-180")} />
                </button>
              </div>
            </div>

            {/* In-chat search bar */}
            {showChatSearch && (
              <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 bg-[#0d0f10]">
                <Search className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
                <input
                  autoFocus
                  className="flex-1 bg-transparent text-sm text-zinc-300 placeholder:text-zinc-600 outline-none"
                  placeholder="Buscar na conversa..."
                  value={chatSearch}
                  onChange={e => setChatSearch(e.target.value)}
                />
                {chatSearch && <span className="text-xs text-zinc-500">{filteredMsgs.length} resultado{filteredMsgs.length !== 1 ? "s" : ""}</span>}
                <button onClick={() => { setChatSearch(""); setShowChatSearch(false); }}><X className="h-3.5 w-3.5 text-zinc-500 hover:text-white" /></button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1" style={{ backgroundImage: "radial-gradient(circle at 50% 50%, rgba(34,197,94,0.02) 0%, transparent 70%)" }}>
              {displayMsgs.length === 0 && !chatSearch && (
                <div className="flex flex-col items-center justify-center h-32 gap-2">
                  <Bot className="h-8 w-8 text-zinc-700" />
                  <p className="text-xs text-zinc-600">Nenhuma mensagem ainda</p>
                  {selectedTicket.status === "pending" && <p className="text-xs text-yellow-500/70">Aguardando agente aceitar</p>}
                </div>
              )}
              {chatSearch && filteredMsgs.length === 0 && (
                <div className="flex items-center justify-center h-32">
                  <p className="text-xs text-zinc-600">Nenhuma mensagem encontrada para "{chatSearch}"</p>
                </div>
              )}
              {displayMsgs.map((msg: any) => (
                <div key={msg.id} className={cn("flex", msg.fromMe ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[72%] rounded-2xl px-3 py-2 text-sm cursor-default",
                    msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm",
                    chatSearch && msg.body?.toLowerCase().includes(chatSearch.toLowerCase()) && "ring-2 ring-yellow-400/60"
                  )}>
                    {msg.mediaType && msg.mediaType !== "chat" && msg.mediaType !== "text" && (
                      <div className={cn("text-xs mb-1 font-medium opacity-75", msg.fromMe ? "text-black/60" : "text-zinc-400")}>[{msg.mediaType}]</div>
                    )}
                    <span className="break-words">{msg.body}</span>
                    <span className={cn("text-[10px] ml-2 whitespace-nowrap inline-flex items-center gap-0.5", msg.fromMe ? "text-black/60" : "text-zinc-500")}>
                      {timeStr(msg.createdAt)}
                      {msg.fromMe && <CheckCheck className="h-3 w-3 ml-0.5" />}
                    </span>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            {selectedTicket.status !== "closed" ? (
              <div className="p-3 border-t border-white/5" onClick={e => e.stopPropagation()}>
                {/* Quick replies */}
                {showQuickReplies && filteredQR.length > 0 && (
                  <div className="mb-2 bg-[#111214] border border-white/10 rounded-xl overflow-hidden shadow-xl">
                    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/5">
                      <Zap className="h-3 w-3 text-[#22c55e]" />
                      <span className="text-xs text-zinc-400">Respostas rápidas</span>
                    </div>
                    {filteredQR.slice(0, 6).map((r: any) => (
                      <button key={r.id} onClick={() => applyQuickReply(r.message)} className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-white/5 transition-colors text-left border-b border-white/5 last:border-0">
                        <span className="text-xs font-mono bg-[#22c55e]/10 text-[#22c55e] px-1.5 py-0.5 rounded flex-shrink-0">/{r.shortcut}</span>
                        <span className="text-sm text-zinc-300 truncate">{r.message}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Emoji picker */}
                {showEmoji && (
                  <div className="mb-2" onClick={e => e.stopPropagation()}>
                    <EmojiPicker onEmojiClick={(e) => setMessage(prev => prev + e.emoji)} width="100%" height={350} theme={"dark" as any} />
                  </div>
                )}

                {/* Attach menu */}
                {showAttachMenu && (
                  <div className="mb-2 bg-[#1a1c1e] border border-white/10 rounded-xl overflow-hidden shadow-xl" onClick={e => e.stopPropagation()}>
                    <button onClick={() => { setShowAttachMenu(false); fileInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left">
                      <Paperclip className="h-4 w-4 text-zinc-400" />
                      <div><div className="text-sm text-white">Arquivo do computador</div><div className="text-xs text-zinc-500">Importar arquivo local</div></div>
                    </button>
                    <button onClick={() => { setShowAttachMenu(false); setShowFileLibrary(true); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left border-t border-white/5">
                      <File className="h-4 w-4 text-[#22c55e]" />
                      <div><div className="text-sm text-white">Arquivo da base de dados</div><div className="text-xs text-zinc-500">Arquivos salvos pelo admin</div></div>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 bg-[#1a1c1e] rounded-xl px-3 py-2 border border-white/5 focus-within:border-[#22c55e]/30 transition-colors">
                  {/* Emoji */}
                  <button onClick={(e) => { e.stopPropagation(); setShowEmoji(v => !v); setShowAttachMenu(false); }} className={cn("text-zinc-500 hover:text-zinc-300 flex-shrink-0", showEmoji && "text-[#22c55e]")}>
                    <Smile className="h-5 w-5" />
                  </button>
                  {/* Attach */}
                  <button onClick={(e) => { e.stopPropagation(); setShowAttachMenu(v => !v); setShowEmoji(false); }} className={cn("text-zinc-500 hover:text-zinc-300 flex-shrink-0", showAttachMenu && "text-[#22c55e]")}>
                    <Paperclip className="h-5 w-5" />
                  </button>
                  {/* Audio */}
                  <button onClick={isRecording ? stopRecording : startRecording} className={cn("flex-shrink-0", isRecording ? "text-red-400 animate-pulse" : "text-zinc-500 hover:text-zinc-300")}>
                    {isRecording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                  <textarea
                    rows={1}
                    className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 outline-none resize-none leading-relaxed"
                    placeholder={selectedTicket.status === "pending" ? "Aceite a conversa para responder..." : "Digite uma mensagem ou / para atalhos"}
                    value={message}
                    disabled={selectedTicket.status === "pending"}
                    onChange={e => { setMessage(e.target.value); setShowQuickReplies(e.target.value.startsWith("/")); }}
                    onKeyDown={e => {
                      if (e.key === "Escape") { setShowQuickReplies(false); setShowEmoji(false); }
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
                    }}
                  />
                  <button onClick={handleSend} disabled={!message.trim() || sendMsg.isPending || selectedTicket.status === "pending"} className="h-8 w-8 flex items-center justify-center bg-[#22c55e] rounded-full text-black hover:bg-[#16a34a] disabled:opacity-40 transition-colors flex-shrink-0">
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                {selectedTicket.status === "pending" && (
                  <div className="mt-2 flex items-center justify-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-yellow-500" />
                    <span className="text-xs text-yellow-500/80">Aceite a conversa para responder</span>
                    <button onClick={handleAccept} className="text-xs text-[#22c55e] font-semibold hover:text-[#16a34a]">Aceitar agora</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 border-t border-white/5 text-center">
                <p className="text-xs text-zinc-600">Esta conversa foi encerrada</p>
                <button onClick={handleReopen} className="mt-2 text-xs text-[#22c55e] hover:text-[#16a34a] font-medium">Reabrir conversa</button>
              </div>
            )}
          </div>

          {showInfo && <InfoPanel ticket={selectedTicket} onClose={() => setShowInfo(false)} onTagsChanged={() => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })} />}
        </>
      )}
    </div>
  );
}
