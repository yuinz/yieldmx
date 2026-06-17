import React from 'react';
import { Copy, Edit3, RefreshCw, Save, Search, X } from 'lucide-react';
import type { AdminUserListItem } from '../../utils/db';

interface AdminUsersProps {
  users: AdminUserListItem[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onRefresh: () => void;
  editingUid: string | null;
  savingUid: string | null;
  editCash: string;
  setEditCash: (v: string) => void;
  editBuyingPower: string;
  setEditBuyingPower: (v: string) => void;
  editShares: string;
  setEditShares: (v: string) => void;
  editAvgPrice: string;
  setEditAvgPrice: (v: string) => void;
  onStartEdit: (u: AdminUserListItem) => void;
  onCancelEdit: () => void;
  onSaveEdit: (uid: string) => void;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}

export default function AdminUsers({
  users,
  loading,
  searchQuery,
  setSearchQuery,
  onRefresh,
  editingUid,
  savingUid,
  editCash,
  setEditCash,
  editBuyingPower,
  setEditBuyingPower,
  editShares,
  setEditShares,
  editAvgPrice,
  setEditAvgPrice,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  copiedId,
  onCopy,
}: AdminUsersProps) {
  const filtered = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.account.email?.toLowerCase().includes(q) ||
      u.account.display_name?.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q) ||
      u.account.user_wire_bank?.bankName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Users</h2>
          <p className="text-[11px] text-slate-500">{filtered.length} accounts</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="text-[11px] font-semibold text-[#A81C24] flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search email, name, UID…"
          className="w-full text-xs border border-slate-200 bg-white rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#A81C24]/20"
        />
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400 text-xs">
          <RefreshCw className="h-5 w-5 animate-spin text-[#A81C24]" />
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((user) => {
            const isEditing = editingUid === user.uid;
            return (
              <li key={user.uid} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <details className="group">
                  <summary className="px-3 py-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center gap-2">
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {user.account.display_name || 'Unnamed'}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{user.account.email}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      ${(user.account.balances?.cash_settled || 0).toFixed(0)}
                    </span>
                  </summary>

                  <div className="px-3 pb-3 border-t border-slate-100 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-slate-400 font-mono text-[10px] truncate max-w-[70%]">{user.uid}</span>
                      <button type="button" onClick={() => onCopy(user.uid, user.uid)} className="text-slate-400 hover:text-slate-700">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {copiedId === user.uid && <span className="text-[10px] text-emerald-600">Copied</span>}
                    </div>

                    {isEditing ? (
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'Cash', val: editCash, set: setEditCash },
                          { label: 'Buying power', val: editBuyingPower, set: setEditBuyingPower },
                          { label: 'TSLA shares', val: editShares, set: setEditShares },
                          { label: 'Avg cost', val: editAvgPrice, set: setEditAvgPrice },
                        ].map(({ label, val, set: setVal }) => (
                          <label key={label} className="block">
                            <span className="text-[10px] text-slate-500">{label}</span>
                            <input
                              type="number"
                              step="any"
                              value={val}
                              onChange={(e) => setVal(e.target.value)}
                              className="w-full mt-0.5 text-xs border border-slate-200 rounded-md px-2 py-1"
                            />
                          </label>
                        ))}
                        <div className="col-span-2 flex gap-2 pt-1">
                          <button type="button" onClick={onCancelEdit} className="flex-1 text-xs py-1.5 rounded-lg border border-slate-200">
                            <X className="h-3.5 w-3.5 inline" /> Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => onSaveEdit(user.uid)}
                            disabled={savingUid === user.uid}
                            className="flex-1 text-xs py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
                          >
                            {savingUid === user.uid ? '…' : <><Save className="h-3.5 w-3.5 inline" /> Save</>}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2 text-slate-600">
                          <div><span className="text-slate-400 block text-[10px]">Cash</span>${(user.account.balances?.cash_settled || 0).toFixed(2)}</div>
                          <div><span className="text-slate-400 block text-[10px]">Power</span>${(user.account.balances?.buying_power || 0).toFixed(2)}</div>
                          <div><span className="text-slate-400 block text-[10px]">Shares</span>{(user.portfolio?.tsla_shares || 0).toFixed(4)}</div>
                          <div><span className="text-slate-400 block text-[10px]">Avg</span>${(user.portfolio?.avg_price || 0).toFixed(2)}</div>
                        </div>
                        {user.account.user_wire_bank?.bankName && (
                          <p className="text-[10px] text-slate-500 bg-slate-50 rounded-lg p-2">
                            Bank: {user.account.user_wire_bank.bankName}
                          </p>
                        )}
                        {(user.account.date_of_birth || user.account.tax_id) && (
                          <p className="text-[10px] text-slate-500">
                            {user.account.date_of_birth && <>DOB {user.account.date_of_birth} · </>}
                            {user.account.tax_id && <>Tax •••{user.account.tax_id.slice(-4)}</>}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => onStartEdit(user)}
                          className="text-[11px] font-semibold text-[#A81C24] flex items-center gap-1"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit balances
                        </button>
                      </>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
