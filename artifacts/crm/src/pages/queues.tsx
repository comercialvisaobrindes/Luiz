import { useState } from "react";
import { useListQueues, useCreateQueue, useUpdateQueue, useDeleteQueue, getListQueuesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, X, Inbox, Check, Users, MessageCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const QUEUE_COLORS = [
  "#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
  "#ec4899", "#14b8a6", "#f97316", "#6366f1", "#84cc16",
];

interface QueueModalProps {
  mode: "create" | "edit";
  queue?: any;
  onClose: () => void;
  onSaved: () => void;
}

function QueueModal({ mode, queue, onClose, onSaved }: QueueModalProps) {
  const createQueue = useCreateQueue();
  const updateQueue = useUpdateQueue();
  const [form, setForm] = useState({
    name: queue?.name || "",
    color: queue?.color || QUEUE_COLORS[0],
    greetingMessage: queue?.greetingMessage || "",
    outOfHoursMessage: queue?.outOfHoursMessage || "",
  });
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    try {
      if (mode === "create") {
        await createQueue.mutateAsync({
          name: form.name,
          color: form.color,
          greetingMessage: form.greetingMessage || undefined,
          outOfHoursMessage: form.outOfHoursMessage || undefined,
        } as any);
      } else {
        await updateQueue.mutateAsync({
          id: queue.id,
          data: {
            name: form.name,
            color: form.color,
            greetingMessage: form.greetingMessage || undefined,
            outOfHoursMessage: form.outOfHoursMessage || undefined,
          },
        } as any);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao salvar setor");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[480px] max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 sticky top-0 bg-[#1a1c1e] z-10">
          <div>
            <h2 className="font-bold text-white text-base">{mode === "create" ? "Novo Setor" : "Editar Setor"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Configure o departamento de atendimento</p>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>
        <div className="p-6 space-y-5">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome do setor</label>
            <input
              autoFocus
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors"
              placeholder="Ex: Suporte Técnico, Financeiro, Vendas..."
              value={form.name}
              onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }}
            />
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Cor de identificação</label>
            <div className="flex gap-2 flex-wrap">
              {QUEUE_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn("h-8 w-8 rounded-full transition-all relative", form.color === c && "ring-2 ring-white ring-offset-2 ring-offset-[#1a1c1e]")}
                  style={{ backgroundColor: c }}
                >
                  {form.color === c && <Check className="h-4 w-4 text-white absolute inset-0 m-auto" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <MessageCircle className="h-3.5 w-3.5 text-zinc-500" />
              <label className="text-xs text-zinc-400 font-medium">Mensagem de saudação <span className="text-zinc-600">(opcional)</span></label>
            </div>
            <textarea
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none h-20"
              placeholder="Olá! Seja bem-vindo ao atendimento. Em breve um agente irá lhe atender."
              value={form.greetingMessage}
              onChange={e => setForm({ ...form, greetingMessage: e.target.value })}
            />
            <p className="text-[11px] text-zinc-600 mt-1">Enviada automaticamente quando um ticket é aberto neste setor.</p>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Clock className="h-3.5 w-3.5 text-zinc-500" />
              <label className="text-xs text-zinc-400 font-medium">Mensagem fora do horário <span className="text-zinc-600">(opcional)</span></label>
            </div>
            <textarea
              className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none h-20"
              placeholder="Nosso horário de atendimento é de segunda a sexta, das 8h às 18h. Sua mensagem foi registrada e retornaremos em breve."
              value={form.outOfHoursMessage}
              onChange={e => setForm({ ...form, outOfHoursMessage: e.target.value })}
            />
            <p className="text-[11px] text-zinc-600 mt-1">Enviada quando o contato entra em contato fora do horário comercial.</p>
          </div>

          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={createQueue.isPending || updateQueue.isPending}
              className="flex-1 py-2.5 text-black text-sm font-semibold rounded-xl disabled:opacity-50 transition-colors"
              style={{ backgroundColor: form.color }}
            >
              {(createQueue.isPending || updateQueue.isPending) ? "Salvando..." : mode === "create" ? "Criar Setor" : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Setores() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; queue?: any } | null>(null);
  const { data: queues, isLoading } = useListQueues();
  const deleteQueue = useDeleteQueue();

  const allQueues: any[] = (queues as any) || [];

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Remover o setor "${name}"? Os tickets existentes não serão afetados.`)) return;
    await deleteQueue.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListQueuesQueryKey() });
  };

  const handleSaved = () => queryClient.invalidateQueries({ queryKey: getListQueuesQueryKey() });

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Inbox className="h-5 w-5 text-[#22c55e]" />
          <div>
            <h1 className="font-bold text-white text-lg">Setores de Atendimento</h1>
            <p className="text-xs text-zinc-500">
              {allQueues.length} setor{allQueues.length !== 1 ? "es" : ""} configurado{allQueues.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <button
          onClick={() => setModal({ mode: "create" })}
          className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20"
        >
          <Plus className="h-4 w-4" /> Novo Setor
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map(i => <div key={i} className="bg-[#1a1c1e] rounded-xl h-24 border border-white/5 animate-pulse" />)}
          </div>
        ) : allQueues.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Inbox className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-zinc-400">Nenhum setor configurado</p>
              <p className="text-xs text-zinc-600 mt-1">Crie setores para organizar o atendimento por departamento</p>
            </div>
            <button
              onClick={() => setModal({ mode: "create" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors"
            >
              <Plus className="h-4 w-4" /> Criar Primeiro Setor
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 max-w-3xl sm:grid-cols-2">
            {allQueues.map((q: any) => (
              <div
                key={q.id}
                className="bg-[#1a1c1e] rounded-xl border border-white/5 overflow-hidden hover:border-white/10 transition-colors group"
              >
                {/* Colored top accent */}
                <div className="h-[3px] w-full" style={{ background: `linear-gradient(90deg, ${q.color || "#22c55e"}cc, ${q.color || "#22c55e"}22)` }} />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: (q.color || "#22c55e") + "20" }}
                      >
                        <div className="h-4 w-4 rounded-full" style={{ backgroundColor: q.color || "#22c55e" }} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{q.name}</div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Users className="h-3 w-3 text-zinc-600" />
                          <span className="text-xs text-zinc-600">Setor ativo</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setModal({ mode: "edit", queue: q })}
                        className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors"
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(q.id, q.name)}
                        className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {q.greetingMessage && (
                      <div className="flex items-start gap-2">
                        <MessageCircle className="h-3 w-3 text-zinc-600 flex-shrink-0 mt-0.5" />
                        <p className="text-[11px] text-zinc-500 italic line-clamp-2">"{q.greetingMessage}"</p>
                      </div>
                    )}
                    {q.outOfHoursMessage && (
                      <div className="flex items-start gap-2">
                        <Clock className="h-3 w-3 text-zinc-600 flex-shrink-0 mt-0.5" />
                        <p className="text-[11px] text-zinc-500 italic line-clamp-2">"{q.outOfHoursMessage}"</p>
                      </div>
                    )}
                    {!q.greetingMessage && !q.outOfHoursMessage && (
                      <p className="text-[11px] text-zinc-700">Sem mensagens automáticas configuradas</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-6 pb-4">
        <div className="flex items-start gap-2 bg-[#22c55e]/5 border border-[#22c55e]/10 rounded-xl px-4 py-3 max-w-3xl">
          <Inbox className="h-4 w-4 text-[#22c55e] flex-shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-400">
            Os setores organizam tickets por departamento (ex: Suporte, Financeiro, Vendas). Configure mensagens automáticas de saudação e fora do horário para cada setor.
          </p>
        </div>
      </div>

      {modal && (
        <QueueModal
          mode={modal.mode}
          queue={modal.queue}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
