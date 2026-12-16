"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Bell,
  Check,
  ChevronRight,
  Leaf,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  read_at?: string | null;
}
import { api, User } from "@/lib/api";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

export interface NavItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export function AppShell({
  user,
  title,
  subtitle,
  navItems,
  activeNav,
  onNavChange,
  children,
}: {
  user: User | null;
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  activeNav: string;
  onNavChange: (id: string) => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const tNav = useTranslations("Navigation");
  const tDisc = useTranslations("Disclaimers");
  const { syncFromUser } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const activeLabel = navItems.find((n) => n.id === activeNav)?.label || activeNav;

  useEffect(() => {
    if (!user) return;
    syncFromUser(user.preferred_language);
    api
      .notifications()
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});
  }, [user, syncFromUser]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  async function markRead(id: string) {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, read_at: new Date().toISOString() } : n
        )
      );
    } catch {
      // ignore
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    router.push("/");
  }

  return (
    <div className="min-h-screen flex bg-[#f7faf8]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#A8D8B9]/15 bg-[#0F2418] text-white transition-all duration-200 ${
          collapsed ? "lg:w-20" : "lg:w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Leaf className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-base font-bold tracking-tight truncate">GreenChain AI</p>
                <p className="text-[10px] uppercase tracking-widest text-emerald-300 truncate">
                  {user?.role || "Workspace"}
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavChange(item.id)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-2.5 px-3.5"} rounded-xl py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#E1F5A9] text-[#14261A] font-semibold shadow-sm"
                    : "text-[#A8D8B9]/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          {user && !collapsed && (
            <div className="text-xs">
              <p className="font-semibold text-white truncate">{user.name}</p>
              <p className="text-emerald-200/70 truncate">{user.email}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            title={tNav("signOut")}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>{tNav("signOut")}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`flex flex-1 flex-col min-w-0 transition-all duration-200 ${collapsed ? "lg:pl-20" : "lg:pl-64"}`}>
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <span>GreenChain AI</span>
                <ChevronRight className="h-3 w-3" />
                <span className="uppercase">{user?.role || "workspace"}</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-[#4C8C4A] dark:text-[#A8D8B9] truncate">{activeLabel}</span>
              </div>
              <h1 className="truncate text-lg font-bold text-slate-900">{title}</h1>
              {subtitle && (
                <p className="truncate text-xs text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <LanguageSwitcher compact />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Notifications ({unreadCount} unread)
                  </span>
                  <button
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl p-2.5 text-xs ${
                          n.read_at ? "bg-slate-50 text-slate-500" : "bg-emerald-50 text-slate-800"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold">{n.title}</p>
                          {!n.read_at && (
                            <button
                              onClick={() => markRead(n.id)}
                              className="text-emerald-700 hover:text-emerald-900"
                              title="Mark as read"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px]">{n.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="border-b border-slate-200 bg-[#0b2b1d] p-3 text-white lg:hidden space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onNavChange(item.id);
                  setMobileOpen(false);
                }}
                className={`block w-full rounded-xl px-3.5 py-2 text-left text-sm font-medium ${
                  activeNav === item.id
                    ? "bg-emerald-500 text-slate-950 font-semibold"
                    : "text-emerald-100 hover:bg-white/10"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={handleLogout}
              className="mt-2 flex w-full items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>

        {/* PRD Section 23 Required Disclaimers Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 py-4 text-[11px] text-slate-500 sm:px-6">
          <div className="mx-auto max-w-7xl flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <strong>GreenChain AI:</strong> {tDisc("line1")}
            </p>
            <p>{tDisc("line2")}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
