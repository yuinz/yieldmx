import React, { useState } from 'react';
import { motion } from 'motion/react';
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
import { compressImage } from '../utils/telegram';

interface DashboardContentProps {
  sidebarActiveTab: 'portfolio' | 'funding' | 'wallet' | 'chat' | 'settings';
  setSidebarActiveTab: (tab: any) => void;
  tslaPrice: number;
  portfolio: { tsla_shares: number; avg_price: number };
  currentTotalMarketValue: number;
  currentTotalReturn: number;
  currentTotalReturnValuePercent: number;
  currentPortfolioTotalValue: number;
  
  dbState: any;
  refreshState: () => void;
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

  // Funding Desk Props
  sidebarFlowType: 'DEPOSIT' | 'WITHDRAWAL';
  setSidebarFlowType: (val: 'DEPOSIT' | 'WITHDRAWAL') => void;
  depositMethod: 'NOWPAYMENTS' | 'WIRE';
  setDepositMethod: (val: 'NOWPAYMENTS' | 'WIRE') => void;
  withdrawalMethod: 'CRYPTO' | 'WIRE';
  setWithdrawalMethod: (val: 'CRYPTO' | 'WIRE') => void;
  sidebarFundingAmt: string;
  setSidebarFundingAmt: (val: string) => void;
  isSimulatingHold: boolean;
  selectedCoin: string;
  setSelectedCoin: (coin: string) => void;
  cryptoSettings: { [key: string]: string };
  handleCryptoWithdrawal: (val?: string) => void;
  wireSettings: any;
  handleWireWithdrawal: (val?: string) => void;
  COIN_RATES: { [key: string]: number };

  // Chat/Support Props
  chatMessages: any[];
  isTypingSupport: boolean;
  chatInput: string;
  setChatInput: (val: string) => void;
  handleSendChatMessage: (e: React.FormEvent) => void;
  chatEndRef: React.RefObject<HTMLDivElement | null>;

  // Plaid Props
  plaidSelectedBank: string;
  setPlaidSelectedBank: (val: string) => void;
  handlePlaidTriggerLink: () => void;

  // Settings configs
  tempCryptoSettings: { [key: string]: string };
  setTempCryptoSettings: (val: { [key: string]: string }) => void;
  handleSaveCryptoWithdrawalAddresses: () => void;
  tempWireSettings: any;
  setTempWireSettings: (val: any) => void;
  handleSaveWireSettings: () => void;
  handleComplianceChange: (status: string) => void;
  handleReset: () => void;
  handleWireDepositNotice: (amt?: string, screenshotBase64?: string) => void;
  handleGenerateNowPaymentsInvoice: (amt?: string) => void | Promise<void>;
  savedWallets?: { id: string; nickname: string; coin: string; address: string; timestamp: string }[];
  onAddWallet?: (nickname: string, coin: string, address: string) => void;
  onDeleteWallet?: (id: string) => void;
  // Post-submit confirmation (shown after deposit/withdrawal is submitted for approval)
  fundingConfirm?: {
    type: 'DEPOSIT' | 'WITHDRAWAL';
    method: string;
    amount: number;
    refCode: string;
  } | null;
  onDismissFundingConfirm?: () => void;
}

export default function DashboardContent(props: DashboardContentProps) {
  const {
    sidebarActiveTab,
    setSidebarActiveTab,
    tslaPrice,
    portfolio,
    currentTotalMarketValue,
    currentTotalReturn,
    currentTotalReturnValuePercent,
    currentPortfolioTotalValue,
    dbState,
    refreshState,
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
    isSimulatingHold,
    selectedCoin,
    setSelectedCoin,
    cryptoSettings,
    handleCryptoWithdrawal,
    wireSettings,
    handleWireWithdrawal,
    COIN_RATES,
    chatMessages,
    isTypingSupport,
    chatInput,
    setChatInput,
    handleSendChatMessage,
    chatEndRef,
    plaidSelectedBank,
    setPlaidSelectedBank,
    handlePlaidTriggerLink,
    tempCryptoSettings,
    setTempCryptoSettings,
    handleSaveCryptoWithdrawalAddresses,
    tempWireSettings,
    setTempWireSettings,
    handleSaveWireSettings,
    handleComplianceChange,
    handleReset,
    handleWireDepositNotice,
    handleGenerateNowPaymentsInvoice,
    savedWallets,
    onAddWallet,
    onDeleteWallet,
    fundingConfirm,
    onDismissFundingConfirm,
  } = props;

  React.useEffect(() => {
    if (chatEndRef?.current && sidebarActiveTab === 'chat') {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isTypingSupport, sidebarActiveTab]);

  const [balancesVisible, setBalancesVisible] = useState(true);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [screenshotBase64, setScreenshotBase64] = useState<string>('');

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

  return (
    <div className="w-full">
      {/* VIEW 1: PORTFOLIO MAIN WORKSPACE */}
      {sidebarActiveTab === 'portfolio' && (
        <div className="max-w-4xl mx-auto flex flex-col gap-6" id="portfolio-stacked-view-pro">
          
          {/* ── Balance Cards ─────────────────────────────────────────── */}
          <div className="flex flex-col gap-3">

            {/* Row: two cards side by side */}
            <div className="grid grid-cols-2 gap-3">

              {/* Card 1 — Total Portfolio Value */}
              <div className="relative bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-6 flex flex-col gap-1.5 overflow-hidden group hover:border-slate-200 transition-colors">
                {/* Eye toggle — only on the first card */}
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
                  title={`$${fmt(currentPortfolioTotalValue)}`}
                >
                  {balancesVisible ? (
                    <><span className="text-slate-400 font-medium text-base mr-0.5">$</span>{fmt(currentPortfolioTotalValue)}</>
                  ) : (
                    <span className="text-slate-300 tracking-widest text-lg">{masked}</span>
                  )}
                </span>
                <span className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">
                  Cash + market value of TSLA position
                </span>
              </div>

              {/* Card 2 — Withdrawable Cash */}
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

          {/* 1. Position Valuation Matrix Details (Your Asset Position) - FIRST */}
          <details className="group bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] select-none overflow-hidden" id="positions-table-dashboard">
            <summary className="p-5 md:p-7 flex items-center justify-between cursor-pointer list-none appearance-none font-sans [&::-webkit-details-marker]:hidden hover:bg-slate-50 transition-colors">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg sm:text-xl tracking-tight">Positions</h3>
                <p className="text-xs text-slate-500 mt-0.5">Fractional currency custody evaluation with live yield valuations</p>
              </div>
              <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center group-open:-scale-y-100 transition-transform duration-300">
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </div>
            </summary>

            <div className="p-5 md:p-7 pt-0 md:pt-0 border-t border-slate-50">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                {/* Box 1 */}
                <div className="bg-slate-50/60 hover:bg-slate-50 transition-colors p-4.5 rounded-2xl flex flex-col justify-between">
                  <div>
                    <span className="text-[9px] text-slate-450 uppercase font-bold tracking-wider block font-mono">Current Quantity Owned</span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 tracking-tight mt-1.5 block">
                      {portfolio.tsla_shares.toFixed(4)} <span className="text-xs text-slate-500 font-bold font-sans">SHARES</span>
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-3 flex items-center gap-1.5 pt-2 border-t border-slate-100 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    TSLA Fractional Equity Cleared
                  </div>
                </div>

                {/* Box 2 */}
                <div className="bg-slate-50/60 hover:bg-slate-50 transition-colors p-4.5 rounded-2xl flex flex-col justify-between">
                  <div>
                    <span className="text-[9px] text-slate-450 uppercase font-bold tracking-wider block font-mono">Current Market Valuation</span>
                    <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 tracking-tight mt-1.5 block">
                      ${currentTotalMarketValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-3 flex items-center gap-1.5 pt-2 border-t border-slate-100 font-medium font-mono">
                    1 TSLA Share = ${tslaPrice.toFixed(2)} USD
                  </div>
                </div>

                {/* Box 3 */}
                <div className="bg-emerald-50/30 hover:bg-emerald-50/50 transition-colors p-4.5 rounded-2xl flex flex-col justify-between border border-emerald-500/10">
                  <div>
                    <span className="text-[9px] text-emerald-700 uppercase font-bold tracking-wider block font-mono">Total Cumulative Yield</span>
                    <span className={`text-xl sm:text-2xl font-black font-mono tracking-tight mt-1.5 block ${
                      currentTotalReturn >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}>
                      {currentTotalReturn >= 0 ? '+' : '-'}${Math.abs(currentTotalReturn).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-[10px] text-emerald-700 mt-3 flex items-center justify-between pt-2 border-t border-emerald-500/10 font-bold">
                    <span>Growth ROI Rate</span>
                    <span className="bg-emerald-100/70 border border-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded font-mono text-[9.5px]">
                      {currentTotalReturn >= 0 ? '+' : ''}{currentTotalReturnValuePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </details>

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
                <div className="text-[9.5px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/40 px-2.5 py-1 rounded-lg inline-block">
                  ▲ +2.00% Today
                </div>
              </div>
            </div>

            {/* TradingView Advanced Embed Card - borderless frame */}
            <div className="h-[310px] sm:h-[420px] w-full rounded-2xl overflow-hidden relative bg-slate-50">
              <TradingViewWidget />
            </div>
          </div>          {/* 3. Buy & Sell Action Section (Order Desk) */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] border border-slate-100 overflow-hidden" id="order-desk-sidebar">
            <div className="p-2 bg-slate-50 border-b border-slate-100 font-sans">
              <div className="flex bg-slate-200/50 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setActiveExecuteTab('BUY');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                    activeExecuteTab === 'BUY' 
                      ? 'bg-white text-emerald-700 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Buy TSLA
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveExecuteTab('SELL');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                    activeExecuteTab === 'SELL' 
                      ? 'bg-white text-[#A81C24] shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sell TSLA
                </button>
              </div>
            </div>

            <div className="p-5 md:p-7 space-y-6 font-sans">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider mb-2">
                    Action Type
                  </label>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-bold cursor-pointer focus:outline-none focus:border-slate-400 transition-colors"
                  >
                    <option value="Market Order" className="font-sans">Market Order (T+1)</option>
                    <option value="Limit Order" disabled className="font-sans">Limit Order (KYC Required)</option>
                  </select>
                </div>

                <div className="flex-1">
                  <label className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider mb-2">
                    Amount Type
                  </label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setInvestMode('AMOUNT')}
                      className={`py-2 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                        investMode === 'AMOUNT' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      USD ($)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvestMode('SHARES')}
                      className={`py-2 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                        investMode === 'SHARES' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Shares
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">
                    {investMode === 'AMOUNT' ? 'Notional Value' : 'Share Quantity'}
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
                    step={investMode === 'AMOUNT' ? "10" : "0.01"}
                    min="1"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    className={`w-full font-mono font-black border-2 border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:outline-none py-4 text-3xl transition-colors ${
                      activeExecuteTab === 'BUY' ? 'focus:border-emerald-500' : 'focus:border-[#A81C24]'
                    } ${
                      investMode === 'AMOUNT' ? 'pl-11' : 'pl-5'
                    }`}
                    placeholder="0.00"
                  />
                </div>

                <div className="text-[11px] text-slate-500 mt-3 font-medium select-none flex items-center justify-between px-1">
                  {investMode === 'AMOUNT' ? (
                    <>Est. Shares: <strong className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{estimatedSharesText}</strong></>
                  ) : (
                    <>Est. Value: <strong className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{estimatedCostText}</strong></>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseFloat(inputValue);
                    if (isNaN(parsed) || parsed <= 0) {
                      setErrorMessage("Error: Please enter a valid positive amount.");
                      return;
                    }
                    setReviewOrderModal(true);
                  }}
                  className={`w-full py-4 text-white font-black text-sm uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm ${
                    activeExecuteTab === 'BUY' ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-500/20 shadow-lg' : 'bg-[#A81C24] hover:bg-red-800 hover:shadow-red-900/20 shadow-lg'
                  }`}
                >
                  <span>Review {activeExecuteTab === 'BUY' ? 'Buy' : 'Sell'} Order</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. Trade & Journal Section (Ledger List Table) */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] overflow-hidden" id="history-dashboard">
            <div className="px-5 py-5 border-b border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between select-none gap-3">
              <div>
                <h3 className="font-extrabold text-slate-950 text-sm tracking-tight">Trade History & Activity</h3>
                <p className="text-xs text-slate-450">Verified logs of account operations</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs select-none">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 py-2.5 font-bold text-slate-500 uppercase text-[9px] tracking-wider select-none">
                    <th className="p-3">Date</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3 text-right">Compliance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-slate-700 text-[10.5px]">
                  {dbState.transactions.map((tx: any) => {
                    const txLabel = (() => {
                      if (tx.type === 'DEPOSIT') {
                        if (tx.bankToken === 'wire') return 'Wire Deposit';
                        if (tx.bankToken?.startsWith('crypto-')) return `Crypto Deposit (${tx.bankToken.replace('crypto-', '').toUpperCase()})`;
                        if (tx.bankToken === 'tsla-sell') return 'Market Sell – TSLA'; // Moved from WITHDRAWAL
                        return 'Deposit';
                      } else {
                        if (tx.bankToken === 'wire') return 'Wire Withdrawal';
                        if (tx.bankToken?.startsWith('crypto-')) return `Crypto Withdrawal (${tx.bankToken.replace('crypto-', '').toUpperCase()})`;
                        if (tx.bankToken === 'tsla-buy') return 'Market Buy – TSLA'; // Moved from DEPOSIT
                        return 'Outbound Withdrawal';
                      }
                    })();
                    return (
                    <tr key={tx.id} className="hover:bg-slate-50/50">
                      <td className="p-3 text-slate-400">
                        {new Date(tx.timestamp).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}
                      </td>
                      <td className="p-3 text-slate-900 font-sans font-bold">
                        {txLabel}
                      </td>
                      <td className={`p-3 font-bold ${tx.type === 'DEPOSIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {tx.type === 'DEPOSIT' ? '+' : '-'}${tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 text-right">
                        <span className={`inline-flex items-center gap-1 text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                          tx.status === 'SETTLED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/10' 
                          : tx.status === 'FAILED' ? 'bg-rose-50 text-rose-700 border border-rose-500/10'
                          : 'bg-amber-50 text-amber-700 border border-amber-500/10 animate-pulse'
                        }`}>
                          <span>{tx.status === 'SETTLED' ? 'Settled' : tx.status === 'FAILED' ? 'Failed' : 'Pending'}</span>
                        </span>
                      </td>
                    </tr>
                    );
                  })}

                  {dbState.transactions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400 text-xs font-medium">
                        No transactions yet. Make a deposit or trade to see activity here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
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
                Link and authenticate your external cryptocurrency custody addresses securely within YieldMax FX dynamic custody DB registries.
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
                setErrorMessage("Input Error: Target Wallet Destination Address is required.");
                return;
              }

              if (address.length < 24) {
                setErrorMessage(`Compliance Warning: Entered address "${address}" is too short for secure ${coin} industry settlement standards.`);
                return;
              }

              if (onAddWallet) {
                onAddWallet(nickname, coin, address);
                setSuccessMessage(`Success: Secure cryptographic node linked for ${coin} clearance.`);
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
              <h4 className="font-extrabold text-slate-950 text-sm">Authenticated Target Addresses Registers</h4>
              <p className="text-xs text-slate-450 mt-1">Active cryptocurrency destinations mapped to this Clearing Sandbox database</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {savedWallets && savedWallets.length > 0 ? (
                savedWallets.map((wal: any) => (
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
                <div className="col-span-1 sm:col-span-2 text-center py-10 bg-slate-50 border border-dashed border-slate-205 rounded-3xl select-none">
                  <span className="text-3xl">📭</span>
                  <h4 className="text-xs font-extrabold text-slate-500 mt-2 font-sans">No Authenticated Cryptographic Registers Mapped</h4>
                  <p className="text-[10px] text-slate-400 mt-1 font-mono">Instantiate a secure hardware address hook terminal above to persist it inside database records</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: FUNDING DESK TAB */}
      {sidebarActiveTab === 'funding' && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4 mb-4 select-none font-sans">
            <h3 className="font-extrabold text-slate-900 text-lg">Funding</h3>
            <p className="text-xs text-slate-450">Deposit or withdraw USD cash buying power balances inside your YieldMax FX secure wallet</p>
          </div>

          <div className="space-y-5">
            {/* Deposit / Withdrawal Toggle bar */}
            <div className="grid grid-cols-2 p-1 bg-slate-105 rounded-xl border border-slate-150 select-none">
              <button
                type="button"
                onClick={() => setSidebarFlowType('DEPOSIT')}
                className={`py-2 rounded-lg text-xs font-extrabold text-center transition-all cursor-pointer ${
                  sidebarFlowType === 'DEPOSIT' ? 'bg-[#A81C24] text-white shadow-xs' : 'text-slate-550 hover:text-slate-800'
                }`}
              >
                Deposit
              </button>
              <button
                type="button"
                onClick={() => setSidebarFlowType('WITHDRAWAL')}
                className={`py-2 rounded-lg text-xs font-extrabold text-center transition-all cursor-pointer ${
                  sidebarFlowType === 'WITHDRAWAL' ? 'bg-[#A81C24] text-white shadow-xs' : 'text-slate-550 hover:text-slate-800'
                }`}
              >
                Withdraw
              </button>
            </div>

            {/* Methods choices */}
            {sidebarFlowType === 'DEPOSIT' ? (
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-50 rounded-xl text-[10px] font-bold uppercase select-none font-sans">
                <button
                  type="button"
                  onClick={() => setDepositMethod('NOWPAYMENTS')}
                  className={`py-2 rounded-lg transition-all cursor-pointer text-center ${
                    depositMethod === 'NOWPAYMENTS' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Crypto NOWPayments
                </button>
                <button
                  type="button"
                  onClick={() => setDepositMethod('WIRE')}
                  className={`py-2 rounded-lg transition-all cursor-pointer text-center ${
                    depositMethod === 'WIRE' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Bank Wire In
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-50 rounded-xl text-[10px] font-bold uppercase select-none font-sans">
                <button
                  type="button"
                  onClick={() => setWithdrawalMethod('CRYPTO')}
                  className={`py-2 rounded-lg transition-all cursor-pointer text-center ${
                    withdrawalMethod === 'CRYPTO' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Crypto Direct Out
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawalMethod('WIRE')}
                  className={`py-2 rounded-lg transition-all cursor-pointer text-center ${
                    withdrawalMethod === 'WIRE' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Bank Wire Out
                </button>
              </div>
            )}

            {/* Common Value Input Segment */}
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-4.5 space-y-3">
              <div className="flex justify-between items-center select-none font-sans">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                  {sidebarFlowType === 'DEPOSIT' ? 'Deposit Principal' : 'Withdrawal Amount'}
                </span>
                <span className="text-[8.5px] font-mono font-bold text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded uppercase">
                  {sidebarFlowType === 'DEPOSIT' ? depositMethod : withdrawalMethod} Clearing Gateway
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-3 top-2 text-2xl font-bold text-slate-400 font-mono flex items-center h-8">$</span>
                <input
                  type="number"
                  value={sidebarFundingAmt}
                  onChange={(e) => setSidebarFundingAmt(e.target.value)}
                  className="w-full pl-7 pr-3 py-1 bg-transparent border-b border-slate-200 text-2xl font-mono font-black focus:border-emerald-500 focus:outline-none"
                  placeholder="0.00"
                />
              </div>

              <div className="grid grid-cols-4 gap-2 font-mono text-[10px] select-none text-slate-600">
                {['100', '500', '1000', '5000'].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSidebarFundingAmt(parseFloat(val).toFixed(2))}
                    className="py-1 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer text-center font-bold"
                  >
                    +${val}
                  </button>
                ))}
              </div>
            </div>

            {/* Deposit specifics details layouts */}
            {sidebarFlowType === 'DEPOSIT' && (
              <div className="space-y-4">
                {depositMethod === 'NOWPAYMENTS' && (
                  <div className="space-y-4 font-sans">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                      <span className="font-extrabold text-slate-800 block">Select Crypto Asset for Credit:</span>
                      <div className="grid grid-cols-3 gap-2">
                        {Object.keys(COIN_RATES).map((coin) => (
                          <button
                            key={coin}
                            type="button"
                            onClick={() => setSelectedCoin(coin)}
                            className={`py-2 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                              selectedCoin === coin
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-700 font-black'
                                : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <span className="block text-[11px] font-mono font-bold">{coin}</span>
                            <span className="block text-[8px] text-slate-400 font-light mt-0.5">
                              ${COIN_RATES[coin] >= 1 ? COIN_RATES[coin].toLocaleString() : COIN_RATES[coin].toFixed(3)}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2.5 border-t border-slate-150 flex justify-between items-center text-[10.5px] font-mono text-slate-500">
                        <span>Expected {selectedCoin} receipt:</span>
                        <strong className="text-slate-800">
                          {(parseFloat(sidebarFundingAmt) / COIN_RATES[selectedCoin] || 0).toFixed(6)} {selectedCoin}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSimulatingHold || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) < 5}
                      onClick={() => handleGenerateNowPaymentsInvoice(sidebarFundingAmt)}
                      className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                    >
                      {isSimulatingHold ? (
                        <><RefreshCw className="h-4 w-4 animate-spin" /><span>Processing...</span></>
                      ) : (
                        <><Sparkles className="h-4 w-4" /><span>Generate Crypto Deposit Invoice</span></>
                      )}
                    </button>
                  </div>
                )}

                {depositMethod === 'WIRE' && (
                  <div className="space-y-4 font-sans text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 font-mono">
                      <div className="border-b border-slate-150 pb-2 mb-2 font-sans">
                        <h4 className="font-bold text-slate-800 uppercase text-[10px]">Wire Deposit Instructions</h4>
                        <p className="text-[10px] text-slate-400 leading-none mt-0.5">Include the memo reference exactly as shown when sending your wire</p>
                      </div>

                      <div className="flex justify-between">
                        <span>Beneficiary Bank:</span>
                        <strong className="text-slate-900">{wireSettings.bankName || 'YieldMax Escrow Bank NY, LLC'}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Beneficiary Name:</span>
                        <strong className="text-slate-900">{wireSettings.beneficiaryName || 'YieldMax FX Operations'}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Routing (ABA):</span>
                        <strong className="text-slate-900">{wireSettings.routingNumber || '021000021'}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Account Number:</span>
                        <strong className="text-slate-900 font-mono select-all">{wireSettings.accountNumber || '••••••••••'}</strong>
                      </div>
                      {wireSettings.swiftBic && (
                        <div className="flex justify-between">
                          <span>SWIFT / BIC:</span>
                          <strong className="text-slate-900">{wireSettings.swiftBic}</strong>
                        </div>
                      )}
                      {wireSettings.bankAddress && (
                        <div className="flex justify-between">
                          <span>Bank Address:</span>
                          <strong className="text-slate-900 text-right max-w-[60%]">{wireSettings.bankAddress}</strong>
                        </div>
                      )}
                      <div className="flex justify-between bg-emerald-50 p-2 border border-emerald-100 rounded-lg text-slate-950 font-bold font-sans">
                        <span>Memo / Reference:</span>
                        <strong className="select-all font-mono text-emerald-700">{act.id.slice(0,8).toUpperCase()}-WIRE</strong>
                      </div>
                    </div>

                    {/* Receipt Screenshot Upload */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <span className="font-extrabold text-slate-800 block text-[11px] uppercase tracking-wider">
                        Upload Wire Transfer Receipt / Screenshot
                      </span>
                      <div className="flex flex-col items-center justify-center p-4 border border-dashed border-slate-200 rounded-lg bg-white relative">
                        {screenshotFile ? (
                          <div className="text-center space-y-2 w-full">
                            <img src={screenshotPreview} className="max-h-40 mx-auto rounded-lg shadow-sm border border-slate-200" />
                            <div className="flex justify-center gap-2">
                              <span className="text-[10px] text-slate-500 truncate max-w-[200px] block font-mono">{screenshotFile.name}</span>
                              <button type="button" onClick={handleClearScreenshot} className="text-red-650 hover:text-red-800 font-bold text-[10px] cursor-pointer">Remove</button>
                            </div>
                          </div>
                        ) : (
                          <label className="cursor-pointer flex flex-col items-center justify-center space-y-1 py-4 w-full">
                            <Upload className="h-6 w-6 text-slate-400 animate-pulse" />
                            <span className="text-[10px] text-slate-500 font-bold">Select Receipt Photo (PNG, JPG)</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleFileChange}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSimulatingHold || !screenshotBase64 || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) < 50}
                      onClick={() => {
                        handleWireDepositNotice(sidebarFundingAmt, screenshotBase64);
                        handleClearScreenshot();
                      }}
                      className="w-full py-3 px-4 bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isSimulatingHold ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <span>Submit Wire Deposit Notice</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Withdrawal specific details layout */}
            {sidebarFlowType === 'WITHDRAWAL' && (
              <div className="space-y-4 font-sans text-xs text-slate-600">


                {withdrawalMethod === 'CRYPTO' && (
                  <div className="space-y-4">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <span className="font-extrabold text-slate-800 block">Crypto Asset Output Currency:</span>
                      <div className="grid grid-cols-3 gap-2">
                        {Object.keys(COIN_RATES).map((coin) => (
                          <button
                            key={coin}
                            type="button"
                            onClick={() => setSelectedCoin(coin)}
                            className={`py-2 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                              selectedCoin === coin ? 'border-emerald-600 bg-emerald-50 text-emerald-700 font-bold' : 'border-slate-200 text-slate-500 hover:bg-slate-50 bg-white'
                            }`}
                          >
                            <span className="block text-[11px] font-mono font-bold">{coin}</span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-150 space-y-2">
                        <div className="flex justify-between text-[11px] font-mono text-slate-500">
                          <span>Target Equivalence Rate:</span>
                          <strong className="text-slate-800">
                            {(parseFloat(sidebarFundingAmt) / COIN_RATES[selectedCoin] || 0).toFixed(6)} {selectedCoin}
                          </strong>
                        </div>

                        <div className="p-3 bg-white border border-slate-200 rounded-lg overflow-hidden text-ellipsis">
                          <span className="text-[10px] text-slate-400 block font-bold mb-1">Target Address Registry Link:</span>
                          {savedWallets?.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase()) ? (
                            <div className="flex items-center gap-1">
                              <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                              <strong className="font-mono text-[10px] break-all">
                                {savedWallets.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase())?.address}
                              </strong>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-rose-700">
                              <ShieldAlert className="h-4 w-4 shrink-0" />
                              <span className="font-medium text-[10.5px]">No active address linked for {selectedCoin}. Link address in Wallet Manager first.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSimulatingHold || !savedWallets?.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase()) || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) <= 0}
                      onClick={() => handleCryptoWithdrawal(sidebarFundingAmt)}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 font-extrabold text-white text-xs uppercase tracking-widest rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isSimulatingHold ? (
                        <><RefreshCw className="h-4 w-4 animate-spin" /><span>Submitting...</span></>
                      ) : (
                        <span>Submit Crypto Withdrawal</span>
                      )}
                    </button>
                  </div>
                )}

                {withdrawalMethod === 'WIRE' && (
                  <div className="space-y-4">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                      <h4 className="font-bold text-slate-800 pb-1 border-b border-slate-150 uppercase text-[10px]">Wire Beneficiary Linked Coordinates</h4>
                      {wireSettings.bankName ? (
                        <div className="space-y-1.5 font-mono">
                          <div className="flex justify-between">
                            <span className="font-sans">Beneficiary Bank:</span>
                            <strong className="text-slate-900">{wireSettings.bankName}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans">Account Beneficiary:</span>
                            <strong className="text-slate-900">{wireSettings.beneficiaryName}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans">Routing ABA Key:</span>
                            <strong className="text-slate-900">{wireSettings.routingNumber}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans font-bold">Account Registry Secure:</span>
                            <strong className="text-slate-800">•••• {wireSettings.accountNumber.slice(-4)}</strong>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-rose-700 px-1">
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          <span>Outbound wire coordinate keys are not defined. Configure this inside access Settings first.</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isSimulatingHold || !wireSettings.bankName || !sidebarFundingAmt || parseFloat(sidebarFundingAmt) <= 0}
                      onClick={() => handleWireWithdrawal(sidebarFundingAmt)}
                      className="w-full py-3 bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 font-extrabold text-white text-xs uppercase tracking-widest rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isSimulatingHold ? (
                        <><RefreshCw className="h-4 w-4 animate-spin" /><span>Submitting...</span></>
                      ) : (
                        <span>Submit Wire Withdrawal</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ─── Post-submit pending confirmation ─────────────────────── */}
            {fundingConfirm && (
              <div className="mt-2 rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-4 font-sans">
                <div className="flex items-start gap-3">
                  <span className="text-2xl mt-0.5">⏳</span>
                  <div>
                    <p className="font-extrabold text-amber-900 text-sm">
                      {fundingConfirm.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'} Submitted — Pending Approval
                    </p>
                    <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                      Your {fundingConfirm.type === 'DEPOSIT' ? 'deposit' : 'withdrawal'} request has been received and is
                      awaiting admin review. Your balance will update automatically once approved.
                      <strong className="block mt-1">Nothing happens if admin does not approve.</strong>
                    </p>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-amber-100 p-3.5 space-y-2 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Type</span>
                    <span className="font-bold text-slate-800">{fundingConfirm.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Method</span>
                    <span className="font-bold text-slate-800">{fundingConfirm.method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Amount</span>
                    <span className="font-bold text-emerald-700">${fundingConfirm.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between border-t border-amber-100 pt-2 mt-1">
                    <span className="text-slate-500 font-sans">Reference</span>
                    <span className="font-bold text-slate-800 select-all uppercase">{fundingConfirm.refCode}</span>
                  </div>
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
      )}

      {/* VIEW 3: DYNAMIC CHAT & SUPPORT FAQS */}
      {sidebarActiveTab === 'chat' && (
        <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col h-[520px]">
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
          <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-50 min-h-0" id="diagnostic-chat-box">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[80%] ${
                  msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl text-[12px] leading-relaxed ${
                    msg.sender === 'user'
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
          
          {/* SEC Direct profiling metadata */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3 mb-4 font-sans">
              <h3 className="font-extrabold text-slate-900 text-sm">Security Profile</h3>
              <p className="text-xs text-slate-450">Custodian configuration logs & standing credentials</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-150 flex justify-between">
                <span className="text-slate-450 font-sans font-semibold">Security Identifier ID:</span>
                <strong className="text-slate-900 select-all">{act.id}</strong>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-150 flex justify-between">
                <span className="text-slate-450 font-sans font-semibold">Route Code:</span>
                <strong className="text-slate-900 select-all">{act.clearing_account_id}</strong>
              </div>
            </div>
          </div>

          {/* Compliance change toggle */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 space-y-3">
            <div className="font-sans">
              <h3 className="font-extrabold text-slate-900 text-sm">Compliance</h3>
              <p className="text-xs text-slate-455">Force regulatory clearances flags changes to verify warning banners & trading limits hooks:</p>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-[9px] select-none text-slate-600 font-extrabold">
              {[
                { status: 'APPROVED', style: 'border-emerald-250 bg-emerald-50 text-emerald-800' },
                { status: 'PENDING_REVIEW', style: 'border-amber-250 bg-amber-50 text-amber-800' },
                { status: 'FLAGGED', style: 'border-red-250 bg-red-50 text-red-800' }
              ].map((btn) => (
                <button
                  key={btn.status}
                  type="button"
                  onClick={() => handleComplianceChange(btn.status)}
                  className={`py-2 rounded-lg border text-center transition-all cursor-pointer ${
                    act.compliance_status === btn.status ? btn.style + ' ring-2 ring-emerald-500' : 'border-slate-200 text-slate-500 bg-white hover:bg-slate-100'
                  }`}
                >
                  {btn.status.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Secure sandbox plaid link and reset database */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 space-y-4 font-sans">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">Plaid Links</h3>
              <p className="text-xs text-slate-455">Establish secure connections to mock bank credentials for deposits tests</p>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-xl select-none">🏦</span>
                <div>
                  <h4 className="font-extrabold text-slate-800 leading-none">{act.connected_bank?.name || 'Chase Online'}</h4>
                  <p className="text-[10px] text-slate-400 font-mono mt-1">{act.connected_bank?.type || 'Checking'} Account &bull; {act.connected_bank?.mask || '•••• 4291'}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlaidTriggerLink}
                className="py-1.5 px-3 bg-slate-900 hover:bg-black text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                Exchange Sandbox Token Route
              </button>
            </div>

            {/* Clear database button */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <div className="text-xs">
                <span className="font-extrabold text-slate-800 block">Reset database defaults</span>
                <span className="text-[10px] text-slate-450 block">Deletes local histories and resets balances to base configurations</span>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="py-2 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] border border-rose-200 rounded-lg transition-all cursor-pointer flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset Account Baseline</span>
              </button>
            </div>
          </div>

          {/* Wire Beneficiary setup parameters */}
          <div className="bg-white rounded-3xl shadow-[0_10px_40px_-5px_rgba(0,0,0,0.03)] p-6 space-y-4">
            <div className="font-sans border-b border-slate-100 pb-2">
              <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider text-[11px] font-mono flex items-center gap-1">
                <Sliders className="h-3.5 w-3.5 text-emerald-600" />
                <span>Connected Wallets</span>
              </h3>
              <p className="text-xs text-slate-450 mt-1">View your registered crypto custody wallets</p>
            </div>

            <div className="space-y-3 text-xs">
              {savedWallets && savedWallets.length > 0 ? (
                savedWallets.map((wal: any) => (
                  <div key={wal.id} className="border border-slate-100 rounded-xl p-3 bg-slate-50 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{wal.nickname}</span>
                      <p className="text-slate-500 font-mono text-[10px] mt-0.5">{wal.address}</p>
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-md">{wal.coin}</span>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 font-medium">
                  No wallets connected. Add a wallet in the Wallet tab.
                </div>
              )}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
