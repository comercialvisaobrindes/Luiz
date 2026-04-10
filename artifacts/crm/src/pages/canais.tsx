import { useState, useEffect } from "react";
import {
  useListWhatsappConnections,
  useCreateWhatsappConnection,
  useDeleteWhatsappConnection,
  useDisconnectWhatsapp,
  useGetWhatsappQr,
  getListWhatsappConnectionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Radio, Plus, Settings, LayoutGrid, Layers, X, Wifi, WifiOff, QrCode, RefreshCw, Trash2, ChevronRight, Facebook, Mail, Instagram } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "configuracao" | "visao-geral" | "filas";
type ChannelType = "whatsapp" | "facebook" | "instagram" | "email";
type ModalStep = "choose" | "whatsapp-form" | "whatsapp-qr" | "other-form";

const CHANNEL_TYPES = [
  { id: "whatsapp" as ChannelType, label: "WhatsApp", desc: "Conecte um número via QR Code", color: "#25d366", icon: "💬" },
  { id: "facebook" as ChannelType, label: "Facebook", desc: "Página do Facebook Messenger", color: "#1877f2", icon: "📘" },
  { id: "instagram" as ChannelType, label: "Instagram", desc: "Direct Messages do Instagram", color: "#e1306c", icon: "📷" },
  { id: "email" as ChannelType, label: "E-mail", desc: "Caixa de entrada via IMAP/SMTP", color: "#f59e0b", icon: "✉️" },
];

function QrPoller({ connectionId, onConnected }: { connectionId: number; onConnected: () => void }) {
  const { data, refetch } = useGetWhatsappQr(connectionId);
  useEffect(() => {
    const interval = setInterval(() => { refetch(); }, 3000);
    return () => clearInterval(interval);
  }, [refetch]);
  useEffect(() => {
    if ((data as any)?.status === "CONNECTED") onConnected();
  }, [data, onConnected]);
  const qr = (data as any)?.qrcode;
  return (
    <div className="flex flex-col items-center gap-4 py-4">
      {qr ? (
        <div className="bg-white p-3 rounded-xl">
          <img src={qr} alt="QR Code" className="w-48 h-48 object-contain" />
        </div>
      ) : (
        <div className="w-48 h-48 bg-[#111214] rounded-xl flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-[#22c55e] border-t-transparent rounded-full" />
        </div>
      )}
      <div className="text-center">
        <p className="text-sm text-white font-medium">Escaneie o QR Code</p>
        <p className="text-xs text-zinc-500 mt-1">Abra o WhatsApp → Dispositivos conectados → Conectar dispositivo</p>
      </div>
      <div className="flex items-center gap-1.5 text-xs text-zinc-500">
        <div className="h-1.5 w-1.5 rounded-full bg-[#22c55e] animate-pulse" />
        Aguardando conexão...
      </div>
    </div>
  );
}

function NewChannelModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [step, setStep] = useState<ModalStep>("choose");
  const [selectedType, setSelectedType] = useState<ChannelType | null>(null);
  const [name, setName] = useState("");
  const [createdId, setCreatedId] = useState<number | null>(null);
  const createWA = useCreateWhatsappConnection();

  const handleChoose = (type: ChannelType) => {
    setSelectedType(type);
    setStep(type === "whatsapp" ? "whatsapp-form" : "other-form");
  };

  const handleCreateWA = async () => {
    if (!name.trim()) return;
    const result = await createWA.mutateAsync({ data: { name: name.trim(), isDefault: false } });
    setCreatedId((result as any).id);
    setStep("whatsapp-qr");
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[480px] max-h-[90vh] overflow-auto shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <h2 className="font-bold text-white">
            {step === "choose" && "Novo Canal de Atendimento"}
            {step === "whatsapp-form" && "Configurar WhatsApp"}
            {step === "whatsapp-qr" && "Escanear QR Code"}
            {step === "other-form" && `Configurar ${CHANNEL_TYPES.find(c => c.id === selectedType)?.label}`}
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-5">
          {step === "choose" && (
            <div className="space-y-2">
              <p className="text-sm text-zinc-400 mb-4">Escolha o tipo de canal que deseja conectar:</p>
              {CHANNEL_TYPES.map((ct) => (
                <button key={ct.id} onClick={() => handleChoose(ct.id)} className="w-full flex items-center gap-4 p-4 bg-[#111214] border border-white/5 rounded-xl hover:border-white/20 transition-colors text-left">
                  <span className="text-2xl">{ct.icon}</span>
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-white">{ct.label}</div>
                    <div className="text-xs text-zinc-500 mt-0.5">{ct.desc}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-600" />
                </button>
              ))}
            </div>
          )}

          {step === "whatsapp-form" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Nome da conexão</label>
                <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Ex: WhatsApp Principal, Vendas..." value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleCreateWA()} />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setStep("choose")} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Voltar</button>
                <button onClick={handleCreateWA} disabled={!name.trim() || createWA.isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
                  {createWA.isPending ? "Criando..." : "Continuar"}
                </button>
              </div>
            </div>
          )}

          {step === "whatsapp-qr" && createdId && (
            <div>
              <QrPoller connectionId={createdId} onConnected={() => { onSuccess(); onClose(); }} />
              <button onClick={() => { onSuccess(); onClose(); }} className="w-full mt-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Fechar e configurar depois</button>
            </div>
          )}

          {step === "other-form" && (
            <div className="space-y-4">
              <div className="bg-[#111214] border border-white/5 rounded-xl p-4 text-center">
                <div className="text-3xl mb-2">{CHANNEL_TYPES.find(c => c.id === selectedType)?.icon}</div>
                <p className="text-sm font-semibold text-white mb-1">Integração {CHANNEL_TYPES.find(c => c.id === selectedType)?.label}</p>
                <p className="text-xs text-zinc-500">Esta integração está sendo preparada e estará disponível em breve. Por enquanto, use o WhatsApp para atendimento.</p>
              </div>
              <button onClick={() => setStep("choose")} className="w-full py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Voltar</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Canais() {
  const [tab, setTab] = useState<Tab>("configuracao");
  const [showModal, setShowModal] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useListWhatsappConnections({ query: { refetchInterval: 3000 } });
  const connections = (data as any) || [];
  const deleteConn = useDeleteWhatsappConnection();
  const disconnectConn = useDisconnectWhatsapp();

  const connected = connections.filter((c: any) => c.status === "CONNECTED").length;
  const total = connections.length;
  const hasQrPending = connections.some((c: any) => c.status === "qrcode");

  const handleDelete = async (id: number) => {
    if (!confirm("Remover esta conexão?")) return;
    await deleteConn.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
  };

  const handleDisconnect = async (id: number) => {
    await disconnectConn.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
  };

  const handleReconnect = async (id: number) => {
    const token = localStorage.getItem("crm_token");
    await fetch(`/api/whatsapp/${id}/reconnect`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    });
    queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Radio className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Canais de Atendimento</h1>
          {total > 0 && <span className="text-xs text-zinc-500">({connected}/{total} online)</span>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTab("configuracao")} className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "configuracao" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}>
            <Settings className="h-3.5 w-3.5" /> Configuração
          </button>
          <button onClick={() => setTab("visao-geral")} className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "visao-geral" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}>
            <LayoutGrid className="h-3.5 w-3.5" /> Visão Geral
          </button>
          <button onClick={() => setTab("filas")} className={cn("flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === "filas" ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}>
            <Layers className="h-3.5 w-3.5" /> Filas
          </button>
          <button onClick={() => setShowModal(true)} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Novo Canal
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {tab === "configuracao" && (
          isLoading ? (
            <div className="flex items-center justify-center h-40 text-sm text-zinc-500">Carregando...</div>
          ) : connections.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-60 gap-3">
              <Radio className="h-10 w-10 text-zinc-700" />
              <p className="text-sm text-zinc-500">Nenhum canal configurado. Clique em "Novo Canal" para começar.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {connections.map((conn: any) => {
                const isConnected = conn.status === "CONNECTED";
                return (
                  <div key={conn.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-[#25d366]/10 flex items-center justify-center text-lg">💬</div>
                        <div>
                          <div className="text-sm font-semibold text-white">{conn.name}</div>
                          <div className="text-xs text-zinc-500">{conn.phoneNumber || "Sem número"}</div>
                        </div>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${isConnected ? "bg-[#22c55e]/10 text-[#22c55e]" : conn.status === "qrcode" ? "bg-yellow-500/10 text-yellow-400" : "bg-zinc-800 text-zinc-400"}`}>
                        {isConnected ? "Online" : conn.status === "qrcode" ? "Aguard. QR" : "Offline"}
                      </span>
                    </div>
                    {conn.battery && <div className="text-xs text-zinc-500 mb-3">Bateria: {conn.battery}%</div>}
                    <div className="flex gap-2">
                      <button onClick={() => handleReconnect(conn.id)} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-zinc-400 hover:text-[#22c55e] bg-white/5 rounded-lg transition-colors">
                        <RefreshCw className="h-3.5 w-3.5" /> Reconectar
                      </button>
                      {isConnected && (
                        <button onClick={() => handleDisconnect(conn.id)} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-zinc-400 hover:text-yellow-400 bg-white/5 rounded-lg transition-colors">
                          <WifiOff className="h-3.5 w-3.5" /> Desconectar
                        </button>
                      )}
                      <button onClick={() => handleDelete(conn.id)} className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {tab === "visao-geral" && (
          <div>
            <div className="grid grid-cols-3 gap-4 mb-6">
              {[
                { label: "Conexões ativas", value: connected, color: "text-[#22c55e]" },
                { label: "Conexões offline", value: total - connected, color: "text-red-400" },
                { label: "Total de canais", value: total, color: "text-white" },
              ].map((s) => (
                <div key={s.label} className="bg-[#1a1c1e] rounded-xl p-4 border border-white/5 text-center">
                  <div className={`text-3xl font-bold mb-1 ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-zinc-500">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              {connections.map((conn: any) => (
                <div key={conn.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-3 flex items-center gap-3">
                  <div className={`h-2.5 w-2.5 rounded-full ${conn.status === "CONNECTED" ? "bg-[#22c55e]" : "bg-zinc-600"}`} />
                  <span className="text-sm text-white flex-1">{conn.name}</span>
                  <span className="text-xs text-zinc-500">{conn.phoneNumber || "—"}</span>
                  <span className="text-xs text-zinc-400">{conn.status}</span>
                </div>
              ))}
              {connections.length === 0 && <div className="text-center py-10 text-sm text-zinc-600">Nenhum canal configurado</div>}
            </div>
          </div>
        )}

        {tab === "filas" && (
          <div className="flex flex-col items-center justify-center h-60 gap-3">
            <Layers className="h-10 w-10 text-zinc-700" />
            <p className="text-sm text-zinc-500">Nenhuma fila configurada</p>
            <p className="text-xs text-zinc-600">Filas organizam como as conversas são distribuídas entre agentes</p>
            <button className="flex items-center gap-1.5 text-xs px-4 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors mt-2">
              <Plus className="h-3.5 w-3.5" /> Nova Fila
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <NewChannelModal
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
            refetch();
          }}
        />
      )}
    </div>
  );
}
