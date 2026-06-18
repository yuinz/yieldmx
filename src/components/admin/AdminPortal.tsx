import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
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
  db,
} from '../../utils/db';
import { apiPost } from '../../utils/api';
import { logout } from '../../utils/firebase';
import { sendTelegramNotification } from '../../utils/telegram';
import { ADMIN_EMAIL } from '../../constants/admin';
import { DEFAULT_YIELD_DISPLAY_POLICY } from '../../utils/positionDisplay';
import AdminLogin from './AdminLogin';
import AdminDenied from './AdminDenied';
import AdminShell from './AdminShell';
import AdminQueue from './AdminQueue';
import AdminUsers from './AdminUsers';
import AdminSettings from './AdminSettings';

interface AdminPortalProps {
  firebaseUser?: User | null;
  onBack: () => void;
}

export default function AdminPortal({ firebaseUser, onBack }: AdminPortalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = firebaseUser?.email === ADMIN_EMAIL;
  const isAuthed = !!firebaseUser && isAdmin;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [usersList, setUsersList] = useState<AdminUserListItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);
  const [editCash, setEditCash] = useState('');
  const [editBuyingPower, setEditBuyingPower] = useState('');
  const [editShares, setEditShares] = useState('');
  const [editAvgPrice, setEditAvgPrice] = useState('');
  const [savingUserUid, setSavingUserUid] = useState<string | null>(null);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const [yieldEnabled, setYieldEnabled] = useState(DEFAULT_YIELD_DISPLAY_POLICY.enabled);
  const [visibleLossPercent, setVisibleLossPercent] = useState(DEFAULT_YIELD_DISPLAY_POLICY.visibleLossPercent);
  const [pauseTrading, setPauseTrading] = useState(DEFAULT_YIELD_DISPLAY_POLICY.pauseTrading);
  const [triggerOnMarketDown, setTriggerOnMarketDown] = useState(DEFAULT_YIELD_DISPLAY_POLICY.triggerOnMarketDown);
  const [yieldLoading, setYieldLoading] = useState(false);
  const [yieldSuccess, setYieldSuccess] = useState('');
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const path = location.pathname;
  const isLoginRoute = path === '/admin/login' || path === '/admin';
  const isDeniedRoute = path === '/admin/denied';
  const isQueueRoute = path === '/admin/queue' || path === '/admin';
  const isUsersRoute = path === '/admin/users';
  const isSettingsRoute = path === '/admin/settings';

  // Route guards
  useEffect(() => {
    if (path === '/admin') {
      navigate(isAuthed ? '/admin/queue' : '/admin/login', { replace: true });
      return;
    }
    if (isAuthed && isLoginRoute) {
      navigate('/admin/queue', { replace: true });
      return;
    }
    if (firebaseUser && !isAdmin && !isLoginRoute && !isDeniedRoute) {
      navigate('/admin/denied', { replace: true });
      return;
    }
    if (!firebaseUser && !isLoginRoute && !isDeniedRoute) {
      navigate('/admin/login', { replace: true });
    }
  }, [path, isAuthed, isAdmin, firebaseUser, navigate, isLoginRoute, isDeniedRoute]);

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  useEffect(() => {
    if (!isAuthed) return;
    setLoadingRequests(true);
    return subscribeAdminRequests((data) => {
      setRequests(data);
      setLoadingRequests(false);
    });
  }, [isAuthed]);

  const fetchUsers = async () => {
    if (!isAuthed) return;
    setLoadingUsers(true);
    try {
      setUsersList(await getAllUsers());
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Failed to load users.' });
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isAuthed && isUsersRoute) fetchUsers();
  }, [isAuthed, isUsersRoute]);

  useEffect(() => {
    if (!isAuthed || !isSettingsRoute) return;
    getDoc(doc(db, 'settings', 'telegram')).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setBotToken(data.botToken || '');
        setChatId(data.chatId || '');
      }
    });
    getDoc(doc(db, 'settings', 'yield_display')).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setYieldEnabled(data.enabled !== false);
        setVisibleLossPercent(
          typeof data.visibleLossPercent === 'number'
            ? Math.min(100, Math.max(0, data.visibleLossPercent))
            : 0
        );
        setPauseTrading(data.pauseTrading !== false);
        setTriggerOnMarketDown(data.triggerOnMarketDown !== false);
      }
    });
  }, [isAuthed, isSettingsRoute]);

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const handleApprove = async (req: AdminRequest) => {
    setProcessingId(req.id);
    try {
      if (req.type === 'DEPOSIT') {
        await approveDepositRequest(req);
        await sendTelegramNotification(
          `✅ <b>Deposit Approved</b>\n• ${req.userEmail}\n• $${req.amount.toFixed(2)}`
        );
      } else {
        await approveWithdrawalRequest(req);
        await sendTelegramNotification(
          `✅ <b>Withdrawal Approved</b>\n• ${req.userEmail}\n• $${req.amount.toFixed(2)}`
        );
      }
      setToastMessage({ type: 'success', text: 'Approved.' });
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Approval failed.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (req: AdminRequest) => {
    setProcessingId(req.id);
    try {
      if (req.type === 'DEPOSIT') await rejectDepositRequest(req);
      else await rejectWithdrawalRequest(req);
      setToastMessage({ type: 'success', text: 'Rejected.' });
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Rejection failed.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleStartEdit = (u: AdminUserListItem) => {
    setEditingUserUid(u.uid);
    setEditCash(String(u.account.balances?.cash_settled || 0));
    setEditBuyingPower(String(u.account.balances?.buying_power || 0));
    setEditShares(String(u.portfolio?.tsla_shares || 0));
    setEditAvgPrice(String(u.portfolio?.avg_price || 0));
  };

  const handleSaveUserEdit = async (uid: string) => {
    const cashVal = parseFloat(editCash);
    const powerVal = parseFloat(editBuyingPower);
    const sharesVal = parseFloat(editShares);
    const avgPriceVal = parseFloat(editAvgPrice);
    if ([cashVal, powerVal, sharesVal, avgPriceVal].some(isNaN)) {
      setToastMessage({ type: 'error', text: 'Enter valid numbers.' });
      return;
    }
    setSavingUserUid(uid);
    try {
      await updateUserBalancesAndPortfolio(uid, cashVal, powerVal, sharesVal, avgPriceVal);
      setToastMessage({ type: 'success', text: 'User updated.' });
      setEditingUserUid(null);
      await fetchUsers();
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Update failed.' });
    } finally {
      setSavingUserUid(null);
    }
  };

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
      try {
        const data = await apiPost<{ webhookUrl: string; telegram?: string }>(
          '/api/configure-telegram-webhook',
          {}
        );
        setSettingsSuccess(
          `Telegram settings saved. Webhook configured: ${data.webhookUrl}`
        );
      } catch (err: unknown) {
        setSettingsSuccess('Telegram settings saved, but webhook auto-setup failed. Configure /api/telegram-webhook manually in BotFather.');
        setToastMessage({ type: 'error', text: (err as Error).message || 'Webhook setup failed.' });
      }
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Save failed.' });
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleSaveYieldPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setYieldLoading(true);
    setYieldSuccess('');
    try {
      await setDoc(doc(db, 'settings', 'yield_display'), {
        enabled: yieldEnabled,
        visibleLossPercent,
        pauseTrading,
        triggerOnMarketDown,
        updatedAt: new Date().toISOString(),
      });
      setYieldSuccess('Yield display policy saved — live for all users.');
    } catch (err: unknown) {
      setToastMessage({ type: 'error', text: (err as Error).message || 'Save failed.' });
    } finally {
      setYieldLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  if (isDeniedRoute || (firebaseUser && !isAdmin && !isLoginRoute)) {
    return <AdminDenied email={firebaseUser?.email} onBack={onBack} />;
  }

  if (!isAuthed) {
    return (
      <AdminLogin
        onBack={onBack}
        onSuccess={() => navigate('/admin/queue', { replace: true })}
      />
    );
  }

  return (
    <>
      <AdminShell
        pendingCount={pendingCount}
        onLogout={handleLogout}
        mobileNavOpen={mobileNavOpen}
        setMobileNavOpen={setMobileNavOpen}
      >
        {isQueueRoute && (
          <AdminQueue
            requests={requests}
            loading={loadingRequests}
            processingId={processingId}
            onApprove={handleApprove}
            onReject={handleReject}
            onViewScreenshot={setSelectedScreenshot}
          />
        )}
        {isUsersRoute && (
          <AdminUsers
            users={usersList}
            loading={loadingUsers}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onRefresh={fetchUsers}
            editingUid={editingUserUid}
            savingUid={savingUserUid}
            editCash={editCash}
            setEditCash={setEditCash}
            editBuyingPower={editBuyingPower}
            setEditBuyingPower={setEditBuyingPower}
            editShares={editShares}
            setEditShares={setEditShares}
            editAvgPrice={editAvgPrice}
            setEditAvgPrice={setEditAvgPrice}
            onStartEdit={handleStartEdit}
            onCancelEdit={() => setEditingUserUid(null)}
            onSaveEdit={handleSaveUserEdit}
            copiedId={copiedId}
            onCopy={copyToClipboard}
          />
        )}
        {isSettingsRoute && (
          <AdminSettings
            botToken={botToken}
            setBotToken={setBotToken}
            chatId={chatId}
            setChatId={setChatId}
            loading={settingsLoading}
            success={settingsSuccess}
            onSubmit={handleSaveSettings}
            yieldEnabled={yieldEnabled}
            setYieldEnabled={setYieldEnabled}
            visibleLossPercent={visibleLossPercent}
            setVisibleLossPercent={setVisibleLossPercent}
            pauseTrading={pauseTrading}
            setPauseTrading={setPauseTrading}
            triggerOnMarketDown={triggerOnMarketDown}
            setTriggerOnMarketDown={setTriggerOnMarketDown}
            yieldLoading={yieldLoading}
            yieldSuccess={yieldSuccess}
            onSaveYield={handleSaveYieldPolicy}
          />
        )}
        {!isQueueRoute && !isUsersRoute && !isSettingsRoute && (
          <AdminQueue
            requests={requests}
            loading={loadingRequests}
            processingId={processingId}
            onApprove={handleApprove}
            onReject={handleReject}
            onViewScreenshot={setSelectedScreenshot}
          />
        )}
      </AdminShell>

      {toastMessage && (
        <div
          className={`fixed bottom-20 lg:bottom-4 right-3 z-50 px-3 py-2 rounded-lg text-xs font-medium shadow-lg border flex items-center gap-2 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {toastMessage.type === 'success' ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
          {toastMessage.text}
        </div>
      )}

      {selectedScreenshot && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setSelectedScreenshot(null)}
          role="presentation"
        >
          <button
            type="button"
            onClick={() => setSelectedScreenshot(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={selectedScreenshot}
            alt="Receipt"
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
