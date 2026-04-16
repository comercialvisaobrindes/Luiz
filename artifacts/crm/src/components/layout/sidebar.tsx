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
  Circle,
  ChevronDown,
  UserCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { can, type PermissionKey } from "@/lib/permissions";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  exact?: boolean;
  showUnread?: boolean;
  permission: PermissionKey;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/",           label: "Início",     icon: Home,          exact: true, permission: "dashboard" },
  { href: "/relatorios", label: "Relatórios", icon: BarChart2,                  permission: "relatorios" },
  { href: "/conversas",  label: "Conversas",  icon: MessageSquare, showUnread: true, permission: "conversas" },
  { href: "/chatbots",   label: "Chatbots",   icon: Bot,                        permission: "chatbots" },
  { href: "/crm",        label: "CRM",        icon: Briefcase,                  permission: "crm" },
  { href: "/contatos",   label: "Contatos",   icon: Users,                      permission: "contatos" },
  { href: "/tags",       label: "Tags",       icon: Tag,                        permission: "tags" },
  { href: "/agenda",     label: "Agenda",     icon: Calendar,                   permission: "agenda" },
  { href: "/canais",     label: "Canais",     icon: Radio,                      permission: "canais" },
  { href: "/webhooks",   label: "Webhooks",   icon: Webhook,                    permission: "webhooks" },
  { href: "/database",   label: "Database",   icon: Database,                   permission: "database" },
];

const STATUS_OPTIONS = [
  { value: "online",  label: "Online",  color: "#22c55e" },
  { value: "away",    label: "Ausente", color: "#f59e0b" },
  { value: "offline", label: "Offline", color: "#6b7280" },
];

export function Sidebar() {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { theme, setTheme, logo } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [userStatus, setUserStatus] = useState<string>(user?.status || "offline");

  const profile = user?.profile;
  const isAdmin = profile === "admin";

  const { data: unreadData } = useListTickets(
    { status: "open,pending", isGroup: "false", unread: "true", limit: 1 } as any,
    { query: { refetchInterval: 15000 } }
  );
  const unreadCount = (unreadData as any)?.total || 0;

  const token = () => localStorage.getItem("crm_token") || "";

  const updateStatus = async (status: string) => {
    setUserStatus(status);
    setShowStatusMenu(false);
    try {
      await fetch("/api/users/me/status", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    } catch { }
  };

  const currentStatusOpt = STATUS_OPTIONS.find(s => s.value === userStatus) || STATUS_OPTIONS[2];

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location === href;
    return location.startsWith(href);
  };

  const visibleNavItems = NAV_ITEMS.filter(item => can(profile, item.permission));

  return (
    <div className={cn(
      "flex h-screen flex-col border-r border-white/5 transition-all duration-200 flex-shrink-0 sidebar-bg",
      collapsed ? "w-[60px]" : "w-[190px]"
    )}>
      {/* Logo */}
      <div className="flex flex-col items-center gap-2.5 px-3 pt-5 pb-3 border-b border-white/5">
        <img src={logo} alt="Logo" className={cn("object-contain", collapsed ? "h-10 w-10 rounded-lg" : "h-12 max-w-[150px]")} />
        {!collapsed && (
          <div className="flex items-center rounded-full bg-zinc-800 p-0.5">
            <button onClick={() => setTheme("classic")} className={cn("text-[10px] px-3 py-0.5 rounded-full transition-colors", theme === "classic" ? "bg-zinc-200 text-black font-medium" : "text-zinc-400 hover:text-white")}>
              Clássico
            </button>
            <button onClick={() => setTheme("dark")} className={cn("text-[10px] px-3 py-0.5 rounded-full transition-colors", theme === "dark" ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:text-white")}>
              Dark
            </button>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
        {visibleNavItems.map((item) => {
          const active = isActive(item.href, item.exact);
          const showBadge = item.showUnread && unreadCount > 0;
          return (
            <Link key={item.href} href={item.href}>
              <div className={cn(
                "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer relative",
                active ? "bg-[#22c55e] text-black font-medium" : "text-zinc-400 hover:bg-white/5 hover:text-white"
              )}>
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

        {/* Status selector */}
        <div className="relative">
          <button
            onClick={() => setShowStatusMenu(v => !v)}
            className="w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
            title={`Status: ${currentStatusOpt.label}`}
          >
            <Circle className="h-3 w-3 flex-shrink-0 fill-current" style={{ color: currentStatusOpt.color }} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left text-sm">{currentStatusOpt.label}</span>
                <ChevronDown className="h-3 w-3 opacity-50" />
              </>
            )}
          </button>
          {showStatusMenu && (
            <div className="absolute bottom-full left-0 right-0 mb-1 bg-[#1a1c1e] border border-white/10 rounded-xl shadow-xl overflow-hidden z-50">
              {STATUS_OPTIONS.map(opt => (
                <button key={opt.value} onClick={() => updateStatus(opt.value)} className={cn("w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors hover:bg-white/5", userStatus === opt.value ? "text-white" : "text-zinc-400")}>
                  <Circle className="h-2.5 w-2.5 flex-shrink-0 fill-current" style={{ color: opt.color }} />
                  <span>{opt.label}</span>
                  {userStatus === opt.value && <span className="ml-auto text-[10px] text-zinc-500">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Usuários / Meu Perfil — todos os usuários */}
        <Link href="/usuarios">
          <div className={cn(
            "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer",
            location === "/usuarios" && "bg-[#22c55e] text-black font-medium"
          )}>
            <UserCircle className="h-4 w-4 flex-shrink-0" />
            {!collapsed && <span>{isAdmin ? "Usuários" : "Meu Perfil"}</span>}
          </div>
        </Link>

        {/* Configurações — somente admin */}
        {isAdmin && (
          <Link href="/configuracoes">
            <div className={cn(
              "flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer",
              location === "/configuracoes" && "bg-[#22c55e] text-black font-medium"
            )}>
              <Settings className="h-4 w-4 flex-shrink-0" />
              {!collapsed && <span>Configurações</span>}
            </div>
          </Link>
        )}

        <button onClick={logout} className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors">
          <LogOut className="h-4 w-4 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors">
          {collapsed ? <PanelLeftOpen className="h-4 w-4 flex-shrink-0" /> : <PanelLeftClose className="h-4 w-4 flex-shrink-0" />}
          {!collapsed && <span>Recolher</span>}
        </button>
      </div>
    </div>
  );
}
