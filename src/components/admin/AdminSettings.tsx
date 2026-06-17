import React from 'react';
import { RefreshCw, Send } from 'lucide-react';

interface AdminSettingsProps {
  botToken: string;
  setBotToken: (v: string) => void;
  chatId: string;
  setChatId: (v: string) => void;
  loading: boolean;
  success: string;
  onSubmit: (e: React.FormEvent) => void;
}

export default function AdminSettings({
  botToken,
  setBotToken,
  chatId,
  setChatId,
  loading,
  success,
  onSubmit,
}: AdminSettingsProps) {
  return (
    <div className="space-y-3 max-w-md">
      <div>
        <h2 className="text-sm font-bold text-slate-900">Telegram alerts</h2>
        <p className="text-[11px] text-slate-500">Bot token & chat ID for deposit/withdrawal notifications</p>
      </div>

      <form onSubmit={onSubmit} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        {success && (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">{success}</p>
        )}
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600">Bot token</span>
          <input
            type="text"
            value={botToken}
            onChange={(e) => setBotToken(e.target.value)}
            placeholder="123456:ABC…"
            className="w-full mt-1 text-xs font-mono border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20"
            required
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600">Chat ID</span>
          <input
            type="text"
            value={chatId}
            onChange={(e) => setChatId(e.target.value)}
            placeholder="-100…"
            className="w-full mt-1 text-xs font-mono border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20"
            required
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full text-xs font-semibold bg-[#A81C24] text-white rounded-lg py-2.5 flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Save settings
        </button>
      </form>
    </div>
  );
}
