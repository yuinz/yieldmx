import React, { useState } from 'react';
import { Check, ChevronDown, Eye, RefreshCw, X } from 'lucide-react';
import type { AdminRequest } from '../../utils/db';

interface AdminQueueProps {
  requests: AdminRequest[];
  loading: boolean;
  processingId: string | null;
  onApprove: (req: AdminRequest) => void;
  onReject: (req: AdminRequest) => void;
  onViewScreenshot: (src: string) => void;
}

type Filter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

export default function AdminQueue({
  requests,
  loading,
  processingId,
  onApprove,
  onReject,
  onViewScreenshot,
}: AdminQueueProps) {
  const [filter, setFilter] = useState<Filter>('PENDING');

  const filtered =
    filter === 'ALL' ? requests : requests.filter((r) => r.status === filter);

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Approval queue</h2>
          <p className="text-[11px] text-slate-500">Wire deposits & outbound withdrawals</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[10px] font-semibold text-slate-500 uppercase">Filter</label>
          <div className="relative">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              className="appearance-none text-xs font-medium border border-slate-200 bg-white rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20"
            >
              <option value="PENDING">Pending ({pendingCount})</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="ALL">All</option>
            </select>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center text-slate-400 text-xs gap-2">
          <RefreshCw className="h-5 w-5 animate-spin text-[#A81C24]" /> Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl bg-white">
          No {filter === 'ALL' ? '' : filter.toLowerCase()} requests
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((req) => (
            <li key={req.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <details className="group" open={req.status === 'PENDING'}>
                <summary className="flex items-center gap-2 px-3 py-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span
                    className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      req.type === 'DEPOSIT' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {req.type}
                  </span>
                  <span className="text-xs font-semibold text-slate-900 flex-1 truncate">
                    ${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  <span
                    className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      req.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-700'
                        : req.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {req.status}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 group-open:rotate-180 transition-transform" />
                </summary>

                <div className="px-3 pb-3 pt-0 border-t border-slate-100 space-y-2 text-[11px]">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-600 pt-2">
                    <span className="text-slate-400">User</span>
                    <span className="font-medium text-slate-800 truncate text-right">{req.userEmail}</span>
                    <span className="text-slate-400">Method</span>
                    <span className="text-right font-mono">{req.method}</span>
                    <span className="text-slate-400">When</span>
                    <span className="text-right">{new Date(req.timestamp).toLocaleString()}</span>
                    <span className="text-slate-400">Ref</span>
                    <span className="text-right font-mono truncate">{req.transactionId.slice(0, 8)}</span>
                  </div>

                  {req.withdrawalAddress && (
                    <p className="font-mono text-[10px] bg-slate-50 rounded-lg p-2 break-all text-slate-700">
                      {req.withdrawalAddress}
                    </p>
                  )}

                  {req.wireBankName && req.type === 'WITHDRAWAL' && (
                    <div className="text-[10px] bg-slate-50 rounded-lg p-2 space-y-0.5 text-slate-600">
                      <p>{req.wireBankName} · {req.wireBeneficiary}</p>
                      <p className="font-mono">RTN {req.wireRouting} · Acct {req.wireAccount}</p>
                    </div>
                  )}

                  {req.screenshotBase64 && (
                    <button
                      type="button"
                      onClick={() => onViewScreenshot(req.screenshotBase64!)}
                      className="flex items-center gap-1 text-[10px] font-semibold text-[#A81C24]"
                    >
                      <Eye className="h-3.5 w-3.5" /> View receipt
                    </button>
                  )}

                  {req.status === 'PENDING' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={processingId !== null}
                        onClick={() => onReject(req)}
                        className="flex-1 text-xs font-semibold py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        disabled={processingId !== null}
                        onClick={() => onApprove(req)}
                        className="flex-1 text-xs font-semibold py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        {processingId === req.id ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Approve
                      </button>
                    </div>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
