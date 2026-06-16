import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Check, 
  X, 
  Lock, 
  Settings, 
  Image as ImageIcon, 
  ArrowLeft, 
  LogOut, 
  DollarSign, 
  Send,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { 
  subscribeAdminRequests, 
  approveDepositRequest, 
  rejectDepositRequest, 
  approveWithdrawalRequest, 
  rejectWithdrawalRequest,
  AdminRequest 
} from '../utils/db';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../utils/db';
import { sendTelegramNotification } from '../utils/telegram';

interface AdminPortalProps {
  onBack: () => void;
}

export default function AdminPortal({ onBack }: AdminPortalProps) {
  // Authentication state (simple session passcode check)
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('yieldmax_admin_auth') === 'true';
  });
  const [loginError, setLoginError] = useState('');

  // Dashboard sections
  const [activeSection, setActiveSection] = useState<'requests' | 'settings'>('requests');

  // Requests state
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  // Settings state (Telegram configurations)
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');

  // UI state for modal screenshot viewer
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Auto-clear toast helper
  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  // Auth handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode.trim() === 'yieldmaxadmin') {
      setIsAuthenticated(true);
      sessionStorage.setItem('yieldmax_admin_auth', 'true');
      setLoginError('');
    } else {
      setLoginError('Invalid Administrator Access Passcode.');
    }
  };

  // Logout handler
  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('yieldmax_admin_auth');
  };

  // Subscribe to pending requests
  useEffect(() => {
    if (!isAuthenticated) return;

    setLoadingRequests(true);
    const unsub = subscribeAdminRequests((data) => {
      setRequests(data);
      setLoadingRequests(false);
    });

    return unsub;
  }, [isAuthenticated]);

  // Load Telegram settings on mount/section switch
  useEffect(() => {
    if (!isAuthenticated || activeSection !== 'settings') return;

    const loadSettings = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'telegram'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setBotToken(data.botToken || '');
          setChatId(data.chatId || '');
        }
      } catch (err) {
        console.error('Error loading settings:', err);
      }
    };
    loadSettings();
  }, [isAuthenticated, activeSection]);

  // Save settings handler
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsLoading(true);
    setSettingsSuccess('');
    try {
      await setDoc(doc(db, 'settings', 'telegram'), {
        botToken: botToken.trim(),
        chatId: chatId.trim(),
        updatedAt: new Date().toISOString(),
      });
      setSettingsSuccess('Telegram configurations saved successfully.');
    } catch (err: any) {
      setToastMessage({ type: 'error', text: err.message || 'Error saving settings.' });
    } finally {
      setSettingsLoading(false);
    }
  };

  // Action helpers (Approve/Reject)
  const handleApprove = async (req: AdminRequest) => {
    setProcessingId(req.id);
    try {
      if (req.type === 'DEPOSIT') {
        await approveDepositRequest(req);
        
        // Telegram confirmation notice
        const msg = `✅ <b>Deposit Notice Approved</b>\n\n` +
                    `• <b>User:</b> ${req.userEmail}\n` +
                    `• <b>Amount:</b> $${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                    `• <b>Reference:</b> <code>${req.transactionId.slice(0, 8).toUpperCase()}-WIRE</code>\n` +
                    `• <b>Status:</b> SETTLED & CREDITED`;
        await sendTelegramNotification(msg);
      } else {
        await approveWithdrawalRequest(req);

        // Telegram confirmation notice
        const msg = `✅ <b>Withdrawal Request Approved</b>\n\n` +
                    `• <b>User:</b> ${req.userEmail}\n` +
                    `• <b>Amount:</b> $${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                    `• <b>Method:</b> ${req.method}\n` +
                    `• <b>Status:</b> DISBURSED & SETTLED`;
        await sendTelegramNotification(msg);
      }
      setToastMessage({ type: 'success', text: `Request successfully approved.` });
    } catch (err: any) {
      setToastMessage({ type: 'error', text: err.message || 'Approval failed.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (req: AdminRequest) => {
    setProcessingId(req.id);
    try {
      if (req.type === 'DEPOSIT') {
        await rejectDepositRequest(req);

        const msg = `❌ <b>Deposit Notice Rejected</b>\n\n` +
                    `• <b>User:</b> ${req.userEmail}\n` +
                    `• <b>Amount:</b> $${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                    `• <b>Status:</b> REJECTED / DISMISSED`;
        await sendTelegramNotification(msg);
      } else {
        await rejectWithdrawalRequest(req);

        const msg = `❌ <b>Withdrawal Request Rejected</b>\n\n` +
                    `• <b>User:</b> ${req.userEmail}\n` +
                    `• <b>Amount:</b> $${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                    `• <b>Status:</b> REJECTED & REFUNDED`;
        await sendTelegramNotification(msg);
      }
      setToastMessage({ type: 'success', text: `Request successfully rejected/refunded.` });
    } catch (err: any) {
      setToastMessage({ type: 'error', text: err.message || 'Rejection failed.' });
    } finally {
      setProcessingId(null);
    }
  };

  // Render Login Page
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col justify-center items-center p-4">
        <button onClick={onBack} className="absolute top-6 left-6 text-xs text-slate-400 hover:text-white flex items-center gap-1 font-mono uppercase cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to App
        </button>

        <div className="max-w-sm w-full bg-slate-800/80 border border-slate-700/60 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl backdrop-blur-md font-sans">
          <div className="text-center space-y-2 select-none">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-lg mx-auto">
              <TrendingUp className="h-6 w-6 text-white" strokeWidth={3} />
            </div>
            <h2 className="text-xl font-black uppercase tracking-tight text-white mt-3">YieldMax FX</h2>
            <p className="text-[10px] text-slate-400 tracking-wider uppercase font-mono">Administrator Portal Login</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="bg-red-950/40 border border-red-500/20 text-red-400 text-xs px-3.5 py-2.5 rounded-xl text-center font-medium">
                {loginError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">
                Secret Access Code
              </label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-slate-500"><Lock className="h-4.5 w-4.5" /></span>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl pl-10 pr-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>
            </div>

            <button type="submit" className="w-full py-3 bg-[#A81C24] hover:bg-[#8f151c] transition-colors rounded-xl font-black text-xs uppercase tracking-widest text-white shadow-md cursor-pointer">
              Authenticate Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Render Admin Dashboard
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed top-6 right-6 z-55 px-4 py-3 rounded-2xl border text-xs font-bold shadow-2xl flex items-center gap-2 animate-bounce ${
          toastMessage.type === 'success' 
            ? 'bg-emerald-950/90 text-emerald-400 border-emerald-500/30' 
            : 'bg-rose-950/90 text-rose-400 border-rose-500/30'
        }`}>
          {toastMessage.type === 'success' ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {toastMessage.text}
        </div>
      )}

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between select-none">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-md">
            <TrendingUp className="h-4.5 w-4.5 text-white" strokeWidth={3} />
          </div>
          <div>
            <span className="font-sans font-black text-sm tracking-tight block uppercase text-white leading-none">YieldMax FX</span>
            <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase block mt-1">Operations Control Desk</span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-bold">
          <button 
            onClick={() => setActiveSection('requests')} 
            className={`cursor-pointer px-3 py-1.5 rounded-lg transition-all ${activeSection === 'requests' ? 'bg-[#A81C24] text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
          >
            Review Queue
          </button>
          <button 
            onClick={() => setActiveSection('settings')} 
            className={`cursor-pointer px-3 py-1.5 rounded-lg transition-all ${activeSection === 'settings' ? 'bg-[#A81C24] text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
          >
            <span className="flex items-center gap-1.5"><Settings className="h-3.5 w-3.5" />Telegram Setup</span>
          </button>
          <div className="h-4 w-px bg-slate-800" />
          <button onClick={handleLogout} className="flex items-center gap-1 text-slate-400 hover:text-white uppercase font-mono text-[10px] cursor-pointer">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </header>

      {/* Content Body */}
      <main className="flex-1 p-6 md:p-8 max-w-5xl w-full mx-auto">
        
        {/* TAB 1: PENDING REQUESTS QUEUE */}
        {activeSection === 'requests' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center select-none">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">Pending Requests Queue</h2>
                <p className="text-xs text-slate-450 mt-1">Process inbound wire coordinates screenshots and outbound crypto/wire payouts.</p>
              </div>
              <span className="font-mono text-xs text-slate-500 bg-slate-900 border border-slate-800 px-3 py-1 rounded-full font-bold">
                {requests.filter(r => r.status === 'PENDING').length} PENDING ITEMS
              </span>
            </div>

            {loadingRequests ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3">
                <RefreshCw className="h-8 w-8 animate-spin" />
                <span className="font-mono text-xs uppercase tracking-widest">Loading Requests Database...</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="py-20 border border-dashed border-slate-800 rounded-3xl text-center text-slate-550 select-none space-y-2">
                <p className="font-bold text-sm">Review Queue is Empty</p>
                <p className="text-xs text-slate-500 font-light max-w-xs mx-auto">No pending deposit notices or outbound withdrawal requests found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {requests.map((req) => (
                  <div 
                    key={req.id} 
                    className={`bg-slate-900 border rounded-2xl p-5 flex flex-col md:flex-row justify-between gap-6 transition-all ${
                      req.status === 'PENDING' ? 'border-slate-800 hover:border-slate-700' : 'border-slate-900/60 opacity-60'
                    }`}
                  >
                    {/* Details Column */}
                    <div className="space-y-3 flex-1">
                      <div className="flex flex-wrap items-center gap-2 select-none">
                        <span className={`text-[9px] font-mono font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          req.type === 'DEPOSIT' 
                            ? 'bg-emerald-950 text-emerald-450 border border-emerald-900/50' 
                            : 'bg-rose-950 text-rose-450 border border-rose-900/50'
                        }`}>
                          {req.type} via {req.method}
                        </span>
                        
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-md ${
                          req.status === 'PENDING' 
                            ? 'bg-amber-950 text-amber-400 border border-amber-900/50 animate-pulse'
                            : req.status === 'APPROVED'
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-900'
                            : 'bg-rose-950 text-rose-400 border border-rose-900'
                        }`}>
                          {req.status}
                        </span>

                        <span className="text-[10px] text-slate-500 font-mono">
                          {new Date(req.timestamp).toLocaleString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px] text-slate-400">
                        <div className="flex justify-between border-b border-slate-850 py-1">
                          <span className="text-slate-550">User Email:</span>
                          <strong className="text-white font-sans font-medium">{req.userEmail}</strong>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1">
                          <span className="text-slate-550">Amount USD:</span>
                          <strong className="text-white font-sans text-xs font-black">
                            ${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </strong>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1">
                          <span className="text-slate-550">User ID:</span>
                          <span className="select-all text-[9.5px] truncate max-w-[150px]">{req.userId}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1">
                          <span className="text-slate-550">Ref Memo:</span>
                          <strong className="text-slate-200 select-all">
                            {req.transactionId.slice(0, 8).toUpperCase()}-{req.method}
                          </strong>
                        </div>
                      </div>

                      {/* Transaction Method Specific Coordinates Display */}
                      {req.method === 'CRYPTO' && req.withdrawalAddress && (
                        <div className="bg-slate-950 border border-slate-850 rounded-xl p-3 text-[10.5px] font-mono break-all text-slate-350">
                          <span className="text-slate-500 block font-bold mb-0.5 uppercase text-[9px] font-sans">Payout Wallet Address Destination:</span>
                          <span className="select-all text-rose-350 font-bold">{req.withdrawalAddress}</span>
                        </div>
                      )}

                      {req.method === 'WIRE' && req.type === 'WITHDRAWAL' && req.wireBankName && (
                        <div className="bg-slate-950 border border-slate-850 rounded-xl p-3 text-[10.5px] font-mono text-slate-350 space-y-1">
                          <span className="text-slate-500 block font-bold mb-1 uppercase text-[9px] font-sans">Payout Wire Bank details Coordinates:</span>
                          <div className="grid grid-cols-2 gap-1 text-[10px]">
                            <div><span className="text-slate-500 font-sans">Bank:</span> <strong className="text-slate-250 select-all">{req.wireBankName}</strong></div>
                            <div><span className="text-slate-500 font-sans">Beneficiary:</span> <strong className="text-slate-250 select-all">{req.wireBeneficiary}</strong></div>
                            <div><span className="text-slate-500 font-sans">Routing ABA:</span> <strong className="text-slate-250 select-all">{req.wireRouting}</strong></div>
                            <div><span className="text-slate-500 font-sans">Account:</span> <strong className="text-slate-250 select-all">{req.wireAccount}</strong></div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Screenshot Preview / Actions Column */}
                    <div className="flex flex-col justify-between items-stretch md:items-end gap-4 min-w-[200px] border-t md:border-t-0 border-slate-800 pt-4 md:pt-0">
                      
                      {/* Wire deposit Receipt Thumbnail */}
                      {req.type === 'DEPOSIT' && req.screenshotBase64 && (
                        <div className="relative group shrink-0 border border-slate-800 rounded-xl overflow-hidden bg-slate-950 h-20 w-36 self-center md:self-auto flex items-center justify-center">
                          <img 
                            src={req.screenshotBase64} 
                            alt="Receipt" 
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform" 
                          />
                          <button 
                            type="button" 
                            onClick={() => setSelectedScreenshot(req.screenshotBase64 || null)}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 text-[10px] font-bold text-white transition-opacity cursor-pointer uppercase"
                          >
                            <Eye className="h-4 w-4" /> Expand
                          </button>
                        </div>
                      )}

                      {/* Actions */}
                      {req.status === 'PENDING' ? (
                        <div className="flex gap-2 w-full md:w-auto">
                          <button 
                            onClick={() => handleReject(req)} 
                            disabled={processingId !== null}
                            className="flex-1 md:flex-none cursor-pointer px-4 py-2.5 bg-slate-850 hover:bg-slate-800 text-rose-450 hover:text-rose-500 border border-slate-800 rounded-xl font-bold text-xs uppercase transition-all flex items-center justify-center gap-1"
                          >
                            <X className="h-4 w-4" /> Reject
                          </button>
                          <button 
                            onClick={() => handleApprove(req)} 
                            disabled={processingId !== null}
                            className="flex-grow md:flex-none cursor-pointer px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1 shadow-md"
                          >
                            {processingId === req.id ? (
                              <RefreshCw className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                            Approve
                          </button>
                        </div>
                      ) : (
                        <div className="text-right text-[10px] font-mono text-slate-500 uppercase py-2">
                          Processed & Done
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TELEGRAM INTEGRATION CONFIGURATION */}
        {activeSection === 'settings' && (
          <div className="max-w-md mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Telegram Config Registry</h2>
              <p className="text-xs text-slate-450 mt-1">Configure bot credentials to dispatch real-time wire deposit screenshots and withdrawal reports.</p>
            </div>

            <form onSubmit={handleSaveSettings} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
              {settingsSuccess && (
                <div className="bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 text-xs px-4 py-3 rounded-xl font-medium text-center">
                  {settingsSuccess}
                </div>
              )}
              
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">
                  Telegram Bot API Token
                </label>
                <input
                  type="text"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="Enter token (e.g. 123456:ABC-DEF)"
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">
                  Telegram Target Chat / Channel ID
                </label>
                <input
                  type="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder="Enter Chat ID (e.g. -100123456789)"
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <button 
                type="submit" 
                disabled={settingsLoading}
                className="w-full py-3 bg-[#A81C24] hover:bg-[#8f151c] disabled:bg-slate-800 disabled:text-slate-500 transition-colors rounded-xl font-black text-xs uppercase tracking-widest text-white shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                {settingsLoading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Commit Credentials
              </button>
            </form>
          </div>
        )}
      </main>

      {/* MODAL VIEW: HIGH RESOLUTION SCREENSHOT ZOOM */}
      {selectedScreenshot && (
        <div 
          className="fixed inset-0 bg-black/90 z-60 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={() => setSelectedScreenshot(null)}
        >
          <button 
            onClick={() => setSelectedScreenshot(null)}
            className="absolute top-6 right-6 p-2 rounded-full bg-slate-900 text-white border border-slate-800 hover:bg-slate-800 transition-all cursor-pointer z-65"
          >
            <X className="h-5 w-5" />
          </button>
          
          <div 
            className="max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl shadow-2xl border border-slate-850"
            onClick={(e) => e.stopPropagation()}
          >
            <img 
              src={selectedScreenshot} 
              alt="Expanded Transfer Proof Screenshot" 
              className="max-w-full max-h-[85vh] object-contain rounded-2xl" 
            />
          </div>
        </div>
      )}
    </div>
  );
}
