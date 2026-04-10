import { useListTickets, getListTicketsQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, MessageSquare, Clock, Send, MoreVertical, Paperclip, Hash, Phone } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export default function Tickets() {
  const [activeTab, setActiveTab] = useState<"open" | "pending" | "closed">("open");
  const { data: ticketsData, isLoading } = useListTickets({ status: activeTab, limit: 50 }, { query: { queryKey: getListTicketsQueryKey({ status: activeTab, limit: 50 }) } });

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      {/* Left Sidebar - Ticket List */}
      <div className="w-[340px] flex-shrink-0 flex flex-col border-r border-border bg-muted/10">
        <div className="p-4 border-b border-border space-y-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar conversas..." className="pl-8 bg-background border-border" />
          </div>
          <div className="flex bg-muted rounded-md p-1">
            <button 
              className={`flex-1 text-sm font-medium py-1.5 rounded-sm transition-colors ${activeTab === 'open' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'}`}
              onClick={() => setActiveTab("open")}
            >
              Abertos
            </button>
            <button 
              className={`flex-1 text-sm font-medium py-1.5 rounded-sm transition-colors ${activeTab === 'pending' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'}`}
              onClick={() => setActiveTab("pending")}
            >
              Pendentes
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : ticketsData?.tickets?.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center justify-center h-full text-muted-foreground opacity-60">
              <MessageSquare className="h-10 w-10 mb-4" />
              <p>Nenhum atendimento</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {ticketsData?.tickets?.map((ticket) => (
                <div key={ticket.id} className="p-4 hover:bg-muted/50 cursor-pointer transition-colors relative">
                  {ticket.unreadMessages > 0 && (
                    <span className="absolute right-4 top-4 h-2 w-2 rounded-full bg-primary" />
                  )}
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 border border-border">
                      <AvatarImage src={ticket.contact.profilePicUrl || undefined} />
                      <AvatarFallback className="bg-primary/5 text-primary text-xs">
                        {ticket.contact.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-sm truncate">{ticket.contact.name}</span>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap ml-2">
                          {new Date(ticket.updatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate pr-6">
                        {ticket.lastMessage || "Sem mensagens"}
                      </p>
                      {ticket.queue && (
                        <div className="mt-2">
                          <span 
                            className="text-[10px] px-1.5 py-0.5 rounded-sm font-medium"
                            style={{ backgroundColor: `${ticket.queue.color}20`, color: ticket.queue.color }}
                          >
                            {ticket.queue.name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center - Active Conversation */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0b141a] dark:bg-[#0b141a] bg-opacity-5">
        <div className="h-[60px] flex-shrink-0 border-b border-border bg-card px-4 flex items-center justify-between shadow-sm z-10">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-primary/10">S</AvatarFallback>
            </Avatar>
            <div>
              <h2 className="font-semibold text-sm">Selecione um atendimento</h2>
              <p className="text-xs text-muted-foreground">Clique na lista ao lado para iniciar</p>
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-end">
          <div className="text-center p-8 bg-card rounded-lg border border-border shadow-sm max-w-md mx-auto">
            <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-foreground mb-2">Nenhum atendimento selecionado</h3>
            <p className="text-sm text-muted-foreground">
              Selecione um contato na lista à esquerda para visualizar as mensagens e interagir.
            </p>
          </div>
        </div>

        <div className="p-4 bg-card border-t border-border mt-auto">
          <div className="flex items-end gap-2 bg-muted/50 p-2 rounded-lg border border-border focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20 transition-all">
            <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground flex-shrink-0" disabled>
              <Paperclip className="h-5 w-5" />
            </Button>
            <textarea 
              className="flex-1 min-h-[40px] max-h-[120px] bg-transparent border-0 focus:ring-0 resize-none p-2 text-sm outline-none" 
              placeholder="Digite uma mensagem (use / para respostas rápidas)..."
              disabled
              rows={1}
            />
            <Button size="icon" className="h-9 w-9 bg-primary text-primary-foreground flex-shrink-0" disabled>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Right Sidebar - Details */}
      <div className="w-[300px] flex-shrink-0 border-l border-border bg-card overflow-y-auto">
        <div className="p-6 flex flex-col items-center border-b border-border text-center">
          <Avatar className="h-20 w-20 mb-4 border-2 border-border shadow-sm">
            <AvatarFallback className="bg-muted text-xl">?</AvatarFallback>
          </Avatar>
          <h3 className="font-semibold text-lg">Detalhes</h3>
          <p className="text-sm text-muted-foreground">Nenhum contato ativo</p>
        </div>
      </div>
    </div>
  );
}
