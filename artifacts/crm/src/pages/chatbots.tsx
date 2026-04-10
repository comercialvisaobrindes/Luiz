import { useState } from "react";
import { useListChatbots, useCreateChatbot, useUpdateChatbot, useDeleteChatbot, getListChatbotsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Bot, Power, PowerOff, Pencil, Trash2, X, GripVertical, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const TRIGGER_TYPES = [
  { id: "all", label: "Todas as conversas", desc: "Responde automaticamente quando qualquer novo contato iniciar" },
  { id: "keyword", label: "Palavra-chave", desc: "Ativado quando a mensagem contém a palavra-chave definida" },
  { id: "none", label: "Manual", desc: "Ativado manualmente pelo agente" },
];

interface Step { label: string; content: string; order: number }

interface BotModalProps {
  mode: "create" | "edit";
  bot?: any;
  onClose: () => void;
  onSaved: () => void;
}

function BotModal({ mode, bot, onClose, onSaved }: BotModalProps) {
  const createChatbot = useCreateChatbot();
  const updateChatbot = useUpdateChatbot();
  const [form, setForm] = useState({
    name: bot?.name || "",
    triggerType: bot?.triggerType || "all",
    triggerKeyword: bot?.triggerKeyword || "",
    greetingMessage: bot?.greetingMessage || "",
    isActive: bot?.isActive !== undefined ? bot.isActive : true,
  });
  const [steps, setSteps] = useState<Step[]>(bot?.steps || []);
  const [error, setError] = useState("");

  const addStep = () => setSteps(prev => [...prev, { label: `Passo ${prev.length + 1}`, content: "", order: prev.length }]);
  const removeStep = (i: number) => setSteps(prev => prev.filter((_, idx) => idx !== i));
  const updateStep = (i: number, field: keyof Step, value: string | number) =>
    setSteps(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: value } : s));

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Nome é obrigatório"); return; }
    if (!form.triggerType) { setError("Tipo de gatilho é obrigatório"); return; }
    try {
      const payload = { ...form, steps: steps.map((s, i) => ({ ...s, order: i })) };
      if (mode === "create") {
        await createChatbot.mutateAsync(payload as any);
      } else {
        await updateChatbot.mutateAsync({ id: bot.id, data: payload } as any);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || "Erro ao salvar chatbot");
    }
  };

  const isPending = createChatbot.isPending || updateChatbot.isPending;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-full max-w-[560px] shadow-2xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
          <div>
            <h2 className="font-bold text-white text-base">{mode === "create" ? "Novo Chatbot" : "Editar Chatbot"}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Configure o fluxo de atendimento automático</p>
          </div>
          <button onClick={onClose}><X className="h-5 w-5 text-zinc-400 hover:text-white" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</div>}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Nome do chatbot</label>
            <input autoFocus className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Ex: Atendimento Inicial" value={form.name} onChange={e => { setError(""); setForm({ ...form, name: e.target.value }); }} />
          </div>

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-2">Tipo de ativação</label>
            <div className="space-y-2">
              {TRIGGER_TYPES.map(t => (
                <button key={t.id} onClick={() => setForm({ ...form, triggerType: t.id })} className={cn("w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-all", form.triggerType === t.id ? "border-[#22c55e] bg-[#22c55e]/5" : "border-white/5 hover:border-white/10 bg-[#111214]")}>
                  <div className={cn("h-4 w-4 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center", form.triggerType === t.id ? "border-[#22c55e]" : "border-zinc-600")}>
                    {form.triggerType === t.id && <div className="h-2 w-2 rounded-full bg-[#22c55e]" />}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white">{t.label}</div>
                    <div className="text-xs text-zinc-500 mt-0.5">{t.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {form.triggerType === "keyword" && (
            <div>
              <label className="text-xs text-zinc-400 font-medium block mb-1.5">Palavra-chave</label>
              <input className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors" placeholder="Ex: oi, olá, ajuda" value={form.triggerKeyword} onChange={e => setForm({ ...form, triggerKeyword: e.target.value })} />
            </div>
          )}

          <div>
            <label className="text-xs text-zinc-400 font-medium block mb-1.5">Mensagem de saudação</label>
            <textarea className="w-full bg-[#111214] border border-white/5 rounded-xl px-4 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 transition-colors resize-none h-24" placeholder="Olá! Sou o assistente virtual. Como posso ajudá-lo hoje?" value={form.greetingMessage} onChange={e => setForm({ ...form, greetingMessage: e.target.value })} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-zinc-400 font-medium">Passos do fluxo <span className="text-zinc-600">(opcional)</span></label>
              <button onClick={addStep} className="text-xs text-[#22c55e] hover:text-[#16a34a] flex items-center gap-1">
                <Plus className="h-3 w-3" /> Adicionar passo
              </button>
            </div>
            {steps.length === 0 ? (
              <div className="border border-dashed border-white/10 rounded-xl px-4 py-4 text-center text-xs text-zinc-600">
                Clique em "Adicionar passo" para criar mensagens sequenciais
              </div>
            ) : (
              <div className="space-y-2">
                {steps.map((step, i) => (
                  <div key={i} className="bg-[#111214] rounded-xl border border-white/5 p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <GripVertical className="h-4 w-4 text-zinc-700 flex-shrink-0 cursor-grab" />
                      <input className="flex-1 bg-transparent text-xs font-medium text-zinc-300 outline-none placeholder:text-zinc-600" placeholder={`Título do passo ${i + 1}`} value={step.label} onChange={e => updateStep(i, "label", e.target.value)} />
                      <button onClick={() => removeStep(i)} className="h-5 w-5 flex items-center justify-center rounded hover:bg-white/5 text-zinc-600 hover:text-red-400 transition-colors">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <textarea className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none resize-none h-16 focus:border-[#22c55e]/40" placeholder="Conteúdo da mensagem..." value={step.content} onChange={e => updateStep(i, "content", e.target.value)} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between bg-[#111214] rounded-xl px-4 py-3 border border-white/5">
            <div>
              <div className="text-sm text-white font-medium">Ativar chatbot</div>
              <div className="text-xs text-zinc-500">Responder automaticamente ao salvar</div>
            </div>
            <button onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))} className={cn("h-6 w-11 rounded-full transition-colors flex items-center px-0.5", form.isActive ? "bg-[#22c55e]" : "bg-zinc-700")}>
              <div className={cn("h-5 w-5 rounded-full bg-white shadow transition-transform", form.isActive ? "translate-x-5" : "translate-x-0")} />
            </button>
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-white/5 flex-shrink-0">
          <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-xl hover:bg-zinc-700 transition-colors">Cancelar</button>
          <button onClick={handleSave} disabled={isPending} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] disabled:opacity-50 transition-colors">
            {isPending ? "Salvando..." : mode === "create" ? "Criar Chatbot" : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Chatbots() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; bot?: any } | null>(null);
  const { data: chatbots, isLoading } = useListChatbots();
  const deleteChatbot = useDeleteChatbot();
  const updateChatbot = useUpdateChatbot();

  const allBots: any[] = (chatbots as any) || [];
  const handleDelete = async (id: number) => {
    if (!confirm("Remover este chatbot?")) return;
    await deleteChatbot.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListChatbotsQueryKey() });
  };
  const handleToggle = async (bot: any) => {
    await updateChatbot.mutateAsync({ id: bot.id, data: { isActive: !bot.isActive } } as any);
    queryClient.invalidateQueries({ queryKey: getListChatbotsQueryKey() });
  };
  const handleSaved = () => queryClient.invalidateQueries({ queryKey: getListChatbotsQueryKey() });

  const triggerLabel = (t: string) => TRIGGER_TYPES.find(x => x.id === t)?.label || t;

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Bot className="h-5 w-5 text-[#22c55e]" />
          <div>
            <h1 className="font-bold text-white text-lg">Chatbots</h1>
            <p className="text-xs text-zinc-500">{allBots.filter((b: any) => b.isActive).length} ativo{allBots.filter((b: any) => b.isActive).length !== 1 ? "s" : ""} de {allBots.length} configurado{allBots.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors shadow-lg shadow-[#22c55e]/20">
          <Plus className="h-4 w-4" /> Criar Chatbot
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2].map(i => <div key={i} className="bg-[#1a1c1e] rounded-xl h-40 border border-white/5 animate-pulse" />)}
          </div>
        ) : allBots.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[#22c55e]/5 border border-[#22c55e]/10 flex items-center justify-center">
              <Bot className="h-8 w-8 text-zinc-700" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-zinc-400">Nenhum chatbot configurado</p>
              <p className="text-xs text-zinc-600 mt-1">Crie automações para agilizar o atendimento</p>
            </div>
            <button onClick={() => setModal({ mode: "create" })} className="flex items-center gap-2 px-5 py-2.5 bg-[#22c55e] text-black text-sm font-semibold rounded-xl hover:bg-[#16a34a] transition-colors">
              <Plus className="h-4 w-4" /> Criar Primeiro Chatbot
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allBots.map((bot: any) => (
              <div key={bot.id} className={cn("bg-[#1a1c1e] rounded-xl border border-white/5 flex flex-col hover:border-white/10 transition-colors", !bot.isActive && "opacity-60")}>
                <div className="p-4 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0", bot.isActive ? "bg-[#22c55e]/10" : "bg-zinc-800")}>
                        <Bot className={cn("h-5 w-5", bot.isActive ? "text-[#22c55e]" : "text-zinc-600")} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{bot.name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={cn("h-1.5 w-1.5 rounded-full", bot.isActive ? "bg-[#22c55e]" : "bg-zinc-600")} />
                          <span className="text-xs text-zinc-500">{bot.isActive ? "Ativo" : "Inativo"}</span>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => handleToggle(bot)} className={cn("h-5 w-9 rounded-full flex items-center px-0.5 transition-colors flex-shrink-0 mt-1", bot.isActive ? "bg-[#22c55e]" : "bg-zinc-700")}>
                      <div className={cn("h-4 w-4 rounded-full bg-white shadow transition-transform", bot.isActive ? "translate-x-4" : "translate-x-0")} />
                    </button>
                  </div>
                  <div className="mt-3 text-xs text-zinc-500">
                    <span className="px-2 py-0.5 bg-zinc-800 rounded-full">{triggerLabel(bot.triggerType)}</span>
                    {bot.triggerKeyword && <span className="ml-1.5 px-2 py-0.5 bg-[#22c55e]/10 text-[#22c55e] rounded-full font-mono">"{bot.triggerKeyword}"</span>}
                  </div>
                  {bot.greetingMessage && (
                    <div className="mt-3 text-xs text-zinc-600 italic line-clamp-2">"{bot.greetingMessage}"</div>
                  )}
                  {bot.steps?.length > 0 && (
                    <div className="mt-2 text-xs text-zinc-600">{bot.steps.length} passo{bot.steps.length !== 1 ? "s" : ""} configurado{bot.steps.length !== 1 ? "s" : ""}</div>
                  )}
                </div>
                <div className="flex gap-1 px-4 py-3 border-t border-white/5">
                  <button onClick={() => setModal({ mode: "edit", bot })} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                    <Pencil className="h-3.5 w-3.5" /> Editar
                  </button>
                  <button onClick={() => handleDelete(bot.id)} className="flex items-center justify-center px-3 py-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/5 rounded-lg transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && <BotModal mode={modal.mode} bot={modal.bot} onClose={() => setModal(null)} onSaved={handleSaved} />}
    </div>
  );
}
