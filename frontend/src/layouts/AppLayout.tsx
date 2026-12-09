import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ChevronRight,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function AppLayout({
  breadcrumbs,
  actions,
  children,
}: {
  breadcrumbs: BreadcrumbItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navItems = [
    { label: 'Operations', to: '/dashboard', icon: LayoutDashboard },
    { label: 'New Event', to: '/events/new', icon: PlusCircle },
    ...(user?.role === 'admin'
      ? [{ label: 'Admin Console', to: '/admin', icon: ShieldCheck }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[#252A32] bg-[#0D0F12]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[#252A32] px-3.5">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#252A32] bg-[#13161B] text-[#8AA4FF]">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="text-sm font-semibold tracking-tight text-[#F5F5F5]">
                  ThreeShots
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1 text-[#9299A4] hover:bg-[#191D23] hover:text-[#F5F5F5] lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-[#9299A4] hover:bg-[#191D23] lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1 p-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border border-[#252A32] bg-[#191D23] text-[#F5F5F5]'
                    : 'border border-transparent text-[#9299A4] hover:bg-[#13161B] hover:text-[#F5F5F5]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#8AA4FF]' : 'text-[#8D96A5]'}`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#252A32] p-3">
        {!collapsed && user && (
          <div className="mb-2.5 rounded border border-[#252A32] bg-[#13161B] px-2.5 py-2">
            <div className="truncate text-xs font-medium text-[#F5F5F5]">{user.name}</div>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#8D96A5]">
              <span className="truncate">{user.email}</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="rounded bg-[#191D23] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#8AA4FF]">
                {user.role}
              </span>
              {user.isDemo && (
                <span className="rounded bg-[#E6B85C]/10 px-1.5 py-0.5 text-[10px] text-[#E6B85C]">
                  Demo
                </span>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-[#9299A4] hover:bg-[#191D23] hover:text-[#EF7777]"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#08090B] text-[#F5F5F5]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[#8AA4FF] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#08090B]"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${collapsed ? 'w-16' : 'w-60'}`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="w-64">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="flex-1 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#252A32] bg-[#08090B]/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="rounded p-1.5 text-[#9299A4] hover:bg-[#191D23] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-xs text-[#9299A4]"
            >
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-[#8D96A5]"
                      aria-hidden="true"
                    />
                  )}
                  {bc.to ? (
                    <Link to={bc.to} className="truncate hover:text-[#F5F5F5]">
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="truncate font-medium text-[#F5F5F5]" aria-current="page">
                      {bc.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
