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
  X
} from 'lucide-react';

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
    { id: 'portfolio', label: 'Portfolio Overview', path: '/dashboard', icon: Activity },
    { id: 'funding', label: 'Funding Desk', path: '/dashboard/funding', icon: DollarSign },
    { id: 'wallet', label: 'Wallet Manager', path: '/dashboard/wallet', icon: CreditCard },
    { id: 'chat', label: 'Support Chat', path: '/dashboard/chat', icon: MessageSquare },
    { id: 'settings', label: 'Access Settings', path: '/dashboard/settings', icon: Sliders }
  ];

  return (
    <aside className="w-full lg:w-68 h-full border-r border-slate-200 bg-white text-slate-800 flex flex-col justify-between shrink-0 font-sans z-30 shadow-xl overflow-hidden">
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
