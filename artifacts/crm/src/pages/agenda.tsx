import { useState, useMemo, useRef, useEffect } from "react";
import { Calendar, Plus, X, Clock, User, CheckCircle2, AlertCircle, XCircle, ChevronLeft, ChevronRight, List, LayoutGrid, Search, Briefcase, Pencil, Trash2, MoreVertical, ExternalLink, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useListContacts, useListUsers, useGetMe } from "@workspace/api-client-react";

const TOKEN = () => localStorage.getItem("crm_token") || "";
const API = (p: string) => `/api${p}`;
async function authFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(API(path), {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (res.status === 204) return null;
  return res.json();
}

type AppStatus = "pendente" | "concluido" | "cancelado";
type ViewMode = "calendar" | "list";

interface Appointment {
  id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  contactId: number | null;
  contactName: string;
  status: AppStatus;
  userId: number;
  createdAt: string;
  sourceCrm?: boolean;
  crmActivityId?: number | null;
}

const STATUS_CONFIG = {
  pendente:  { label: "Pendente",   color: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",  dot: "bg-yellow-400",  icon: AlertCircle  },
  concluido: { label: "Concluído",  color: "bg-[#22c55e]/10 text-[#22c55e] border-[#22c55e]/20",    dot: "bg-[#22c55e]",   icon: CheckCircle2 },
  cancelado: { label: "Cancelado",  color: "bg-red-500/10 text-red-400 border-red-500/20",          dot: "bg-red-400",     icon: XCircle      },
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS   = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

function ContactSearch({ contacts, value, onChange }: { contacts: any[]; value: number | null; onChange: (id: number | null, name: string) => void }) {
  const selected = contacts.find((c: any) => c.id === value);
  const [query, setQuery] = useState(selected ? (selected.name || selected.number) : "");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts.slice(0, 50);
    return contacts.filter((c: any) => {
      const name = (c.name || "").toLowerCase();
      const num  = (c.number || "").toLowerCase();
      return name.includes(q) || num.includes(q);
    }).slice(0, 50);
  }, [contacts, query]);

  const handleSelect = (c: any) => { setQuery(c.name || c.number); onChange(c.id, c.name || c.number); setOpen(false); };
  const handleClear  = () => { setQuery(""); onChange(null, ""); setOpen(false); };

  return (
    <div ref={ref} className="relative">
      <div className={cn("flex items-center gap-2 bg-[#111214] border rounded-lg px-3 py-2.5 transition-colors", open ? "border-[#22c55e]/50" : "border-white/5")}>
        <User className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0" />
        <input className="bg-transparent text-sm text-zinc-300 placeholder:text-zinc-600 outline-none flex-1 min-w-0" placeholder="Buscar contato..." value={query} onChange={e => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
        {value !== null && <button onClick={handleClear} className="text-zinc-600 hover:text-zinc-300 flex-shrink-0"><X className="h-3.5 w-3.5" /></button>}
        {!value && <Search className="h-3.5 w-3.5 text-zinc-600 flex-shrink-0 pointer-events-none" />}
      </div>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-2xl max-h-[220px] overflow-y-auto">
          <button onMouseDown={e => { e.preventDefault(); handleClear(); }} className="w-full flex items-center px-3 py-2.5 text-sm text-zinc-500 hover:bg-white/5 transition-colors border-b border-white/5">Sem contato vinculado</button>
          {filtered.length === 0 && <div className="px-3 py-3 text-xs text-zinc-600 text-center">Nenhum contato encontrado</div>}
          {filtered.map((c: any) => (
            <button key={c.id} onMouseDown={e => { e.preventDefault(); handleSelect(c); }} className={cn("w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left hover:bg-white/5 transition-colors", value === c.id && "bg-[#22c55e]/10")}>
              <div className="h-6 w-6 rounded-full bg-[#22c55e]/20 flex items-center justify-center text-[#22c55e] text-xs font-bold flex-shrink-0">{(c.name || c.number || "?").charAt(0).toUpperCase()}</div>
              <div className="flex-1 min-w-0">
                {c.name && <div className="text-zinc-200 truncate font-medium text-xs">{c.name}</div>}
                <div className={cn("truncate text-[11px]", c.name ? "text-zinc-500" : "text-zinc-300")}>{c.number}</div>
              </div>
              {value === c.id && <div className="h-1.5 w-1.5 rounded-full bg-[#22c55e] flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AppModal({ appointment, onClose, onSave, onDelete, canDelete, canEdit, contacts }: {
  appointment: Partial<Appointment>;
  onClose: () => void;
  onSave: (a: Appointment) => void;
  onDelete?: (id: number) => void;
  canDelete?: boolean;
  canEdit?: boolean;
  contacts: any[];
}) {
  const [form, setForm] = useState({
    title:       appointment.title       || "",
    description: appointment.description || "",
    date:        appointment.date        || "",
    time:        appointment.time        || "",
    contactId:   appointment.contactId   || null as number | null,
    contactName: appointment.contactName || "",
    status:      appointment.status      || "pendente" as AppStatus,
  });
  const [deleting, setDeleting] = useState(false);

  const handleSave = () => {
    if (!form.title.trim()) return;
    onSave({ ...appointment, ...form, contactName: form.contactName || "Sem contato", id: appointment.id || Date.now(), userId: appointment.userId || 1, createdAt: appointment.createdAt || new Date().toISOString() } as Appointment);
    onClose();
  };

  const handleDelete = async () => {
    if (!appointment.id || !onDelete) return;
    setDeleting(true);
    await onDelete(appointment.id);
    onClose();
  };

  const isCrm = appointment.sourceCrm;
  const isRestrictedCrm = isCrm && !canEdit;
  const showDelete = canDelete && appointment.id && onDelete;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#1a1c1e] rounded-2xl border border-white/10 w-[460px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-white">{appointment.id ? "Editar Compromisso" : "Novo Compromisso"}</h2>
            {isCrm && <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20"><Briefcase className="h-2.5 w-2.5" /> CRM</span>}
            {isCrm && canEdit && <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-red-500/10 text-red-400 border border-red-500/20">Admin</span>}
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {isRestrictedCrm ? (
          <div className="p-5 space-y-4">
            <div className="px-4 py-3 rounded-xl bg-[#22c55e]/5 border border-[#22c55e]/10 text-xs text-zinc-400">
              Este compromisso foi criado automaticamente pelo CRM. Para editar o conteúdo, acesse a atividade no card do negócio. Aqui você pode alterar o status ou excluir.
            </div>
            <div>
              <p className="text-sm font-semibold text-white mb-0.5">{appointment.title}</p>
              {appointment.description && <p className="text-xs text-zinc-500">{appointment.description?.replace("[CRM] ", "")}</p>}
            </div>
            <div className="flex gap-2">
              {(["pendente", "concluido", "cancelado"] as AppStatus[]).map(s => (
                <button key={s} onClick={() => setForm(f => ({ ...f, status: s }))} className={cn("flex-1 py-2 rounded-lg border text-xs font-medium transition-all", form.status === s ? STATUS_CONFIG[s].color : "border-white/5 bg-[#111214] text-zinc-500 hover:text-white")}>
                  {STATUS_CONFIG[s].label}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              {showDelete && (
                <button onClick={handleDelete} disabled={deleting} className="px-4 py-2.5 bg-red-500/10 text-red-400 text-sm rounded-lg hover:bg-red-500/20 disabled:opacity-50 transition-colors flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              )}
              <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
              <button onClick={handleSave} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors flex items-center justify-center gap-1.5">
                <Check className="h-3.5 w-3.5" /> Salvar Status
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-3">
            <input autoFocus className="w-full bg-[#111214] border border-[#22c55e]/50 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e] transition-colors" placeholder="Título do compromisso" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            <textarea className="w-full bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 resize-none h-20 transition-colors" placeholder="Descrição (opcional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            <div className="flex gap-3">
              <div className="flex-1 flex items-center gap-2 bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5">
                <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                <input type="date" className="bg-transparent text-sm text-zinc-300 outline-none w-full [color-scheme:dark]" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="w-36 flex items-center gap-2 bg-[#111214] border border-white/5 rounded-lg px-3 py-2.5">
                <Clock className="h-3.5 w-3.5 text-zinc-500" />
                <input type="time" className="bg-transparent text-sm text-zinc-300 outline-none w-full [color-scheme:dark]" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} />
              </div>
            </div>
            <ContactSearch contacts={contacts} value={form.contactId} onChange={(id, name) => setForm({ ...form, contactId: id, contactName: name })} />
            {appointment.id && (
              <div className="flex gap-2">
                {(["pendente", "concluido", "cancelado"] as AppStatus[]).map(s => (
                  <button key={s} onClick={() => setForm(f => ({ ...f, status: s }))} className={cn("flex-1 py-2 rounded-lg border text-xs font-medium transition-all", form.status === s ? STATUS_CONFIG[s].color : "border-white/5 bg-[#111214] text-zinc-500 hover:text-white")}>
                    {STATUS_CONFIG[s].label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              {showDelete && (
                <button onClick={handleDelete} disabled={deleting} className="px-4 py-2.5 bg-red-500/10 text-red-400 text-sm rounded-lg hover:bg-red-500/20 disabled:opacity-50 transition-colors flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              )}
              <button onClick={onClose} className="flex-1 py-2.5 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
              <button onClick={handleSave} disabled={!form.title.trim()} className="flex-1 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">Salvar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AppPopover({ app, onClose, onEdit, onDelete, onStatusChange, canDelete, canEdit }: {
  app: Appointment;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (s: AppStatus) => void;
  canDelete: boolean;
  canEdit: boolean;
}) {
  const cfg = STATUS_CONFIG[app.status];
  const dateStr = app.date ? new Date(app.date + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }) : "";
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    setTimeout(() => document.addEventListener("mousedown", handler), 0);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute z-50 left-1/2 -translate-x-1/2 top-full mt-1 bg-[#1a1c1e] border border-white/10 rounded-2xl shadow-2xl w-[280px] p-4 space-y-3" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
            <div className={cn("h-2 w-2 rounded-full flex-shrink-0", cfg.dot)} />
            <span className="text-sm font-semibold text-white leading-tight">{app.title}</span>
          </div>
          {app.description && <p className="text-xs text-zinc-500 mt-0.5">{app.description.replace("[CRM] ", "")}</p>}
        </div>
        <button onClick={onClose} className="text-zinc-500 hover:text-white flex-shrink-0 mt-0.5"><X className="h-4 w-4" /></button>
      </div>

      {(dateStr || app.time || app.contactName) && (
        <div className="space-y-1">
          {dateStr && <div className="flex items-center gap-2 text-xs text-zinc-400"><Calendar className="h-3 w-3 flex-shrink-0 text-zinc-600" />{dateStr}{app.time && ` às ${app.time}`}</div>}
          {app.contactName && app.contactName !== "Sem contato" && <div className="flex items-center gap-2 text-xs text-zinc-400"><User className="h-3 w-3 flex-shrink-0 text-zinc-600" />{app.contactName}</div>}
        </div>
      )}

      {app.sourceCrm && !canEdit && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#22c55e]/70 bg-[#22c55e]/5 border border-[#22c55e]/10 rounded-lg px-2.5 py-1.5">
          <Briefcase className="h-3 w-3" /> Criado pelo CRM — edite na atividade do negócio
        </div>
      )}
      {app.sourceCrm && canEdit && (
        <div className="flex items-center gap-1.5 text-[11px] text-red-400/70 bg-red-500/5 border border-red-500/10 rounded-lg px-2.5 py-1.5">
          <Briefcase className="h-3 w-3" /> CRM — editando como administrador
        </div>
      )}

      <div className="border-t border-white/5 pt-2 space-y-1.5">
        <p className="text-[11px] text-zinc-600 mb-1">Alterar status:</p>
        <div className="flex gap-1.5">
          {(["pendente", "concluido", "cancelado"] as AppStatus[]).map(s => (
            <button key={s} onClick={() => onStatusChange(s)} className={cn("flex-1 py-1.5 rounded-lg border text-[10px] font-medium transition-all", app.status === s ? STATUS_CONFIG[s].color : "border-white/5 bg-[#111214] text-zinc-500 hover:text-white")}>
              {STATUS_CONFIG[s].label}
            </button>
          ))}
        </div>
      </div>

      {(canEdit || canDelete) && (
        <div className="flex gap-2 border-t border-white/5 pt-2">
          {canEdit && (
            <button onClick={onEdit} className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors">
              <Pencil className="h-3 w-3" /> Editar
            </button>
          )}
          {canDelete && (
            <button onClick={onDelete} className={cn("flex items-center justify-center gap-1.5 py-2 text-xs text-red-400 hover:text-red-300 bg-red-500/5 hover:bg-red-500/10 rounded-lg transition-colors", !canEdit ? "flex-1 px-3" : "px-3")}>
              <Trash2 className="h-3 w-3" /> Excluir
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CalendarView({ appointments, onDayClick, onEdit, onDelete, onStatusChange, canDeleteApp, canEditApp }: {
  appointments: Appointment[];
  onDayClick: (date: string) => void;
  onEdit: (a: Appointment) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, s: AppStatus) => void;
  canDeleteApp: (a: Appointment) => boolean;
  canEditApp: (a: Appointment) => boolean;
}) {
  const today = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [popover, setPopover] = useState<{ app: Appointment } | null>(null);

  const firstDay     = new Date(year, month, 1).getDay();
  const daysInMonth  = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells: { date: Date | null; isCurrentMonth: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) cells.push({ date: new Date(year, month - 1, prevMonthDays - i), isCurrentMonth: false });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d), isCurrentMonth: true });
  while (cells.length % 7 !== 0) cells.push({ date: new Date(year, month + 1, cells.length - daysInMonth - firstDay + 1), isCurrentMonth: false });

  const appsByDate = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    appointments.forEach(a => { if (a.date) { map[a.date] = map[a.date] || []; map[a.date].push(a); } });
    return map;
  }, [appointments]);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  return (
    <div className="flex-1 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <button onClick={prevMonth} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><ChevronLeft className="h-4 w-4" /></button>
          <h2 className="text-base font-bold text-white min-w-[160px] text-center">{MONTHS[month]} {year}</h2>
          <button onClick={nextMonth} className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <button onClick={() => { setMonth(today.getMonth()); setYear(today.getFullYear()); }} className="text-xs text-[#22c55e] hover:text-[#16a34a] transition-colors">Hoje</button>
      </div>
      <div className="grid grid-cols-7 gap-px bg-white/5 rounded-xl overflow-hidden border border-white/5">
        {WEEKDAYS.map(d => <div key={d} className="bg-[#111214] text-center py-2 text-xs font-medium text-zinc-500">{d}</div>)}
        {cells.map((cell, i) => {
          if (!cell.date) return <div key={i} className="bg-[#0d0f10] min-h-[90px]" />;
          const dateStr = cell.date.toISOString().split("T")[0];
          const dayApps = appsByDate[dateStr] || [];
          const isToday = cell.date.toDateString() === today.toDateString();
          return (
            <div key={i} onClick={() => cell.isCurrentMonth && onDayClick(dateStr)} className={cn("bg-[#0d0f10] min-h-[90px] p-1.5 transition-colors relative", cell.isCurrentMonth ? "cursor-pointer hover:bg-white/[0.03]" : "opacity-30")}>
              <div className={cn("h-6 w-6 flex items-center justify-center rounded-full text-xs font-medium mb-1", isToday ? "bg-[#22c55e] text-black" : "text-zinc-400")}>{cell.date.getDate()}</div>
              <div className="space-y-0.5">
                {dayApps.slice(0, 3).map(a => {
                  const isOpen = popover?.app.id === a.id;
                  return (
                    <div key={a.id} className="relative">
                      <div onClick={e => { e.stopPropagation(); setPopover(isOpen ? null : { app: a }); }} className={cn("flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer truncate border", STATUS_CONFIG[a.status].color, isOpen && "ring-1 ring-white/20")}>
                        <div className={cn("h-1.5 w-1.5 rounded-full flex-shrink-0", STATUS_CONFIG[a.status].dot)} />
                        <span className="truncate">{a.title}</span>
                      </div>
                      {isOpen && (
                        <AppPopover
                          app={a}
                          onClose={() => setPopover(null)}
                          onEdit={() => { setPopover(null); onEdit(a); }}
                          onDelete={() => { setPopover(null); onDelete(a.id); }}
                          onStatusChange={s => { setPopover(null); onStatusChange(a.id, s); }}
                          canDelete={canDeleteApp(a)}
                          canEdit={canEditApp(a)}
                        />
                      )}
                    </div>
                  );
                })}
                {dayApps.length > 3 && <div className="text-[10px] text-zinc-500 px-1.5">+{dayApps.length - 3} mais</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Agenda() {
  const [viewMode,     setViewMode]     = useState<ViewMode>("calendar");
  const [statusFilter, setStatusFilter] = useState<AppStatus | "todos">("todos");
  const [showModal,    setShowModal]    = useState(false);
  const [editingApp,   setEditingApp]   = useState<Partial<Appointment> | null>(null);
  const [userFilter,   setUserFilter]   = useState<number | "all">("all");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [menuOpen,     setMenuOpen]     = useState<number | null>(null);

  const { data: contactsData } = useListContacts({ pageNumber: "1" } as any);
  const { data: meData }       = useGetMe();
  const { data: usersData }    = useListUsers();

  const contacts = ((contactsData as any)?.contacts || (contactsData as any)?.data || contactsData || []) as any[];
  const me       = meData as any;
  const users    = ((usersData as any) || []) as any[];
  const isAdmin  = me?.profile === "admin";

  useEffect(() => {
    authFetch("/appointments").then((data: any) => {
      const list = Array.isArray(data) ? data : [];
      setAppointments(list.map((a: any) => ({
        ...a,
        status:     a.status === "pending" ? "pendente" : a.status === "done" ? "concluido" : a.status === "cancelled" ? "cancelado" : a.status,
        contactName: a.contactName || "",
        sourceCrm:  !!a.crmActivityId,
      })));
    }).catch(() => {});
  }, []);

  const filtered = appointments.filter(a => {
    if (statusFilter !== "todos" && a.status !== statusFilter) return false;
    if (isAdmin && userFilter !== "all" && a.userId !== userFilter) return false;
    if (!isAdmin && me && a.userId !== me?.id) return false;
    return true;
  });

  const handleSaveApp = async (app: Appointment) => {
    const isNew = !appointments.find(a => a.id === app.id);
    const payload = {
      title:       app.title,
      description: app.description,
      date:        app.date,
      time:        app.time,
      contactId:   app.contactId,
      status:      app.status === "pendente" ? "pending" : app.status === "concluido" ? "done" : "cancelled",
      userId:      app.userId,
    };
    if (isNew) {
      const saved = await authFetch("/appointments", { method: "POST", body: JSON.stringify(payload) });
      if (saved) setAppointments(prev => [...prev, { ...app, id: saved.id }]);
    } else {
      await authFetch(`/appointments/${app.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      setAppointments(prev => prev.map(a => a.id === app.id ? { ...a, ...app } : a));
    }
  };

  const handleDeleteApp = async (id: number) => {
    if (!confirm("Excluir este compromisso?")) return;
    await authFetch(`/appointments/${id}`, { method: "DELETE" });
    setAppointments(prev => prev.filter(a => a.id !== id));
  };

  const handleStatusChange = async (id: number, status: AppStatus) => {
    const dbStatus = status === "pendente" ? "pending" : status === "concluido" ? "done" : "cancelled";
    await authFetch(`/appointments/${id}`, { method: "PATCH", body: JSON.stringify({ status: dbStatus }) });
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status } : a));
  };

  const canDeleteApp = (app: Appointment) => isAdmin || (me && app.userId === me.id);
  const canEditApp   = (app: Appointment) => !app.sourceCrm || isAdmin;

  const openEdit = (app: Appointment) => { setEditingApp(app); setShowModal(true); };
  const openNew  = (date?: string)    => { setEditingApp(date ? { date } : {}); setShowModal(true); };

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]" onClick={() => setMenuOpen(null)}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-[#22c55e]" />
          <h1 className="font-bold text-white text-lg">Agenda</h1>
          <span className="text-xs text-zinc-500">({filtered.length} compromissos)</span>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && users.length > 0 && (
            <select className="bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2 text-xs text-zinc-300 outline-none focus:border-[#22c55e]/40" value={userFilter === "all" ? "all" : String(userFilter)} onChange={e => setUserFilter(e.target.value === "all" ? "all" : Number(e.target.value))}>
              <option value="all">Todos os usuários</option>
              {users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          )}
          <div className="flex items-center bg-[#1a1c1e] border border-white/5 rounded-lg overflow-hidden">
            {(["todos", "pendente", "concluido", "cancelado"] as const).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)} className={cn("text-xs px-3 py-2 transition-colors", statusFilter === s ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:text-white")}>
                {s === "todos" ? "Todos" : s === "pendente" ? "Pendentes" : s === "concluido" ? "Concluídos" : "Cancelados"}
              </button>
            ))}
          </div>
          <div className="flex items-center bg-[#1a1c1e] border border-white/5 rounded-lg overflow-hidden">
            <button onClick={() => setViewMode("calendar")} className={cn("h-9 w-9 flex items-center justify-center transition-colors", viewMode === "calendar" ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white")}><LayoutGrid className="h-4 w-4" /></button>
            <button onClick={() => setViewMode("list")}     className={cn("h-9 w-9 flex items-center justify-center transition-colors", viewMode === "list"     ? "bg-[#22c55e] text-black" : "text-zinc-400 hover:text-white")}><List className="h-4 w-4" /></button>
          </div>
          <button onClick={() => openNew()} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Novo
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {viewMode === "calendar" ? (
          <CalendarView
            appointments={filtered}
            onDayClick={openNew}
            onEdit={openEdit}
            onDelete={id => handleDeleteApp(id)}
            onStatusChange={handleStatusChange}
            canDeleteApp={canDeleteApp}
            canEditApp={canEditApp}
          />
        ) : (
          filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-60 gap-2">
              <Calendar className="h-10 w-10 text-zinc-700" />
              <p className="text-sm text-zinc-500">Nenhum compromisso encontrado</p>
              <button onClick={() => openNew()} className="flex items-center gap-1.5 text-xs px-4 py-2 bg-[#22c55e] text-black font-medium rounded-lg hover:bg-[#16a34a] transition-colors mt-2">
                <Plus className="h-3.5 w-3.5" /> Criar compromisso
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-w-2xl">
              {filtered.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(app => {
                const cfg    = STATUS_CONFIG[app.status];
                const dateStr = app.date ? new Date(app.date + "T12:00").toLocaleDateString("pt-BR") : "";
                const isMenuOpen = menuOpen === app.id;
                return (
                  <div key={app.id} className="bg-[#1a1c1e] rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors group" onClick={e => e.stopPropagation()}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {/* Status dot / quick toggle */}
                        <button
                          onClick={() => handleStatusChange(app.id, app.status === "concluido" ? "pendente" : "concluido")}
                          title={app.status === "concluido" ? "Marcar como pendente" : "Marcar como concluído"}
                          className={cn("h-5 w-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-colors", app.status === "concluido" ? "bg-[#22c55e] border-[#22c55e]" : "border-zinc-600 hover:border-[#22c55e] bg-transparent")}
                        >
                          {app.status === "concluido" && <Check className="h-3 w-3 text-black" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className={cn("text-sm font-semibold", app.status === "concluido" ? "text-zinc-500 line-through" : "text-white")}>{app.title}</span>
                            <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium border", cfg.color)}>{cfg.label}</span>
                            {app.sourceCrm && (
                              <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20">
                                <Briefcase className="h-2.5 w-2.5" /> CRM
                              </span>
                            )}
                          </div>
                          {app.description && <p className="text-xs text-zinc-500 mb-1.5">{app.description.replace("[CRM] ", "")}</p>}
                          <div className="flex items-center gap-3 text-xs text-zinc-500 flex-wrap">
                            {dateStr && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {dateStr}</span>}
                            {app.time  && <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {app.time}</span>}
                            {app.contactName && app.contactName !== "Sem contato" && <span className="flex items-center gap-1"><User className="h-3 w-3" /> {app.contactName}</span>}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        {/* Status quick-change */}
                        <div className="relative">
                          <button onClick={e => { e.stopPropagation(); setMenuOpen(isMenuOpen ? null : app.id); }} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors" title="Alterar status">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>
                          {isMenuOpen && (
                            <div className="absolute right-0 top-8 bg-[#111214] border border-white/10 rounded-xl shadow-xl z-20 py-1 min-w-[160px]" onClick={e => e.stopPropagation()}>
                              {canEditApp(app) && (
                                <button onClick={() => { openEdit(app); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors text-left">
                                  <Pencil className="h-3 w-3" /> Editar
                                </button>
                              )}
                              <div className="px-3 py-1 text-[10px] text-zinc-600 font-medium border-t border-white/5 mt-1">Status</div>
                              {(["pendente", "concluido", "cancelado"] as AppStatus[]).map(s => (
                                <button key={s} onClick={() => { handleStatusChange(app.id, s); setMenuOpen(null); }} className={cn("w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-white/5 transition-colors text-left", app.status === s ? STATUS_CONFIG[s].color.split(" ").find(c => c.startsWith("text-")) || "text-white" : "text-zinc-400")}>
                                  {app.status === s && <Check className="h-3 w-3" />}
                                  {app.status !== s && <div className={cn("h-2 w-2 rounded-full", STATUS_CONFIG[s].dot)} />}
                                  {STATUS_CONFIG[s].label}
                                </button>
                              ))}
                              {canDeleteApp(app) && (
                                <button onClick={() => { handleDeleteApp(app.id); setMenuOpen(null); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-white/5 transition-colors text-left border-t border-white/5 mt-1">
                                  <Trash2 className="h-3 w-3" /> Excluir
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {canEditApp(app) && (
                          <button onClick={() => openEdit(app)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/5 text-zinc-500 hover:text-white transition-colors" title="Editar">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      {showModal && editingApp !== null && (
        <AppModal
          appointment={editingApp}
          onClose={() => { setShowModal(false); setEditingApp(null); }}
          onSave={handleSaveApp}
          onDelete={editingApp.id ? (id => handleDeleteApp(id).then(() => { setShowModal(false); setEditingApp(null); })) : undefined}
          canDelete={editingApp.id ? canDeleteApp(editingApp as Appointment) : false}
          canEdit={canEditApp(editingApp as Appointment)}
          contacts={contacts}
        />
      )}
    </div>
  );
}
