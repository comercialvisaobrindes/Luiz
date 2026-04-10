import { useState } from "react";
import { useListTickets, useListMessages, useCreateMessage, getListMessagesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, MessageSquare, Send, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

type Tab = "todos" | "nao-lidas" | "grupos";

export default function Conversas() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("todos");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();

  const { data: ticketsData } = useListTickets({ params: { limit: 50 } });
  const tickets = ticketsData?.data || [];

  const { data: messagesData } = useListMessages(
    { params: { ticketId: selectedId! } },
    { query: { enabled: selectedId !== null } }
  );
  const messages = messagesData?.data || [];
  const createMessage = useCreateMessage();

  const selectedTicket = tickets.find((t) => t.id === selectedId);

  const filtered = tickets.filter((t) => {
    const name = t.contact?.name || t.contact?.phoneNumber || "";
    if (search && !name.toLowerCase().includes(search.toLowerCase())) return false;
    if (tab === "nao-lidas" && t.status !== "pending") return false;
    return true;
  });

  const handleSend = async () => {
    if (!message.trim() || !selectedId) return;
    await createMessage.mutateAsync({ data: { ticketId: selectedId, body: message, fromMe: true } });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey({ params: { ticketId: selectedId } }) });
    setMessage("");
  };

  function timeAgo(date: string) {
    try {
      return formatDistanceToNow(new Date(date), { locale: ptBR, addSuffix: false });
    } catch { return ""; }
  }

  return (
    <div className="flex h-full bg-[#0d0f10]">
      {/* Left panel */}
      <div className="w-[280px] flex-shrink-0 border-r border-white/5 flex flex-col">
        <div className="p-3 border-b border-white/5">
          <h2 className="font-semibold text-white text-base mb-3">Conversas</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40"
              placeholder="Buscar por nome, telefone ou conversa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1 mt-3">
            {(["todos", "nao-lidas", "grupos"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "text-xs px-3 py-1 rounded-full font-medium relative",
                  tab === t ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white"
                )}
              >
                {t === "todos" ? "Todos" : t === "nao-lidas" ? "Não lidas" : "Grupos"}
                {t === "todos" && tickets.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full text-[10px] flex items-center justify-center text-white">
                    {tickets.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-zinc-600">
              Nenhuma conversa
            </div>
          ) : (
            filtered.map((ticket) => {
              const name = ticket.contact?.name || ticket.contact?.phoneNumber || `#${ticket.id}`;
              const isSelected = selectedId === ticket.id;
              const hasUnread = ticket.status === "pending";
              return (
                <button
                  key={ticket.id}
                  onClick={() => setSelectedId(ticket.id)}
                  className={cn(
                    "w-full flex items-start gap-3 px-3 py-3 border-b border-white/5 hover:bg-white/5 transition-colors text-left",
                    isSelected && "bg-white/5"
                  )}
                >
                  <div className="h-9 w-9 rounded-full bg-[#22c55e] flex items-center justify-center text-black font-bold text-sm flex-shrink-0">
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white truncate">{name}</span>
                      <span className="text-[11px] text-zinc-500 flex-shrink-0 ml-2">{timeAgo(ticket.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-xs text-zinc-500 truncate">Você: clique para ver</span>
                      {hasUnread && (
                        <span className="h-5 w-5 bg-[#22c55e] rounded-full text-[11px] flex items-center justify-center text-black font-bold flex-shrink-0 ml-2">1</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right panel */}
      {!selectedTicket ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <MessageSquare className="h-12 w-12 text-zinc-700" />
          <p className="text-sm text-zinc-500">Selecione uma conversa para começar</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-white/5">
            <div className="h-8 w-8 rounded-full bg-[#22c55e] flex items-center justify-center text-black font-bold text-sm">
              {(selectedTicket.contact?.name || selectedTicket.contact?.phoneNumber || "#").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-semibold text-white">
                {selectedTicket.contact?.name || selectedTicket.contact?.phoneNumber || `Ticket #${selectedTicket.id}`}
              </div>
              <div className="text-xs text-zinc-500">{selectedTicket.contact?.phoneNumber}</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className={cn("flex", msg.fromMe ? "justify-end" : "justify-start")}>
                <div className={cn(
                  "max-w-[70%] rounded-2xl px-4 py-2 text-sm",
                  msg.fromMe ? "bg-[#22c55e] text-black rounded-br-sm" : "bg-[#1a1c1e] text-zinc-200 rounded-bl-sm"
                )}>
                  {msg.body}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-white/5">
            <div className="flex items-center gap-2 bg-[#1a1c1e] rounded-xl px-4 py-2 border border-white/5">
              <button className="text-zinc-500 hover:text-zinc-300"><Paperclip className="h-4 w-4" /></button>
              <input
                className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 outline-none"
                placeholder="Digite uma mensagem..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              />
              <button
                onClick={handleSend}
                className="text-[#22c55e] hover:text-[#16a34a] disabled:opacity-50"
                disabled={!message.trim() || createMessage.isPending}
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
