import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  CheckCheck,
  Cloud,
  Gift,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackageSearch,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SnowflakeLogo } from '../components/SnowflakeLogo';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function DashboardLayout({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, notifications, unreadCount, logout, markNotificationRead, markAllNotificationsRead } =
    useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const role = user?.role || 'donor';

  const roleDashboardLink: Record<string, NavItem> = {
    donor: { label: 'Dashboard', to: '/donor', icon: LayoutDashboard },
    volunteer: { label: 'Volunteer Hub', to: '/volunteer', icon: Truck },
    shelter: { label: 'Shelter Hub', to: '/shelter', icon: Building2 },
    admin: { label: 'Admin Console', to: '/admin', icon: ShieldCheck },
  };

  const navItems: NavItem[] = [
    roleDashboardLink[role],
    ...(role === 'donor' || role === 'admin'
      ? [{ label: 'Make Donation', to: '/donate', icon: Gift }]
      : []),
    { label: 'Browse Items', to: '/browse', icon: PackageSearch },
    { label: 'Nearby Shelters', to: '/shelters-map', icon: MapPin },
    { label: 'AI Matching', to: '/ai-matching', icon: Sparkles },
    { label: 'Track Donation', to: '/tracking', icon: RouteIcon },
    ...(role !== 'volunteer'
      ? [{ label: 'Volunteer Hub', to: '/volunteer', icon: HeartHandshake }]
      : []),
    ...(role !== 'shelter'
      ? [{ label: 'Shelter Hub', to: '/shelter', icon: Building2 }]
      : []),
    ...(role === 'admin' ? [] : []),
    { label: 'AWS Cloud', to: '/aws-architecture', icon: Cloud },
    { label: 'Profile', to: '/profile', icon: UserCircle2 },
  ];

  // Deduplicate by path cleanly
  const uniqueNav = navItems.filter(
    (item, idx, arr) => arr.findIndex((x) => x.to === item.to) === idx
  );

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1F44] text-white select-none relative overflow-hidden">
      {/* Top Brand */}
      <div className="px-5 pt-6 pb-5 flex items-center justify-between border-b border-white/10">
        <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <SnowflakeLogo className="w-7 h-7 text-white" />
          <span className="text-lg font-bold tracking-tight text-white">WinterCare AI</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {uniqueNav.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.to ||
            (item.to !== '/' && location.pathname.startsWith(item.to + '/'));

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#3456D1] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Subtle Winter Footer Silhouette matching reference */}
      <div className="px-4 pb-5 pt-4 border-t border-white/10 bg-gradient-to-t from-[#071530] to-transparent">
        <div className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-3 mb-3">
          <p className="text-xs font-medium text-[#E0EFFF]">Together, for a warmer tomorrow.</p>
          <p className="text-[11px] text-slate-300 mt-0.5 capitalize">
            Signed in as {user?.role || 'Guest'}
          </p>
        </div>
        {user ? (
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <Link
            to="/login"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#3456D1] text-white hover:bg-[#2947b8] transition-colors"
          >
            <span>Sign In</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FF] text-[#0B1F44] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0B1F44]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-68 max-w-[82vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#0B1F44] hover:bg-[#E0EFFF]/60"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0B1F44] truncate">{title}</h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {action}

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-slate-200 bg-white text-[#0B1F44] hover:bg-[#F4F7FF] transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0B1F44]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs font-medium text-[#3456D1] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {!user ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        Sign in to view real-time donation and volunteer alerts.
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <button
                          key={n.notificationId}
                          type="button"
                          onClick={() => void markNotificationRead(n.notificationId)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F4F7FF] transition-colors cursor-pointer ${
                            n.isRead ? 'opacity-70' : 'bg-[#E0EFFF]/30'
                          }`}
                        >
                          <p className="text-xs font-medium text-[#0B1F44] leading-snug">
                            {n.message}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="capitalize">{n.type}</span>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(n.createdAt).toLocaleString()}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account Chip */}
            {user ? (
              <Link
                to="/profile"
                className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F4F7FF] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-[#3456D1] text-white text-xs font-bold flex items-center justify-center">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-[#0B1F44] max-w-[120px] truncate">
                    {user.name}
                  </div>
                  <div className="text-[11px] text-slate-500 capitalize">{user.role}</div>
                </div>
              </Link>
            ) : (
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
