import React from 'react';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { logout } from '../../utils/firebase';
import { ADMIN_EMAIL } from '../../constants/admin';

interface AdminDeniedProps {
  email?: string | null;
  onBack: () => void;
}

export default function AdminDenied({ email, onBack }: AdminDeniedProps) {
  return (
    <div className="h-full overflow-y-auto bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-sm p-5 text-center space-y-4">
        <ShieldAlert className="h-8 w-8 text-[#A81C24] mx-auto" />
        <div>
          <h2 className="text-base font-bold text-slate-900">Access denied</h2>
          <p className="text-xs text-slate-500 mt-1">Only {ADMIN_EMAIL} may use the admin console.</p>
        </div>
        {email && (
          <p className="text-xs font-mono text-slate-600 bg-slate-50 rounded-lg px-3 py-2 break-all">
            Signed in as {email}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onBack} className="flex-1 text-xs font-semibold py-2 rounded-lg border border-slate-200 hover:bg-slate-50">
            <ArrowLeft className="h-3.5 w-3.5 inline mr-1" /> Site
          </button>
          <button
            type="button"
            onClick={() => logout()}
            className="flex-1 text-xs font-semibold py-2 rounded-lg bg-[#A81C24] text-white hover:bg-[#8f151c] flex items-center justify-center gap-1"
          >
            <LogOut className="h-3.5 w-3.5" /> Switch account
          </button>
        </div>
      </div>
    </div>
  );
}
