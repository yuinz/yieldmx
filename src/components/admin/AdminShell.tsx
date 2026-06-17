import React from 'react';
import { NavLink } from 'react-router-dom';
import { ClipboardList, LogOut, Menu, Settings, Users, X } from 'lucide-react';
import { YieldMaxLogo } from '../YieldMaxLogo';

const NAV = [
  { to: '/admin/queue', label: 'Queue', icon: ClipboardList, short: 'Queue' },
  { to: '/admin/users', label: 'Users', icon: Users, short: 'Users' },
  { to: '/admin/settings', label: 'Settings', icon: Settings, short: 'Set' },
] as const;

interface AdminShellProps {
  children: React.ReactNode;
  pendingCount: number;
  onLogout: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
}

export default function AdminShell({
  children,
  pendingCount,
  onLogout,
  mobileNavOpen,
  setMobileNavOpen,
}: AdminShellProps) {
  return (
    <div className="h-full flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* Top bar */}
      <header className="shrink-0 z-30 bg-white border-b border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Menu"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <YieldMaxLogo className="h-7 w-7 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate leading-tight">YieldMax Ops</p>
            <p className="text-[10px] text-slate-500">Admin console</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {pendingCount > 0 && (
            <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
              {pendingCount} pending
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" /> Out
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex w-48 shrink-0 flex-col bg-white border-r border-slate-200 p-2">
          <nav className="space-y-0.5">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive ? 'bg-[#A81C24] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={onLogout}
            className="mt-auto flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </aside>

        {/* Mobile drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <button type="button" className="flex-1 bg-black/40" onClick={() => setMobileNavOpen(false)} aria-label="Close" />
            <div className="w-56 bg-white border-l border-slate-200 p-3 flex flex-col shadow-xl">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2">Sections</p>
              {NAV.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium mb-0.5 ${
                      isActive ? 'bg-[#A81C24] text-white' : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" /> {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={onLogout}
                className="mt-4 flex items-center gap-2 px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        )}

        {/* Scrollable main */}
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="p-3 sm:p-4 max-w-4xl mx-auto w-full pb-20 lg:pb-4">{children}</div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden shrink-0 z-30 bg-white border-t border-slate-200 px-1 py-1 flex justify-around safe-area-pb">
        {NAV.map(({ to, short, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold min-w-[4rem] ${
                isActive ? 'text-[#A81C24]' : 'text-slate-500'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
