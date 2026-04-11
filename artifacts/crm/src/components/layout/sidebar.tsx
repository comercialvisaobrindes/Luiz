import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useListTickets } from "@workspace/api-client-react";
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
  Bot,
  Tag,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home, exact: true },
  { href: "/relatorios", label: "Relatórios", icon: BarChart2 },
  { href: "/conversas", label: "Conversas", icon: MessageSquare, showUnread: true },
  { href: "/chatbots", label: "Chatbots", icon: Bot },
  { href: "/crm", label: "CRM", icon: Briefcase },
  { href: "/contatos", label: "Contatos", icon: Users },
  { href: "/tags", label: "Tags", icon: Tag },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/canais", label: "Canais", icon: Radio },
  { href: "/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/database", label: "Database", icon: Database },
];

export function Sidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { theme, setTheme, logo } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const isAdmin = user?.profile === "admin";

  const { data: unreadData } = useListTickets(
    { status: "open,pending", isGroup: "false", unread: "true", limit: 1 } as any,
    { query: { refetchInterval: 15000 } }
  );
  const unreadCount = (unreadData as any)?.total || 0;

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
      <div className="flex flex-col items-center gap-2.5 px-3 pt-5 pb-3 border-b border-white/5">
        <img
          src={logo}
          alt="Logo"
          className={cn(
            "object-contain",
            collapsed ? "h-10 w-10 rounded-lg" : "h-12 max-w-[150px]"
          )}
        />
        {!collapsed && (
          <div className="flex items-center rounded-full bg-zinc-800 p-0.5">
            <button
              onClick={() => setTheme("classic")}
              className={cn(
                "text-[10px] px-3 py-0.5 rounded-full transition-colors",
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
                "text-[10px] px-3 py-0.5 rounded-full transition-colors",
                theme === "dark"
                  ? "bg-[#22c55e] text-black font-medium"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              Dark
            </button>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
        {NAV_ITEMS.filter(item => !(item as any).adminOnly || isAdmin).map((item) => {
          const active = isActive(item.href, (item as any).exact);
          const showBadge = (item as any).showUnread && unreadCount > 0;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer relative",
                  active
                    ? "bg-[#22c55e] text-black font-medium"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <div className="relative flex-shrink-0">
                  <item.icon className="h-4 w-4" />
                  {showBadge && (
                    <span className={cn(
                      "absolute -top-1.5 -right-1.5 h-3.5 min-w-[14px] px-0.5 rounded-full text-[8px] flex items-center justify-center font-bold",
                      active ? "bg-black text-[#22c55e]" : "bg-[#22c55e] text-black"
                    )}>
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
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
