import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Activity, 
  CreditCard,
  DollarSign,
  MessageSquare,
  Sliders,
  LogOut,
  UserCheck,
  ShieldCheck,
  Menu,
  X,
  TrendingUp
} from 'lucide-react';
import { YieldMaxLogo } from './YieldMaxLogo';

interface SidebarProps {
  complianceStatus?: string;
  onLogout?: () => void;
}

export default function DashboardSidebar({ 
  complianceStatus = 'APPROVED',
  onLogout
}: SidebarProps) {
  useEffect(() => {
    // No-op
  }, []);

  const tabs = [
    { id: 'dashboard', label: 'Client Dashboard', path: '/dashboard', icon: Activity },
    { id: 'funding', label: 'Funding Operations', path: '/dashboard/funding', icon: CreditCard },
    { id: 'wire', label: 'Wire Instructions', path: '/dashboard/wire', icon: DollarSign },
    { id: 'support', label: 'Support Desk', path: '/dashboard/support', icon: MessageSquare },
    { id: 'settings', label: 'Access Settings', path: '/dashboard/settings', icon: Sliders }
  ];

  return (
    <aside className="w-full lg:w-68 h-full bg-white text-slate-800 flex flex-col justify-between shrink-0 font-sans z-30 overflow-y-auto border-r border-slate-200">
      {/* Sidebar Brand Header */}
      <div className="hidden lg:flex bg-[#A81C24] px-5 h-[60px] items-center gap-2.5 shadow-md shrink-0 select-none border-r border-red-900/50">
        <YieldMaxLogo className="h-8 w-8 shrink-0 drop-shadow-[0_2px_8px_rgba(239,68,68,0.35)]" />
        <div className="min-w-0">
          <span className="font-sans font-black text-sm tracking-tight block uppercase text-white leading-none truncate">YieldMax FX</span>
          <span className="text-[8px] font-mono tracking-widest text-red-200/80 font-medium uppercase block leading-none mt-0.5">High-Yield Stocks</span>
        </div>
      </div>

      {/* Top Section */}
      <div className="flex flex-col flex-1 w-full">
        {/* Navigation list */}
        <nav className="p-4 flex-1 flex flex-col gap-1.5 pt-6 relative">
          <div className="px-3 mb-2">
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-500 block">
              MAIN SYSTEM MENU
            </span>
          </div>

          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.id}
                to={tab.path}
                end={tab.path === '/dashboard'}
                className={({ isActive }) =>
                  `w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[12px] font-bold text-left transition-all duration-150 relative ${
                    isActive
                      ? 'bg-[#A81C24] text-white shadow-md shadow-red-950/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`h-4.5 w-4.5 shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate leading-none">{tab.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
