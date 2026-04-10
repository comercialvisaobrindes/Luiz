import { useState } from "react";
import { useListContacts, useCreateContact, useDeleteContact, getListContactsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Upload, Download, Plus, Phone, MessageSquare, Mail, Tag, Trash2 } from "lucide-react";

export default function Contacts() {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", number: "", email: "" });
  const queryClient = useQueryClient();

  const { data } = useListContacts({ searchParam: search, pageNumber: "1" });
  const contacts = (data as any)?.data || data || [];
  const createContact = useCreateContact();
  const deleteContact = useDeleteContact();

  const handleAdd = async () => {
    if (!form.name && !form.number) return;
    await createContact.mutateAsync({ name: form.name, number: form.number.replace(/\D/g, ""), email: form.email, companyName: "", channel: "WhatsApp", isGroup: false } as any);
    queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
    setForm({ name: "", number: "", email: "" });
    setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remover este contato?")) return;
    await deleteContact.mutateAsync({ id } as any);
    queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
  };

  const contactList = Array.isArray(contacts) ? contacts : [];

  return (
    <div className="flex flex-col h-full bg-[#0d0f10]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <h1 className="font-bold text-white text-lg">
          Contatos <span className="text-zinc-500 font-normal text-base">({contactList.length})</span>
        </h1>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white transition-colors">
            <Upload className="h-3.5 w-3.5" /> Importar
          </button>
          <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] text-zinc-300 border border-white/5 hover:text-white transition-colors">
            <Download className="h-3.5 w-3.5" /> Exportar
          </button>
          <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-medium bg-[#22c55e] text-black hover:bg-[#16a34a] transition-colors">
            <Plus className="h-3.5 w-3.5" /> Adicionar
          </button>
        </div>
      </div>

      {showForm && (
        <div className="mx-6 mt-4 bg-[#1a1c1e] rounded-xl border border-white/5 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Novo Contato</h3>
          <div className="flex gap-3">
            <input className="flex-1 bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="flex-1 bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="Número (ex: 5511999...)" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
            <input className="flex-1 bg-[#111214] border border-white/5 rounded-lg px-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40" placeholder="E-mail (opcional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <button onClick={handleAdd} disabled={createContact.isPending} className="px-4 py-2 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] disabled:opacity-50 transition-colors">Salvar</button>
            <button onClick={() => setShowForm(false)} className="px-4 py-2 bg-zinc-800 text-zinc-300 text-sm rounded-lg hover:bg-zinc-700 transition-colors">Cancelar</button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 px-6 py-3 border-b border-white/5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input className="bg-[#1a1c1e] border border-white/5 rounded-lg pl-8 pr-3 py-2 text-sm text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-[#22c55e]/40 w-56" placeholder="Pesquisar..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-[#1a1c1e] border border-white/5 text-zinc-400 hover:text-white transition-colors">
          <Tag className="h-3.5 w-3.5" /> Filtro por Tags <span className="ml-1 text-zinc-600">▾</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="sticky top-0 bg-[#111214] border-b border-white/5">
            <tr>
              <th className="text-left text-xs text-zinc-500 font-medium px-6 py-3">Nome</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Número</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Email</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Origem</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Criado em</th>
              <th className="text-left text-xs text-zinc-500 font-medium px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {contactList.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-16 text-sm text-zinc-600">Nenhum contato encontrado</td></tr>
            ) : (
              contactList.map((contact: any) => {
                const name = contact.name || contact.number || "+";
                const initial = name.charAt(0).toUpperCase();
                const isPlus = initial === "+";
                const createdAt = contact.createdAt ? new Date(contact.createdAt).toLocaleString("pt-BR") : "";
                return (
                  <tr key={contact.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${isPlus ? "bg-zinc-700 text-zinc-300" : "bg-[#22c55e]/20 text-[#22c55e]"}`}>
                          {initial}
                        </div>
                        <span className="text-sm text-white font-medium">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-400">{contact.number}</td>
                    <td className="px-4 py-3 text-sm text-zinc-500">{contact.email || "—"}</td>
                    <td className="px-4 py-3 text-sm text-zinc-400">WhatsApp</td>
                    <td className="px-4 py-3 text-sm text-zinc-500">{createdAt}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors" title="Ligar"><Phone className="h-3.5 w-3.5" /></button>
                        <button className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors" title="Conversar"><MessageSquare className="h-3.5 w-3.5" /></button>
                        <button className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-[#22c55e] transition-colors" title="Email"><Mail className="h-3.5 w-3.5" /></button>
                        <button onClick={() => handleDelete(contact.id)} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 text-zinc-500 hover:text-red-400 transition-colors" title="Remover"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
