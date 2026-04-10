import { useState, useRef, useEffect } from "react";
import {
  useListTickets, useListMessages, useSendMessage, useListQuickReplies, useListUsers, useListQueues,
  useListTags,
  getListMessagesQueryKey, getListTicketsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search, MessageSquare, Send, Paperclip, Phone, ArrowLeftRight, X, Plus,
  Smile, ChevronRight, Calendar, FileText, Zap, BellOff, Eye, MoreVertical,
  CheckCheck, Clock, Users, Inbox, XCircle, UserCheck, Bot, UsersRound, Tag, Check, ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

type MainTab = "abertas" | "resolvidos" | "grupos";
type SubTab = "open" | "pending";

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

/** Transfer Modal */
function TransferModal({ ticketId, onClose, onTransferred }: { ticketId: number; onClose: () => void; onTransferred: () => void }) {
  const { data: usersData } = useListUsers();
  const { data: queuesData } = useListQueues();
  const users: any[] = (usersData as any) || [];
  const queues: any[] = (queuesData as any) || [];
  const [mode, setMode] = useState<"agent" | "queue">("agent");
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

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
          <div className="flex gap-2 mb-4">
            <button onClick={() => { setMode("agent"); setSelected(null); }} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-colors", mode === "agent" ? "bg-[#22c55e] text-black" : "bg-zinc-800 text-zinc-400 hover:text-white")}>
              <Users className="h-4 w-4 inline mr-1.5" />Agente
            </button>
            <button onClick={() => { setMode("queue"); setSelected(null); }} className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-colors", mode === "queue" ? "bg-[#22c55e] text-black" : "bg-zinc-800 text-zinc-400 hover:text-white")}>
              <Inbox className="h-4 w-4 inline mr-1.5" />Fila
            </button>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {mode === "agent" && users.map((u: any) => (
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
            {((mode === "agent" && users.length === 0) || (mode === "queue" && queues.length === 0)) && (
              <div className="text-center text-xs text-zinc-500 py-4">Nenhum {mode === "agent" ? "agente" : "fila"} disponível</div>
            )}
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

/** InfoPanel */
function InfoPanel({ ticket, onClose, onTagsChanged }: { ticket: any; onClose: () => void; onTagsChanged?: () => void }) {
  const contact = ticket?.contact;
  const [tab, setTab] = useState<"contact" | "notes">("contact");
  const [notes, setNotes] = useState(() => {
    try { return localStorage.getItem(`ticket_notes_${ticket?.id}`) || ""; } catch { return ""; }
  });
  const [saved, setSaved] = useState(false);
  const [tagIds, setTagIds] = useState<number[]>(ticket?.tagIds || []);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];
  const name = contact?.name || contact?.number || "";

  const saveNotes = () => {
    localStorage.setItem(`ticket_notes_${ticket?.id}`, notes);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const toggleTag = async (tagId: number) => {
    const next = tagIds.includes(tagId) ? tagIds.filter(t => t !== tagId) : [...tagIds, tagId];
    setTagIds(next);
    await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${localStorage.getItem("crm_token") || ""}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: next }),
    });
    onTagsChanged?.();
  };

  return (
    <div className="w-[275px] flex-shrink-0 border-l border-white/5 bg-[#111214] flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex gap-2">
          <button onClick={() => setTab("contact")} className={cn("text-xs font-medium px-2 py-1 rounded-md transition-colors", tab === "contact" ? "text-white bg-white/10" : "text-zinc-500 hover:text-white")}>Contato</button>
          <button onClick={() => setTab("notes")} className={cn("text-xs font-medium px-2 py-1 rounded-md transition-colors", tab === "notes" ? "text-white bg-white/10" : "text-zinc-500 hover:text-white")}>Notas</button>
        </div>
        <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
      </div>

      {tab === "contact" && (
        <>
          <div className="flex flex-col items-center py-5 px-4 border-b border-white/5">
            <ContactAvatar contactId={contact?.id} name={name} size="lg" />
            <div className="text-sm font-semibold text-white mt-2">{name}</div>
            <div className="text-xs text-zinc-500 mt-0.5">{ticket?.channel === "whatsapp" ? "WhatsApp" : ticket?.channel}</div>
            {ticket?.queue && <div className="mt-1.5 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: (ticket.queue.color || "#22c55e") + "20", color: ticket.queue.color || "#22c55e" }}>{ticket.queue.name}</div>}
          </div>
          <div className="px-4 py-3 border-b border-white/5 space-y-3">
            <div><div className="text-xs text-zinc-500 mb-0.5">Telefone</div><div className="text-sm text-white">{contact?.number || "—"}</div></div>
            <div><div className="text-xs text-zinc-500 mb-0.5">E-mail</div><div className="text-sm text-white">{contact?.email || "—"}</div></div>
            <div><div className="text-xs text-zinc-500 mb-0.5">Agente</div><div className="text-sm text-white">{ticket?.user?.name || "Não atribuído"}</div></div>
            <div>
              <div className="text-xs text-zinc-500 mb-1.5">Tags</div>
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
                      <div className="text-xs text-zinc-500 px-2 py-1">Nenhuma tag criada</div>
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
          </div>
          <div className="px-4 py-3">
            <div className="flex items-center gap-1.5 mb-2">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-xs font-semibold text-white">Agendamentos</span>
            </div>
            <div className="text-xs text-zinc-600 italic">Nenhum agendamento</div>
          </div>
        </>
      )}

      {tab === "notes" && (
        <div className="px-4 py-4 flex-1 flex flex-col">
          <div className="flex items-center gap-1.5 mb-2">
            <FileText className="h-3.5 w-3.5 text-zinc-400" />
            <span className="text-xs font-semibold text-white">Anotações internas</span>
          </div>
          <p className="text-xs text-zinc-600 mb-3">Visível apenas para agentes</p>
          <textarea
            className="flex-1 min-h-[180px] w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none resize-none focus:border-[#22c55e]/40 transition-colors"
            placeholder="Adicione anotações sobre esta conversa..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
          <button onClick={saveNotes} className={cn("mt-2 w-full py-1.5 text-xs font-medium rounded-lg transition-colors", saved ? "bg-[#22c55e]/20 text-[#22c55e]" : "bg-[#22c55e] text-black hover:bg-[#16a34a]")}>
            {saved ? "✓ Salvo" : "Salvar"}
          </button>
        </div>
      )}
    </div>
  );
}


export default function Conversas() {
  const [search, setSearch] = useState("");
  const [mainTab, setMainTab] = useState<MainTab>("abertas");
  const [subTab, setSubTab] = useState<SubTab>("open");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showTicketMenu, setShowTicketMenu] = useState(false);
  const [spyMode, setSpyMode] = useState(false);
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<number | null>(null);

  // Keep ref in sync with state
  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  // SSE connection for real-time updates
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
      es.addEventListener("ticket_new", () => {
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      });
      es.addEventListener("contact_updated", () => {
        // Refresh ticket list so updated contact names/info appear instantly
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      });
      es.onerror = () => {
        es?.close();
        retryTimeout = setTimeout(connect, 5000);
      };
    };

    connect();
    return () => { es?.close(); clearTimeout(retryTimeout); };
  }, [queryClient]);

  const { data: quickRepliesData } = useListQuickReplies();
  const allQuickReplies: any[] = (quickRepliesData as any) || [];
  const qrFilter = message.startsWith("/") ? message.slice(1).toLowerCase() : "";
  const filteredQR = showQuickReplies
    ? allQuickReplies.filter((r: any) => !qrFilter || r.shortcut.toLowerCase().includes(qrFilter) || r.message.toLowerCase().includes(qrFilter))
    : [];

  // Build params for ticket fetching based on current tab
  const ticketParams = (() => {
    if (mainTab === "abertas") return { status: subTab, isGroup: "false", limit: 50 } as any;
    if (mainTab === "resolvidos") return { status: "closed", isGroup: "false", limit: 50 } as any;
    if (mainTab === "grupos") return { isGroup: "true", limit: 50 } as any;
    return {};
  })();

  // Fetch tickets for current tabs
  const { data: ticketsData, isLoading: ticketsLoading } = useListTickets(
    ticketParams,
    { query: { refetchInterval: 8000 } }
  );
  const rawTickets = ticketsData as any;
  const ticketList: any[] = rawTickets?.tickets || rawTickets?.data || (Array.isArray(rawTickets) ? rawTickets : []);

  // Count badges for sub-tabs and groups
  const { data: pendingData } = useListTickets({ status: "pending", isGroup: "false", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const { data: openData } = useListTickets({ status: "open", isGroup: "false", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const { data: groupData } = useListTickets({ isGroup: "true", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const pendingCount = (pendingData as any)?.total || 0;
  const openCount = (openData as any)?.total || 0;
  const groupCount = (groupData as any)?.total || 0;

  const { data: messagesData } = useListMessages(selectedId!, undefined, {
    query: { enabled: selectedId !== null, refetchInterval: selectedId !== null ? 5000 : false }
  });
  const rawMsgs = messagesData as any;
  const msgList: any[] = rawMsgs?.messages || rawMsgs?.data || (Array.isArray(rawMsgs) ? rawMsgs : []);

  const sendMsg = useSendMessage();
  const selectedTicket = ticketList.find((t: any) => t.id === selectedId);

  const filtered = ticketList.filter((t: any) => {
    if (!search) return true;
    const name = t.contact?.name || t.contact?.number || "";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList.length]);

  const handleSend = async () => {
    if (!message.trim() || !selectedId) return;
    await sendMsg.mutateAsync({ ticketId: selectedId, data: { body: message, fromMe: true, mediaUrl: "" } } as any);
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMessage("");
    setShowQuickReplies(false);
  };

  const handleAccept = async () => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/accept`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMainTab("abertas");
    setSubTab("open");
    setSelectedId(null);
  };

  const handleClose = async () => {
    if (!selectedId || !confirm("Encerrar esta conversa?")) return;
    await authFetch(`/tickets/${selectedId}/close`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setSelectedId(null);
    setShowInfo(false);
  };

  const handleReopen = async () => {
    if (!selectedId) return;
    await authFetch(`/tickets/${selectedId}/reopen`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setMainTab("abertas");
    setSubTab("open");
    setSelectedId(null);
  };

  const markUnread = async (ticketId: number) => {
    await authFetch(`/tickets/${ticketId}/mark-unread`, { method: "PATCH" });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setShowTicketMenu(false);
  };

  const markRead = async (ticketId: number) => {
    // Optimistic update: zero the badge immediately in all cached ticket lists
    queryClient.setQueriesData({ queryKey: getListTicketsQueryKey() }, (old: any) => {
      if (!old) return old;
      const patchTickets = (list: any[]) =>
        list.map((t: any) => t.id === ticketId ? { ...t, unreadMessages: 0 } : t);
      if (Array.isArray(old)) return patchTickets(old);
      if (old?.tickets) return { ...old, tickets: patchTickets(old.tickets) };
      if (old?.data) return { ...old, data: patchTickets(old.data) };
      return old;
    });
    // Fire-and-forget: persist to server and refresh in background
    authFetch(`/tickets/${ticketId}/mark-read`, { method: "PATCH" }).then(() => {
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    });
  };

  const openTicket = (ticketId: number) => {
    setSelectedId(ticketId);
    setShowInfo(false);
    setShowTicketMenu(false);
    if (!spyMode) {
      markRead(ticketId);
    }
  };

  const handleMainTabChange = (t: MainTab) => {
    setMainTab(t);
    setSelectedId(null);
    setShowInfo(false);
  };

  const handleSubTabChange = (t: SubTab) => {
    setSubTab(t);
    setSelectedId(null);
    setShowInfo(false);
  };

  const applyQuickReply = (msg: string) => { setMessage(msg); setShowQuickReplies(false); };

  return (
    <div className="flex h-full bg-[#0d0f10]" onClick={() => showTicketMenu && setShowTicketMenu(false)}>

      {/* Transfer modal */}
      {showTransfer && selectedId && (
        <TransferModal
          ticketId={selectedId}
          onClose={() => setShowTransfer(false)}
          onTransferred={() => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })}
        />
      )}

      {/* Left panel */}
      <div className="w-[270px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
          <h2 className="font-semibold text-white text-base">Conversas</h2>
          <button className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"><Plus className="h-4 w-4" /></button>
        </div>

        {/* Search */}
        <div className="px-3 py-2 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40"
              placeholder="Buscar conversa..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Main tabs: ABERTAS / RESOLVIDOS / GRUPOS */}
        <div className="flex border-b border-white/5">
          {([
            { id: "abertas" as MainTab, label: "ABERTAS", icon: Inbox },
            { id: "resolvidos" as MainTab, label: "RESOLVIDOS", icon: CheckCheck },
            { id: "grupos" as MainTab, label: "GRUPOS", icon: UsersRound },
          ]).map(t => (
            <button
              key={t.id}
              onClick={() => handleMainTabChange(t.id)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold tracking-wide transition-colors relative border-b-2",
                mainTab === t.id ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-500 hover:text-zinc-300"
              )}
            >
              <t.icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {t.id === "grupos" && groupCount > 0 && (
                <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-[#22c55e] text-black">
                  {groupCount > 99 ? "99+" : groupCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Sub-tabs (only under ABERTAS): ATENDENDO / AGUARDANDO */}
        {mainTab === "abertas" && (
          <div className="flex border-b border-zinc-300 bg-zinc-100">
            <button
              onClick={() => handleSubTabChange("open")}
              className={cn(
                "flex-1 relative flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold tracking-wide transition-all border-b-2",
                subTab === "open"
                  ? "border-[#16a34a] text-[#16a34a] bg-white"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200"
              )}
            >
              <CheckCheck className="h-3 w-3" />
              ATENDENDO
              {openCount > 0 && (
                <span className="ml-0.5 h-4 min-w-[16px] px-1 rounded-full text-[9px] flex items-center justify-center font-bold bg-[#22c55e] text-black">
                  {openCount > 99 ? "99+" : openCount}
                </span>
              )}
            </button>
            <button
              onClick={() => handleSubTabChange("pending")}
              className={cn(
                "flex-1 relative flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold tracking-wide transition-all border-b-2",
                subTab === "pending"
                  ? "border-yellow-500 text-yellow-700 bg-white"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200"
              )}
            >
              <Clock className="h-3 w-3" />
              AGUARDANDO
              {pendingCount > 0 && (
                <span className="ml-0.5 h-4 min-w-[16px] px-1 rounded-full text-[9px] flex items-center justify-center font-bold bg-yellow-500 text-black">
                  {pendingCount > 99 ? "99+" : pendingCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Ticket list */}
        <div className="flex-1 overflow-y-auto">
          {ticketsLoading ? (
            <div className="space-y-px">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex items-start gap-3 px-3 py-3 border-b border-white/5">
                  <div className="h-9 w-9 rounded-full bg-zinc-800 animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-zinc-800 rounded animate-pulse w-24" />
                    <div className="h-2.5 bg-zinc-800 rounded animate-pulse w-36" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-2">
              <MessageSquare className="h-6 w-6 text-zinc-700" />
              <p className="text-xs text-zinc-600">
                {mainTab === "abertas" && subTab === "open" && "Nenhuma conversa em atendimento"}
                {mainTab === "abertas" && subTab === "pending" && "Nenhuma conversa aguardando"}
                {mainTab === "resolvidos" && "Nenhuma conversa encerrada"}
                {mainTab === "grupos" && "Nenhuma conversa de grupo"}
              </p>
            </div>
          ) : (
            filtered.map((ticket: any) => {
              const name = ticket.contact?.name || ticket.contact?.number || `#${ticket.id}`;
              const isSelected = selectedId === ticket.id;
              const unread = ticket.unreadMessages > 0;
              return (
                <button
                  key={ticket.id}
                  onClick={() => openTicket(ticket.id)}
                  className={cn(
                    "w-full flex items-start gap-3 px-3 py-3 border-b border-white/5 hover:bg-white/[0.03] transition-colors text-left",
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
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs truncate", unread ? "font-bold text-white" : "font-semibold text-zinc-300")}>{name}</span>
                      <span className="text-[10px] text-zinc-500 flex-shrink-0 ml-1">{timeStr(ticket.updatedAt || ticket.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className={cn("text-[11px] truncate", unread ? "text-zinc-300" : "text-zinc-500")}>{ticket.lastMessage || "clique para ver"}</span>
                      {unread && (
                        <span className="h-4 min-w-[16px] px-1 bg-yellow-500 rounded-full text-[10px] flex items-center justify-center text-black font-bold flex-shrink-0 ml-1">
                          {ticket.unreadMessages}
                        </span>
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

      {/* Chat area */}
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
            <button onClick={() => { handleMainTabChange("abertas"); handleSubTabChange("pending"); }} className="flex items-center gap-2 px-4 py-2 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-yellow-400 text-sm hover:bg-yellow-500/20 transition-colors">
              <Clock className="h-4 w-4" /> {pendingCount} conversa{pendingCount !== 1 ? "s" : ""} aguardando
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
                  <div className="text-sm font-semibold text-white">{selectedTicket.contact?.name || selectedTicket.contact?.number || `Ticket #${selectedTicket.id}`}</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">{selectedTicket.contact?.number}</span>
                    {selectedTicket.queue && <span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: (selectedTicket.queue.color || "#22c55e") + "20", color: selectedTicket.queue.color || "#22c55e" }}>{selectedTicket.queue.name}</span>}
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
                    <button onClick={() => setShowTransfer(true)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Transferir">
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                    <button onClick={() => selectedTicket.contact?.number && window.open(`tel:${selectedTicket.contact.number}`)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Ligar">
                      <Phone className="h-4 w-4" />
                    </button>
                    <button onClick={handleClose} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 text-white text-xs font-medium rounded-lg hover:bg-red-500 transition-colors">
                      <XCircle className="h-3.5 w-3.5" /> Encerrar
                    </button>
                  </>
                )}
                {selectedTicket.status === "closed" && (
                  <button onClick={handleReopen} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22c55e]/80 text-black text-xs font-semibold rounded-lg hover:bg-[#22c55e] transition-colors">
                    Reabrir
                  </button>
                )}
                {/* Ticket-level menu (Marcar como não lida / Espiar) */}
                <div className="relative">
                  <button
                    onClick={(e) => { e.stopPropagation(); setShowTicketMenu(v => !v); }}
                    className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                    title="Mais opções"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {showTicketMenu && (
                    <div
                      className="absolute right-0 top-9 z-[200] bg-[#1a1c1e] border border-white/10 rounded-xl shadow-2xl py-1 min-w-[210px]"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        onClick={() => markUnread(selectedId!)}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors text-left"
                      >
                        <BellOff className="h-3.5 w-3.5 text-zinc-500" /> Marcar como não lida
                      </button>
                      <button
                        onClick={() => { setSpyMode(v => !v); setShowTicketMenu(false); }}
                        className={cn("w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors text-left", spyMode ? "text-[#22c55e] hover:bg-[#22c55e]/5" : "text-zinc-300 hover:bg-white/5 hover:text-white")}
                      >
                        <Eye className={cn("h-3.5 w-3.5", spyMode ? "text-[#22c55e]" : "text-zinc-500")} />
                        {spyMode ? "Modo espiar ativado" : "Espiar (sem marcar lida)"}
                      </button>
                    </div>
                  )}
                </div>
                <button onClick={() => setShowInfo(!showInfo)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                  <ChevronRight className={cn("h-4 w-4 transition-transform", showInfo && "rotate-180")} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1" style={{ backgroundImage: "radial-gradient(circle at 50% 50%, rgba(34,197,94,0.02) 0%, transparent 70%)" }}>
              {msgList.length === 0 && (
                <div className="flex flex-col items-center justify-center h-32 gap-2">
                  <Bot className="h-8 w-8 text-zinc-700" />
                  <p className="text-xs text-zinc-600">Nenhuma mensagem ainda</p>
                  {selectedTicket.status === "pending" && (
                    <p className="text-xs text-yellow-500/70">Aguardando agente aceitar</p>
                  )}
                </div>
              )}
              {msgList.map((msg: any) => (
                <div
                  key={msg.id}
                  className={cn("flex", msg.fromMe ? "justify-end" : "justify-start")}
                >
                  <div className={cn(
                    "max-w-[72%] rounded-2xl px-3 py-2 text-sm cursor-default",
                    msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm"
                  )}>
                    {msg.mediaType && msg.mediaType !== "chat" && msg.mediaType !== "text" && (
                      <div className={cn("text-xs mb-1 font-medium opacity-75", msg.fromMe ? "text-black/60" : "text-zinc-400")}>
                        [{msg.mediaType}]
                      </div>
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
              <div className="p-3 border-t border-white/5">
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
                {showQuickReplies && allQuickReplies.length === 0 && (
                  <div className="mb-2 bg-[#111214] border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-600">
                    Configure respostas rápidas em Configurações.
                  </div>
                )}
                <div className="flex items-center gap-2 bg-[#1a1c1e] rounded-xl px-3 py-2 border border-white/5 focus-within:border-[#22c55e]/30 transition-colors">
                  <button className="text-zinc-500 hover:text-zinc-300 flex-shrink-0"><Smile className="h-5 w-5" /></button>
                  <button className="text-zinc-500 hover:text-zinc-300 flex-shrink-0"><Paperclip className="h-5 w-5" /></button>
                  <textarea
                    rows={1}
                    className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 outline-none resize-none leading-relaxed"
                    placeholder={selectedTicket.status === "pending" ? "Aceite a conversa para responder..." : "Digite uma mensagem ou / para atalhos"}
                    value={message}
                    disabled={selectedTicket.status === "pending"}
                    onChange={e => {
                      setMessage(e.target.value);
                      setShowQuickReplies(e.target.value.startsWith("/"));
                    }}
                    onKeyDown={e => {
                      if (e.key === "Escape") setShowQuickReplies(false);
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
                    }}
                  />
                  <button
                    onClick={handleSend}
                    disabled={!message.trim() || sendMsg.isPending || selectedTicket.status === "pending"}
                    className="h-8 w-8 flex items-center justify-center bg-[#22c55e] rounded-full text-black hover:bg-[#16a34a] disabled:opacity-40 transition-colors flex-shrink-0"
                  >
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
