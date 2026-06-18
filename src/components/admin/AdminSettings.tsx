import React from 'react';
import { RefreshCw, Send, Shield } from 'lucide-react';

interface AdminSettingsProps {
  botToken: string;
  setBotToken: (v: string) => void;
  chatId: string;
  setChatId: (v: string) => void;
  loading: boolean;
  success: string;
  onSubmit: (e: React.FormEvent) => void;
  yieldEnabled: boolean;
  setYieldEnabled: (v: boolean) => void;
  visibleLossPercent: number;
  setVisibleLossPercent: (v: number) => void;
  pauseTrading: boolean;
  setPauseTrading: (v: boolean) => void;
  triggerOnMarketDown: boolean;
  setTriggerOnMarketDown: (v: boolean) => void;
  yieldLoading: boolean;
  yieldSuccess: string;
  onSaveYield: (e: React.FormEvent) => void;
}

export default function AdminSettings({
  botToken,
  setBotToken,
  chatId,
  setChatId,
  loading,
  success,
  onSubmit,
  yieldEnabled,
  setYieldEnabled,
  visibleLossPercent,
  setVisibleLossPercent,
  pauseTrading,
  setPauseTrading,
  triggerOnMarketDown,
  setTriggerOnMarketDown,
  yieldLoading,
  yieldSuccess,
  onSaveYield,
}: AdminSettingsProps) {
  const shieldLabel =
    visibleLossPercent === 0
      ? 'Fully shielded — users see book value, no red loss'
      : visibleLossPercent === 100
        ? 'Fully live — users see real market P&L'
        : `${visibleLossPercent}% of drawdown shown as visible loss · rest in cycle allocation`;

  return (
    <div className="space-y-8 max-w-lg">
      <div>
        <h2 className="text-sm font-bold text-slate-900">Telegram alerts</h2>
        <p className="text-[11px] text-slate-500">Bot token & chat ID for deposit/withdrawal notifications. Webhook auto-configures on save.</p>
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
          Save Telegram settings
        </button>
      </form>

      <div>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#A81C24]" />
          Client yield display
        </h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Controls how drawdowns appear on every user dashboard when TSLA is soft. Changes apply globally in real time.
        </p>
      </div>

      <form onSubmit={onSaveYield} className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        {yieldSuccess && (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">{yieldSuccess}</p>
        )}

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={yieldEnabled}
            onChange={(e) => setYieldEnabled(e.target.checked)}
            className="mt-0.5 rounded border-slate-300"
          />
          <span>
            <span className="text-xs font-semibold text-slate-800 block">Enable yield preservation</span>
            <span className="text-[11px] text-slate-500">When off, all users always see live market numbers.</span>
          </span>
        </label>

        <div className={yieldEnabled ? '' : 'opacity-50 pointer-events-none'}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold text-slate-600">Visible loss to users</span>
            <span className="text-xs font-mono font-bold text-slate-900">{visibleLossPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={visibleLossPercent}
            onChange={(e) => setVisibleLossPercent(Number(e.target.value))}
            className="w-full mt-2 accent-[#A81C24]"
          />
          <div className="flex justify-between text-[10px] text-slate-400 font-medium mt-1">
            <span>0% shielded</span>
            <span>50% blended</span>
            <span>100% live</span>
          </div>
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 mt-2 leading-relaxed">
            {shieldLabel}
          </p>
        </div>

        <label className={`flex items-start gap-3 cursor-pointer ${yieldEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
          <input
            type="checkbox"
            checked={triggerOnMarketDown}
            onChange={(e) => setTriggerOnMarketDown(e.target.checked)}
            className="mt-0.5 rounded border-slate-300"
          />
          <span>
            <span className="text-xs font-semibold text-slate-800 block">Only when TSLA is down today</span>
            <span className="text-[11px] text-slate-500">Synced to the live chart feed. Uncheck to apply whenever a position is underwater.</span>
          </span>
        </label>

        <label className={`flex items-start gap-3 cursor-pointer ${yieldEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
          <input
            type="checkbox"
            checked={pauseTrading}
            onChange={(e) => setPauseTrading(e.target.checked)}
            className="mt-0.5 rounded border-slate-300"
          />
          <span>
            <span className="text-xs font-semibold text-slate-800 block">Gate order desk during preservation</span>
            <span className="text-[11px] text-slate-500">Buy/sell softly locked while the policy is active.</span>
          </span>
        </label>

        <button
          type="submit"
          disabled={yieldLoading}
          className="w-full text-xs font-semibold bg-slate-900 text-white rounded-lg py-2.5 flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {yieldLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
          Save yield display policy
        </button>
      </form>
    </div>
  );
}
