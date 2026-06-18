import React, { useMemo, useState } from 'react';
import {
  Building2,
  DollarSign,
  MessageSquare,
  Sliders,
  Settings,
  Activity,
  RefreshCw,
  UserCheck,
  Check,
  Building2 as Landmark,
  X,
  CreditCard,
  AlertCircle,
  HelpCircle,
  Clock,
  Trash2,
  ShieldAlert,
  CheckCircle,
  Sparkles,
  TrendingUp,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Send,
  Eye,
  EyeOff,
  Upload,
} from 'lucide-react';
import TradingViewWidget from './TradingViewWidget';
import { LazyListScroll, ListViewMoreFooter, useLazyList, useLazyListRecent } from './LazyList';
import { compressImage } from '../utils/telegram';
import { linkGoogleToCurrentUser, getFirebaseAuthErrorMessage } from '../utils/firebase';
import { getPositionDisplayView } from '../utils/positionDisplay';
import {
  getAutoTradeRealized,
  getAutoTradeTodayEntry,
  isActiveAutoTradeCycle,
  getAutoTradeDayNumber,
  todayIsoDate,
} from '../utils/autotrade';

import type { PlatformWire, UserWireBank, YieldDisplayPolicy, AutoTradePlan, Transaction } from '../types';

const AUTOTRADE_LIVE_STATUSES = [
  'Scanning NASDAQ order flow…',
  'AI engine optimizing entry windows…',
  'Monitoring TSLA liquidity…',
  'Routing micro-orders across sessions…',
  'Calibrating today\'s yield target…',
];

function AutoTradeLiveStatus() {
  const [statusIndex, setStatusIndex] = useState(0);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % AUTOTRADE_LIVE_STATUSES.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  return (
    <p className="text-xs text-slate-500 font-medium flex items-center gap-2 min-w-0">
      <Activity className="h-3.5 w-3.5 text-slate-400 shrink-0 animate-pulse" />
      <span className="truncate transition-opacity duration-500">{AUTOTRADE_LIVE_STATUSES[statusIndex]}</span>
      <span className="flex items-center gap-0.5 shrink-0" aria-hidden>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="h-1 w-1 rounded-full bg-slate-400/80 animate-bounce"
            style={{ animationDelay: `${dot * 140}ms` }}
          />
        ))}
      </span>
    </p>
  );
}

export interface DashboardContentProps {
  sidebarActiveTab: 'portfolio' | 'funding' | 'wallet' | 'chat' | 'settings';
  setSidebarActiveTab: (tab: 'portfolio' | 'funding' | 'wallet' | 'chat' | 'settings') => void;
  tslaPrice: number;
  tslaChangePercent: number;
  portfolio: { tsla_shares: number; avg_price: number };
  currentTotalMarketValue: number;
  currentTotalReturn: number;
  currentTotalReturnValuePercent: number;
  currentPortfolioTotalValue: number;
  dbState: any;
  setSuccessMessage: (msg: string | null) => void;
  setErrorMessage: (msg: string | null) => void;
  activeExecuteTab: 'BUY' | 'SELL';
  setActiveExecuteTab: (val: 'BUY' | 'SELL') => void;
  orderType: string;
  setOrderType: (val: string) => void;
  investMode: 'AMOUNT' | 'SHARES';
  setInvestMode: (val: 'AMOUNT' | 'SHARES') => void;
  inputValue: string;
  setInputValue: (val: string) => void;
  estimatedSharesText: string;
  estimatedCostText: string;
  setReviewOrderModal: (val: boolean) => void;
  act: any;
  sidebarFlowType: 'DEPOSIT' | 'WITHDRAWAL';
  setSidebarFlowType: (val: 'DEPOSIT' | 'WITHDRAWAL') => void;
  depositMethod: 'NOWPAYMENTS' | 'WIRE';
  setDepositMethod: (val: 'NOWPAYMENTS' | 'WIRE') => void;
  withdrawalMethod: 'CRYPTO' | 'WIRE';
  setWithdrawalMethod: (val: 'CRYPTO' | 'WIRE') => void;
  sidebarFundingAmt: string;
  setSidebarFundingAmt: (val: string) => void;
  isProcessing: boolean;
  selectedCoin: string;
  setSelectedCoin: (coin: string) => void;
  platformWire: PlatformWire;
  userWireBank?: UserWireBank;
  userWireForm: UserWireBank;
  setUserWireForm: (val: UserWireBank) => void;
  isEditingUserWire: boolean;
  setIsEditingUserWire: (val: boolean) => void;
  handleSaveUserWireBank: () => void;
  handleCryptoWithdrawal: (val?: string) => void;
  handleWireWithdrawal: (val?: string) => void;
  COIN_RATES: { [key: string]: number };
  chatMessages: any[];
  isTypingSupport: boolean;
  chatInput: string;
  setChatInput: (val: string) => void;
  handleSendChatMessage: (e: React.FormEvent) => void;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  handleSaveProfile?: (fields: { display_name?: string; phone?: string; address?: string; tax_id?: string }) => void;
  handleWireDepositNotice: (amt?: string, screenshotBase64?: string) => void;
  handleGenerateNowPaymentsInvoice: (amt?: string) => void | Promise<void>;
  savedWallets?: { id: string; nickname: string; coin: string; address: string; timestamp: string }[];
  onAddWallet?: (nickname: string, coin: string, address: string) => void;
  onDeleteWallet?: (id: string) => void;
  autoTradePlans?: AutoTradePlan[];
  onSaveAutoTrade?: (enabled: boolean, amount: number, planId?: string) => Promise<void> | void;
  autoTradeSaving?: boolean;
  tradeExecuting?: boolean;
  fundingConfirm?: {
    type: 'DEPOSIT' | 'WITHDRAWAL';
    method: string;
    amount: number;
    refCode: string;
  } | null;
  onDismissFundingConfirm?: () => void;
  firebaseUser?: { email?: string | null; providerData?: { providerId: string }[] } | null;
  yieldDisplayPolicy: YieldDisplayPolicy;
}

export default function DashboardContent(props: DashboardContentProps) {
  const {
    sidebarActiveTab,
    setSidebarActiveTab,
    tslaPrice,
    tslaChangePercent,
    portfolio,
    currentTotalMarketValue,
    currentTotalReturn,
    currentTotalReturnValuePercent,
    currentPortfolioTotalValue,
    dbState,
    setSuccessMessage,
    setErrorMessage,
    activeExecuteTab,
    setActiveExecuteTab,
    orderType,
    setOrderType,
    investMode,
    setInvestMode,
    inputValue,
    setInputValue,
    estimatedSharesText,
    estimatedCostText,
    setReviewOrderModal,
    act,
    sidebarFlowType,
    setSidebarFlowType,
    depositMethod,
    setDepositMethod,
    withdrawalMethod,
    setWithdrawalMethod,
    sidebarFundingAmt,
    setSidebarFundingAmt,
    isProcessing,
    selectedCoin,
    setSelectedCoin,
    platformWire,
    userWireBank,
    userWireForm,
    setUserWireForm,
    isEditingUserWire,
    setIsEditingUserWire,
    handleSaveUserWireBank,
    handleCryptoWithdrawal,
    handleWireWithdrawal,
    COIN_RATES,
    chatMessages,
    isTypingSupport,
    chatInput,
    setChatInput,
    handleSendChatMessage,
    chatEndRef,
    handleSaveProfile,
    handleWireDepositNotice,
    handleGenerateNowPaymentsInvoice,
    savedWallets,
    onAddWallet,
    onDeleteWallet,
    autoTradePlans = [],
    onSaveAutoTrade,
    autoTradeSaving = false,
    tradeExecuting = false,
    fundingConfirm,
    onDismissFundingConfirm,
    firebaseUser,
    yieldDisplayPolicy,
  } = props;

  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const hasPasswordProvider = firebaseUser?.providerData?.some((p) => p.providerId === 'password');
  const hasGoogleProvider = firebaseUser?.providerData?.some((p) => p.providerId === 'google.com');

  React.useEffect(() => {
    if (chatEndRef?.current && sidebarActiveTab === 'chat') {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isTypingSupport, sidebarActiveTab]);

  const [balancesVisible, setBalancesVisible] = useState(true);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [screenshotBase64, setScreenshotBase64] = useState<string>('');

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', address: '', taxId: '' });
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [tradeDeskMode, setTradeDeskMode] = useState<'BUY' | 'AUTOTRADE'>('AUTOTRADE');
  const [autoTradeAmount, setAutoTradeAmount] = useState<string>('500');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
    try {
      const compressed = await compressImage(file, 800, 800, 0.65);
      setScreenshotBase64(compressed);
    } catch (err) {
      console.error('Image compression failed, using fallback:', err);
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshotBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleClearScreenshot = () => {
    setScreenshotFile(null);
    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setScreenshotPreview('');
    setScreenshotBase64('');
  };

  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const masked = '••••••';

  const positionView = useMemo(
    () =>
      getPositionDisplayView({
        shares: portfolio.tsla_shares,
        avgPrice: portfolio.avg_price,
        tslaPrice,
        tslaChangePercent,
        cashSettled: act?.balances?.cash_settled ?? 0,
        policy: yieldDisplayPolicy,
      }),
    [
      portfolio.tsla_shares,
      portfolio.avg_price,
      tslaPrice,
      tslaChangePercent,
      act?.balances?.cash_settled,
      yieldDisplayPolicy,
    ]
  );

  const displayPortfolioTotal = positionView.portfolioTotal;
  const isAdjustedView = positionView.mode !== 'live';
  const surfacedIsPositive = positionView.surfacedYield >= 0;
  const showAllocatedYield = positionView.allocatedYield > 0;
  const showPrimaryAsAllocation =
    isAdjustedView && showAllocatedYield && Math.abs(positionView.surfacedYield) < 0.01;
  const primaryYieldLabel = showPrimaryAsAllocation ? positionView.allocatedLabel : positionView.yieldLabel;
  const primaryYieldAmount = showPrimaryAsAllocation
    ? positionView.allocatedYield
    : Math.abs(positionView.surfacedYield);
  const primaryYieldPercent = showPrimaryAsAllocation
    ? positionView.allocatedYieldPercent
    : positionView.surfacedYieldPercent;
  const primaryIsLoss = !showPrimaryAsAllocation && positionView.surfacedYield < 0;
  const buyingPower = act?.balances?.buying_power ?? 0;
  const todayIso = todayIsoDate();
  const anyAutoTradeActive = autoTradePlans.some((p) => isActiveAutoTradeCycle(p));

  // Per-plan view objects for the portfolio progress section.
  const activePlanViews = useMemo(() => {
    return autoTradePlans
      .filter((p) => isActiveAutoTradeCycle(p))
      .map((p) => {
        const todayEntry = getAutoTradeTodayEntry(p, todayIso);
        const dayNumber = getAutoTradeDayNumber(p, todayIso);
        const elapsed = (p.days ?? []).filter((d) => d.date <= todayIso);
        const realized = getAutoTradeRealized(p, todayIso);
        const targetProfit = p.targetProfit ?? 0;
        const progressPct = targetProfit > 0 ? Math.min(100, Math.max(0, (realized / targetProfit) * 100)) : 0;
        const cycleComplete = (p.days ?? []).length > 0 && elapsed.length >= (p.days ?? []).length;
        return { plan: p, todayEntry, dayNumber, realized, progressPct, cycleComplete };
      });
  }, [autoTradePlans, todayIso]);

  const autoTradeSummary = useMemo(() => {
    if (activePlanViews.length === 0) return null;

    const running = activePlanViews.filter((v) => !v.cycleComplete);
    const totalPrincipal = activePlanViews.reduce((s, v) => s + v.plan.amount, 0);
    const totalRealized = activePlanViews.reduce((s, v) => s + v.realized, 0);
    const todayGain = activePlanViews.reduce(
      (s, v) => s + (v.todayEntry?.projectedProfit ?? 0),
      0
    );
    const avgProgress =
      activePlanViews.reduce((s, v) => s + v.progressPct, 0) / activePlanViews.length;

    return {
      count: activePlanViews.length,
      runningCount: running.length,
      totalPrincipal,
      totalRealized,
      todayGain,
      avgProgress,
    };
  }, [activePlanViews]);

  const transactions: Transaction[] = dbState.transactions ?? [];
  const sortedTransactions = useMemo(
    () =>
      [...transactions].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    [transactions]
  );
  const transactionList = useLazyList(sortedTransactions, 8);
  const autoTradeCycleList = useLazyList(activePlanViews, 4);
  const savedWalletList = useLazyList(savedWallets ?? [], 4);
  const chatMessageList = useLazyListRecent(chatMessages, 12);

  const manualPosition = useMemo(() => {
    if (portfolio.tsla_shares <= 0) return null;

    const manualBuys = transactions.filter(
      (tx) => tx.status === 'SETTLED' && tx.bankToken === 'tsla-buy'
    );
    const manualSells = transactions.filter(
      (tx) => tx.status === 'SETTLED' && tx.bankToken === 'tsla-sell'
    );
    const manualBuyTotal = manualBuys.reduce((s, tx) => s + tx.amount, 0);
    const manualSellTotal = manualSells.reduce((s, tx) => s + tx.amount, 0);
    const netManualInvested = Math.max(0, manualBuyTotal - manualSellTotal);
    const hasManualBuys = manualBuys.length > 0;
    const onlyManual = !anyAutoTradeActive;

    if (!hasManualBuys && !onlyManual) return null;

    const costBasis =
      onlyManual || netManualInvested <= 0
        ? portfolio.tsla_shares * portfolio.avg_price
        : netManualInvested;

    const shares =
      portfolio.avg_price > 0
        ? Math.min(portfolio.tsla_shares, costBasis / portfolio.avg_price)
        : portfolio.tsla_shares;

    const marketValue = shares * tslaPrice;
    const pnl = marketValue - costBasis;
    const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
    const lastBuy =
      manualBuys.length > 0
        ? [...manualBuys].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]
        : null;

    return { costBasis, shares, marketValue, pnl, pnlPct, lastBuy };
  }, [transactions, portfolio, tslaPrice, anyAutoTradeActive]);

  const parsedAutoAmount = parseFloat(autoTradeAmount);
  const autoAmountExceedsBalance = Number.isFinite(parsedAutoAmount) && parsedAutoAmount > buyingPower;
  const orderDeskSelectClass =
    'w-full appearance-none bg-white border border-slate-200 rounded-xl pl-3.5 pr-9 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-100 cursor-pointer';

  React.useEffect(() => {
    if (buyingPower >= 100) {
      setAutoTradeAmount((prev) => {
        const p = parseFloat(prev);
        if (!Number.isFinite(p) || p > buyingPower) {
          return String(Math.min(5000, Math.floor(buyingPower / 10) * 10));
        }
        return prev;
      });
    }
  }, [buyingPower]);

  return (
    <div className="w-full">
      {/* VIEW 1: PORTFOLIO MAIN WORKSPACE */}
      {sidebarActiveTab === 'portfolio' && (
        <div className="max-w-4xl mx-auto flex flex-col gap-6" id="portfolio-stacked-view-pro">

          {/* â”€â”€ Balance Cards â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <div className="flex flex-col gap-3">

            {/* Row: two cards side by side */}
            <div className="grid grid-cols-2 gap-3">

              {/* Card 1 â€” Total Portfolio Value */}
              <div className="relative bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-6 flex flex-col gap-1.5 overflow-hidden group hover:border-slate-200 transition-colors">
                {/* Eye toggle â€” only on the first card */}
                <button
                  type="button"
                  onClick={() => setBalancesVisible(v => !v)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-300 hover:text-slate-500 hover:bg-slate-50 transition-all cursor-pointer"
                  title={balancesVisible ? 'Hide balances' : 'Show balances'}
                >
                  {balancesVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>

                <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider font-mono">Portfolio Value</span>
                <span
                  className="text-xl sm:text-2xl font-bold font-sans text-slate-900 tracking-tight leading-none"
                  title={`$${fmt(displayPortfolioTotal)}`}
                >
                  {balancesVisible ? (
                    <><span className="text-slate-400 font-medium text-base mr-0.5">$</span>{fmt(displayPortfolioTotal)}</>
                  ) : (
                    <span className="text-slate-300 tracking-widest text-lg">{masked}</span>
                  )}
                </span>
                <span className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">
                  {isAdjustedView ? 'Cash + adjusted TSLA position value' : 'Cash + market value of TSLA position'}
                </span>
              </div>

              {/* Card 2 â€” Withdrawable Cash */}
              <div className="relative bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-6 flex flex-col gap-1.5 overflow-hidden hover:border-slate-200 transition-colors">
                <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider font-mono">Withdrawable</span>
                <span
                  className="text-xl sm:text-2xl font-bold font-sans text-slate-900 tracking-tight leading-none"
                  title={`$${fmt(act.balances.cash_settled)}`}
                >
                  {balancesVisible ? (
                    <><span className="text-slate-400 font-medium text-base mr-0.5">$</span>{fmt(act.balances.cash_settled)}</>
                  ) : (
                    <span className="text-slate-300 tracking-widest text-lg">{masked}</span>
                  )}
                </span>
                <span className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">
                  Fully settled cash · available to withdraw
                </span>
              </div>
            </div>

            {/* Pending deposit notice (only shown when > 0) */}
            {act.balances.pending_deposits > 0 && (
              <div className="flex items-center gap-2 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 text-[11px] text-amber-700 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0 animate-pulse" />
                <span>
                  <strong>${fmt(act.balances.pending_deposits)}</strong> pending — settling within 1–2 business days
                </span>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setSidebarActiveTab('funding'); setSidebarFlowType('DEPOSIT'); }}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-[11px] sm:text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm"
              >
                Deposit
              </button>
              <button
                type="button"
                onClick={() => { setSidebarActiveTab('funding'); setSidebarFlowType('WITHDRAWAL'); }}
                className="flex-1 py-2.5 px-4 bg-[#A81C24] hover:bg-red-800 active:bg-red-900 text-white font-bold text-[11px] sm:text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm"
              >
                Withdraw
              </button>
            </div>
          </div>

          {manualPosition && (
            <section className="font-sans" aria-label="Manual TSLA investment">
              <h3 className="font-semibold text-slate-900 text-base tracking-tight">Your TSLA Investment</h3>
              <p className="text-xs text-slate-500 mt-0.5">Manual position in your portfolio</p>

              <dl className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-5 text-sm">
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Invested</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">${fmt(manualPosition.costBasis)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Market value</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">${fmt(manualPosition.marketValue)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Shares</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">{manualPosition.shares.toFixed(4)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Unrealized P/L</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {manualPosition.pnl >= 0 ? '+' : '-'}${fmt(Math.abs(manualPosition.pnl))}
                    <span className="text-slate-500 font-normal text-xs ml-1">
                      ({manualPosition.pnl >= 0 ? '+' : ''}{manualPosition.pnlPct.toFixed(2)}%)
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Avg entry</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">${portfolio.avg_price.toFixed(2)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 font-medium">Live price</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">${tslaPrice.toFixed(2)}</dd>
                </div>
              </dl>

              {manualPosition.lastBuy && (
                <p className="text-xs text-slate-500 mt-4">
                  Last purchase{' '}
                  {new Date(manualPosition.lastBuy.timestamp).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  {' · '}${fmt(manualPosition.lastBuy.amount)}
                </p>
              )}
            </section>
          )}

          {/* Position overview — open by default, user can collapse */}
          <details open className="group bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] select-none overflow-hidden" id="positions-table-dashboard">
            <summary className="p-5 md:p-7 flex items-center justify-between cursor-pointer list-none appearance-none font-sans [&::-webkit-details-marker]:hidden hover:bg-slate-50 transition-colors">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg sm:text-xl tracking-tight">{positionView.sectionTitle}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{positionView.sectionSubtitle}</p>
              </div>
              <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center group-open:-scale-y-100 transition-transform duration-300">
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </div>
            </summary>

            <div className="p-5 md:p-7 pt-0 md:pt-0 border-t border-slate-50">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
                <div className="bg-slate-50/80 p-4 rounded-2xl flex flex-col gap-3">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold tracking-wide">Shares held</span>
                  <span className="text-2xl font-bold font-mono text-slate-900 tracking-tight">
                    {portfolio.tsla_shares.toFixed(4)}
                  </span>
                  <span className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-2 border-t border-slate-200/80">
                    <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${isAdjustedView ? 'bg-sky-400' : 'bg-emerald-500'}`} />
                    {positionView.positionNote}
                    </span>
                  </div>

                <div className="bg-slate-50/80 p-4 rounded-2xl flex flex-col gap-3">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold tracking-wide">
                    {positionView.valuationLabel}
                  </span>
                  <span className="text-2xl font-bold font-mono text-slate-900 tracking-tight">
                    ${fmt(positionView.marketValue)}
                  </span>
                  <span className="text-[11px] text-slate-500 pt-2 border-t border-slate-200/80 font-mono">
                    {isAdjustedView
                      ? `Entry avg $${portfolio.avg_price.toFixed(2)} · live $${tslaPrice.toFixed(2)}`
                      : `1 share = $${tslaPrice.toFixed(2)} USD`}
                  </span>
                  </div>

                <div
                  className={`p-4 rounded-2xl flex flex-col gap-3 border ${
                    primaryIsLoss
                      ? 'bg-rose-50/30 border-rose-200/40'
                      : isAdjustedView
                        ? 'bg-slate-50 border-slate-200/80'
                        : surfacedIsPositive
                          ? 'bg-emerald-50/40 border-emerald-200/50'
                          : 'bg-rose-50/30 border-rose-200/40'
                  }`}
                >
                  <span
                    className={`text-[10px] uppercase font-semibold tracking-wide ${
                      primaryIsLoss ? 'text-rose-700' : surfacedIsPositive && !isAdjustedView ? 'text-emerald-700' : 'text-slate-600'
                    }`}
                  >
                    {primaryYieldLabel}
                  </span>
                  <span
                    className={`text-2xl font-bold font-mono tracking-tight ${
                      primaryIsLoss ? 'text-rose-600' : surfacedIsPositive && !isAdjustedView ? 'text-emerald-600' : 'text-slate-800'
                    }`}
                  >
                    {primaryIsLoss ? '-' : surfacedIsPositive && !isAdjustedView ? '+' : ''}
                    ${fmt(primaryYieldAmount)}
                  </span>
                  {showAllocatedYield && !showPrimaryAsAllocation && (
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {positionView.allocatedLabel}:{' '}
                      <span className="font-mono font-semibold">${fmt(positionView.allocatedYield)}</span>
                      <span className="text-slate-400"> ({positionView.allocatedYieldPercent.toFixed(2)}%)</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-[11px]">
                    <span className="text-slate-500 font-medium">{positionView.yieldRateLabel}</span>
                    <span
                      className={`font-mono font-semibold px-2 py-0.5 rounded-md text-[10px] ${
                        primaryIsLoss
                          ? 'bg-rose-100 text-rose-800'
                          : surfacedIsPositive && !isAdjustedView
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200/60 text-slate-700'
                      }`}
                    >
                      {primaryIsLoss ? '' : surfacedIsPositive && !isAdjustedView ? '+' : ''}
                      {primaryYieldPercent.toFixed(2)}%
                    </span>
                </div>
                </div>
              </div>
            </div>
          </details>

          {autoTradeSummary && (
            <section className="font-sans min-w-0 max-w-full" aria-label="AutoTrade active cycles">
              <h3 className="font-semibold text-slate-900 text-base tracking-tight">AutoTrade</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {autoTradeSummary.count} active cycle{autoTradeSummary.count !== 1 ? 's' : ''}
                {autoTradeSummary.runningCount > 0 && (
                  <span className="text-slate-600"> · AI running on {autoTradeSummary.runningCount}</span>
                )}
              </p>

              {autoTradeSummary.runningCount > 0 && (
                <div className="mt-2">
                  <AutoTradeLiveStatus />
                </div>
              )}

              <p className="mt-3 text-[11px] sm:text-xs text-slate-600 leading-snug">
                <span className="font-mono font-semibold text-slate-900">${fmt(autoTradeSummary.totalPrincipal)}</span>
                {' allocated · '}
                <span className="font-mono font-semibold text-slate-900">${fmt(autoTradeSummary.totalRealized)}</span>
                {' gained · '}
                <span className="font-mono font-semibold text-slate-900">+${fmt(autoTradeSummary.todayGain)}</span>
                {' today · '}
                <span className="font-mono font-semibold text-slate-900">{autoTradeSummary.avgProgress.toFixed(0)}%</span>
                {' avg'}
              </p>

              <LazyListScroll className="mt-3 border-t border-slate-100" maxHeightClass="max-h-[min(220px,34vh)] sm:max-h-[260px]">
                <ul className="divide-y divide-slate-100">
                  {autoTradeCycleList.visibleItems.map(({ plan, todayEntry, dayNumber, realized, progressPct, cycleComplete }, index) => (
                  <li key={plan.id} className="py-2 first:pt-2.5 last:pb-0">
                    <p className="text-[11px] sm:text-xs text-slate-600 leading-snug">
                      <span className="font-medium text-slate-900">
                        Cycle {index + 1}
                        {cycleComplete && <span className="font-normal text-slate-500"> (done)</span>}
                      </span>
                      <span className="text-slate-300"> · </span>
                      <span className="font-mono text-slate-800">${fmt(plan.amount)}</span>
                      <span className="text-slate-300"> · </span>
                      Day{' '}
                      <span className="font-mono text-slate-800">
                        {cycleComplete ? '30/30' : `${dayNumber}/30`}
                      </span>
                      <span className="text-slate-300"> · </span>
                      Today{' '}
                      <span className="font-mono text-slate-800">
                        {cycleComplete ? '—' : `+$${fmt(todayEntry?.projectedProfit ?? 0)}`}
                      </span>
                      <span className="text-slate-300"> · </span>
                      <span className="font-mono text-slate-800">${fmt(realized)}</span>
                      {' realized'}
                      <span className="text-slate-300"> · </span>
                      <span className="font-mono text-slate-800">{progressPct.toFixed(0)}%</span>
                      {' target'}
                      {!cycleComplete && (
                        <>
                          <span className="text-slate-300"> · </span>
                          <button
                            type="button"
                            disabled={autoTradeSaving}
                            onClick={() => onSaveAutoTrade?.(false, 0, plan.id)}
                            className="inline text-slate-500 hover:text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer align-baseline"
                          >
                            {autoTradeSaving ? 'ending…' : 'end'}
                          </button>
                        </>
                      )}
                    </p>
                  </li>
                ))}
                </ul>
              </LazyListScroll>
              <ListViewMoreFooter
                  shown={autoTradeCycleList.shown}
                  total={autoTradeCycleList.total}
                  hasMore={autoTradeCycleList.hasMore}
                  onLoadMore={autoTradeCycleList.loadMore}
                  remaining={autoTradeCycleList.remaining}
                  pageSize={autoTradeCycleList.pageSize}
                  noun="cycles"
                />
            </section>
          )}

          {/* 2. Live NASDAQ TSLA Stock Chart Card - SECOND */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-5 md:p-7 select-none overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 mb-5 gap-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Live NASDAQ Feed</span>
                <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-baseline gap-2">
                  <span>Tesla, Inc. Realtime Chart</span>
                  <span className="text-xs text-slate-400 font-semibold font-mono">TSLA: NASDAQ</span>
                </h1>
              </div>

              <div className="text-left sm:text-right flex items-center sm:block gap-4">
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-slate-900 flex items-baseline gap-1 sm:justify-end">
                  <span className="text-slate-450 text-xs font-semibold">$</span>
                  <span>{tslaPrice.toFixed(2)}</span>
                  <span className="text-[10px] font-bold text-slate-400">USD</span>
                </div>
                <div className={`text-[9.5px] font-extrabold px-2.5 py-1 rounded-lg inline-block border ${
                  positionView.softenChartBadge
                    ? 'text-slate-600 bg-slate-100 border-slate-200/60'
                    : tslaChangePercent >= 0
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200/40'
                  : 'text-rose-700 bg-rose-50 border-rose-200/40'
                  }`}>
                  {positionView.softenChartBadge
                    ? 'Market consolidating'
                    : `${tslaChangePercent >= 0 ? '▲' : '▼'} ${tslaChangePercent >= 0 ? '+' : ''}${tslaChangePercent.toFixed(2)}% today`}
                </div>
              </div>
            </div>

            {/* TradingView Advanced Embed Card - borderless frame */}
            <div className="h-[310px] sm:h-[420px] w-full rounded-2xl overflow-hidden relative bg-slate-50">
              <TradingViewWidget />
            </div>
          </div>          {/* 3. Buy & Sell Action Section (Order Desk) */}
          <div className="relative bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] border border-slate-100 overflow-hidden" id="order-desk-sidebar">
            <div className="p-2 bg-slate-50 border-b border-slate-100 font-sans">
              <div className="grid grid-cols-2 bg-slate-200/50 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTradeDeskMode('AUTOTRADE')}
                  className={`py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                    tradeDeskMode === 'AUTOTRADE' ? 'bg-white text-[#A81C24] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  AutoTrade
                </button>
                <button
                  type="button"
                  onClick={() => setTradeDeskMode('BUY')}
                  className={`py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                    tradeDeskMode === 'BUY' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Buy
                </button>
              </div>
            </div>

            {tradeDeskMode === 'AUTOTRADE' ? (
              <div className="p-5 md:p-7 space-y-5 font-sans">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">AutoTrade</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    30-day cycles. You can run multiple at once.
                  </p>
                  {anyAutoTradeActive && (
                    <p className="text-[11px] text-emerald-700 font-semibold mt-1.5">
                      {activePlanViews.length} active cycle{activePlanViews.length !== 1 ? 's' : ''} running.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">
                      Amount (USD)
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Avail: <strong className="text-slate-900">${fmt(buyingPower)}</strong>
                    </span>
                  </div>
                  <input
                    type="number"
                    min="100"
                    max={Math.max(100, buyingPower)}
                    step="10"
                    value={autoTradeAmount}
                    onChange={(e) => setAutoTradeAmount(e.target.value)}
                    className={`w-full p-3 text-base font-mono font-bold border bg-white rounded-xl focus:outline-none ${
                      autoAmountExceedsBalance
                        ? 'border-rose-300 focus:border-rose-500'
                        : 'border-slate-200 focus:border-[#A81C24]'
                    }`}
                    placeholder="500"
                  />
                  {autoAmountExceedsBalance && (
                    <p className="text-[11px] text-rose-600 mt-2 font-medium">
                      Amount exceeds available buying power (${fmt(buyingPower)}).
                    </p>
                  )}
                  {buyingPower < 100 && (
                    <p className="text-[11px] text-slate-500 mt-2">
                      Fund your account with at least $100 to start AutoTrade.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={autoTradeSaving || buyingPower < 100 || autoAmountExceedsBalance}
                  onClick={() => {
                    const parsed = parseFloat(autoTradeAmount);
                    if (!Number.isFinite(parsed) || parsed < 100) {
                      setErrorMessage('AutoTrade amount must be at least $100.');
                      return;
                    }
                    if (parsed > buyingPower) {
                      setErrorMessage(`Insufficient buying power. Available: $${fmt(buyingPower)}`);
                      return;
                    }
                    onSaveAutoTrade?.(true, parsed);
                  }}
                  className="w-full py-3.5 bg-slate-900 hover:bg-black text-white font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {autoTradeSaving ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Starting...</span>
                    </>
                  ) : (
                    <span>Start AutoTrade</span>
                  )}
                </button>
              </div>
            ) : (
            <div className="p-5 md:p-7 space-y-6 font-sans">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                    <label htmlFor="order-side" className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider mb-2">
                      Side
                  </label>
                    <div className="relative">
                  <select
                        id="order-side"
                        value={activeExecuteTab}
                        onChange={(e) => {
                          setActiveExecuteTab(e.target.value as 'BUY' | 'SELL');
                          setErrorMessage(null);
                          setSuccessMessage(null);
                        }}
                        className={orderDeskSelectClass}
                      >
                        <option value="BUY">Buy TSLA</option>
                        <option value="SELL">Sell TSLA</option>
                  </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    </div>
                </div>

                <div className="flex-1">
                    <label htmlFor="order-by" className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider mb-2">
                      Order by
                  </label>
                    <div className="relative">
                      <select
                        id="order-by"
                        value={investMode}
                        onChange={(e) => setInvestMode(e.target.value as 'AMOUNT' | 'SHARES')}
                        className={orderDeskSelectClass}
                      >
                        <option value="AMOUNT">Dollars (USD)</option>
                        <option value="SHARES">Shares</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  </div>
                </div>
              </div>

                {activeExecuteTab === 'SELL' && anyAutoTradeActive && (
                  <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3">
                    <span className="text-amber-500 mt-px shrink-0">⚠</span>
                    <p className="text-[11px] text-amber-800 leading-snug font-medium">
                      Your position is currently managed by AutoTrade. Selling shares will reduce the capital allocated to your active cycle.
                    </p>
                  </div>
                )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">
                      {investMode === 'AMOUNT' ? 'Amount' : 'Shares'}
                  </label>
                  <span className="text-[10px] font-mono text-slate-500 font-medium">
                    Avail: <strong className="text-slate-900">${act.balances.buying_power.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                  </span>
                </div>

                <div className="relative group">
                  {investMode === 'AMOUNT' && (
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold font-mono text-slate-400 select-none transition-colors group-focus-within:text-slate-900">$</span>
                  )}
                  <input
                    type="number"
                      step={investMode === 'AMOUNT' ? '10' : '0.01'}
                    min="1"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                      className={`w-full font-mono font-black border-2 border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:outline-none py-4 text-3xl transition-colors ${activeExecuteTab === 'BUY' ? 'focus:border-emerald-500' : 'focus:border-[#A81C24]'} ${investMode === 'AMOUNT' ? 'pl-11' : 'pl-5'}`}
                    placeholder="0.00"
                  />
                </div>

                <div className="text-[11px] text-slate-500 mt-3 font-medium select-none flex items-center justify-between px-1">
                  {investMode === 'AMOUNT' ? (
                      <>Est. shares: <strong className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{estimatedSharesText}</strong></>
                  ) : (
                      <>Est. value: <strong className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{estimatedCostText}</strong></>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                    disabled={tradeExecuting}
                  onClick={() => {
                    const parsed = parseFloat(inputValue);
                    if (isNaN(parsed) || parsed <= 0) {
                        setErrorMessage('Error: Please enter a valid positive amount.');
                      return;
                    }
                    setReviewOrderModal(true);
                  }}
                    className={`w-full py-4 text-white font-black text-sm uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed ${
                      activeExecuteTab === 'BUY'
                        ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-500/20 shadow-lg cursor-pointer'
                        : 'bg-[#A81C24] hover:bg-red-800 hover:shadow-red-900/20 shadow-lg cursor-pointer'
                    }`}
                  >
                    {tradeExecuting ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Placing order...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                </button>
              </div>
            </div>
            )}
          </div>

          {/* 4. Trade & Journal Section (Ledger List Table) */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] overflow-hidden" id="history-dashboard">
            <div className="px-5 py-5 border-b border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between select-none gap-3">
              <div>
                <h3 className="font-extrabold text-slate-950 text-sm tracking-tight">Trade History & Activity</h3>
                <p className="text-xs text-slate-450">Verified logs of account operations</p>
              </div>
            </div>

            <LazyListScroll className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs select-none">
                <thead>
                  <tr className="bg-slate-50/95 backdrop-blur-sm border-b border-slate-100 py-2.5 font-bold text-slate-500 uppercase text-[9px] tracking-wider select-none sticky top-0 z-10">
                    <th className="p-3">Date</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-slate-700 text-[10.5px]">
                  {transactionList.visibleItems.map((tx: any) => {
                    const txLabel = (() => {
                      if (tx.type === 'DEPOSIT') {
                        if (tx.bankToken === 'wire') return 'Wire Deposit';
                        if (tx.bankToken?.startsWith('crypto-')) return `Crypto Deposit (${tx.bankToken.replace('crypto-', '').toUpperCase()})`;
                        if (tx.bankToken === 'tsla-sell') return 'Market Sell – TSLA';
                        if (tx.bankToken?.startsWith('autotrade-yield')) return 'AutoTrade Yield Credit';
                        return 'Deposit';
                      } else {
                        if (tx.bankToken === 'wire') return 'Wire Withdrawal';
                        if (tx.bankToken?.startsWith('crypto-')) return `Crypto Withdrawal (${tx.bankToken.replace('crypto-', '').toUpperCase()})`;
                        if (tx.bankToken === 'tsla-buy') return 'Market Buy – TSLA';
                        if (tx.bankToken === 'autotrade-allocate') return 'AutoTrade Allocation – TSLA';
                        return 'Outbound Withdrawal';
                      }
                    })();
                    return (
                      <React.Fragment key={tx.id}>
                        <tr
                          className={`hover:bg-slate-50/50 cursor-pointer ${expandedTxId === tx.id ? 'bg-slate-50/80' : ''}`}
                          onClick={() => setExpandedTxId(expandedTxId === tx.id ? null : tx.id)}
                        >
                          <td className="p-3 text-slate-400">
                            {new Date(tx.timestamp).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}
                          </td>
                          <td className="p-3 text-slate-900 font-sans font-bold flex items-center gap-2">
                            <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform ${expandedTxId === tx.id ? 'rotate-180' : ''}`} />
                            {txLabel}
                          </td>
                          <td className={`p-3 font-bold ${tx.type === 'DEPOSIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {tx.type === 'DEPOSIT' ? '+' : '-'}${tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right">
                            <span className={`inline-flex items-center gap-1 text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded-full ${tx.status === 'SETTLED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/10'
                              : tx.status === 'FAILED' ? 'bg-rose-50 text-rose-700 border border-rose-500/10'
                                : 'bg-amber-50 text-amber-700 border border-amber-500/10 animate-pulse'
                              }`}>
                              <span>{tx.status === 'SETTLED' ? 'Settled' : tx.status === 'FAILED' ? 'Failed' : 'Pending'}</span>
                            </span>
                          </td>
                        </tr>
                        {expandedTxId === tx.id && (
                          <tr className="bg-slate-50/30 border-b border-slate-100">
                            <td colSpan={4} className="p-4">
                              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 shadow-sm">
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Transaction ID</span>
                                  <span className="block text-[11px] font-mono text-slate-700">{tx.id}</span>
                                </div>
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Network Time</span>
                                  <span className="block text-[11px] font-mono text-slate-700">{new Date(tx.timestamp).toLocaleString()}</span>
                                </div>
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Clearing Network</span>
                                  <span className="block text-[11px] font-mono text-slate-700 uppercase">{tx.bankToken || 'System Transfer'}</span>
                                </div>
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Network Fees</span>
                                  <span className="block text-[11px] font-mono text-slate-700">$0.00 USD</span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {sortedTransactions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400 text-xs font-medium">
                        No transactions yet. Make a deposit or trade to see activity here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </LazyListScroll>
            <ListViewMoreFooter
              shown={transactionList.shown}
              total={transactionList.total}
              hasMore={transactionList.hasMore}
              onLoadMore={transactionList.loadMore}
              remaining={transactionList.remaining}
              pageSize={transactionList.pageSize}
              noun="transactions"
            />
          </div>

        </div>
      )}

      {/* VIEW 5: CHANNELS - WALLET MANAGER VIEW */}
      {sidebarActiveTab === 'wallet' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-4 select-none font-sans">
              <h3 className="font-extrabold text-slate-900 text-lg">Wallets</h3>
              <p className="text-xs text-slate-500 mt-1">
                Save your crypto withdrawal addresses for fast, verified payouts.
              </p>
            </div>

            {/* Wallet input form */}
            <form onSubmit={(e) => {
              e.preventDefault();
              const nicknameField = e.currentTarget.elements.namedItem('walletNickname') as HTMLInputElement;
              const coinSelect = e.currentTarget.elements.namedItem('walletCoin') as HTMLSelectElement;
              const addressField = e.currentTarget.elements.namedItem('walletAddress') as HTMLInputElement;

              const nickname = nicknameField?.value?.trim() || 'My Secondary Hard Wallet';
              const coin = coinSelect?.value || 'BTC';
              const address = addressField?.value?.trim() || '';

              if (!address) {
                setErrorMessage("Wallet address is required.");
                return;
              }

              if (address.length < 24) {
                setErrorMessage(`Invalid address — too short for a valid ${coin} address.`);
                return;
              }

              if (onAddWallet) {
                onAddWallet(nickname, coin, address);
                setSuccessMessage(`${coin} wallet saved successfully.`);
                nicknameField.value = '';
                addressField.value = '';
              }
            }} className="space-y-4 font-sans">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                    Nickname
                  </label>
                  <input
                    type="text"
                    name="walletNickname"
                    required
                    maxLength={30}
                    placeholder="e.g. Ledger"
                    className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-55 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                    Network
                  </label>
                  <select
                    name="walletCoin"
                    className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-55 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all"
                  >
                    <option value="BTC">Bitcoin</option>
                    <option value="ETH">Ethereum</option>
                    <option value="USDT">Tether</option>
                    <option value="USDC">USDC</option>
                    <option value="SOL">Solana</option>
                    <option value="LTC">Litecoin</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                  Wallet Address
                </label>
                <input
                  type="text"
                  name="walletAddress"
                  required
                  placeholder="Enter address..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-55 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-[#A81C24] hover:bg-red-800 text-white font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <span>Save Wallet</span>
              </button>
            </form>
          </div>

          {/* Saved Wallets Database Table */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-4 font-sans">
            <div>
              <h4 className="font-extrabold text-slate-950 text-sm">Saved Wallets</h4>
              <p className="text-xs text-slate-450 mt-1">Your verified crypto withdrawal addresses</p>
            </div>

            <LazyListScroll>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pr-0.5">
                {savedWallets && savedWallets.length > 0 ? (
                  savedWalletList.visibleItems.map((wal: any) => (
                  <div key={wal.id} className="border border-slate-100 rounded-2xl p-4 bg-slate-50 hover:bg-white transition-all duration-150 flex flex-col justify-between relative overflow-hidden group">
                    <div className="absolute top-0 right-0 h-16 w-16 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full uppercase">
                          {wal.coin}
                        </span>
                        <span className="text-[9.5px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase font-mono">
                          Verified Hook
                        </span>
                      </div>

                      <h4 className="text-xs font-black text-slate-900 mt-2.5 truncate">{wal.nickname}</h4>
                      <p className="text-[10px] font-mono text-slate-500 mt-2.5 break-all bg-white p-2.5 rounded-xl border border-slate-100 select-all" title={wal.address}>
                        {wal.address}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 font-mono text-[9px]">
                        {wal.timestamp ? new Date(wal.timestamp).toLocaleDateString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Initialized'}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          if (onDeleteWallet) {
                            onDeleteWallet(wal.id);
                          }
                        }}
                        className="text-rose-500 hover:text-rose-700 font-bold px-2 py-1 rounded hover:bg-rose-50 transition-colors uppercase tracking-wider text-[9px] cursor-pointer"
                      >
                        Revoke Link
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-1 sm:col-span-2 text-center py-10 bg-slate-50 border border-dashed border-slate-200 rounded-3xl select-none">
                  <span className="text-3xl">ðŸ“­</span>
                  <h4 className="text-xs font-extrabold text-slate-500 mt-2 font-sans">No wallets saved yet</h4>
                  <p className="text-[10px] text-slate-400 mt-1">Add an address above to save a withdrawal destination</p>
                </div>
              )}
              </div>
            </LazyListScroll>
            <ListViewMoreFooter
              shown={savedWalletList.shown}
              total={savedWalletList.total}
              hasMore={savedWalletList.hasMore}
              onLoadMore={savedWalletList.loadMore}
              remaining={savedWalletList.remaining}
              pageSize={savedWalletList.pageSize}
              noun="wallets"
            />
          </div>

          {/* Bank Wire Information Manager */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-4 select-none font-sans">
              <h3 className="font-extrabold text-slate-900 text-lg">Bank Wire Information</h3>
              <p className="text-xs text-slate-500 mt-1">
                Configure your bank details for outbound wire withdrawals.
              </p>
            </div>

            {isEditingUserWire ? (
              <div className="space-y-4 font-sans">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Bank Name</label>
                    <input type="text" value={userWireForm.bankName} onChange={(e) => setUserWireForm({ ...userWireForm, bankName: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Beneficiary Name</label>
                    <input type="text" value={userWireForm.beneficiaryName} onChange={(e) => setUserWireForm({ ...userWireForm, beneficiaryName: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Account Number</label>
                    <input type="text" value={userWireForm.accountNumber} onChange={(e) => setUserWireForm({ ...userWireForm, accountNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Routing Number</label>
                    <input type="text" value={userWireForm.routingNumber} onChange={(e) => setUserWireForm({ ...userWireForm, routingNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-500 transition-all" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setIsEditingUserWire(false)}
                    className="w-full py-3.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-sm">Cancel</button>
                  <button type="button" onClick={handleSaveUserWireBank}
                    className="w-full py-3.5 bg-slate-900 hover:bg-black text-white font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-sm">Save Bank Details</button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 font-sans">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Bank Name</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{userWireBank?.bankName || 'Not configured'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Beneficiary Name</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{userWireBank?.beneficiaryName || 'Not configured'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Account Number</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{userWireBank?.accountNumber ? `•••• ${userWireBank.accountNumber.slice(-4)}` : 'Not configured'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Routing Number</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{userWireBank?.routingNumber || 'Not configured'}</span>
                  </div>
                </div>
                <button type="button" onClick={() => setIsEditingUserWire(true)}
                  className="w-full py-3.5 border border-slate-200 hover:border-slate-300 text-slate-700 font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm">
                  <Settings className="h-4 w-4" /> Update Bank Details
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: FUNDING DESK TAB */}
      {sidebarActiveTab === 'funding' && (
        <div className="max-w-4xl mx-auto space-y-6">

          {/* Page Header */}
          <div className="select-none font-sans">
            <h2 className="font-extrabold text-slate-900 text-xl tracking-tight">Funding Desk</h2>
            <p className="text-xs text-slate-500 mt-1">Add funds or withdraw your settled cash balance</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* Left: Flow Type Selector (Vertical Tabs) */}
            <div className="lg:col-span-3 space-y-2">
              {/* Mobile Simple Selectors */}
              <div className="block lg:hidden space-y-4 mb-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Transaction Type</label>
                  <select
                    value={sidebarFlowType}
                    onChange={(e) => setSidebarFlowType(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-400"
                  >
                    <option value="DEPOSIT">Deposit Funds</option>
                    <option value="WITHDRAWAL">Withdraw Funds</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Method</label>
                  <select
                    value={sidebarFlowType === 'DEPOSIT' ? depositMethod : withdrawalMethod}
                    onChange={(e) => sidebarFlowType === 'DEPOSIT' ? setDepositMethod(e.target.value as any) : setWithdrawalMethod(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-400"
                  >
                    {sidebarFlowType === 'DEPOSIT' ? (
                      <>
                        <option value="NOWPAYMENTS">Crypto (NOWPayments)</option>
                        <option value="WIRE">Bank Wire Transfer</option>
                      </>
                    ) : (
                      <>
                        <option value="CRYPTO">Crypto Direct Out</option>
                        <option value="WIRE">Bank Wire Transfer</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Desktop Vertical Tabs */}
              <div className="hidden lg:block space-y-2">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-3">Transaction Type</p>
                {(['DEPOSIT', 'WITHDRAWAL'] as const).map((flow) => (
                  <button
                    key={flow}
                    type="button"
                    onClick={() => setSidebarFlowType(flow)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-left transition-all cursor-pointer border ${sidebarFlowType === flow
                      ? 'bg-[#A81C24] text-white border-[#A81C24] shadow-md shadow-red-950/20'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${sidebarFlowType === flow ? 'bg-white/20' : 'bg-slate-100'
                      }`}>
                      {flow === 'DEPOSIT'
                        ? <DollarSign className={`h-4 w-4 ${sidebarFlowType === flow ? 'text-white' : 'text-slate-500'}`} />
                        : <Building2 className={`h-4 w-4 ${sidebarFlowType === flow ? 'text-white' : 'text-slate-500'}`} />
                      }
                    </div>
                    <div>
                      <span className="block font-extrabold text-xs">{flow === 'DEPOSIT' ? 'Deposit' : 'Withdraw'}</span>
                      <span className={`block text-[9px] mt-0.5 font-mono ${sidebarFlowType === flow ? 'text-red-200' : 'text-slate-400'
                        }`}>{flow === 'DEPOSIT' ? 'Add funds' : 'Request payout'}</span>
                    </div>
                  </button>
                ))}

                {/* Method sub-selector */}
                <div className="pt-4">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-3">Method</p>
                  {sidebarFlowType === 'DEPOSIT' ? (
                    <div className="space-y-2">
                      {[{ key: 'NOWPAYMENTS', label: 'Crypto', sub: 'NOWPayments' }, { key: 'WIRE', label: 'Bank Wire', sub: 'Incoming transfer' }].map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setDepositMethod(m.key as any)}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-left transition-all cursor-pointer border ${depositMethod === m.key
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                        >
                          <div>
                            <span className="block font-bold text-xs">{m.label}</span>
                            <span className="block text-[9px] text-slate-400 mt-0.5">{m.sub}</span>
                          </div>
                          {depositMethod === m.key && <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[{ key: 'CRYPTO', label: 'Crypto', sub: 'Direct out' }, { key: 'WIRE', label: 'Bank Wire', sub: 'Outbound transfer' }].map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setWithdrawalMethod(m.key as any)}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-left transition-all cursor-pointer border ${withdrawalMethod === m.key
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                        >
                          <div>
                            <span className="block font-bold text-xs">{m.label}</span>
                            <span className="block text-[9px] text-slate-400 mt-0.5">{m.sub}</span>
                          </div>
                          {withdrawalMethod === m.key && <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Main Content Panel */}
            <div className="lg:col-span-9">
              <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.04)] border border-slate-100 p-6 md:p-8 space-y-6">

                {/* Panel Header */}
                <div className="border-b border-slate-100 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center">
                      {sidebarFlowType === 'DEPOSIT'
                        ? <DollarSign className="h-5 w-5 text-slate-600" />
                        : <Building2 className="h-5 w-5 text-slate-600" />
                      }
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">
                        {sidebarFlowType === 'DEPOSIT' ? 'Deposit Funds' : 'Withdrawal Request'}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {sidebarFlowType === 'DEPOSIT'
                          ? `Via ${depositMethod === 'NOWPAYMENTS' ? 'Crypto (NOWPayments)' : 'Bank Wire Transfer'}`
                          : `Via ${withdrawalMethod === 'CRYPTO' ? 'Crypto Direct Out' : 'Bank Wire Transfer'}`
                        }
                      </p>
                    </div>
                  </div>
                </div>

                {/* Amount Entry */}
                <div className="space-y-3">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    {sidebarFlowType === 'DEPOSIT' ? 'Deposit Amount' : 'Withdrawal Amount'} (USD)
                  </label>
                  <div className="relative bg-slate-50 border border-slate-200 rounded-xl lg:rounded-2xl focus-within:border-emerald-500 focus-within:bg-white transition-all">
                    <span className="absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 text-lg lg:text-2xl font-bold text-slate-300 font-mono select-none">$</span>
                    <input
                      type="number"
                      value={sidebarFundingAmt}
                      onChange={(e) => setSidebarFundingAmt(e.target.value)}
                      className="w-full pl-8 lg:pl-10 pr-3 lg:pr-5 py-2.5 lg:py-4 bg-transparent text-xl lg:text-3xl font-mono font-black text-slate-900 focus:outline-none"
                      placeholder="0.00"
                    />
                  </div>
                  <div className="hidden lg:grid grid-cols-4 gap-2">
                    {['100', '500', '1000', '5000'].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSidebarFundingAmt(parseFloat(val).toFixed(2))}
                        className="py-2 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 cursor-pointer text-center font-bold font-mono text-[11px] text-slate-600 transition-all hover:border-slate-300"
                      >
                        +${val}
                      </button>
                    ))}
                  </div>
                </div>

                {/* â”€â”€ DEPOSIT FLOWS â”€â”€ */}
                {sidebarFlowType === 'DEPOSIT' && (
                  <div className="space-y-5">
                    {depositMethod === 'NOWPAYMENTS' && (
                      <>
                        <div className="space-y-3">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Select Crypto Asset</label>
                          <select
                            value={selectedCoin}
                            onChange={(e) => setSelectedCoin(e.target.value)}
                            className="block lg:hidden w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-400"
                          >
                            {Object.keys(COIN_RATES).map((coin) => (
                              <option key={coin} value={coin}>
                                {coin} (${COIN_RATES[coin] >= 1 ? COIN_RATES[coin].toLocaleString() : COIN_RATES[coin].toFixed(3)})
                              </option>
                            ))}
                          </select>
                          <div className="hidden lg:grid grid-cols-3 gap-2">
                            {Object.keys(COIN_RATES).map((coin) => (
                              <button
                                key={coin}
                                type="button"
                                onClick={() => setSelectedCoin(coin)}
                                className={`py-3 px-2 rounded-xl border text-center transition-all cursor-pointer ${selectedCoin === coin
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 shadow-sm'
                                  : 'border-slate-200 text-slate-600 bg-slate-50 hover:bg-white hover:border-slate-300'
                                  }`}
                              >
                                <span className="block text-xs font-mono font-black">{coin}</span>
                                <span className="block text-[9px] text-slate-400 font-normal mt-0.5">
                                  ${COIN_RATES[coin] >= 1 ? COIN_RATES[coin].toLocaleString() : COIN_RATES[coin].toFixed(3)}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
                          <span className="text-xs text-slate-500 font-sans">Expected {selectedCoin} receipt:</span>
                          <strong className="font-mono text-sm text-slate-900">
                            {(parseFloat(sidebarFundingAmt) / COIN_RATES[selectedCoin] || 0).toFixed(6)} {selectedCoin}
                          </strong>
                        </div>

                        <button
                          type="button"
                          disabled={isProcessing || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) < 5}
                          onClick={() => handleGenerateNowPaymentsInvoice(sidebarFundingAmt)}
                          className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                        >
                          {isProcessing
                            ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Processing...</span></>
                            : <><Sparkles className="h-4 w-4" /><span>Pay with Crypto</span></>
                          }
                        </button>
                      </>
                    )}

                    {depositMethod === 'WIRE' && (
                      <>
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 font-sans">
                          <div className="pb-3 border-b border-slate-200">
                            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Wire Deposit Instructions</h4>
                            <p className="text-[10px] text-slate-400 mt-1">Include the memo reference exactly as shown when sending your wire.</p>
                          </div>
                          <div className="space-y-2.5 text-xs font-mono">
                            {[
                              { label: 'Bank Name', val: platformWire.bankName || 'Wells Fargo' },
                              { label: 'Account Name', val: platformWire.beneficiaryName || 'YieldMax FX' },
                              { label: 'Account Number', val: platformWire.accountNumber || '5924351124' },
                              { label: 'Domestic Wire Transfer Routine Number', val: platformWire.domesticWireRouting || '121000248' },
                              { label: 'Direct Deposit & Electronic Payment Routine Number', val: platformWire.directDepositRouting || '054001220' },
                            ].map(({ label, val }) => (
                              <div key={label} className="flex items-center justify-between gap-4">
                                <span className="text-slate-500 font-sans">{label}</span>
                                <strong className="text-slate-900 select-all text-right">{val}</strong>
                              </div>
                            ))}
                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                              <span className="block text-slate-500 font-sans mb-1">Bank Address</span>
                              <strong className="block text-slate-900 select-all">{platformWire.bankAddressLine1 || '215 Pennsylvania Ave SE'}</strong>
                              <strong className="block text-slate-900 select-all">{platformWire.bankAddressLine2 || 'Washington, DC 20003'}</strong>
                            </div>
                            <div className="flex items-center justify-between bg-emerald-50 p-3 rounded-xl border border-emerald-100 mt-2">
                              <span className="font-sans font-bold text-slate-700">Memo / Reference</span>
                              <strong className="select-all font-mono text-emerald-700 text-sm">{act.id.slice(0, 8).toUpperCase()}-WIRE</strong>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Upload Wire Receipt</label>
                          <div className="border border-dashed border-slate-300 rounded-2xl bg-slate-50 relative overflow-hidden">
                            {screenshotFile ? (
                              <div className="p-4 text-center space-y-2">
                                <img src={screenshotPreview} className="max-h-40 mx-auto rounded-xl shadow-sm border border-slate-200" />
                                <div className="flex justify-center items-center gap-2">
                                  <span className="text-[10px] text-slate-500 truncate max-w-[200px] font-mono">{screenshotFile.name}</span>
                                  <button type="button" onClick={handleClearScreenshot} className="text-red-500 hover:text-red-700 font-bold text-[10px] cursor-pointer">Remove</button>
                                </div>
                              </div>
                            ) : (
                              <label className="cursor-pointer flex flex-col items-center justify-center py-8 w-full space-y-2">
                                <Upload className="h-7 w-7 text-slate-400" />
                                <span className="text-xs text-slate-500 font-semibold">Click to upload receipt</span>
                                <span className="text-[9px] text-slate-400">PNG, JPG supported</span>
                                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                              </label>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isProcessing || !screenshotBase64 || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) < 50}
                          onClick={() => { handleWireDepositNotice(sidebarFundingAmt, screenshotBase64); handleClearScreenshot(); }}
                          className="w-full py-4 bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                        >
                          {isProcessing
                            ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Submitting...</span></>
                            : <span>Submit Wire Deposit Notice</span>
                          }
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* â”€â”€ WITHDRAWAL FLOWS â”€â”€ */}
                {sidebarFlowType === 'WITHDRAWAL' && (
                  <div className="space-y-5">
                    {withdrawalMethod === 'CRYPTO' && (
                      <>
                        <div className="space-y-3">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Crypto Output Currency</label>
                          <select
                            value={selectedCoin}
                            onChange={(e) => setSelectedCoin(e.target.value)}
                            className="block lg:hidden w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-400"
                          >
                            {Object.keys(COIN_RATES).map((coin) => (
                              <option key={coin} value={coin}>{coin}</option>
                            ))}
                          </select>
                          <div className="hidden lg:grid grid-cols-3 gap-2">
                            {Object.keys(COIN_RATES).map((coin) => (
                              <button
                                key={coin}
                                type="button"
                                onClick={() => setSelectedCoin(coin)}
                                className={`py-3 px-2 rounded-xl border text-center transition-all cursor-pointer ${selectedCoin === coin
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 shadow-sm'
                                  : 'border-slate-200 text-slate-600 bg-slate-50 hover:bg-white hover:border-slate-300'
                                  }`}
                              >
                                <span className="block text-xs font-mono font-black">{coin}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Equivalence rate:</span>
                            <strong className="font-mono text-slate-900">
                              {(parseFloat(sidebarFundingAmt) / COIN_RATES[selectedCoin] || 0).toFixed(6)} {selectedCoin}
                            </strong>
                          </div>
                          <div className="border-t border-slate-200 pt-3">
                            <span className="block text-[10px] text-slate-400 font-bold mb-2 uppercase tracking-wider">Destination Wallet</span>
                            {savedWallets?.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase()) ? (
                              <div className="flex items-center gap-2 bg-white rounded-xl border border-emerald-200 p-3">
                                <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                                <strong className="font-mono text-[10px] break-all text-slate-700">
                                  {savedWallets.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase())?.address}
                                </strong>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 bg-rose-50 rounded-xl border border-rose-200 p-3">
                                <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                                <span className="text-[10.5px] text-rose-700 font-medium">No address linked for {selectedCoin}. Add one in Wallet Manager.</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isProcessing || !savedWallets?.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase()) || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) <= 0}
                          onClick={() => handleCryptoWithdrawal(sidebarFundingAmt)}
                          className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 font-extrabold text-white text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                        >
                          {isProcessing
                            ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Submitting...</span></>
                            : <span>Submit Withdrawal</span>
                          }
                        </button>
                      </>
                    )}

                    {withdrawalMethod === 'WIRE' && (
                      <>
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
                          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider pb-3 border-b border-slate-200">Bank Wire Information</h4>
                          {userWireBank?.bankName ? (
                            <div className="space-y-2.5 text-xs font-mono">
                              {[
                                { label: 'Beneficiary Bank', val: userWireBank.bankName },
                                { label: 'Account Beneficiary', val: userWireBank.beneficiaryName },
                                { label: 'Routing Number', val: userWireBank.routingNumber },
                                { label: 'Account Number', val: `•••• ${userWireBank.accountNumber.slice(-4)}` },
                              ].map(({ label, val }) => (
                                <div key={label} className="flex items-center justify-between">
                                  <span className="text-slate-500 font-sans">{label}</span>
                                  <strong className="text-slate-900">{val}</strong>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 bg-rose-50 rounded-xl border border-rose-200 p-3">
                              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                              <span className="text-[11px] text-rose-700">No bank details configured. Update them in the Wallet tab.</span>
                            </div>
                          )}
                        </div>

                        {userWireBank?.bankName ? (
                          <button
                            type="button"
                            disabled={isProcessing || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) <= 0}
                            onClick={() => handleWireWithdrawal(sidebarFundingAmt)}
                            className="w-full py-4 bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 font-extrabold text-white text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                          >
                            {isProcessing
                              ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Submitting...</span></>
                              : <span>Submit Wire Withdrawal</span>
                            }
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSidebarActiveTab('wallet')}
                            className="w-full py-4 bg-rose-600 hover:bg-rose-700 font-extrabold text-white text-xs uppercase tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-md"
                          >
                            Setup Wire Coordinates
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}

                {fundingConfirm && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-4 font-sans">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl mt-0.5">⏳</span>
                      <div>
                        <p className="font-extrabold text-amber-900 text-sm">
                          {fundingConfirm.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'} Submitted — Pending Review
                        </p>
                        <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                          {fundingConfirm.type === 'DEPOSIT'
                            ? 'Your wire deposit notice was received. Operations will verify the transfer and credit your balance once confirmed.'
                            : 'Your withdrawal request is queued for operations review. Funds are not deducted until approved and sent.'}
                        </p>
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-amber-100 p-3.5 space-y-2 text-xs font-mono">
                      {[
                        { label: 'Type', val: fundingConfirm.type },
                        { label: 'Method', val: fundingConfirm.method },
                        { label: 'Amount', val: `$${fundingConfirm.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, highlight: true },
                        { label: 'Reference', val: fundingConfirm.refCode, mono: true },
                      ].map(({ label, val, highlight, mono }) => (
                        <div key={label} className="flex justify-between">
                          <span className="text-slate-500 font-sans">{label}</span>
                          <span className={`font-bold ${highlight ? 'text-emerald-700' : 'text-slate-800'} ${mono ? 'uppercase select-all' : ''}`}>{val}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={onDismissFundingConfirm}
                      className="w-full py-2.5 text-xs font-bold uppercase tracking-wider text-amber-800 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

              </div>
            </div>

          </div>
        </div>
      )}



      {/* VIEW 3: DYNAMIC CHAT & SUPPORT FAQS */}
      {sidebarActiveTab === 'chat' && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col h-[calc(100dvh-220px)] min-h-[520px] max-h-[780px]">
          <div className="px-5 py-4 bg-emerald-800 text-white flex items-center justify-between select-none">
            <div>
              <h3 className="font-black text-sm tracking-tight flex items-center gap-1.5 uppercase">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>YieldMax FX Interactive Support Desk</span>
              </h3>
              <p className="text-[10px] text-emerald-250 leading-none mt-1">Chat live or select template queries to inspect account details</p>
            </div>
            <span className="text-[9px] bg-emerald-950/40 text-emerald-100 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono font-bold uppercase">
              T+1 Desk
            </span>
          </div>

          {/* Chat scroll box */}
          <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
            <div
              id="diagnostic-chat-box"
              className="flex-1 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch] p-5 space-y-4 min-h-0"
            >
              {chatMessageList.visibleItems.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[80%] ${msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                  }`}
              >
                <div
                  className={`p-3 rounded-2xl text-[12px] leading-relaxed ${msg.sender === 'user'
                    ? 'bg-slate-900 text-white rounded-br-none shadow-sm font-semibold'
                    : 'bg-white text-slate-800 border border-slate-200/60 rounded-bl-none shadow-xs font-medium'
                    }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                </div>
                <span className="text-[9px] text-slate-400 font-mono mt-1 px-1">
                  {msg.time}
                </span>
              </div>
            ))}

            {isTypingSupport && (
              <div className="mr-auto items-start flex flex-col max-w-[70%]">
                <div className="p-3 rounded-2xl bg-white border border-slate-200 text-slate-400 text-xs rounded-bl-none flex items-center gap-1.5 shadow-xs animate-pulse font-medium">
                  <span>Reconciling transaction clearing blocks</span>
                  <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce" />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
            </div>
            <ListViewMoreFooter
              shown={chatMessageList.shown}
              total={chatMessageList.total}
              hasMore={chatMessageList.hasMore}
              onLoadMore={chatMessageList.loadMore}
              remaining={chatMessageList.remaining}
              pageSize={chatMessageList.pageSize}
              noun="messages"
              loadMoreLabel={`Load earlier (${Math.min(chatMessageList.remaining, chatMessageList.pageSize)})`}
            />
          </div>

          {/* Quick FAQ prompt buttons triggers */}
          <div className="p-4 bg-white border-t border-slate-100 space-y-2 select-none shrink-0 font-sans">
            <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wider block">Standardized diagnostic triggers:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { text: "Check Power", q: "Check my available cash Buying Power balances" },
                { text: "How do holds work?", q: "How does ACH settlement and Reg T trade clearance work?" },
                { text: "TSLA holdings", q: "How many TSLA stock shares do I currently hold?" }
              ].map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setChatInput(item.q)}
                  className="py-1 px-2.5 border border-slate-200 text-slate-650 hover:text-slate-900 bg-slate-50 hover:border-slate-350 rounded-lg text-[10px] font-bold cursor-pointer transition-all"
                >
                  {item.text}
                </button>
              ))}
            </div>
          </div>

          {/* Message form input bar */}
          <form onSubmit={handleSendChatMessage} className="p-3 bg-slate-50 border-t border-slate-200 flex gap-2 shrink-0">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Send className="h-3.5 w-3.5 text-white" />
            </button>
          </form>
        </div>
      )}

      {/* VIEW 4: ACCESS CONFIGURATIONS & SETTINGS */}
      {sidebarActiveTab === 'settings' && (
        <div className="max-w-3xl mx-auto space-y-6">

          {/* Personal Settings */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-4">
            <div className="border-b border-slate-100 pb-3 mb-4 font-sans flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">Personal Information</h3>
                <p className="text-xs text-slate-450 mt-0.5">Manage your profile details and contact information</p>
              </div>
              <UserCheck className="h-5 w-5 text-emerald-600" />
            </div>

            {isEditingProfile ? (
              <div className="space-y-4 text-xs font-sans">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      placeholder="Your full name"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors text-slate-800 font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
                    <input
                      type="email"
                      value={act?.email || ''}
                      readOnly
                      className="w-full p-3 bg-slate-100/50 text-slate-500 border border-slate-200 rounded-xl cursor-not-allowed focus:outline-none font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Phone Number</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors text-slate-800 font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Residential Address</label>
                    <input
                      type="text"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      placeholder="Street, City, State, ZIP"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors text-slate-800 font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">SSN / Tax ID</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={profileForm.taxId}
                      onChange={(e) => setProfileForm({ ...profileForm, taxId: e.target.value })}
                      placeholder="XXX-XX-XXXX"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors text-slate-800 font-medium font-mono tracking-wider"
                    />
                  </div>
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="px-5 py-3 text-xs tracking-wider uppercase bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (handleSaveProfile) {
                        handleSaveProfile({
                          display_name: profileForm.name,
                          phone: profileForm.phone,
                          address: profileForm.address,
                          tax_id: profileForm.taxId.replace(/\D/g, ''),
                        });
                      }
                      setIsEditingProfile(false);
                    }}
                    className="px-5 py-3 text-xs tracking-wider uppercase bg-slate-900 hover:bg-black text-white font-extrabold rounded-xl transition-colors cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs font-sans">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Full Name</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{act?.display_name || 'Not set'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Email Address</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{act?.email || 'Not set'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Phone Number</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{act?.phone || 'Not set'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Residential Address</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">{act?.address || 'Not set'}</span>
                  </div>
                  <div className="space-y-1.5 border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">SSN / Tax ID</span>
                    <span className="text-slate-900 font-bold text-sm block mt-1">
                      {act?.tax_id ? `•••-••-${act.tax_id.slice(-4)}` : 'Not set'}
                    </span>
                  </div>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileForm({
                        name: act?.display_name || '',
                        phone: act?.phone || '',
                        address: act?.address || '',
                        taxId: act?.tax_id || '',
                      });
                      setIsEditingProfile(true);
                    }}
                    className="px-5 py-2.5 text-xs tracking-wider uppercase border border-slate-200 hover:border-slate-300 text-slate-700 font-extrabold rounded-xl transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Settings className="h-3.5 w-3.5" /> Edit Profile
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sign-in methods */}
          {hasPasswordProvider && !hasGoogleProvider && (
            <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-4">
              <div className="border-b border-slate-100 pb-3 font-sans">
                <h3 className="font-extrabold text-slate-900 text-lg">Sign-in Methods</h3>
                <p className="text-xs text-slate-450 mt-0.5">Link Google to this account so both methods use the same portfolio.</p>
              </div>
              <button
                type="button"
                disabled={linkingGoogle}
                onClick={async () => {
                  setLinkingGoogle(true);
                  try {
                    await linkGoogleToCurrentUser();
                    setSuccessMessage('Google account linked. You can now sign in with either method.');
                  } catch (err: unknown) {
                    setErrorMessage(getFirebaseAuthErrorMessage(err, 'Could not link Google account.'));
                  } finally {
                    setLinkingGoogle(false);
                  }
                }}
                className="px-5 py-3 text-xs tracking-wider uppercase bg-slate-900 hover:bg-black text-white font-extrabold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {linkingGoogle ? 'Linking...' : 'Link Google Account'}
              </button>
            </div>
          )}

          {/* System Identifiers */}
          <details className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 space-y-4 group">
            <summary className="font-sans cursor-pointer hover:opacity-80 transition-opacity flex items-center justify-between outline-none">
              <h3 className="font-bold text-slate-500 text-[11px] uppercase flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                Advanced System Identifiers
              </h3>
              <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[10px] font-mono text-slate-400 pt-4 border-t border-slate-100 mt-4">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <span className="block mb-1 font-sans text-[9px] text-slate-400 uppercase tracking-wider font-bold">Security Identifier ID:</span>
                <span className="select-all text-slate-600">{act.id}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <span className="block mb-1 font-sans text-[9px] text-slate-400 uppercase tracking-wider font-bold">Route Code:</span>
                <span className="select-all text-slate-600">{act.clearing_account_id}</span>
              </div>
            </div>
          </details>
        </div>
      )}

    </div>
  );
}
