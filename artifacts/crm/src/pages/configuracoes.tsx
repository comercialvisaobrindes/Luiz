import { Settings, Globe, Bell, Lock, Palette, Users, Save } from "lucide-react";
import { useState } from "react";

export default function Configuracoes() {
  const [section, setSection] = useState("geral");
  const [companyName, setCompanyName] = useState("Visão Brindes");

  const sections = [
    { id: "geral", label: "Geral", icon: Globe },
    { id: "notificacoes", label: "Notificações", icon: Bell },
    { id: "seguranca", label: "Segurança", icon: Lock },
    { id: "aparencia", label: "Aparência", icon: Palette },
    { id: "equipe", label: "Equipe", icon: Users },
  ];

  return (
    <div className="flex h-full bg-[#0d0f10]">
      <div className="w-52 flex-shrink-0 border-r border-white/5 p-3">
        <div className="flex items-center gap-2 mb-4 px-2">
          <Settings className="h-4 w-4 text-zinc-400" />
          <h2 className="text-sm font-semibold text-white">Configurações</h2>
        </div>
        <div className="space-y-0.5">
          {sections.map((s) => (
            <button key={s.id} onClick={() => setSection(s.id)} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${section === s.id ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
              <s.icon className="h-4 w-4 flex-shrink-0" /> {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 overflow-auto">
        {section === "geral" && (
          <div className="max-w-lg">
            <h2 className="text-lg font-bold text-white mb-6">Configurações Gerais</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-400 mb-1.5 block">Nome da empresa</label>
                <input className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-[#22c55e]/40" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1.5 block">Fuso horário</label>
                <select className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none">
                  <option>America/Sao_Paulo</option>
                  <option>America/Manaus</option>
                  <option>America/Fortaleza</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1.5 block">Idioma</label>
                <select className="w-full bg-[#1a1c1e] border border-white/5 rounded-lg px-3 py-2.5 text-sm text-zinc-200 outline-none">
                  <option>Português (Brasil)</option>
                  <option>English</option>
                  <option>Español</option>
                </select>
              </div>
              <button className="flex items-center gap-2 px-4 py-2.5 bg-[#22c55e] text-black text-sm font-medium rounded-lg hover:bg-[#16a34a] transition-colors mt-2">
                <Save className="h-4 w-4" /> Salvar alterações
              </button>
            </div>
          </div>
        )}
        {section !== "geral" && (
          <div className="flex items-center justify-center h-full text-sm text-zinc-600">
            Seção {sections.find(s => s.id === section)?.label} em desenvolvimento
          </div>
        )}
      </div>
    </div>
  );
}
