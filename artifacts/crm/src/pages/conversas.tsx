import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useListTickets, useListMessages, useSendMessage, useCloseTicket, getListMessagesQueryKey, getListTicketsQueryKey, useListQuickReplies } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, MessageSquare, Send, Paperclip, Phone, ShoppingCart, Upload, ArrowLeftRight, X, Plus, Smile, ChevronRight, Calendar, FileText, Tag, Zap, BellOff, Eye, MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "todos" | "nao-lidas" | "grupos";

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

function CheckMarks() {
  return <span className="text-[#22c55e] text-[10px] ml-0.5">✓✓</span>;
}

/** Avatar with profile photo fallback */
function ContactAvatar({ contactId, name, size = "md", unread = false }: { contactId?: number; name: string; size?: "sm" | "md" | "lg"; unread?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-16 w-16 text-2xl" : "h-9 w-9 text-sm";

  if (contactId && !imgFailed) {
    return (
      <div className={cn("rounded-full overflow-hidden flex-shrink-0 bg-[#22c55e]/20", sizeClass)}>
        <img
          src={`/api/contacts/${contactId}/profile-picture`}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }
  return (
    <div className={cn("rounded-full flex items-center justify-center font-bold flex-shrink-0 text-black", sizeClass, unread ? "bg-[#22c55e]" : "bg-[#22c55e]/70")}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/** Message context menu */
interface ContextMenuProps { x: number; y: number; msgId: number; ticketId: number; onClose: () => void; }
function MessageContextMenu({ x, y, msgId, ticketId, onClose }: ContextMenuProps) {
  const token = localStorage.getItem("crm_token");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const markUnread = async () => {
    await fetch(`/api/tickets/${ticketId}/mark-unread`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    onClose();
  };

  const spyMessage = () => {
    onClose();
  };

  return (
    <div
      ref={menuRef}
      className="fixed z-[200] bg-[#1a1c1e] border border-white/10 rounded-xl shadow-2xl py-1 min-w-[200px]"
      style={{ left: x, top: y }}
    >
      <button onClick={markUnread} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors text-left">
        <BellOff className="h-3.5 w-3.5 text-zinc-500" />
        Marcar como não lida
      </button>
      <button onClick={spyMessage} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors text-left">
        <Eye className="h-3.5 w-3.5 text-zinc-500" />
        Espiar mensagem
      </button>
    </div>
  );
}

interface InfoPanelProps { contact: any; onClose: () => void; }
function InfoPanel({ contact, onClose }: InfoPanelProps) {
  const [notes, setNotes] = useState("");
  const [schedDate, setSchedDate] = useState("");
  const [schedTime, setSchedTime] = useState("");
  const [schedDesc, setSchedDesc] = useState("");
  const name = contact?.name || contact?.number || "";

  return (
    <div className="w-[280px] flex-shrink-0 border-l border-white/5 bg-[#111214] flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <h3 className="text-sm font-semibold text-white">Informações</h3>
        <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex flex-col items-center py-5 px-4 border-b border-white/5">
        <div className="mb-2">
          <ContactAvatar contactId={contact?.id} name={name} size="lg" />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-white">{name}</span>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
        </div>
        <div className="text-xs text-zinc-500 mt-0.5">Último contato: {timeStr(new Date().toISOString())}</div>
      </div>
      <div className="px-4 py-3 border-b border-white/5 space-y-2.5">
        <div><div className="text-xs text-zinc-500 mb-0.5">Telefone</div><div className="text-sm text-white">{contact?.number || "—"}</div></div>
        <div><div className="text-xs text-zinc-500 mb-0.5">E-mail</div><div className="text-sm text-white">{contact?.email || "—"}</div></div>
        <div><div className="text-xs text-zinc-500 mb-0.5">Origem</div><div className="text-sm text-white font-medium">WhatsApp</div></div>
        <div>
          <div className="text-xs text-zinc-500 mb-1.5">Tags</div>
          <button className="text-xs px-2.5 py-1 border border-dashed border-zinc-600 rounded-full text-zinc-400 hover:text-white hover:border-zinc-400 transition-colors">+ Adicionar</button>
        </div>
      </div>
      <div className="px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-1.5 mb-2">
          <Calendar className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-xs font-semibold text-white">Agendamentos</span>
        </div>
        <div className="text-xs text-zinc-600 mb-2 italic">Nenhum agendamento</div>
        <div className="space-y-1.5">
          <div className="flex gap-1.5">
            <input type="date" className="flex-1 bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-300 outline-none" value={schedDate} onChange={e => setSchedDate(e.target.value)} />
            <input type="time" className="w-20 bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-300 outline-none" value={schedTime} onChange={e => setSchedTime(e.target.value)} />
          </div>
          <div className="flex gap-1.5">
            <input className="flex-1 bg-[#1a1c1e] border border-white/5 rounded px-2 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none" placeholder="Descrição" value={schedDesc} onChange={e => setSchedDesc(e.target.value)} />
            <button onClick={() => { if (schedDate) { setSchedDate(""); setSchedTime(""); setSchedDesc(""); } }} className="h-7 w-7 flex items-center justify-center bg-[#22c55e] rounded text-black hover:bg-[#16a34a] transition-colors flex-shrink-0">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
      <div className="px-4 py-3">
        <div className="flex items-center gap-1.5 mb-2">
          <FileText className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-xs font-semibold text-white">Anotações</span>
        </div>
        <textarea className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none resize-none h-24 focus:border-[#22c55e]/40" placeholder="Adicione anotações sobre este contato..." value={notes} onChange={e => setNotes(e.target.value)} />
        <button className="mt-2 w-full py-1.5 bg-[#22c55e] text-black text-xs font-medium rounded-lg hover:bg-[#16a34a] transition-colors">Salvar</button>
      </div>
    </div>
  );
}

export default function Conversas() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("todos");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; msgId: number } | null>(null);
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: quickRepliesData } = useListQuickReplies();
  const allQuickReplies: any[] = (quickRepliesData as any) || [];

  const qrFilter = message.startsWith("/") ? message.slice(1).toLowerCase() : "";
  const filteredQR = showQuickReplies
    ? allQuickReplies.filter((r: any) => !qrFilter || r.shortcut.toLowerCase().includes(qrFilter) || r.message.toLowerCase().includes(qrFilter))
    : [];

  const { data: ticketsData } = useListTickets({ pageNumber: "1", pageSize: "50" }, { query: { refetchInterval: 5000 } });
  const rawTickets = (ticketsData as any);
  const ticketList: any[] = rawTickets?.tickets || rawTickets?.data || (Array.isArray(rawTickets) ? rawTickets : []);

  const { data: messagesData } = useListMessages(selectedId!, undefined, { query: { enabled: selectedId !== null, refetchInterval: selectedId !== null ? 3000 : false } });
  const rawMsgs = (messagesData as any);
  const msgList: any[] = rawMsgs?.messages || rawMsgs?.data || (Array.isArray(rawMsgs) ? rawMsgs : []);

  const sendMsg = useSendMessage();
  const closeTicket = useCloseTicket();

  const selectedTicket = ticketList.find((t: any) => t.id === selectedId);

  // Count unread
  const totalUnread = ticketList.filter((t: any) => t.unreadMessages > 0).length;

  const filtered = ticketList.filter((t: any) => {
    const name = t.contact?.name || t.contact?.number || "";
    if (search && !name.toLowerCase().includes(search.toLowerCase()) && !name.includes(search)) return false;
    if (tab === "nao-lidas" && t.unreadMessages === 0) return false;
    return true;
  });

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList.length]);

  const handleSend = async () => {
    if (!message.trim() || !selectedId) return;
    await sendMsg.mutateAsync({ ticketId: selectedId, data: { body: message, fromMe: true, mediaUrl: "" } });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    setMessage("");
    setShowQuickReplies(false);
  };

  const handleMessageChange = (v: string) => {
    setMessage(v);
    setShowQuickReplies(v.startsWith("/"));
  };

  const applyQuickReply = (msg: string) => {
    setMessage(msg);
    setShowQuickReplies(false);
  };

  const handleClose = async () => {
    if (!selectedId || !confirm("Encerrar esta conversa?")) return;
    await closeTicket.mutateAsync({ id: selectedId } as any);
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setSelectedId(null);
  };

  const handleTabChange = (t: Tab) => {
    setTab(t);
    setSelectedId(null); // Fechar conversa ao trocar aba
    setShowInfo(false);
  };

  const handleMsgContextMenu = (e: React.MouseEvent, msgId: number) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, msgId });
  };

  return (
    <div className="flex h-full bg-[#0d0f10]">
      {ctxMenu && selectedId && (
        <MessageContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          msgId={ctxMenu.msgId}
          ticketId={selectedId}
          onClose={() => setCtxMenu(null)}
        />
      )}

      {/* Left panel */}
      <div className="w-[270px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
          <h2 className="font-semibold text-white text-base">Conversas</h2>
          <div className="flex items-center gap-1.5">
            <button className="text-zinc-400 hover:text-white"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="px-3 py-2 border-b border-white/5">
          <div className="relative mb-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Buscar conversa..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex gap-1">
            {(["todos", "nao-lidas", "grupos"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => handleTabChange(t)}
                className={cn("text-xs px-3 py-1 rounded-full font-medium relative transition-colors", tab === t ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white")}
              >
                {t === "todos" ? "Todos" : t === "nao-lidas" ? "Não lidas" : "Grupos"}
                {/* Unread badge always visible on Todos */}
                {t === "todos" && totalUnread > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 bg-red-500 rounded-full text-[9px] flex items-center justify-center text-white font-bold leading-none">
                    {totalUnread}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-xs text-zinc-600">Nenhuma conversa</div>
          ) : (
            filtered.map((ticket: any) => {
              const name = ticket.contact?.name || ticket.contact?.number || `#${ticket.id}`;
              const isSelected = selectedId === ticket.id;
              const unread = ticket.unreadMessages > 0;
              return (
                <button
                  key={ticket.id}
                  onClick={() => { setSelectedId(ticket.id); setShowInfo(false); }}
                  className={cn(
                    "w-full flex items-start gap-3 px-3 py-3 border-b border-white/5 hover:bg-white/[0.03] transition-colors text-left",
                    isSelected && "bg-white/5",
                    unread && !isSelected && "bg-red-500/[0.04]"
                  )}
                >
                  <div className="relative flex-shrink-0">
                    <ContactAvatar contactId={ticket.contact?.id} name={name} unread={unread} />
                    {(ticket.whatsappId || ticket.contact?.channel === "whatsapp") && (
                      <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 bg-[#25D366] rounded-full flex items-center justify-center">
                        <span className="text-white text-[8px] font-bold">W</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs truncate", unread ? "font-bold text-white" : "font-semibold text-white/80")}>{name}</span>
                      <span className="text-[10px] text-zinc-500 flex-shrink-0 ml-1">{timeStr(ticket.updatedAt || ticket.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className={cn("text-[11px] truncate", unread ? "text-zinc-300" : "text-zinc-500")}>{ticket.lastMessage || "clique para ver"}</span>
                      {unread && (
                        <span className="h-4 min-w-[16px] px-1 bg-red-500 rounded-full text-[10px] flex items-center justify-center text-white font-bold flex-shrink-0 ml-1">
                          {ticket.unreadMessages}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat area */}
      {!selectedTicket ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div className="h-16 w-16 rounded-full bg-[#22c55e]/10 flex items-center justify-center">
            <MessageSquare className="h-8 w-8 text-[#22c55e]/50" />
          </div>
          <p className="text-sm text-zinc-500">Selecione uma conversa para começar</p>
          <p className="text-xs text-zinc-600">{ticketList.length} conversa{ticketList.length !== 1 ? "s" : ""} disponíve{ticketList.length !== 1 ? "is" : "l"}</p>
        </div>
      ) : (
        <>
          <div className="flex-1 flex flex-col min-w-0">
            {/* Chat header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
              <button onClick={() => setShowInfo(!showInfo)} className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity text-left">
                <ContactAvatar contactId={selectedTicket.contact?.id} name={selectedTicket.contact?.name || selectedTicket.contact?.number || "#"} size="md" />
                <div>
                  <div className="text-sm font-semibold text-white">{selectedTicket.contact?.name || selectedTicket.contact?.number || `Ticket #${selectedTicket.id}`}</div>
                  <div className="text-xs text-[#22c55e]">Online</div>
                </div>
              </button>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Buscar"><Search className="h-4 w-4" /></button>
                <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Ligar" onClick={() => selectedTicket.contact?.number && window.open(`tel:${selectedTicket.contact.number}`)}><Phone className="h-4 w-4" /></button>
                <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Transferir"><ArrowLeftRight className="h-4 w-4" /></button>
                <button onClick={handleClose} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors ml-1">Encerrar</button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {msgList.length === 0 && (
                <div className="flex items-center justify-center h-20 text-xs text-zinc-600">Nenhuma mensagem ainda</div>
              )}
              {msgList.map((msg: any) => (
                <div
                  key={msg.id}
                  className={cn("flex group", msg.fromMe ? "justify-end" : "justify-start")}
                  onContextMenu={(e) => handleMsgContextMenu(e, msg.id)}
                >
                  <div className="relative">
                    <div className={cn("max-w-[70%] rounded-2xl px-3 py-2 text-sm cursor-default", msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm")}>
                      <span>{msg.body}</span>
                      <span className={cn("text-[10px] ml-2 whitespace-nowrap", msg.fromMe ? "text-black/60" : "text-zinc-500")}>
                        {timeStr(msg.createdAt || new Date().toISOString())}
                        {msg.fromMe && <CheckMarks />}
                      </span>
                    </div>
                    {/* Context menu button on hover */}
                    <button
                      className={cn("absolute top-1 opacity-0 group-hover:opacity-100 transition-opacity h-5 w-5 flex items-center justify-center rounded bg-black/30 text-zinc-400 hover:text-white", msg.fromMe ? "-left-6" : "-right-6")}
                      onClick={(e) => { e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY, msgId: msg.id }); }}
                    >
                      <MoreVertical className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-white/5">
              {showQuickReplies && filteredQR.length > 0 && (
                <div className="mb-2 bg-[#111214] border border-white/10 rounded-xl overflow-hidden shadow-xl">
                  <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/5">
                    <Zap className="h-3 w-3 text-[#22c55e]" />
                    <span className="text-xs text-zinc-400">Respostas rápidas</span>
                  </div>
                  {filteredQR.slice(0, 6).map((r: any) => (
                    <button key={r.id} onClick={() => applyQuickReply(r.message)} className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-white/5 transition-colors text-left">
                      <span className="text-xs font-mono bg-[#22c55e]/10 text-[#22c55e] px-1.5 py-0.5 rounded flex-shrink-0">/{r.shortcut}</span>
                      <span className="text-sm text-zinc-300 truncate">{r.message}</span>
                    </button>
                  ))}
                </div>
              )}
              {showQuickReplies && allQuickReplies.length === 0 && (
                <div className="mb-2 bg-[#111214] border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-600">
                  Nenhuma resposta rápida. Configure em Configurações → Mensagens Rápidas.
                </div>
              )}
              <div className="flex items-center gap-2 bg-[#1a1c1e] rounded-xl px-3 py-2 border border-white/5 focus-within:border-[#22c55e]/30 transition-colors">
                <button className="text-zinc-500 hover:text-zinc-300 flex-shrink-0"><Smile className="h-5 w-5" /></button>
                <button className="text-zinc-500 hover:text-zinc-300 flex-shrink-0"><Paperclip className="h-5 w-5" /></button>
                <input
                  className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 outline-none"
                  placeholder="Digite uma mensagem ou / para atalhos"
                  value={message}
                  onChange={e => handleMessageChange(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Escape") setShowQuickReplies(false);
                    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
                  }}
                />
                <button
                  onClick={handleSend}
                  disabled={!message.trim() || sendMsg.isPending}
                  className="h-8 w-8 flex items-center justify-center bg-[#22c55e] rounded-full text-black hover:bg-[#16a34a] disabled:opacity-50 transition-colors flex-shrink-0"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {showInfo && <InfoPanel contact={selectedTicket.contact} onClose={() => setShowInfo(false)} />}
        </>
      )}
    </div>
  );
}
