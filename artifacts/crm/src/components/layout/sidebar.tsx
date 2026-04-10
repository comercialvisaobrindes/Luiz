import { useState, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import {
  Home,
  BarChart2,
  MessageSquare,
  Briefcase,
  Users,
  Database,
  Calendar,
  Radio,
  Webhook,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home, exact: true },
  { href: "/relatorios", label: "Relatórios", icon: BarChart2 },
  { href: "/conversas", label: "Conversas", icon: MessageSquare },
  { href: "/crm", label: "CRM", icon: Briefcase },
  { href: "/contatos", label: "Contatos", icon: Users },
  { href: "/database", label: "Database", icon: Database },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/canais", label: "Canais", icon: Radio },
  { href: "/webhooks", label: "Webhooks", icon: Webhook },
];

const LOGO_KEY = "visao_crm_logo";

export function Sidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [logo, setLogo] = useState<string | null>(() => localStorage.getItem(LOGO_KEY));
  const fileRef = useRef<HTMLInputElement>(null);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location === href;
    return location.startsWith(href);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setLogo(dataUrl);
      localStorage.setItem(LOGO_KEY, dataUrl);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={cn(
        "flex h-screen flex-col bg-[#111214] border-r border-white/5 transition-all duration-200 flex-shrink-0",
        collapsed ? "w-[60px]" : "w-[190px]"
      )}
    >
      {/* Logo area */}
      <div className="flex flex-col gap-2 px-3 pt-4 pb-3 border-b border-white/5">
        {logo ? (
          <div className="flex items-center gap-2">
            <img
              src={logo}
              alt="Logo"
              className={cn("object-contain rounded", collapsed ? "h-8 w-8" : "h-8 max-w-[120px]")}
            />
            {!collapsed && (
              <button
                onClick={() => fileRef.current?.click()}
                className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors"
                title="Trocar logo"
              >
                <Upload className="h-3 w-3" />
              </button>
            )}
          </div>
        ) : (
          !collapsed && (
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition-colors w-full"
            >
              <Upload className="h-3.5 w-3.5 flex-shrink-0" />
              <span>Enviar logo</span>
            </button>
          )
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleLogoUpload}
        />
        {!collapsed && (
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-zinc-500">Tema</span>
            <div className="flex items-center rounded-full bg-zinc-800 p-0.5 ml-1">
              <button className="text-[10px] px-2 py-0.5 rounded-full text-zinc-400">Clássico</button>
              <button className="text-[10px] px-2 py-0.5 rounded-full bg-[#22c55e] text-black font-medium">Dark</button>
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer",
                  active
                    ? "bg-[#22c55e] text-black font-medium"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="border-t border-white/5 px-1.5 py-2 space-y-0.5">
        <Link href="/configuracoes">
          <div
            className={cn(
              "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer",
              location === "/configuracoes" && "bg-[#22c55e] text-black font-medium"
            )}
          >
            <Settings className="h-4 w-4 flex-shrink-0" />
            {!collapsed && <span>Configurações</span>}
          </div>
        </Link>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4 flex-shrink-0" />
          ) : (
            <PanelLeftClose className="h-4 w-4 flex-shrink-0" />
          )}
          {!collapsed && <span>Recolher</span>}
        </button>
      </div>
    </div>
  );
}
