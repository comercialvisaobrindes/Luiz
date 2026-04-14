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
import { Radio, Plus, LayoutGrid, X, WifiOff, RefreshCw, Trash2, CheckCircle, Wifi, AlertCircle, ChevronRight, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "visao-geral";
type ChannelType = "whatsapp" | "facebook" | "instagram" | "email";
type ModalStep = "choose" | "whatsapp-form" | "whatsapp-qr" | "other-form";

const CHANNEL_TYPES = [
  {
    id: "whatsapp" as ChannelType,
    label: "WhatsApp",
    desc: "Conecte via QR Code (Baileys)",
    color: "#25d366",
    bg: "bg-[#25d366]/10",
    border: "border-[#25d366]/30",
    emoji: "💬",
  },
  {
    id: "facebook" as ChannelType,
    label: "Facebook",
    desc: "Messenger — em breve",
    color: "#1877f2",
    bg: "bg-[#1877f2]/10",
    border: "border-[#1877f2]/20",
    emoji: "📘",
    soon: true,
  },
  {
    id: "instagram" as ChannelType,
    label: "Instagram",
    desc: "Direct — em breve",
    color: "#e1306c",
    bg: "bg-[#e1306c]/10",
    border: "border-[#e1306c]/20",
    emoji: "📷",
    soon: true,
  },
  {
    id: "email" as ChannelType,
    label: "E-mail",
    desc: "IMAP/SMTP — em breve",
    color: "#f59e0b",
    bg: "bg-[#f59e0b]/10",
    border: "border-[#f59e0b]/20",
    emoji: "✉️",
    soon: true,
  },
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
    <div className="flex flex-col items-center gap-5 py-2">
      <div className="relative">
        {qr ? (
          <div className="bg-white p-3 rounded-2xl shadow-xl">
            <img src={qr} alt="QR Code" className="w-52 h-52 object-contain" />
          </div>
        ) : (
          <div className="w-52 h-52 bg-[#111214] rounded-2xl flex items-center justify-center border border-white/5">
            <div className="animate-spin h-10 w-10 border-2 border-[#22c55e] border-t-transparent rounded-full" />
          </div>
        )}
        <div className="absolute -bottom-2 -right-2 h-8 w-8 bg-[#25D366] rounded-full flex items-center justify-center shadow-lg">
          <Smartphone className="h-4 w-4 text-white" />
        </div>
      </div>
      <div className="text-center space-y-1.5">
        <p className="text-sm text-white font-semibold">Escaneie o QR Code</p>
        <p className="text-xs text-zinc-500 max-w-[240px] leading-relaxed">Abra o WhatsApp → Dispositivos conectados → Conectar dispositivo</p>
      </div>
      <div className="flex items-center gap-2 text-xs text-zinc-500 bg-[#22c55e]/5 px-3 py-2 rounded-full border border-[#22c55e]/20">
        <div className="h-2 w-2 rounded-full bg-[#22c55e] animate-pulse" />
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

  const selected = CHANNEL_TYPES.find(c => c.id === selectedType);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[500px] max-h-[90vh] overflow-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div>
            <h2 className="font-bold text-white text-base">
              {step === "choose" && "Novo Canal"}
              {step === "whatsapp-form" && "Configurar WhatsApp"}
              {step === "whatsapp-qr" && "Conectar WhatsApp"}
              {step === "other-form" && `${selected?.label} — Em breve`}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {step === "choose" && "Escolha o canal de atendimento"}
              {step === "whatsapp-form" && "Dê um nome para esta conexão"}
              {step === "whatsapp-qr" && "Escaneie com seu celular"}
              {step === "other-form" && "Integração disponível em breve"}
            </p>
          </div>
          <button onClick={onClose} className="h-8 w-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {step === "choose" && (
            <div className="grid grid-cols-2 gap-3">
              {CHANNEL_TYPES.map((ct) => (
                <button
                  key={ct.id}
                  onClick={() => !ct.soon && handleChoose(ct.id)}
                  disabled={ct.soon}
                  className={cn(
                    "relative flex flex-col items-start gap-3 p-4 rounded-xl border transition-all text-left",
                    ct.soon
                      ? "opacity-50 cursor-not-allowed border-white/5 bg-[#111214]"
                      : `${ct.bg} ${ct.border} hover:scale-[1.02] cursor-pointer`
                  )}
                >
                  <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center text-xl", ct.bg)}>
                    {ct.emoji}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white flex items-center gap-2">
                      {ct.label}
                      {ct.soon && <span className="text-[9px] px-1.5 py-0.5 bg-zinc-700 text-zinc-400 rounded-full">Em breve</span>}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5">{ct.desc}</div>
                  </div>
                  {!ct.soon && <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600" />}
                </button>
              ))}
            </div>
          )}

          {step === "whatsapp-form" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 p-4 bg-[#25d366]/5 rounded-xl border border-[#25d366]/20">
                <div className="h-10 w-10 rounded-xl bg-[#25d366]/10 flex items-center justify-center text-xl flex-shrink-0">💬</div>
                <div>
                  <div className="text-sm font-semibold text-white">WhatsApp via Baileys</div>
                  <div className="text-xs text-zinc-500">Conexão não-oficial, gratuita e local</div>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-400 block mb-2">Nome da conexão</label>
                <input
                  autoFocus
                  className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-3 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
                  placeholder="Ex: WhatsApp Principal, Vendas, Suporte..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateWA()}
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={() => setStep("choose")} className="flex-1 py-3 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Voltar</button>
                <button
                  onClick={handleCreateWA}
                  disabled={!name.trim() || createWA.isPending}
                  className="flex-1 py-3 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors"
                >
                  {createWA.isPending ? "Criando..." : "Gerar QR Code →"}
                </button>
              </div>
            </div>
          )}

          {step === "whatsapp-qr" && createdId && (
            <div>
              <QrPoller connectionId={createdId} onConnected={() => { onSuccess(); onClose(); }} />
              <button onClick={() => { onSuccess(); onClose(); }} className="w-full mt-5 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
                Fechar e configurar depois
              </button>
            </div>
          )}

          {step === "other-form" && (
            <div className="text-center py-6 space-y-3">
              <div className="text-5xl mb-2">{selected?.emoji}</div>
              <div className="text-base font-semibold text-white">{selected?.label} — Em breve</div>
              <div className="text-sm text-zinc-500 max-w-[280px] mx-auto leading-relaxed">Esta integração está sendo desenvolvida e estará disponível em breve.</div>
              <button onClick={() => setStep("choose")} className="mt-4 px-6 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Voltar</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Canais() {
  const [showModal, setShowModal] = useState(false);
  const [reconnectingId, setReconnectingId] = useState<number | null>(null);
  const [qrModalId, setQrModalId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useListWhatsappConnections({ query: { refetchInterval: 3000 } });
  const connections = (data as any) || [];
  const deleteConn = useDeleteWhatsappConnection();
  const disconnectConn = useDisconnectWhatsapp();

  const connected = connections.filter((c: any) => c.status === "CONNECTED").length;
  const total = connections.length;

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
    if (reconnectingId === id) return; // prevent double click
    setReconnectingId(id);
    try {
      const token = localStorage.getItem("crm_token");
      await fetch(`/api/whatsapp/${id}/reconnect`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      });
      queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
      // Open QR modal so user can scan the new QR code
      setQrModalId(id);
    } finally {
      setReconnectingId(null);
    }
  };

  const statusIcon = (status: string) => {
    if (status === "CONNECTED") return <CheckCircle className="h-4 w-4 text-[#22c55e]" />;
    if (status === "qrcode") return <AlertCircle className="h-4 w-4 text-yellow-400" />;
    return <WifiOff className="h-4 w-4 text-zinc-500" />;
  };

  const statusLabel = (status: string) => {
    if (status === "CONNECTED") return { text: "Online", cls: "bg-[#22c55e]/10 text-[#22c55e]" };
    if (status === "qrcode") return { text: "Aguard. QR", cls: "bg-yellow-500/10 text-yellow-400" };
    return { text: "Offline", cls: "bg-zinc-800 text-zinc-400" };
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div>
          <div className="flex items-center gap-2.5">
            <Radio className="h-5 w-5 text-[#22c55e]" />
            <h1 className="font-bold text-white text-lg">Canais de Atendimento</h1>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5 ml-7">
            {total === 0 ? "Nenhum canal configurado" : `${connected} de ${total} canal${total !== 1 ? "is" : ""} online`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-[#1a1c1e] border border-white/5 rounded-lg p-1 gap-1">
            <div className={cn("flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md font-medium bg-[#22c55e] text-black")}>
              <LayoutGrid className="h-3.5 w-3.5" /> Visão Geral
            </div>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20"
          >
            <Plus className="h-4 w-4" /> Novo Canal
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {/* Connections grid - always visible above tabs */}
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-sm text-zinc-500">Carregando canais...</div>
        ) : connections.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Radio className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-zinc-400">Nenhum canal configurado</p>
              <p className="text-xs text-zinc-600 mt-1">Clique em "Novo Canal" para conectar um WhatsApp</p>
            </div>
            <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">
              <Plus className="h-4 w-4" /> Adicionar Canal
            </button>
          </div>
        ) : (
          <>
            {/* Connection cards */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              {connections.map((conn: any) => {
                const isConnected = conn.status === "CONNECTED";
                const sl = statusLabel(conn.status);
                return (
                  <div key={conn.id} className="bg-[#1a1c1e] rounded-2xl border border-white/5 overflow-hidden hover:border-white/10 transition-colors">
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 rounded-xl bg-[#25d366]/10 border border-[#25d366]/20 flex items-center justify-center text-2xl">💬</div>
                          <div>
                            <div className="text-sm font-semibold text-white">{conn.name}</div>
                            <div className="text-xs text-zinc-500 mt-0.5">{conn.phoneNumber || "Sem número"}</div>
                            {conn.battery && <div className="text-xs text-zinc-600 mt-0.5">🔋 {conn.battery}%</div>}
                          </div>
                        </div>
                        <span className={cn("flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium", sl.cls)}>
                          {statusIcon(conn.status)}
                          {sl.text}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleReconnect(conn.id)}
                          disabled={reconnectingId === conn.id}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs text-zinc-400 hover:text-[#22c55e] bg-white/5 rounded-lg transition-colors hover:bg-white/10 disabled:opacity-60 disabled:cursor-wait"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", reconnectingId === conn.id && "animate-spin")} />
                          {reconnectingId === conn.id ? "Aguardando..." : "Reconectar"}
                        </button>
                        {isConnected && (
                          <button
                            onClick={() => handleDisconnect(conn.id)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs text-zinc-400 hover:text-yellow-400 bg-white/5 rounded-lg transition-colors hover:bg-white/10"
                          >
                            <WifiOff className="h-3.5 w-3.5" /> Desconectar
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(conn.id)}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-zinc-500 hover:text-red-400 bg-white/5 rounded-lg transition-colors hover:bg-white/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Resumo de conexões */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Conexões ativas", value: connected, color: "text-[#22c55e]", bg: "bg-[#22c55e]/5" },
                { label: "Conexões offline", value: total - connected, color: "text-red-400", bg: "bg-red-500/5" },
                { label: "Total de canais", value: total, color: "text-white", bg: "bg-white/5" },
              ].map((s) => (
                <div key={s.label} className={cn("rounded-xl p-5 border border-white/5 text-center", s.bg)}>
                  <div className={cn("text-3xl font-bold mb-1", s.color)}>{s.value}</div>
                  <div className="text-xs text-zinc-500">{s.label}</div>
                </div>
              ))}
            </div>
          </>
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

      {/* QR Code modal for reconnect */}
      {qrModalId !== null && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50">
          <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[420px] shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <div>
                <h2 className="font-bold text-white text-base">Reconectar WhatsApp</h2>
                <p className="text-xs text-zinc-500 mt-0.5">Escaneie o QR Code para reconectar</p>
              </div>
              <button
                onClick={() => { setQrModalId(null); refetch(); }}
                className="h-8 w-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <QrPoller
                connectionId={qrModalId}
                onConnected={() => {
                  setQrModalId(null);
                  queryClient.invalidateQueries({ queryKey: getListWhatsappConnectionsQueryKey() });
                  refetch();
                }}
              />
              <button
                onClick={() => { setQrModalId(null); refetch(); }}
                className="w-full mt-5 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
