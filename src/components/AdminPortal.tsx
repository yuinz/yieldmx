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
  EyeOff,
  RefreshCw,
  Users,
  Search,
  Edit3,
  Coins,
  Copy,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { 
  subscribeAdminRequests, 
  approveDepositRequest, 
  rejectDepositRequest, 
  approveWithdrawalRequest, 
  rejectWithdrawalRequest,
  getAllUsers,
  updateUserBalancesAndPortfolio,
  AdminRequest,
  AdminUserListItem,
  db
} from '../utils/db';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { signInWithEmail, logout } from '../utils/firebase';
import { YieldMaxLogo } from './YieldMaxLogo';
import { sendTelegramNotification } from '../utils/telegram';
import { User } from 'firebase/auth';

interface AdminPortalProps {
  firebaseUser?: User | null;
  onBack: () => void;
}

export default function AdminPortal({ firebaseUser, onBack }: AdminPortalProps) {
  // Authentication status
  const isAdminEmail = firebaseUser?.email === 'dwightsyeve49@gmail.com';
  const isAuthenticated = !!firebaseUser && isAdminEmail;

  // Active workspace tab
  const [activeSection, setActiveSection] = useState<'requests' | 'users' | 'settings'>('requests');

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Requests state
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  // Users state
  const [usersList, setUsersList] = useState<AdminUserListItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);

  // User edit inputs state
  const [editCash, setEditCash] = useState('');
  const [editBuyingPower, setEditBuyingPower] = useState('');
  const [editShares, setEditShares] = useState('');
  const [editAvgPrice, setEditAvgPrice] = useState('');
  const [savingUserUid, setSavingUserUid] = useState<string | null>(null);

  // Settings state (Telegram configurations)
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');

  // UI state for modal screenshot viewer & alerts
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto-clear toast helper
  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  // Log out or return
  const handleLogout = async () => {
    try {
      await logout();
      setEmail('');
      setPassword('');
      setLoginError(null);
    } catch (err: any) {
      console.error('Logout error:', err);
    }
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

  // Fetch all users list
  const fetchUsers = async () => {
    if (!isAuthenticated) return;
    setLoadingUsers(true);
    try {
      const data = await getAllUsers();
      setUsersList(data);
    } catch (err: any) {
      setToastMessage({ type: 'error', text: err.message || 'Failed to load user records.' });
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeSection === 'users') {
      fetchUsers();
    }
  }, [isAuthenticated, activeSection]);

  // Load Telegram settings on activeSection === 'settings'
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

  // Login handler
  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      const user = await signInWithEmail(email.trim(), password);
      if (user.email !== 'dwightsyeve49@gmail.com') {
        // Force logout if logged in as non-admin
        await logout();
        setLoginError('Access Denied: Only the administrator can log in here.');
      }
    } catch (err: any) {
      console.error('Admin login failed:', err);
      const code = err?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setLoginError('Invalid email or password.');
      } else if (code === 'auth/too-many-requests') {
        setLoginError('Too many failed attempts. Please try again later.');
      } else {
        setLoginError('Authentication failed. Please try again.');
      }
    } finally {
      setLoginLoading(false);
    }
  };

  // Action helpers (Approve/Reject Queue)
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

  // Edit user save handler
  const handleEditUserClick = (u: AdminUserListItem) => {
    setEditingUserUid(u.uid);
    setEditCash((u.account.balances.cash_settled || 0).toString());
    setEditBuyingPower((u.account.balances.buying_power || 0).toString());
    setEditShares((u.portfolio.tsla_shares || 0).toString());
    setEditAvgPrice((u.portfolio.avg_price || 0).toString());
  };

  const handleSaveUserEdit = async (uid: string) => {
    const cashVal = parseFloat(editCash);
    const powerVal = parseFloat(editBuyingPower);
    const sharesVal = parseFloat(editShares);
    const avgPriceVal = parseFloat(editAvgPrice);

    if (isNaN(cashVal) || isNaN(powerVal) || isNaN(sharesVal) || isNaN(avgPriceVal)) {
      setToastMessage({ type: 'error', text: 'All edited fields must be valid numeric values.' });
      return;
    }

    setSavingUserUid(uid);
    try {
      await updateUserBalancesAndPortfolio(uid, cashVal, powerVal, sharesVal, avgPriceVal);
      setToastMessage({ type: 'success', text: 'User balance and stocks updated successfully.' });
      setEditingUserUid(null);
      await fetchUsers(); // Refresh user records
    } catch (err: any) {
      setToastMessage({ type: 'error', text: err.message || 'Failed to update user records.' });
    } finally {
      setSavingUserUid(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ─── Render View: Unauthenticated Admin Login Page ───
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-center items-center p-4 font-sans select-none">
        <button onClick={onBack} className="absolute top-6 left-6 text-xs text-slate-400 hover:text-white flex items-center gap-1 font-mono uppercase cursor-pointer transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Site
        </button>

        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl backdrop-blur-md">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <YieldMaxLogo className="h-12 w-12 shrink-0 drop-shadow-[0_2px_10px_rgba(239,68,68,0.4)]" />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-white leading-none">YieldMax FX</h1>
              <p className="text-[10px] font-mono tracking-widest text-slate-400 uppercase mt-1.5">Operations Gateway</p>
            </div>
          </div>

          <div className="bg-[#A81C24]/10 border border-[#A81C24]/20 text-slate-350 text-xs px-4 py-3.5 rounded-2xl text-center leading-relaxed">
            Please log in with your credentials to access the secure operations command panel.
          </div>

          {loginError && (
            <div className="bg-rose-950/40 border border-rose-500/20 text-rose-400 text-xs px-3.5 py-3 rounded-2xl font-medium text-center animate-pulse">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">
                Administrator Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yieldmaxfx.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#A81C24] transition-colors"
                required
              />
            </div>

            <div className="space-y-1.5 relative">
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">
                Secret Access Key
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-4 pr-11 py-3 text-sm text-white focus:outline-none focus:border-[#A81C24] transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loginLoading}
              className="w-full py-3.5 bg-[#A81C24] hover:bg-[#8f151c] transition-colors rounded-2xl font-black text-xs uppercase tracking-widest text-white shadow-lg cursor-pointer flex items-center justify-center gap-2"
            >
              {loginLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Unlock Controls
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ─── Render View: Authenticated but NOT dwightsyeve49@gmail.com (Access Denied) ───
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-center items-center p-4 font-sans">
        <button onClick={onBack} className="absolute top-6 left-6 text-xs text-slate-400 hover:text-white flex items-center gap-1 font-mono uppercase cursor-pointer transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </button>

        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl text-center">
          <div className="space-y-3">
            <div className="h-14 w-14 rounded-2xl bg-rose-500/10 flex items-center justify-center mx-auto border border-rose-500/20">
              <ShieldAlert className="h-7 w-7 text-[#A81C24]" />
            </div>
            <h2 className="text-xl font-black uppercase tracking-tight text-white mt-4">Restricted Territory</h2>
            <p className="text-[10px] text-slate-400 tracking-wider uppercase font-mono">Insufficient Permissions</p>
          </div>

          <div className="bg-slate-950 border border-slate-850 rounded-2xl p-4 text-xs text-slate-350 text-left space-y-2.5">
            <p>Logged in as: <strong className="text-white font-mono break-all">{firebaseUser.email}</strong></p>
            <p className="text-slate-450 leading-relaxed font-light">
              This terminal is limited strictly to authorized security administrators. Your account credentials do not hold the required clearings.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button 
              onClick={onBack} 
              className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 transition-colors rounded-xl font-bold text-xs uppercase tracking-wider text-white cursor-pointer"
            >
              Client Desk
            </button>
            <button 
              onClick={handleLogout} 
              className="flex-1 py-3 bg-[#A81C24] hover:bg-[#8f151c] transition-colors rounded-xl font-black text-xs uppercase tracking-wider text-white shadow-md cursor-pointer flex items-center justify-center gap-1"
            >
              <LogOut className="h-4 w-4" /> Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Render View: Authorized Admin Dashboard (dwightsyeve49@gmail.com) ───
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans relative overflow-x-hidden">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed bottom-6 right-6 z-55 px-4 py-3.5 rounded-2xl border text-xs font-bold shadow-2xl flex items-center gap-2 animate-slide-in ${
          toastMessage.type === 'success' 
            ? 'bg-emerald-950 text-emerald-400 border-emerald-500/30' 
            : 'bg-rose-950 text-rose-450 border-rose-500/30'
        }`}>
          {toastMessage.type === 'success' ? <Check className="h-4.5 w-4.5" /> : <X className="h-4.5 w-4.5" />}
          {toastMessage.text}
        </div>
      )}

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 md:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 select-none shrink-0 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <YieldMaxLogo className="h-9 w-9 shrink-0 drop-shadow-[0_2px_8px_rgba(239,68,68,0.35)]" />
          <div>
            <span className="font-sans font-black text-sm tracking-tight block uppercase text-white leading-none">YieldMax FX</span>
            <span className="text-[9px] font-mono tracking-widest text-[#A81C24] uppercase block mt-1 font-bold">Operations Control Desk</span>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center justify-between md:justify-end gap-2 md:gap-4 text-xs font-bold border-t md:border-t-0 border-slate-800 pt-3 md:pt-0">
          <div className="flex items-center gap-1.5 overflow-x-auto py-1">
            <button 
              onClick={() => setActiveSection('requests')} 
              className={`cursor-pointer px-3 py-2 rounded-xl transition-all whitespace-nowrap ${activeSection === 'requests' ? 'bg-[#A81C24] text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
            >
              Review Queue
            </button>
            <button 
              onClick={() => setActiveSection('users')} 
              className={`cursor-pointer px-3 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${activeSection === 'users' ? 'bg-[#A81C24] text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
            >
              <Users className="h-3.5 w-3.5" /> Users
            </button>
            <button 
              onClick={() => setActiveSection('settings')} 
              className={`cursor-pointer px-3 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${activeSection === 'settings' ? 'bg-[#A81C24] text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
            >
              <Settings className="h-3.5 w-3.5" /> Telegram Setup
            </button>
          </div>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <button onClick={handleLogout} className="flex items-center gap-1 text-slate-400 hover:text-white uppercase font-mono text-[9px] cursor-pointer ml-2">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </header>

      {/* Content Body */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-5xl w-full mx-auto overflow-y-auto">
        
        {/* ==================== TAB 1: PENDING REQUESTS QUEUE ==================== */}
        {activeSection === 'requests' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 select-none">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">Pending Requests Queue</h2>
                <p className="text-xs text-slate-450 mt-1">Approve or reject bank wire coordinate receipts and crypto payout claims.</p>
              </div>
              <span className="font-mono text-xs text-slate-450 bg-slate-900 border border-slate-800 px-3.5 py-1.5 rounded-full font-bold self-start">
                {requests.filter(r => r.status === 'PENDING').length} PENDING ITEMS
              </span>
            </div>

            {loadingRequests ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3">
                <RefreshCw className="h-8 w-8 animate-spin text-[#A81C24]" />
                <span className="font-mono text-xs uppercase tracking-widest">Loading Requests Queue...</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="py-20 border border-dashed border-slate-850 rounded-3xl text-center text-slate-500 select-none space-y-2">
                <p className="font-bold text-sm text-slate-400">Review Queue is Empty</p>
                <p className="text-xs text-slate-550 max-w-xs mx-auto font-light">No deposit receipts or withdrawal coordination requests require attention.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {requests.map((req) => (
                  <div 
                    key={req.id} 
                    className={`bg-slate-900 border rounded-2xl p-4 md:p-5 flex flex-col md:flex-row justify-between gap-6 transition-all ${
                      req.status === 'PENDING' ? 'border-slate-800 hover:border-slate-750' : 'border-slate-900/60 opacity-60'
                    }`}
                  >
                    {/* Details Column */}
                    <div className="space-y-3.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 select-none">
                        <span className={`text-[9px] font-mono font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          req.type === 'DEPOSIT' 
                            ? 'bg-emerald-950 text-emerald-450 border border-emerald-900/40' 
                            : 'bg-rose-950 text-rose-450 border border-rose-900/45'
                        }`}>
                          {req.type} via {req.method}
                        </span>
                        
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-md ${
                          req.status === 'PENDING' 
                            ? 'bg-amber-950/70 text-amber-400 border border-amber-900/40 animate-pulse'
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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 font-mono text-[11px] text-slate-400">
                        <div className="flex justify-between border-b border-slate-850 py-1 gap-4">
                          <span className="text-slate-500 shrink-0">User Account:</span>
                          <strong className="text-white font-sans font-medium truncate select-all">{req.userEmail}</strong>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1 gap-4">
                          <span className="text-slate-500 shrink-0">Amount:</span>
                          <strong className="text-white font-sans text-xs font-black shrink-0">
                            ${req.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </strong>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1 gap-4">
                          <span className="text-slate-500 shrink-0">User ID:</span>
                          <span className="select-all text-[9.5px] truncate max-w-[130px]">{req.userId}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-850 py-1 gap-4">
                          <span className="text-slate-550 shrink-0">Ref Hash:</span>
                          <strong className="text-slate-200 select-all truncate">
                            {req.transactionId.slice(0, 8).toUpperCase()}-{req.method}
                          </strong>
                        </div>
                      </div>

                      {/* Crypto specific destination */}
                      {req.method === 'CRYPTO' && req.withdrawalAddress && (
                        <div className="bg-slate-950 border border-slate-850 rounded-xl p-3 text-[10.5px] font-mono break-all text-slate-350">
                          <span className="text-slate-500 block font-bold mb-1 uppercase text-[9px] font-sans">Destination Crypto Address:</span>
                          <span className="select-all text-rose-350 font-bold">{req.withdrawalAddress}</span>
                        </div>
                      )}

                      {/* Wire specific coordinates */}
                      {req.method === 'WIRE' && req.type === 'WITHDRAWAL' && req.wireBankName && (
                        <div className="bg-slate-950 border border-slate-850 rounded-xl p-3 text-[10.5px] font-mono text-slate-350 space-y-1">
                          <span className="text-slate-500 block font-bold mb-1.5 uppercase text-[9px] font-sans">Payout Coordinates:</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10px]">
                            <div><span className="text-slate-500 font-sans">Bank:</span> <strong className="text-slate-250 select-all">{req.wireBankName}</strong></div>
                            <div><span className="text-slate-500 font-sans">Beneficiary:</span> <strong className="text-slate-250 select-all">{req.wireBeneficiary}</strong></div>
                            <div><span className="text-slate-500 font-sans">Routing (ABA):</span> <strong className="text-slate-250 select-all">{req.wireRouting}</strong></div>
                            <div><span className="text-slate-500 font-sans">Account:</span> <strong className="text-slate-250 select-all">{req.wireAccount}</strong></div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Screenshot Preview / Action Controls Column */}
                    <div className="flex flex-col justify-between items-stretch md:items-end gap-4 min-w-[200px] border-t md:border-t-0 border-slate-800/80 pt-4 md:pt-0">
                      
                      {/* Wire transfer proof screenshot */}
                      {req.type === 'DEPOSIT' && req.screenshotBase64 && (
                        <div className="relative group shrink-0 border border-slate-800 rounded-xl overflow-hidden bg-slate-950 h-20 w-full sm:w-36 md:w-36 self-center md:self-auto flex items-center justify-center shadow-md">
                          <img 
                            src={req.screenshotBase64} 
                            alt="Receipt Transfer Proof" 
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform" 
                          />
                          <button 
                            type="button" 
                            onClick={() => setSelectedScreenshot(req.screenshotBase64 || null)}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1.5 text-[10px] font-bold text-white transition-opacity cursor-pointer uppercase font-mono"
                          >
                            <Eye className="h-3.5 w-3.5" /> Expand
                          </button>
                        </div>
                      )}

                      {/* Processing control buttons */}
                      {req.status === 'PENDING' ? (
                        <div className="flex gap-2 w-full md:w-auto mt-auto">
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
                        <div className="text-right text-[10px] font-mono text-slate-500 uppercase py-2 w-full">
                          Processed & Archived
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: USER DIRECTORY & BALANCES ==================== */}
        {activeSection === 'users' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">User Records Control</h2>
                <p className="text-xs text-slate-450 mt-1">Query registry users, view portfolios, and modify ledger cash balances and asset shares.</p>
              </div>
              <button 
                onClick={fetchUsers} 
                disabled={loadingUsers}
                className="cursor-pointer font-mono text-xs text-[#A81C24] hover:text-[#c4252f] hover:border-[#c4252f]/40 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 self-start transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
                Reload Directory
              </button>
            </div>

            {/* Search Controls */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search database by email, display name, bank name or user ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-11 pr-4 py-3.5 text-xs placeholder-slate-500 text-white focus:outline-none focus:border-[#A81C24] transition-all"
              />
            </div>

            {loadingUsers ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3">
                <RefreshCw className="h-8 w-8 animate-spin text-[#A81C24]" />
                <span className="font-mono text-xs uppercase tracking-widest">Compiling Database Index...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {usersList
                  .filter((u) => {
                    const q = searchQuery.toLowerCase();
                    return (
                      u.account.email?.toLowerCase().includes(q) ||
                      u.account.display_name?.toLowerCase().includes(q) ||
                      u.uid.toLowerCase().includes(q) ||
                      u.account.connected_bank?.name?.toLowerCase().includes(q)
                    );
                  })
                  .map((user) => {
                    const isEditing = editingUserUid === user.uid;
                    const isSaving = savingUserUid === user.uid;

                    return (
                      <div 
                        key={user.uid}
                        className={`bg-slate-900 border rounded-3xl p-5 space-y-4 transition-all ${
                          isEditing ? 'border-[#A81C24] shadow-[0_0_15px_rgba(168,28,36,0.15)] bg-slate-900/90' : 'border-slate-800 hover:border-slate-750'
                        }`}
                      >
                        {/* Header Details */}
                        <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b border-slate-800/80 pb-3">
                          <div className="space-y-1 min-w-0">
                            <h3 className="font-black text-sm text-white flex items-center gap-1.5">
                              {user.account.display_name || 'Anonymous client'}
                              {user.account.compliance_status === 'APPROVED' && (
                                <ShieldCheck className="h-4 w-4 text-emerald-450" />
                              )}
                            </h3>
                            <p className="text-xs text-slate-400 truncate select-all font-mono font-medium">{user.account.email || 'no-email@yieldmax.com'}</p>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-[9px] text-slate-500 bg-slate-950 border border-slate-850 px-2.5 py-1.5 rounded-lg">
                            <span>UID: <span className="text-slate-350">{user.uid.slice(0, 10)}...</span></span>
                            <button 
                              onClick={() => copyToClipboard(user.uid, user.uid)}
                              className="text-slate-450 hover:text-white cursor-pointer ml-1"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            {copiedId === user.uid && (
                              <span className="text-emerald-400 font-bold ml-1 animate-pulse">Copied!</span>
                            )}
                          </div>
                        </div>

                        {/* Editable Form Inputs vs Static Readings */}
                        {isEditing ? (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-950/50 p-4 rounded-2xl border border-slate-800/60">
                            {/* Cash Settled Input */}
                            <div className="space-y-1.5">
                              <label className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                Cash Settled ($)
                              </label>
                              <input
                                type="number"
                                step="any"
                                value={editCash}
                                onChange={(e) => setEditCash(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
                              />
                            </div>

                            {/* Buying Power Input */}
                            <div className="space-y-1.5">
                              <label className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                Buying Power ($)
                              </label>
                              <input
                                type="number"
                                step="any"
                                value={editBuyingPower}
                                onChange={(e) => setEditBuyingPower(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
                              />
                            </div>

                            {/* TSLA Shares Input */}
                            <div className="space-y-1.5">
                              <label className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                TSLA Stock Shares
                              </label>
                              <input
                                type="number"
                                step="any"
                                value={editShares}
                                onChange={(e) => setEditShares(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
                              />
                            </div>

                            {/* TSLA Avg Price Input */}
                            <div className="space-y-1.5">
                              <label className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                Avg Cost ($)
                              </label>
                              <input
                                type="number"
                                step="any"
                                value={editAvgPrice}
                                onChange={(e) => setEditAvgPrice(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {/* Cash Settled Reading */}
                            <div className="bg-slate-950 border border-slate-850 p-3 rounded-2xl">
                              <span className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                Cash Settled
                              </span>
                              <strong className="text-sm font-sans font-black text-white mt-1 block">
                                ${(user.account.balances?.cash_settled || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </strong>
                            </div>

                            {/* Buying Power Reading */}
                            <div className="bg-slate-950 border border-slate-850 p-3 rounded-2xl">
                              <span className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                Buying Power
                              </span>
                              <strong className="text-sm font-sans font-black text-white mt-1 block">
                                ${(user.account.balances?.buying_power || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </strong>
                            </div>

                            {/* TSLA Shares Reading */}
                            <div className="bg-slate-950 border border-slate-850 p-3 rounded-2xl">
                              <span className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                TSLA Shares
                              </span>
                              <strong className="text-sm font-sans font-black text-white mt-1 block">
                                {(user.portfolio?.tsla_shares || 0).toFixed(4)} <span className="text-[10px] font-mono font-bold text-slate-400">SHRS</span>
                              </strong>
                            </div>

                            {/* TSLA Avg Price Reading */}
                            <div className="bg-slate-950 border border-slate-850 p-3 rounded-2xl">
                              <span className="block text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                                TSLA Avg Cost
                              </span>
                              <strong className="text-sm font-sans font-black text-white mt-1 block">
                                ${(user.portfolio?.avg_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </strong>
                            </div>
                          </div>
                        )}

                        {/* User Bank Attachment Details */}
                        {user.account.connected_bank?.name && (
                          <div className="bg-slate-950/40 border border-slate-850/60 rounded-2xl px-4 py-2.5 flex items-center justify-between text-[10.5px] font-mono text-slate-400 select-none">
                            <span className="text-slate-500 uppercase text-[9px] font-sans font-bold">Attached Payment Gateway:</span>
                            <span className="text-slate-300">
                              {user.account.connected_bank.name} ({user.account.connected_bank.type}) • {user.account.connected_bank.mask}
                            </span>
                          </div>
                        )}

                        {/* Controls Bar */}
                        <div className="flex justify-end gap-2.5 border-t border-slate-800/60 pt-3">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => setEditingUserUid(null)}
                                disabled={isSaving}
                                className="cursor-pointer px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-1.5"
                              >
                                <X className="h-4 w-4" /> Cancel
                              </button>
                              <button
                                onClick={() => handleSaveUserEdit(user.uid)}
                                disabled={isSaving}
                                className="cursor-pointer px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-800 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-md"
                              >
                                {isSaving ? (
                                  <RefreshCw className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Save className="h-4 w-4" />
                                )}
                                Commit Edits
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleEditUserClick(user)}
                              className="cursor-pointer px-4.5 py-2 bg-[#A81C24]/10 border border-[#A81C24]/20 hover:bg-[#A81C24]/20 text-[#A81C24] hover:text-[#c4252f] rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-1.5"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Adjust Balance & Stocks
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: TELEGRAM INTEGRATION CONFIGURATION ==================== */}
        {activeSection === 'settings' && (
          <div className="max-w-md mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Telegram Setup</h2>
              <p className="text-xs text-slate-450 mt-1">Configure credentials to forward real-time deposit coordinates proof screenshots and withdrawal logs.</p>
            </div>

            <form onSubmit={handleSaveSettings} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
              {settingsSuccess && (
                <div className="bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 text-xs px-4 py-3.5 rounded-xl font-medium text-center">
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
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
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
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#A81C24]"
                  required
                />
              </div>

              <button 
                type="submit" 
                disabled={settingsLoading}
                className="w-full py-3.5 bg-[#A81C24] hover:bg-[#8f151c] disabled:bg-slate-800 disabled:text-slate-500 transition-colors rounded-xl font-black text-xs uppercase tracking-widest text-white shadow-md cursor-pointer flex items-center justify-center gap-1.5"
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
