import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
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
const DEFAULT_LOGO = "/visao-logo.png";

export function Sidebar() {
  const [location] = useLocation();
  const { logout } = useAuth();
  const { theme, setTheme, logo } = useTheme();
  const [collapsed, setCollapsed] = useState(false);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location === href;
    return location.startsWith(href);
  };

  return (
    <div
      className={cn(
        "flex h-screen flex-col border-r border-white/5 transition-all duration-200 flex-shrink-0",
        "sidebar-bg",
        collapsed ? "w-[60px]" : "w-[190px]"
      )}
    >
      {/* Logo area */}
      <div className="flex flex-col gap-2 px-3 pt-4 pb-3 border-b border-white/5">
        <div className={cn("flex items-center", collapsed ? "justify-center" : "")}>
          <img
            src={logo}
            alt="Logo"
            className={cn(
              "object-contain",
              collapsed ? "h-8 w-8 rounded" : "h-9 max-w-[130px]"
            )}
          />
        </div>
        {!collapsed && (
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-zinc-500">Tema</span>
            <div className="flex items-center rounded-full bg-zinc-800 p-0.5 ml-1">
              <button
                onClick={() => setTheme("classic")}
                className={cn(
                  "text-[10px] px-2 py-0.5 rounded-full transition-colors",
                  theme === "classic"
                    ? "bg-zinc-200 text-black font-medium"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Clássico
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={cn(
                  "text-[10px] px-2 py-0.5 rounded-full transition-colors",
                  theme === "dark"
                    ? "bg-[#22c55e] text-black font-medium"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                Dark
              </button>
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
