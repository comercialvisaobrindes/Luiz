import { useState } from "react";
import { Calendar, Plus, X, Clock, User, FileText, CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useListContacts } from "@workspace/api-client-react";

type AgendaTab = "todos" | "pendentes" | "concluidos" | "cancelados";
type AppStatus = "pendente" | "concluido" | "cancelado";

interface Appointment {
  id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  contactId: number | null;
  contactName: string;
  status: AppStatus;
  createdAt: string;
}

const STATUS_CONFIG = {
  pendente: { label: "Pendente", color: "bg-yellow-500/10 text-yellow-400", icon: AlertCircle },
  concluido: { label: "Concluído", color: "bg-[#22c55e]/10 text-[#22c55e]", icon: CheckCircle2 },
  cancelado: { label: "Cancelado", color: "bg-red-500/10 text-red-400", icon: XCircle },
};

function NewAppointmentModal({ onClose, onSave, contacts }: { onClose: () => void; onSave: (a: Omit<Appointment, "id" | "createdAt">) => void; contacts: any[] }) {
  const [form, setForm] = useState({ title: "", description: "", date: "", time: "", contactId: null as number | null, contactName: "" });

  const handleSave = () => {
    if (!form.title.trim()) return;
    const contact = contacts.find((c: any) => c.id === form.contactId);
    onSave({ ...form, contactName: contact?.name || contact?.number || "Sem contato", status: "pendente" });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[440px] shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <h2 className="font-bold text-white">Novo Compromisso</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-4">
          <input
            autoFocus
            className="w-full bg-[#111214] border border-[#22c55e]/50 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]"
            placeholder="Título"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <textarea
            className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 resize-none h-20"
            placeholder="Descrição (opcional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5">
                <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                <input type="date" className="bg-transparent text-sm text-zinc-300 outline-none w-full" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div className="w-36">
              <div className="flex items-center gap-2 bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5">
                <Clock className="h-3.5 w-3.5 text-zinc-500" />
                <input type="time" className="bg-transparent text-sm text-zinc-300 outline-none w-full" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5">
            <User className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
            <select
              className="bg-transparent text-sm text-zinc-300 outline-none w-full"
              value={form.contactId ?? ""}
              onChange={(e) => setForm({ ...form, contactId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Sem contato vinculado</option>
              {contacts.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name || c.number}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
            <button onClick={handleSave} disabled={!form.title.trim()} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">Criar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Agenda() {
  const [tab, setTab] = useState<AgendaTab>("todos");
  const [showModal, setShowModal] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const { data: contactsData } = useListContacts({ pageNumber: "1" });
  const contacts = (contactsData as any)?.data || contactsData || [];
  const contactList = Array.isArray(contacts) ? contacts : [];

  const tabs: { id: AgendaTab; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "pendentes", label: "Pendentes" },
    { id: "concluidos", label: "Concluídos" },
    { id: "cancelados", label: "Cancelados" },
  ];

  const filtered = appointments.filter((a) => {
    if (tab === "todos") return true;
    if (tab === "pendentes") return a.status === "pendente";
    if (tab === "concluidos") return a.status === "concluido";
    if (tab === "cancelados") return a.status === "cancelado";
    return true;
  });

  const addAppointment = (data: Omit<Appointment, "id" | "createdAt">) => {
    setAppointments((prev) => [...prev, { ...data, id: Date.now(), createdAt: new Date().toISOString() }]);
  };

  const updateStatus = (id: number, status: AppStatus) => {
    setAppointments((prev) => prev.map((a) => a.id === id ? { ...a, status } : a));
  };

  const remove = (id: number) => {
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Agenda</h1>
        </div>
        <div className="flex items-center gap-2">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn("text-sm px-4 py-2 rounded-lg font-medium transition-colors", tab === t.id ? "bg-[#22c55e] text-black" : "bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white")}>
              {t.label}
            </button>
          ))}
          <button onClick={() => setShowModal(true)} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors ml-1">
            <Plus className="h-3.5 w-3.5" /> Novo
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-2">
            <Calendar className="h-10 w-10 text-zinc-700" />
            <p className="text-sm text-zinc-500">Nenhum compromisso encontrado</p>
          </div>
        ) : (
          <div className="space-y-3 max-w-2xl">
            {filtered.map((app) => {
              const cfg = STATUS_CONFIG[app.status];
              const StatusIcon = cfg.icon;
              const dateStr = app.date ? new Date(app.date + "T12:00").toLocaleDateString("pt-BR") : "";
              return (
                <div key={app.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-white">{app.title}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${cfg.color}`}>
                          <StatusIcon className="h-3 w-3" /> {cfg.label}
                        </span>
                      </div>
                      {app.description && <p className="text-xs text-zinc-500 mb-2">{app.description}</p>}
                      <div className="flex items-center gap-3 text-xs text-zinc-500">
                        {dateStr && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {dateStr}</span>}
                        {app.time && <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {app.time}</span>}
                        {app.contactName && app.contactName !== "Sem contato" && <span className="flex items-center gap-1"><User className="h-3 w-3" /> {app.contactName}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {app.status === "pendente" && (
                        <button onClick={() => updateStatus(app.id, "concluido")} className="h-7 px-2 text-xs text-zinc-400 hover:text-[#22c55e] bg-white/5 rounded-lg transition-colors">Concluir</button>
                      )}
                      {app.status === "pendente" && (
                        <button onClick={() => updateStatus(app.id, "cancelado")} className="h-7 px-2 text-xs text-zinc-400 hover:text-red-400 bg-white/5 rounded-lg transition-colors">Cancelar</button>
                      )}
                      <button onClick={() => remove(app.id)} className="h-7 w-7 flex items-center justify-center text-zinc-600 hover:text-red-400 bg-white/5 rounded-lg transition-colors">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <NewAppointmentModal
          onClose={() => setShowModal(false)}
          onSave={addAppointment}
          contacts={contactList}
        />
      )}
    </div>
  );
}
