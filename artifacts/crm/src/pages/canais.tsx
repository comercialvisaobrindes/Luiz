import { useListWhatsappConnections, getListWhatsappConnectionsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Radio, Plus, Wifi, WifiOff, RefreshCw, QrCode } from "lucide-react";
import { useState } from "react";

export default function Canais() {
  const { data, isLoading } = useListWhatsappConnections({ params: {} });
  const connections = data?.data || [];
  const [showQr, setShowQr] = useState<number | null>(null);

  const connected = connections.filter((c) => c.status === "CONNECTED").length;
  const disconnected = connections.length - connected;

  return (
    <div className="flex flex-col h-full bg-[#0d0f10] p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Canais</h1>
          <p className="text-sm text-zinc-500">{connections.length} canal{connections.length !== 1 ? "is" : ""} configurado{connections.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Wifi className="h-4 w-4 text-[#22c55e]" /> {connected} online
            <WifiOff className="h-4 w-4 text-zinc-500 ml-2" /> {disconnected} offline
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors">
            <Plus className="h-4 w-4" /> Novo canal
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1 text-zinc-500 text-sm">Carregando...</div>
      ) : connections.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-3">
          <Radio className="h-12 w-12 text-zinc-700" />
          <p className="text-sm text-zinc-500">Nenhum canal configurado</p>
          <p className="text-xs text-zinc-600">Adicione um número WhatsApp para começar</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {connections.map((conn) => {
            const isConnected = conn.status === "CONNECTED";
            return (
              <div key={conn.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-[#22c55e]/10 flex items-center justify-center">
                      <Radio className="h-5 w-5 text-[#22c55e]" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{conn.name}</div>
                      <div className="text-xs text-zinc-500">{conn.phoneNumber || "Sem número"}</div>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${isConnected ? "bg-[#22c55e]/10 text-[#22c55e]" : "bg-zinc-800 text-zinc-400"}`}>
                    {isConnected ? "Online" : conn.status}
                  </span>
                </div>
                <div className="flex gap-2 mt-3">
                  <button className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-zinc-400 hover:text-white bg-white/5 rounded-lg transition-colors">
                    <RefreshCw className="h-3.5 w-3.5" /> Reconectar
                  </button>
                  <button onClick={() => setShowQr(showQr === conn.id ? null : conn.id)} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-zinc-400 hover:text-[#22c55e] bg-white/5 rounded-lg transition-colors">
                    <QrCode className="h-3.5 w-3.5" /> QR Code
                  </button>
                </div>
                {showQr === conn.id && (
                  <div className="mt-3 bg-white rounded-lg flex items-center justify-center p-4 h-32 text-center text-sm text-zinc-700">
                    {conn.qrCode ? <img src={conn.qrCode} alt="QR" className="h-full object-contain" /> : "QR Code não disponível"}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
