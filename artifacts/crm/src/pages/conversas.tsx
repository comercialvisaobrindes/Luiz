import { useState, useRef, useEffect, useMemo } from "react";
import {
  useListTickets, useListMessages, useSendMessage, useListQuickReplies, useListUsers, useListQueues,
  useListTags, getListMessagesQueryKey, getListTicketsQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search, MessageSquare, Send, Paperclip, Phone, ArrowLeftRight, X, Plus,
  Smile, ChevronRight, Calendar, Zap, BellOff, MoreVertical,
  CheckCheck, Clock, Inbox, XCircle, UserCheck, Bot, UsersRound, Tag, Check,
  ExternalLink, Trash2, Mic, MicOff, SearchCode, Briefcase, AlertTriangle,
  File, Image, Volume2, Video, Download, UserPlus, Users, Eye,
  CalendarClock, History, AlertCircle, Globe, Captions, Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import EmojiPicker from "emoji-picker-react";
import { useAuth } from "@/hooks/use-auth";

type MainTab = "abertas" | "encerradas" | "grupos";

const TOKEN = () => localStorage.getItem("crm_token") || "";

function authFetch(path: string, init: RequestInit = {}) {
  return fetch(`/api${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json", ...(init.headers || {}) },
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

function slaStr(lastCustomerMessageAt: string | null | undefined): { text: string; level: "ok" | "warn" | "danger" } | null {
  if (!lastCustomerMessageAt) return null;
  try {
    const ms = Date.now() - new Date(lastCustomerMessageAt).getTime();
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return null;
    const hours = Math.floor(mins / 60);
    const text = hours < 24 ? `${hours}h sem resposta` : `${Math.floor(hours / 24)}d sem resposta`;
    return { text, level: hours >= 4 ? "danger" : "warn" };
  } catch { return null; }
}

function ContactAvatar({ contactId, name, size = "md", unread = false }: { contactId?: number; name: string; size?: "sm" | "md" | "lg"; unread?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const sz = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-16 w-16 text-2xl" : "h-9 w-9 text-sm";
  if (contactId && !imgFailed) {
    return (
      <div className={cn("rounded-full overflow-hidden flex-shrink-0 bg-[#22c55e]/20 relative", sz)}>
        <img
          src={`/api/contacts/${contactId}/profile-picture`}
          alt={name}
          className="absolute inset-0 w-full h-full object-cover object-center block"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }
  return (
    <div
      className={cn("rounded-full flex items-center justify-center font-bold flex-shrink-0 text-white bg-gradient-to-br", sz, unread ? "from-[#22c55e] to-[#15803d]" : "from-[#22c55e]/35 to-[#15803d]/45")}
      style={unread ? { boxShadow: "0 0 8px rgba(34,197,94,0.35)" } : undefined}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

// ─── Image Lightbox ────────────────────────────────────────────────────────────
function ImageLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[999] bg-black/90 flex items-center justify-center" onClick={onClose}>
      <button className="absolute top-4 right-4 h-10 w-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors" onClick={onClose}>
        <X className="h-5 w-5" />
      </button>
      <a href={src} download className="absolute top-4 right-16 h-10 w-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors" onClick={e => e.stopPropagation()} title="Baixar">
        <Download className="h-5 w-5" />
      </a>
      <img src={src} alt="imagem" className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl shadow-2xl" onClick={e => e.stopPropagation()} />
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns a clean display name for a ticket contact.
 *  If the stored name still looks like a raw WhatsApp JID (e.g. "1203...@g.us")
 *  it strips the @suffix so agents see a readable string while the backend fixes it. */
function ticketDisplayName(ticket: any): string {
  const raw: string = ticket.contact?.name || "";
  // Strip WhatsApp JID suffixes that sometimes leak as contact names
  const cleaned = raw.replace(/@s\.whatsapp\.net$/, "").replace(/@g\.us$/, "").replace(/@lid$/, "").trim();
  if (ticket.isGroup) return cleaned || `Grupo #${ticket.id}`;
  return cleaned || ticket.contact?.number || `#${ticket.id}`;
}

// ─── Spy Modal ────────────────────────────────────────────────────────────────
function SpyModal({ ticket, onClose }: { ticket: any; onClose: () => void }) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const name = ticketDisplayName(ticket);

  // Fetch all messages, polling every 5s — does NOT call mark-read
  const { data: messagesData, isLoading } = useQuery({
    queryKey: ["spy-messages", ticket.id],
    queryFn: async () => {
      const res = await authFetch(`/tickets/${ticket.id}/messages?limit=999`);
      return res.json();
    },
    refetchInterval: 5000,
    staleTime: 0,
  });

  const raw = messagesData as any;
  const msgs: any[] = raw?.messages || raw?.data || (Array.isArray(raw) ? raw : []);

  // Scroll to bottom whenever messages load/update
  useEffect(() => {
    if (msgs.length > 0) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    }
  }, [msgs.length]);

  // Close on Escape
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative bg-[#111318] rounded-2xl shadow-2xl flex flex-col w-full max-w-lg"
        style={{ maxHeight: "80vh", minHeight: "400px" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 rounded-t-2xl bg-[#0d0f10]">
          <div className="relative flex-shrink-0">
            <ContactAvatar contactId={ticket.contact?.id} name={name} />
            {ticket.whatsappId && (
              <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 bg-[#25D366] rounded-full flex items-center justify-center">
                <span className="text-white text-[7px] font-bold">W</span>
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-white truncate">{name}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded-full flex items-center gap-1">
                <Eye className="h-2.5 w-2.5" /> Modo Espiar — somente leitura
              </span>
              {ticket.queue && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: (ticket.queue.color || "#22c55e") + "20", color: ticket.queue.color || "#22c55e" }}>
                  {ticket.queue.name}
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-zinc-400 hover:text-white transition-colors flex-shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2" style={{ background: "linear-gradient(to bottom, #0b0d12, #0d0f14)" }}>
          {isLoading && (
            <div className="flex items-center justify-center h-20">
              <div className="h-5 w-5 rounded-full border-2 border-purple-400/40 border-t-purple-400 animate-spin" />
            </div>
          )}
          {!isLoading && msgs.length === 0 && (
            <div className="flex flex-col items-center justify-center h-20 gap-2">
              <MessageSquare className="h-6 w-6 text-zinc-700" />
              <p className="text-xs text-zinc-600">Nenhuma mensagem</p>
            </div>
          )}
          {msgs.map((msg: any) => {
            const isMedia = msg.mediaType && !["chat", "text"].includes(msg.mediaType) && (msg.mediaUrl || msg.body?.startsWith("["));
            return (
              <div key={msg.id} className={cn("flex", msg.fromMe ? "justify-end" : "justify-start")}>
                <div className={cn(
                  "max-w-[78%] rounded-2xl px-3 py-2 text-sm",
                  msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm"
                )}>
                  {isMedia ? (
                    <MediaBubble msg={msg} fromMe={msg.fromMe} />
                  ) : (
                    <span className="break-words whitespace-pre-wrap">{msg.body}</span>
                  )}
                  <div className={cn("text-[10px] mt-1 flex items-center justify-end gap-0.5", msg.fromMe ? "text-black/60" : "text-zinc-500")}>
                    {timeStr(msg.createdAt)}
                    {msg.fromMe && <CheckCheck className="h-3 w-3 ml-0.5" />}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/5 rounded-b-2xl bg-[#0d0f10] flex items-center justify-between">
          <p className="text-[11px] text-zinc-600 flex items-center gap-1.5">
            <Eye className="h-3 w-3 text-purple-500" />
            O cliente não sabe que você leu esta conversa
          </p>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm font-medium bg-[#1a1c1e] border border-white/10 hover:border-white/20 text-zinc-300 hover:text-white rounded-xl transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Media Bubble ─────────────────────────────────────────────────────────────
function MediaBubble({ msg, fromMe }: { msg: any; fromMe: boolean }) {
  const [lightbox, setLightbox] = useState(false);
  const textCls = fromMe ? "text-black/60" : "text-zinc-400";
  const mt = msg.mediaType;

  // Helper: download button
  const DownloadBtn = ({ url, filename }: { url: string; filename?: string }) => (
    <a
      href={url}
      download={filename || true}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("flex items-center gap-1 text-[10px] font-medium mt-1 hover:underline", fromMe ? "text-black/60" : "text-zinc-400")}
      onClick={e => e.stopPropagation()}
    >
      <Download className="h-3 w-3" /> Baixar
    </a>
  );

  if (mt === "image") {
    if (!msg.mediaUrl) {
      return (
        <div className="flex items-center gap-2">
          <Image className={cn("h-4 w-4 flex-shrink-0", textCls)} />
          <span className="text-sm text-zinc-400 italic">Imagem (não disponível)</span>
        </div>
      );
    }
    return (
      <>
        {lightbox && <ImageLightbox src={msg.mediaUrl} onClose={() => setLightbox(false)} />}
        <div>
          <div className="relative group/img inline-block">
            <img
              src={msg.mediaUrl}
              alt="imagem"
              className="rounded-xl max-w-[240px] max-h-52 object-cover cursor-zoom-in"
              onClick={() => setLightbox(true)}
            />
            <div className="absolute inset-0 rounded-xl bg-black/0 group-hover/img:bg-black/20 transition-colors flex items-center justify-center">
              <div className="opacity-0 group-hover/img:opacity-100 transition-opacity flex gap-2">
                <button onClick={() => setLightbox(true)} className="h-8 w-8 bg-black/60 rounded-full flex items-center justify-center text-white" title="Ver imagem">
                  <Image className="h-4 w-4" />
                </button>
                <a href={msg.mediaUrl} download className="h-8 w-8 bg-black/60 rounded-full flex items-center justify-center text-white" title="Baixar" onClick={e => e.stopPropagation()}>
                  <Download className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
          {msg.body && !["[imagem]", "imagem"].includes(msg.body) && (
            <p className="text-sm break-words mt-1">{msg.body}</p>
          )}
        </div>
      </>
    );
  }

  if (mt === "audio") {
    if (!msg.mediaUrl) {
      return (
        <div className="flex items-center gap-2">
          <Volume2 className={cn("h-4 w-4 flex-shrink-0", textCls)} />
          <span className="text-sm text-zinc-400 italic">Áudio (não disponível)</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-1 min-w-[180px]">
        <div className="flex items-center gap-2">
          <Volume2 className={cn("h-4 w-4 flex-shrink-0", fromMe ? "text-black/70" : "text-[#22c55e]")} />
          <audio controls className="flex-1 h-8 min-w-[160px]" style={{ filter: fromMe ? "invert(1) sepia(1) saturate(5) hue-rotate(120deg)" : undefined }}>
            <source src={msg.mediaUrl} />
            Seu navegador não suporta áudio.
          </audio>
        </div>
        {msg.transcription && (
          <div className={cn("flex items-start gap-1.5 px-2 py-1.5 rounded-lg text-[11px] leading-snug mt-0.5", fromMe ? "bg-black/10 text-black/70" : "bg-white/5 text-zinc-400")}>
            <Captions className="h-3 w-3 flex-shrink-0 mt-0.5 opacity-60" />
            <span className="italic">{msg.transcription}</span>
          </div>
        )}
        <DownloadBtn url={msg.mediaUrl} filename="audio.ogg" />
      </div>
    );
  }

  if (mt === "video") {
    if (!msg.mediaUrl) {
      return (
        <div className="flex items-center gap-2">
          <Video className={cn("h-4 w-4 flex-shrink-0", textCls)} />
          <span className="text-sm text-zinc-400 italic">Vídeo (não disponível)</span>
        </div>
      );
    }
    return (
      <div>
        <video src={msg.mediaUrl} controls className="rounded-xl max-w-[240px] max-h-52" />
        {msg.body && !["[vídeo]", "vídeo"].includes(msg.body) && <p className="text-sm break-words mt-1">{msg.body}</p>}
        <DownloadBtn url={msg.mediaUrl} filename="video.mp4" />
      </div>
    );
  }

  if (mt === "document" || mt === "file") {
    if (!msg.mediaUrl) {
      return (
        <div className={cn("flex items-center gap-2", fromMe ? "text-black" : "text-zinc-200")}>
          <File className="h-4 w-4 flex-shrink-0" />
          <span className="text-sm">{msg.body || "Documento"}</span>
        </div>
      );
    }
    return (
      <div className={cn("flex items-center gap-2 min-w-[180px]", fromMe ? "text-black" : "text-zinc-200")}>
        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0", fromMe ? "bg-black/10" : "bg-white/10")}>
          <File className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{msg.body || "Documento"}</div>
          <a href={msg.mediaUrl} download target="_blank" rel="noopener noreferrer" className={cn("text-[10px] hover:underline flex items-center gap-1", textCls)}>
            <Download className="h-3 w-3" /> Baixar arquivo
          </a>
        </div>
      </div>
    );
  }

  if (mt === "sticker" && msg.mediaUrl) {
    return <img src={msg.mediaUrl} alt="sticker" className="max-w-[120px] max-h-24 object-contain" />;
  }

  // Fallback: icon + text
  const iconMap: Record<string, any> = { image: Image, audio: Volume2, video: Video };
  const Icon = iconMap[mt];
  return (
    <div className="flex items-center gap-1.5">
      {Icon ? <Icon className={cn("h-4 w-4 flex-shrink-0", textCls)} /> : null}
      <span className="break-words">{msg.body}</span>
    </div>
  );
}

// ─── New Contact/Conversation Modal ───────────────────────────────────────────
function NewContactModal({ onClose, onCreated }: { onClose: () => void; onCreated: (ticket: any) => void }) {
  const [mode, setMode] = useState<"search" | "new">("search");
  const [contactSearch, setContactSearch] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const { data: contactsData } = useQuery({
    queryKey: ["/api/contacts", contactSearch],
    queryFn: () => authFetch(`/contacts?search=${encodeURIComponent(contactSearch)}&limit=20`).then(r => r.json()),
    enabled: mode === "search",
  });
  const contacts: any[] = (contactsData as any)?.contacts || (contactsData as any)?.data || (Array.isArray(contactsData) ? contactsData : []);

  const openTicketForContact = async (contact: any) => {
    setSaving(true);
    setError("");
    try {
      // Check if open ticket already exists for this contact
      const tRes = await authFetch("/tickets", { method: "POST", body: JSON.stringify({ contactId: contact.id, channel: "whatsapp" }) });
      if (!tRes.ok) { setError("Erro ao abrir conversa"); return; }
      const ticket = await tRes.json();
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      onCreated(ticket);
      onClose();
    } catch { setError("Erro inesperado"); }
    finally { setSaving(false); }
  };

  const handleCreate = async () => {
    if (!form.name.trim() || !form.phone.trim()) { setError("Nome e telefone são obrigatórios"); return; }
    setSaving(true);
    setError("");
    try {
      const cRes = await authFetch("/contacts", {
        method: "POST",
        body: JSON.stringify({ name: form.name.trim(), number: form.phone.replace(/\D/g, ""), email: form.email.trim() || undefined }),
      });
      if (!cRes.ok) { const e = await cRes.json().catch(() => ({})); setError(e.error || "Erro ao criar contato"); return; }
      const contact = await cRes.json();
      await openTicketForContact(contact);
    } catch { setError("Erro inesperado"); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[440px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="font-bold text-white text-base">Nova Conversa</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>

        {/* Mode switcher */}
        <div className="flex border-b border-white/5">
          <button onClick={() => setMode("search")} className={cn("flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors border-b-2", mode === "search" ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-500 hover:text-white")}>
            <Users className="h-4 w-4" /> Buscar contato
          </button>
          <button onClick={() => setMode("new")} className={cn("flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors border-b-2", mode === "new" ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-500 hover:text-white")}>
            <UserPlus className="h-4 w-4" /> Novo contato
          </button>
        </div>

        <div className="p-5">
          {error && <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4"><AlertTriangle className="h-3.5 w-3.5" />{error}</div>}

          {mode === "search" ? (
            <>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                <input autoFocus className="w-full bg-[#111214] border border-white/8 rounded-xl pl-9 pr-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Nome, número ou e-mail..." value={contactSearch} onChange={e => setContactSearch(e.target.value)} />
              </div>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {contacts.length === 0 && contactSearch && (
                  <div className="text-xs text-zinc-600 text-center py-6">Nenhum contato encontrado. <button onClick={() => setMode("new")} className="text-[#22c55e] hover:underline">Criar novo</button></div>
                )}
                {contacts.length === 0 && !contactSearch && (
                  <div className="text-xs text-zinc-600 text-center py-6">Digite para buscar entre seus contatos</div>
                )}
                {contacts.map((c: any) => (
                  <button key={c.id} onClick={() => openTicketForContact(c)} disabled={saving} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors text-left">
                    <div className="h-8 w-8 rounded-full bg-[#22c55e]/20 flex items-center justify-center font-bold text-[#22c55e] text-sm flex-shrink-0">{(c.name || c.number).charAt(0).toUpperCase()}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">{c.name || c.number}</div>
                      <div className="text-xs text-zinc-500">{c.number}</div>
                    </div>
                    <MessageSquare className="h-4 w-4 text-zinc-600 flex-shrink-0" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1">Nome *</label>
                <input autoFocus className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Nome do cliente" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1">Telefone *</label>
                <input className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="5511999999999" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-zinc-400 font-medium block mb-1">E-mail</label>
                <input className="w-full bg-[#111214] border border-white/8 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="email@exemplo.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={() => setMode("search")} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700">Voltar</button>
                <button onClick={handleCreate} disabled={saving} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
                  {saving ? "Criando..." : "Criar e Abrir Conversa"}
                </button>
              </div>
            </div>
          )}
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
  const [error, setError] = useState("");
  const [, navigate] = useLocation();
  const selectedColumn = columns.find((c: any) => String(c.id) === form.columnId);

  const handleSave = async () => {
    if (!form.columnId) return;
    setError("");
    setSaving(true);
    try {
      const res = await authFetch("/crm/deals", {
        method: "POST",
        body: JSON.stringify({
          contactName: ticket.contact?.name || ticket.contact?.number || "Sem nome",
          phone: ticket.contact?.number || "",
          email: ticket.contact?.email || "",
          value: form.value ? parseFloat(form.value) : 0,
          origin: ticket.channel || "whatsapp",
          columnId: parseInt(form.columnId, 10),
          contactId: ticket.contact?.id || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError((data as any)?.error || `Erro ao criar card (${res.status})`);
        return;
      }
      setDone(true);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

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
                  <p className="text-xs text-zinc-500 mt-0.5">{ticket.contact?.name || ticket.contact?.number} adicionado em <span className="text-zinc-300 font-medium">{selectedColumn?.title}</span></p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={onClose} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a]">Continuar conversa</button>
                <button onClick={() => { onClose(); navigate("/crm"); }} className="flex items-center gap-1.5 px-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 whitespace-nowrap">Ver no CRM <ExternalLink className="h-3.5 w-3.5" /></button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 p-3 bg-white/3 rounded-xl border border-white/5">
                <ContactAvatar contactId={ticket.contact?.id} name={ticket.contact?.name || "#"} size="sm" />
                <div><div className="text-sm font-medium text-white">{ticket.contact?.name || ticket.contact?.number}</div><div className="text-xs text-zinc-500">{ticket.contact?.number}</div></div>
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
              {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">{error}</div>}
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

// ─── Database Library Modal ───────────────────────────────────────────────────
type DbTab = "mensagem" | "foto" | "video" | "documento" | "gabarito";

const DB_TABS: { id: DbTab; label: string; icon: React.ElementType }[] = [
  { id: "mensagem",  label: "Mensagens",  icon: MessageSquare },
  { id: "foto",      label: "Fotos",      icon: Image },
  { id: "video",     label: "Vídeos",     icon: Video },
  { id: "documento", label: "Documentos", icon: File },
  { id: "gabarito",  label: "Gabaritos",  icon: Paperclip },
];

function FileLibraryModal({ onSelect, onClose }: { onSelect: (item: any) => void; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<DbTab>("mensagem");
  const { data, isLoading } = useQuery({
    queryKey: ["db-library", activeTab],
    queryFn: () => authFetch(`/database-items?type=${activeTab}`).then(r => r.json()),
  });
  const items: any[] = Array.isArray(data) ? data : [];
  const isImage = (item: any) => item.type === "foto" || item.mimeType?.startsWith("image/");

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[540px] max-h-[580px] shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 flex-shrink-0">
          <h2 className="font-bold text-white text-sm">Base de Dados</h2>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>
        {/* Tabs */}
        <div className="flex border-b border-white/5 flex-shrink-0 overflow-x-auto">
          {DB_TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors",
                activeTab === t.id
                  ? "border-[#22c55e] text-[#22c55e]"
                  : "border-transparent text-zinc-500 hover:text-zinc-300"
              )}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>
        {/* List */}
        <div className="flex-1 overflow-y-auto p-3">
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-[#111214] rounded-xl animate-pulse" />)}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-2 text-zinc-600">
              <File className="h-8 w-8" />
              <p className="text-xs text-center">Nenhum item cadastrado nessa categoria.</p>
            </div>
          ) : activeTab === "foto" ? (
            <div className="grid grid-cols-3 gap-2">
              {items.map((item: any) => (
                <button
                  key={item.id}
                  onClick={() => { onSelect(item); onClose(); }}
                  className="rounded-xl overflow-hidden border border-white/5 hover:border-[#22c55e]/40 transition-all group aspect-square bg-black/20 flex items-center justify-center"
                >
                  {item.url ? (
                    <img src={item.url} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  ) : (
                    <Image className="h-8 w-8 text-zinc-600" />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              {items.map((item: any) => (
                <button
                  key={item.id}
                  onClick={() => { onSelect(item); onClose(); }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 border border-white/5 hover:border-[#22c55e]/30 transition-all text-left"
                >
                  {activeTab === "mensagem" ? (
                    <MessageSquare className="h-4 w-4 text-blue-400 flex-shrink-0" />
                  ) : (
                    <File className="h-4 w-4 text-zinc-400 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white truncate font-medium">{item.title}</div>
                    <div className="text-xs text-zinc-500 truncate">
                      {activeTab === "mensagem" ? item.content : item.filename}
                    </div>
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

  // Only show agents that are NOT admin (or filter by search)
  const filteredUsers = users.filter((u: any) =>
    (!agentSearch || u.name.toLowerCase().includes(agentSearch.toLowerCase()))
  );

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
              <input autoFocus className="w-full bg-[#111214] border border-white/8 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Buscar agente..." value={agentSearch} onChange={e => setAgentSearch(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {mode === "agent" && filteredUsers.map((u: any) => (
              <button key={u.id} onClick={() => setSelected(u.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors border", selected === u.id ? "bg-[#22c55e]/10 border-[#22c55e]/30" : "hover:bg-white/5 border-transparent")}>
                <div className="h-8 w-8 rounded-full bg-[#22c55e]/10 flex items-center justify-center text-[#22c55e] font-bold text-sm flex-shrink-0">{u.name.charAt(0)}</div>
                <div><div className="text-sm font-medium text-white">{u.name}</div><div className="text-xs text-zinc-500">{u.profile}</div></div>
                <div className={cn("h-2 w-2 rounded-full ml-auto flex-shrink-0", u.status === "online" ? "bg-[#22c55e]" : u.status === "busy" ? "bg-yellow-400" : "bg-zinc-500")} />
              </button>
            ))}
            {mode === "queue" && queues.map((q: any) => (
              <button key={q.id} onClick={() => setSelected(q.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors border", selected === q.id ? "bg-[#22c55e]/10 border-[#22c55e]/30" : "hover:bg-white/5 border-transparent")}>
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

// ─── Google-style Appointment Form ────────────────────────────────────────────
function AppointmentForm({ contactId, contactName, onClose, onSaved }: { contactId: number | null; contactName: string; onClose: () => void; onSaved: () => void }) {
  const today = new Date().toISOString().split("T")[0];
  const nowTime = new Date().toTimeString().slice(0, 5);
  const [form, setForm] = useState({ title: "", description: "", date: today, time: nowTime });
  const [saving, setSaving] = useState(false);

  // Get current user name
  const { data: meData } = useQuery({ queryKey: ["/api/auth/me"], queryFn: () => authFetch("/auth/me").then(r => r.json()) });
  const userName = (meData as any)?.name || "Agente";

  const handleSave = async () => {
    if (!form.title || !form.date || !form.time) return;
    setSaving(true);
    await authFetch("/appointments", {
      method: "POST",
      body: JSON.stringify({ ...form, contactId }),
    });
    setSaving(false);
    onSaved();
    onClose();
  };

  const formattedDate = form.date ? new Date(form.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl w-[480px] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Google calendar header */}
        <div className="bg-[#1967D2] px-6 py-4 text-white">
          <div className="text-xs opacity-70 uppercase tracking-widest font-medium mb-1">Novo agendamento</div>
          <input
            autoFocus
            className="w-full bg-transparent border-b border-white/30 text-white text-xl font-light placeholder:text-white/50 outline-none pb-1 focus:border-white/60 transition-colors"
            placeholder="Adicionar título"
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="p-5 space-y-4">
          {/* Date and time row */}
          <div className="flex items-center gap-3">
            <Calendar className="h-5 w-5 text-zinc-400 flex-shrink-0" />
            <div className="flex-1">
              <div className="text-sm text-zinc-700 font-medium">{formattedDate || "Selecione uma data"}</div>
              <div className="flex items-center gap-2 mt-1">
                <input type="date" className="text-sm text-zinc-600 outline-none border border-zinc-200 rounded-lg px-2 py-1 focus:border-[#1967D2] transition-colors" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                <Clock className="h-4 w-4 text-zinc-400" />
                <input type="time" className="text-sm text-zinc-600 outline-none border border-zinc-200 rounded-lg px-2 py-1 focus:border-[#1967D2] transition-colors" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="flex items-center gap-3">
            <div className="h-5 w-5 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <span className="text-[10px] text-blue-600 font-bold">{contactName.charAt(0).toUpperCase()}</span>
            </div>
            <div className="text-sm text-zinc-700">{contactName}</div>
          </div>

          {/* Responsible */}
          <div className="flex items-center gap-3">
            <UserCheck className="h-5 w-5 text-zinc-400 flex-shrink-0" />
            <div className="text-sm text-zinc-700">{userName} (responsável)</div>
          </div>

          {/* Description */}
          <div className="flex items-start gap-3">
            <div className="mt-1 h-5 w-5 flex items-center justify-center flex-shrink-0">
              <div className="h-4 w-4 rounded border-2 border-zinc-300" />
            </div>
            <textarea
              className="flex-1 text-sm text-zinc-700 outline-none border border-zinc-200 rounded-lg px-3 py-2 resize-none focus:border-[#1967D2] transition-colors"
              rows={2}
              placeholder="Adicionar descrição"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <div className="flex items-center justify-between px-5 py-4 border-t border-zinc-100">
          <button onClick={onClose} className="text-sm text-zinc-600 hover:text-zinc-800 font-medium px-4 py-2 rounded-lg hover:bg-zinc-100 transition-colors">Cancelar</button>
          <button onClick={handleSave} disabled={saving || !form.title.trim()} className="text-sm text-white font-medium px-5 py-2 bg-[#1967D2] rounded-lg hover:bg-[#1558B0] disabled:opacity-40 transition-colors">
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Info Panel ───────────────────────────────────────────────────────────────
function InfoPanel({ ticket, onClose, onTagsChanged }: { ticket: any; onClose: () => void; onTagsChanged?: () => void }) {
  const contact = ticket?.contact;
  const [tab, setTab] = useState<"contact" | "notes" | "schedule" | "history">("contact");
  const [contactHistory, setContactHistory] = useState<any[]>([]);
  const [tagIds, setTagIds] = useState<number[]>(ticket?.tagIds || []);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [showApptForm, setShowApptForm] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const { data: tagsData } = useListTags();
  const allTags = (tagsData as any) || [];
  const name = contact?.name || contact?.number || "";
  const [, navigate] = useLocation();

  const handleSaveName = async () => {
    if (!nameInput.trim() || !contact?.id) return;
    setSavingName(true);
    const res = await authFetch(`/contacts/${contact.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: nameInput.trim() }),
    });
    if (res.ok) {
      contact.name = nameInput.trim();
      onTagsChanged?.();
    }
    setSavingName(false);
    setEditingName(false);
  };

  // Notes
  const [notes, setNotes] = useState<any[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Schedule
  const [appts, setAppts] = useState<any[]>([]);

  useEffect(() => {
    if (tab === "notes") loadNotes();
    if (tab === "schedule") loadAppts();
    if (tab === "history" && contact?.id) loadHistory();
  }, [tab, ticket?.id]);

  const loadHistory = async () => {
    if (!contact?.id) return;
    const res = await authFetch(`/tickets?contactId=${contact.id}&status=open,pending,closed&limit=20`);
    if (res.ok) {
      const data = await res.json();
      setContactHistory((data.tickets || []).filter((t: any) => t.id !== ticket?.id));
    }
  };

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
    <>
      {showApptForm && (
        <AppointmentForm
          contactId={contact?.id || null}
          contactName={name}
          onClose={() => setShowApptForm(false)}
          onSaved={loadAppts}
        />
      )}
      <div className="w-[295px] flex-shrink-0 border-l border-white/5 bg-[#111214] flex flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <div className="flex gap-1">
            {([{ id: "contact", label: "Contato" }, { id: "notes", label: "Notas" }, { id: "schedule", label: "Agenda" }, { id: "history", label: "Histórico" }] as const).map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={cn("text-[11px] font-medium px-2.5 py-1 rounded-md transition-colors", tab === t.id ? "text-white bg-white/10" : "text-zinc-500 hover:text-white")}>
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={onClose}><X className="h-4 w-4 text-zinc-400 hover:text-white" /></button>
        </div>

        {/* CONTACT TAB */}
        {tab === "contact" && (
          <>
            <div className="flex flex-col items-center py-5 px-4 border-b border-white/5 relative">
              <ContactAvatar contactId={contact?.id} name={name} size="lg" />
              {contact?.id && (
                <button onClick={() => navigate(`/contatos?id=${contact.id}`)} className="absolute top-3 right-3 h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-600 hover:text-[#22c55e] transition-colors">
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
              {editingName ? (
                <div className="mt-2 flex items-center gap-1 w-full px-2">
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") handleSaveName(); if (e.key === "Escape") setEditingName(false); }}
                    className="flex-1 bg-[#0d0f10] border border-[#22c55e]/40 rounded-lg px-2 py-1 text-sm text-white text-center outline-none"
                    placeholder="Nome do contato"
                  />
                  <button onClick={handleSaveName} disabled={savingName} className="text-[#22c55e] hover:opacity-70 text-xs font-bold">✓</button>
                  <button onClick={() => setEditingName(false)} className="text-zinc-500 hover:opacity-70 text-xs">✕</button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-2">
                  <div className="text-sm font-semibold text-white">{name}</div>
                  <button
                    onClick={() => { setNameInput(name); setEditingName(true); }}
                    className="text-zinc-600 hover:text-[#22c55e] transition-colors"
                    title="Editar nome"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </div>
              )}
              <div className="text-xs text-zinc-500 mt-0.5">{ticket?.channel === "whatsapp" ? "WhatsApp" : ticket?.channel}</div>
              {ticket?.queue && <div className="mt-1.5 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: (ticket.queue.color || "#22c55e") + "20", color: ticket.queue.color || "#22c55e" }}>{ticket.queue.name}</div>}
            </div>
            <div className="px-4 py-3 border-b border-white/5 space-y-2.5">
              <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">Agente</div><div className="text-sm text-white">{ticket?.user?.name || "Não atribuído"}</div></div>
              <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">Telefone</div><div className="text-sm text-white">{contact?.number || "—"}</div></div>
              <div><div className="text-[10px] text-zinc-600 mb-0.5 uppercase tracking-wider">E-mail</div><div className="text-sm text-white">{contact?.email || "—"}</div></div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[10px] text-zinc-600 mb-1.5 uppercase tracking-wider">Tags</div>
              <div className="flex flex-wrap gap-1 mb-2">
                {tagIds.map((id) => {
                  const t = allTags.find((t: any) => t.id === id);
                  if (!t) return null;
                  return (
                    <span key={id} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: t.color + "22", color: t.color, border: `1px solid ${t.color}44` }}>
                      {t.name}<button onClick={() => toggleTag(id)} className="hover:opacity-60"><X className="h-2.5 w-2.5" /></button>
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
                    {allTags.length === 0 ? <div className="text-xs text-zinc-500 px-2 py-1">Nenhuma tag</div> : allTags.map((t: any) => (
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

        {/* NOTES TAB */}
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

        {/* SCHEDULE TAB */}
        {tab === "schedule" && (
          <div className="flex-1 flex flex-col p-4">
            <div className="flex-1 space-y-2 mb-3 overflow-y-auto">
              {appts.length === 0 && <div className="text-xs text-zinc-600 italic text-center py-4">Nenhum agendamento</div>}
              {appts.map((a: any) => (
                <div key={a.id} className="bg-[#1a1c1e] border border-white/5 rounded-xl p-3 group">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white">{a.title}</div>
                      {a.description && <div className="text-[11px] text-zinc-500 mt-0.5">{a.description}</div>}
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Calendar className="h-3 w-3 text-[#1967D2]" />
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
            <button onClick={() => setShowApptForm(true)} className="w-full py-2 border border-dashed border-zinc-600 text-zinc-400 text-xs rounded-xl hover:border-[#1967D2]/60 hover:text-[#1967D2] transition-colors flex items-center justify-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Novo Agendamento
            </button>
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === "history" && (
          <div className="flex-1 p-4 space-y-2">
            {contactHistory.length === 0 && (
              <div className="text-xs text-zinc-600 italic text-center py-8">
                <History className="h-6 w-6 mx-auto mb-2 opacity-30" />
                Sem histórico anterior de conversas
              </div>
            )}
            {contactHistory.map((t: any) => (
              <div key={t.id} className="bg-[#1a1c1e] border border-white/5 rounded-xl p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className={cn("text-[9px] font-semibold px-1.5 py-0.5 rounded-full", t.status === "closed" ? "bg-zinc-700 text-zinc-300" : t.status === "open" ? "bg-[#22c55e]/15 text-[#22c55e]" : "bg-yellow-500/15 text-yellow-400")}>
                    {t.status === "closed" ? "ENCERRADA" : t.status === "open" ? "ABERTA" : "AGUARDANDO"}
                  </span>
                  <span className="text-[10px] text-zinc-600">{timeStr(t.updatedAt || t.createdAt)}</span>
                </div>
                <div className="text-xs text-zinc-400 truncate">{t.lastMessage || "Sem mensagens"}</div>
                {t.user && <div className="text-[10px] text-zinc-600 flex items-center gap-1"><UserCheck className="h-2.5 w-2.5" />{t.user.name}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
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
  const [spyTicket, setSpyTicket] = useState<any>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleBody, setScheduleBody] = useState("");
  const [scheduleAt, setScheduleAt] = useState("");
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [globalResults, setGlobalResults] = useState<{ contacts: any[]; tickets: any[] } | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [showDeleteGroupsConfirm, setShowDeleteGroupsConfirm] = useState(false);
  const [deletingGroups, setDeletingGroups] = useState(false);
  const { user: authUser } = useAuth();
  const isAdmin = authUser?.profile === "admin";
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  // SSE — real-time events from server
  useEffect(() => {
    const token = TOKEN();
    if (!token) return;
    let es: EventSource | null = null;
    let retryTimeout: ReturnType<typeof setTimeout>;
    let retryDelay = 1000;

    const invalidateAll = () => {
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    };

    const connect = () => {
      es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);

      es.addEventListener("open", () => {
        retryDelay = 1000;
        // On (re)connect, catch up with any missed updates
        invalidateAll();
        if (selectedIdRef.current !== null) {
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedIdRef.current) });
        }
      });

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

      es.addEventListener("ticket_updated", () => {
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      });

      es.onerror = () => {
        es?.close();
        es = null;
        retryTimeout = setTimeout(() => {
          retryDelay = Math.min(retryDelay * 2, 10000);
          connect();
        }, retryDelay);
      };
    };

    connect();
    return () => { es?.close(); clearTimeout(retryTimeout); };
  }, [queryClient]);

  // Global search debounce
  useEffect(() => {
    if (!globalQuery || globalQuery.trim().length < 2) { setGlobalResults(null); return; }
    setGlobalLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await authFetch(`/search?q=${encodeURIComponent(globalQuery.trim())}`);
        const data = await r.json();
        setGlobalResults(data);
      } catch { setGlobalResults(null); } finally { setGlobalLoading(false); }
    }, 350);
    return () => clearTimeout(t);
  }, [globalQuery]);

  const { data: quickRepliesData } = useListQuickReplies();
  const allQuickReplies: any[] = (quickRepliesData as any) || [];
  const qrFilter = message.startsWith("/") ? message.slice(1).toLowerCase() : "";
  const filteredQR = showQuickReplies ? allQuickReplies.filter((r: any) => !qrFilter || r.shortcut.toLowerCase().includes(qrFilter) || r.message.toLowerCase().includes(qrFilter)) : [];

  const ticketParams = (() => {
    if (mainTab === "abertas") return { status: "open,pending", isGroup: "false", limit: 50 } as any;
    if (mainTab === "encerradas") return { status: "closed", isGroup: "false", limit: 50 } as any;
    if (mainTab === "grupos") return { isGroup: "true", limit: 50 } as any;
    return {};
  })();

  const { data: ticketsData, isLoading: ticketsLoading } = useListTickets(ticketParams, { query: { refetchInterval: 6000 } });
  const rawTickets = ticketsData as any;
  const allTicketList: any[] = rawTickets?.tickets || rawTickets?.data || (Array.isArray(rawTickets) ? rawTickets : []);

  const { data: pendingCountData } = useListTickets({ status: "pending", isGroup: "false", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const { data: groupCountData } = useListTickets({ isGroup: "true", unread: "true", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const { data: unreadCountData } = useListTickets({ status: "open,pending", isGroup: "false", unread: "true", limit: 1 } as any, { query: { refetchInterval: 10000 } });
  const pendingCount = (pendingCountData as any)?.total || 0;
  const groupCount = (groupCountData as any)?.total || 0;
  const unreadCount = (unreadCountData as any)?.total || 0;

  const ticketList = useMemo(() => {
    return [...allTicketList].sort((a: any, b: any) =>
      new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
  }, [allTicketList]);

  const { data: messagesData } = useListMessages(selectedId!, undefined, {
    query: { enabled: selectedId !== null, refetchInterval: selectedId !== null ? 5000 : false }
  });
  const rawMsgs = messagesData as any;
  const msgList: any[] = rawMsgs?.messages || rawMsgs?.data || (Array.isArray(rawMsgs) ? rawMsgs : []);

  const sendMsg = useSendMessage();
  const selectedTicket = ticketList.find((t: any) => t.id === selectedId)
    || allTicketList.find((t: any) => t.id === selectedId)
    || null;

  const filtered = ticketList.filter((t: any) => {
    if (!search) return true;
    const name = t.contact?.name || "";
    const num = t.contact?.number || "";
    const last = t.lastMessage || "";
    const q = search.toLowerCase();
    return name.toLowerCase().includes(q) || num.includes(q) || last.toLowerCase().includes(q);
  });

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
  };

  const handleClose = async (reason: string, obs: string) => {
    if (!selectedId) return;
    const ticket = ticketList.find((t: any) => t.id === selectedId);
    if (ticket?.isGroup) {
      // Grupos são excluídos do funil ao encerrar (não apenas fechados)
      await authFetch(`/tickets/${selectedId}`, { method: "DELETE" });
    } else {
      await authFetch(`/tickets/${selectedId}/close`, { method: "PATCH", body: JSON.stringify({ closeReason: reason, closeObservation: obs }) });
    }
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
    setSelectedId(null);
    setShowInfo(false);
    setShowCloseReason(false);
  };

  const handleDeleteAllGroups = async () => {
    setDeletingGroups(true);
    try {
      const res = await authFetch(`/tickets/groups/all`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Erro ao excluir grupos");
        return;
      }
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      setShowDeleteGroupsConfirm(false);
      setSelectedId(null);
      alert(`${data.deleted} conversa(s) de grupo excluída(s) e ${data.contactsDeleted} grupo(s) removido(s) dos contatos.`);
    } finally {
      setDeletingGroups(false);
    }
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
    if (ticketId === selectedId) { setSelectedId(null); setShowInfo(false); return; }
    setSelectedId(ticketId);
    setShowInfo(false);
    setShowTicketMenu(false);
    setChatSearch("");
    setShowChatSearch(false);
    markRead(ticketId);
  };

  const handleMainTabChange = (t: MainTab) => {
    setMainTab(t);
    setSelectedId(null);
    setShowInfo(false);
  };

  // Audio recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Pick the best supported format (Firefox supports ogg, Chrome uses webm)
      const preferredTypes = [
        "audio/ogg;codecs=opus",
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg",
      ];
      const mimeType = preferredTypes.find(t => MediaRecorder.isTypeSupported(t)) || "";
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const actualMime = mr.mimeType || "audio/webm";
      audioChunksRef.current = [];
      mr.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        if (audioChunksRef.current.length === 0) return;
        const blob = new Blob(audioChunksRef.current, { type: actualMime });
        setAudioBlob(blob);
        // Determine file extension from actual mime type
        const ext = actualMime.includes("ogg") ? "ogg" : "webm";
        if (selectedId) {
          const fd = new FormData();
          fd.append("file", blob, `audio.${ext}`);
          try {
            await fetch(`/api/tickets/${selectedId}/send-media`, {
              method: "POST",
              headers: { Authorization: `Bearer ${TOKEN()}` },
              body: fd,
            });
            queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
            queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          } catch (err) {
            console.error("[Audio] Failed to send:", err);
          }
        }
      };
      mr.start(250); // collect data in 250ms chunks for better reliability
      mediaRecorderRef.current = mr;
      setIsRecording(true);
    } catch { alert("Permissão de microfone negada."); }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  // File upload — sends actual media via WhatsApp
  const handleFileUpload = async (file: File) => {
    if (!selectedId) return;
    const fd = new FormData();
    fd.append("file", file);
    await fetch(`/api/tickets/${selectedId}/send-media`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN()}` },
      body: fd,
    });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
  };

  const handleLibraryFile = async (item: any) => {
    if (!selectedId) return;
    // Mensagem de texto: cola no campo de digitação
    if (item.type === "mensagem") {
      setMessage(item.content || "");
      setShowFileLibrary(false);
      return;
    }
    // Arquivo (foto, vídeo, documento, gabarito): envia como mídia
    const mediaType = item.type === "foto" ? "image"
      : item.type === "video" ? "video"
      : "document";
    await authFetch(`/tickets/${selectedId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body: item.title, fromMe: true, mediaUrl: item.url, mediaType }),
    });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(selectedId) });
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
  };

  const displayMsgs = chatSearch.trim() ? filteredMsgs : msgList;

  return (
    <div className="flex h-full bg-[#0d0f10]" onClick={() => { showTicketMenu && setShowTicketMenu(false); showAttachMenu && setShowAttachMenu(false); showEmoji && setShowEmoji(false); }}>

      {showNewContact && <NewContactModal onClose={() => setShowNewContact(false)} onCreated={(t) => { setSelectedId(t.id); setMainTab("abertas"); }} />}
      {showCloseReason && <CloseReasonModal onClose={() => setShowCloseReason(false)} onConfirm={handleClose} />}
      {spyTicket && <SpyModal ticket={spyTicket} onClose={() => setSpyTicket(null)} />}

      {/* ── Global Search Modal ── */}
      {showGlobalSearch && (
        <div className="fixed inset-0 z-[300] flex items-start justify-center pt-[10vh] px-4" onClick={() => { setShowGlobalSearch(false); setGlobalQuery(""); setGlobalResults(null); }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-xl bg-[#111318] rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
              <Search className="h-4 w-4 text-zinc-400 flex-shrink-0" />
              <input autoFocus className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-500 outline-none" placeholder="Buscar contatos, mensagens..." value={globalQuery} onChange={e => setGlobalQuery(e.target.value)} />
              {globalLoading && <div className="h-4 w-4 border-2 border-[#22c55e]/30 border-t-[#22c55e] rounded-full animate-spin" />}
              <button onClick={() => { setShowGlobalSearch(false); setGlobalQuery(""); setGlobalResults(null); }}><X className="h-4 w-4 text-zinc-500 hover:text-white" /></button>
            </div>
            <div className="max-h-[50vh] overflow-y-auto">
              {!globalResults && !globalLoading && (
                <div className="px-4 py-8 text-center text-sm text-zinc-600">Digite pelo menos 2 caracteres para buscar</div>
              )}
              {globalResults && globalResults.contacts.length === 0 && globalResults.tickets.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-zinc-600">Nenhum resultado encontrado</div>
              )}
              {globalResults && globalResults.contacts.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider border-b border-white/5">Contatos</div>
                  {globalResults.contacts.map((c: any) => (
                    <button key={c.id} onClick={() => { setShowGlobalSearch(false); setGlobalQuery(""); setGlobalResults(null); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left">
                      <ContactAvatar contactId={c.id} name={c.name} size="sm" />
                      <div>
                        <div className="text-sm text-white font-medium">{c.name}</div>
                        <div className="text-xs text-zinc-500">{c.number}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {globalResults && globalResults.tickets.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider border-b border-white/5 border-t border-t-white/5">Mensagens</div>
                  {globalResults.tickets.map((t: any) => (
                    <button key={t.id} onClick={() => { setShowGlobalSearch(false); setGlobalQuery(""); setGlobalResults(null); setMainTab(t.status === "closed" ? "encerradas" : "abertas"); setSelectedId(t.id); }} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left">
                      <ContactAvatar contactId={t.contact?.id} name={t.contact?.name || `#${t.id}`} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-white font-medium truncate">{t.contact?.name || `Conversa #${t.id}`}</div>
                        <div className="text-xs text-zinc-400 truncate italic">"{t.matchingMessage}"</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Schedule Message Modal ── */}
      {showSchedule && selectedTicket && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-4" onClick={() => setShowSchedule(false)}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-[#111318] rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
              <CalendarClock className="h-4 w-4 text-[#22c55e]" />
              <span className="text-sm font-semibold text-white">Agendar Mensagem</span>
              <button onClick={() => setShowSchedule(false)} className="ml-auto"><X className="h-4 w-4 text-zinc-500 hover:text-white" /></button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Mensagem</label>
                <textarea rows={3} className="w-full bg-[#1a1c1e] border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40 resize-none" placeholder="Digite a mensagem que será enviada..." value={scheduleBody} onChange={e => setScheduleBody(e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Data e Hora do Envio</label>
                <input type="datetime-local" className="w-full bg-[#1a1c1e] border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40" value={scheduleAt} onChange={e => setScheduleAt(e.target.value)} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} />
              </div>
              <button
                disabled={!scheduleBody.trim() || !scheduleAt}
                onClick={async () => {
                  if (!scheduleBody.trim() || !scheduleAt || !selectedId) return;
                  await authFetch(`/tickets/${selectedId}/scheduled-messages`, {
                    method: "POST",
                    body: JSON.stringify({ body: scheduleBody, scheduledAt: new Date(scheduleAt).toISOString() }),
                  });
                  setShowSchedule(false);
                  setScheduleBody("");
                  setScheduleAt("");
                }}
                className="w-full py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-40 transition-colors"
              >
                Agendar Envio
              </button>
            </div>
          </div>
        </div>
      )}
      {showCreateDeal && selectedTicket && <CreateDealModal ticket={selectedTicket} onClose={() => setShowCreateDeal(false)} />}
      {showFileLibrary && <FileLibraryModal onSelect={handleLibraryFile} onClose={() => setShowFileLibrary(false)} />}
      {showDeleteGroupsConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={() => !deletingGroups && setShowDeleteGroupsConfirm(false)}>
          <div className="bg-[#1a1c1e] border border-white/10 rounded-2xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-red-400" />
              </div>
              <h3 className="text-base font-semibold text-white">Excluir conversas de grupos</h3>
            </div>
            <p className="text-sm text-zinc-400 mb-1">
              Tem certeza que deseja excluir <span className="font-semibold text-white">todas</span> as conversas de grupos do WhatsApp?
            </p>
            <p className="text-xs text-zinc-500 mb-5">
              Esta ação removerá os tickets, mensagens e os contatos de grupo. Não pode ser desfeita.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteGroupsConfirm(false)}
                disabled={deletingGroups}
                className="flex-1 py-2 rounded-lg text-sm font-medium text-zinc-300 bg-white/5 hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAllGroups}
                disabled={deletingGroups}
                className="flex-1 py-2 rounded-lg text-sm font-semibold text-white bg-red-500 hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {deletingGroups ? "Excluindo..." : "Excluir tudo"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showTransfer && selectedId && (
        <TransferModal ticketId={selectedId} onClose={() => setShowTransfer(false)} onTransferred={() => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })} />
      )}

      <input ref={fileInputRef} type="file" className="hidden" accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ""; }} />

      {/* ── LEFT PANEL ── */}
      <div className="w-[270px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
          <h2 className="font-semibold text-white text-base">Conversas</h2>
          <div className="flex items-center gap-1">
            <button onClick={() => setShowGlobalSearch(true)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors" title="Busca global">
              <Globe className="h-4 w-4" />
            </button>
            <button onClick={() => setShowNewContact(true)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors" title="Nova conversa">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="px-3 py-2 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input className="w-full bg-[#111214] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Buscar por nome, telefone..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="flex border-b border-white/5">
          {([
            { id: "abertas" as MainTab, label: "ABERTAS", icon: Inbox },
            { id: "encerradas" as MainTab, label: "ENCERRADAS", icon: CheckCheck },
            { id: "grupos" as MainTab, label: "GRUPOS", icon: UsersRound },
          ]).map(t => (
            <button key={t.id} onClick={() => handleMainTabChange(t.id)} className={cn("flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold tracking-wide transition-colors relative border-b-2", mainTab === t.id ? "border-[#22c55e] text-[#22c55e]" : "border-transparent text-zinc-500 hover:text-zinc-300")}>
              <t.icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {t.id === "grupos" && groupCount > 0 && <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-[#22c55e] text-black">{groupCount > 99 ? "99+" : groupCount}</span>}
              {t.id === "abertas" && unreadCount > 0 && <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-[#22c55e] text-black">{unreadCount > 99 ? "99+" : unreadCount}</span>}
              {t.id === "abertas" && pendingCount > 0 && unreadCount === 0 && <span className="absolute top-1 right-1 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold bg-yellow-500 text-black">{pendingCount > 99 ? "99+" : pendingCount}</span>}
            </button>
          ))}
        </div>

        {mainTab === "grupos" && isAdmin && groupCount > 0 && (
          <div className="px-3 py-2 border-b border-white/5 bg-[#111214]">
            <button
              onClick={() => setShowDeleteGroupsConfirm(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors"
            >
              <Trash2 className="h-3 w-3" />
              Excluir todas as conversas de grupos
            </button>
          </div>
        )}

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
              <p className="text-xs text-zinc-600">{mainTab === "abertas" ? "Nenhuma conversa aberta" : mainTab === "encerradas" ? "Nenhuma conversa encerrada" : "Nenhuma conversa de grupo"}</p>
            </div>
          ) : filtered.map((ticket: any) => {
            const isGroup = ticket.isGroup;
            const name = ticketDisplayName(ticket);
            const isSelected = selectedId === ticket.id;
            const unread = ticket.unreadMessages > 0;
            const isPending = ticket.status === "pending";
            return (
              <div key={ticket.id} className={cn("relative group border-b border-white/5", isSelected && "bg-white/5", unread && !isSelected && "bg-yellow-500/[0.04]")}
                role="button" tabIndex={0} onClick={() => openTicket(ticket.id)} onKeyDown={e => e.key === "Enter" && openTicket(ticket.id)}
                style={{ cursor: "pointer" }}>
                <div className="w-full flex items-start gap-3 px-3 py-3 hover:bg-white/[0.03] transition-colors">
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
                      <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                        {/* Spy button */}
                        <span
                          onClick={(e) => { e.stopPropagation(); setSpyTicket(ticket); }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer select-none text-zinc-500 hover:text-purple-400"
                          title="Espiar — ver sem marcar como lida"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-[10px] text-zinc-500">{timeStr(ticket.updatedAt || ticket.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className={cn("text-[11px] truncate", unread ? "text-zinc-300" : "text-zinc-500")}>{ticket.lastMessage || "clique para ver"}</span>
                      {unread && !isPending && <span className="h-4 min-w-[16px] px-1 bg-yellow-500 rounded-full text-[10px] flex items-center justify-center text-black font-bold flex-shrink-0 ml-1">{ticket.unreadMessages}</span>}
                      {isPending && <span className="h-4 px-1.5 bg-orange-500 rounded-full text-[9px] flex items-center justify-center text-white font-bold flex-shrink-0 ml-1">AGUARD</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {ticket.user && (
                        <div className="flex items-center gap-1">
                          <UserCheck className="h-2.5 w-2.5 text-zinc-600" />
                          <span className="text-[10px] text-zinc-600">{ticket.user.name}</span>
                        </div>
                      )}
                      {(() => {
                        const sla = !isPending && ticket.status === "open" ? slaStr(ticket.lastCustomerMessageAt) : null;
                        if (!sla) return null;
                        return (
                          <span className={cn("flex items-center gap-0.5 text-[9px] font-semibold px-1 py-0.5 rounded", sla.level === "danger" ? "bg-red-500/15 text-red-400" : "bg-yellow-500/15 text-yellow-400")}>
                            <Clock className="h-2.5 w-2.5" />{sla.text}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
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
                    {ticketDisplayName(selectedTicket)}
                  </div>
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
                    <button onClick={() => { setShowChatSearch(!showChatSearch); if (showChatSearch) setChatSearch(""); }} className={cn("h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors", showChatSearch ? "text-[#22c55e] bg-white/5" : "text-zinc-400 hover:text-white")} title="Buscar na conversa">
                      <SearchCode className="h-4 w-4" />
                    </button>
                    <button onClick={() => setShowCreateDeal(true)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Criar card no CRM">
                      <Briefcase className="h-4 w-4" />
                    </button>
                    <button onClick={() => setShowTransfer(true)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Transferir">
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                    <button onClick={() => selectedTicket.contact?.number && window.open(`tel:${selectedTicket.contact.number}`)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors" title="Ligar">
                      <Phone className="h-4 w-4" />
                    </button>
                    <button onClick={() => setShowCloseReason(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 text-white text-xs font-medium rounded-lg hover:bg-red-500 transition-colors">
                      <XCircle className="h-3.5 w-3.5" /> Encerrar
                    </button>
                  </>
                )}
                {selectedTicket.status === "closed" && (
                  <button onClick={handleReopen} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#22c55e]/80 text-black text-xs font-semibold rounded-lg hover:bg-[#22c55e] transition-colors">Reabrir</button>
                )}

                {/* More options — only "marcar não lida" */}
                <div className="relative">
                  <button onClick={(e) => { e.stopPropagation(); setShowTicketMenu(v => !v); }} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {showTicketMenu && (
                    <div className="absolute right-0 top-9 z-[200] bg-[#1a1c1e] border border-white/10 rounded-xl shadow-2xl py-1 min-w-[210px]" onClick={e => e.stopPropagation()}>
                      <button onClick={() => markUnread(selectedId!)} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors text-left">
                        <BellOff className="h-3.5 w-3.5 text-zinc-500" /> Marcar como não lida
                      </button>
                    </div>
                  )}
                </div>

                <button onClick={() => setShowInfo(!showInfo)} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors">
                  <ChevronRight className={cn("h-4 w-4 transition-transform", showInfo && "rotate-180")} />
                </button>
              </div>
            </div>

            {showChatSearch && (
              <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 bg-[#0d0f10]">
                <Search className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
                <input autoFocus className="flex-1 bg-transparent text-sm text-zinc-300 placeholder:text-zinc-600 outline-none" placeholder="Buscar na conversa..." value={chatSearch} onChange={e => setChatSearch(e.target.value)} />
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
                  <p className="text-xs text-zinc-600">Nenhuma mensagem para "{chatSearch}"</p>
                </div>
              )}
              {displayMsgs.map((msg: any) => {
                const isMedia = msg.mediaType && !["chat", "text"].includes(msg.mediaType) && (msg.mediaUrl || msg.body?.startsWith("["));
                return (
                  <div key={msg.id} className={cn("flex", msg.fromMe ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[72%] rounded-2xl px-3 py-2 text-sm",
                      msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm",
                      chatSearch && msg.body?.toLowerCase().includes(chatSearch.toLowerCase()) && "ring-2 ring-yellow-400/60"
                    )}>
                      {isMedia ? (
                        <MediaBubble msg={msg} fromMe={msg.fromMe} />
                      ) : (
                        <span className="break-words">{msg.body}</span>
                      )}
                      <div className={cn("text-[10px] mt-1 flex items-center justify-end gap-0.5", msg.fromMe ? "text-black/60" : "text-zinc-500")}>
                        {timeStr(msg.createdAt)}
                        {msg.fromMe && <CheckCheck className="h-3 w-3 ml-0.5" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            {selectedTicket.status !== "closed" ? (
              <div className="p-3 border-t border-white/5" onClick={e => e.stopPropagation()}>
                {showQuickReplies && filteredQR.length > 0 && (
                  <div className="mb-2 bg-[#111214] border border-white/10 rounded-xl overflow-hidden shadow-xl">
                    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/5">
                      <Zap className="h-3 w-3 text-[#22c55e]" />
                      <span className="text-xs text-zinc-400">Respostas rápidas</span>
                    </div>
                    {filteredQR.slice(0, 6).map((r: any) => (
                      <button key={r.id} onClick={() => { setMessage(r.message); setShowQuickReplies(false); }} className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-white/5 transition-colors text-left border-b border-white/5 last:border-0">
                        <span className="text-xs font-mono bg-[#22c55e]/10 text-[#22c55e] px-1.5 py-0.5 rounded flex-shrink-0">/{r.shortcut}</span>
                        <span className="text-sm text-zinc-300 truncate">{r.message}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Emoji picker — compact */}
                {showEmoji && (
                  <div className="mb-2" onClick={e => e.stopPropagation()}>
                    <EmojiPicker onEmojiClick={(e) => setMessage(prev => prev + e.emoji)} width="100%" height={280} theme={"dark" as any} previewConfig={{ showPreview: false }} lazyLoadEmojis />
                  </div>
                )}

                {showAttachMenu && (
                  <div className="mb-2 bg-[#1a1c1e] border border-white/10 rounded-xl overflow-hidden shadow-xl" onClick={e => e.stopPropagation()}>
                    <button onClick={() => { setShowAttachMenu(false); fileInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left">
                      <Paperclip className="h-4 w-4 text-zinc-400" />
                      <div><div className="text-sm text-white">Arquivo do computador</div><div className="text-xs text-zinc-500">Imagem, vídeo, áudio ou documento</div></div>
                    </button>
                    <button onClick={() => { setShowAttachMenu(false); setShowFileLibrary(true); }} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left border-t border-white/5">
                      <File className="h-4 w-4 text-[#22c55e]" />
                      <div><div className="text-sm text-white">Arquivo da base de dados</div><div className="text-xs text-zinc-500">Arquivos salvos pelo admin</div></div>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 bg-[#1a1c1e] rounded-xl px-3 py-2 border border-white/5 focus-within:border-[#22c55e]/30 transition-colors">
                  <button onClick={(e) => { e.stopPropagation(); setShowEmoji(v => !v); setShowAttachMenu(false); }} className={cn("text-zinc-500 hover:text-zinc-300 flex-shrink-0", showEmoji && "text-[#22c55e]")} title="Emoji">
                    <Smile className="h-5 w-5" />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setShowAttachMenu(v => !v); setShowEmoji(false); }} className={cn("text-zinc-500 hover:text-zinc-300 flex-shrink-0", showAttachMenu && "text-[#22c55e]")} title="Anexar">
                    <Paperclip className="h-5 w-5" />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setShowSchedule(v => !v); setShowEmoji(false); setShowAttachMenu(false); }} className={cn("text-zinc-500 hover:text-zinc-300 flex-shrink-0", showSchedule && "text-[#22c55e]")} title="Agendar mensagem" disabled={selectedTicket.status === "pending"}>
                    <CalendarClock className="h-5 w-5" />
                  </button>
                  <button onClick={isRecording ? stopRecording : startRecording} className={cn("flex-shrink-0", isRecording ? "text-red-400 animate-pulse" : "text-zinc-500 hover:text-zinc-300")} title={isRecording ? "Parar gravação" : "Gravar áudio"}>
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
