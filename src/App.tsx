import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  TrendingUp,
  ArrowRight,
  Menu,
  Percent,
  Info,
  Activity,
  Check,
  X,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  Send,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { auth, signInWithGoogle } from './utils/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  initUserData,
  subscribeUserData,
  updateBalances,
  updatePortfolio,
  addTransaction,
  addWallet,
  deleteWallet,
  addAdminRequest,
  UserData,
  Portfolio,
} from './utils/db';
import type { Account, Transaction, Wallet } from './types';
import DashboardSidebar from './components/DashboardSidebar';
import DashboardContent from './components/DashboardContent';
import TradingViewWidget from './components/TradingViewWidget';
import AdminPortal from './components/AdminPortal';
import { sendTelegramNotification } from './utils/telegram';
import { getLiveCoinRates, DEFAULT_COIN_RATES } from './utils/coingecko';

// Static reference price — live chart is provided by TradingView
const TSLA_PRICE = 214.50;

// Default bank options for Plaid simulation
const DEFAULT_BANKS = [
  { id: 'bank-1', name: 'Chase Bank', mask: '•••• 4291', type: 'Checking' },
  { id: 'bank-2', name: 'Bank of America', mask: '•••• 8820', type: 'Savings' },
  { id: 'bank-3', name: 'Fidelity Cash Hub', mask: '•••• 1954', type: 'Brokerage Link' },
];

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [coinRates, setCoinRates] = useState<Record<string, number>>(DEFAULT_COIN_RATES);

  // ── Auth ─────────────────────────────────────────────────────────────────
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // ── Page routing ──────────────────────────────────────────────────────────
  const [currentPage, _setCurrentPage] = useState<'landing' | 'onboarding' | 'dashboard' | 'login' | 'admin'>('landing');
  const [sidebarActiveTab, _setSidebarActiveTab] = useState<'portfolio' | 'funding' | 'wallet' | 'chat' | 'settings'>('portfolio');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // ── UI feedback ───────────────────────────────────────────────────────────
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // ── Trade desk ────────────────────────────────────────────────────────────
  const [activeExecuteTab, setActiveExecuteTab] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState('Market Order');
  const [investMode, setInvestMode] = useState<'AMOUNT' | 'SHARES'>('AMOUNT');
  const [inputValue, setInputValue] = useState('500.00');
  const [reviewOrderModal, setReviewOrderModal] = useState(false);

  // ── Funding desk ──────────────────────────────────────────────────────────
  const [sidebarFlowType, setSidebarFlowType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [depositMethod, setDepositMethod] = useState<'NOWPAYMENTS' | 'WIRE'>('NOWPAYMENTS');
  const [withdrawalMethod, setWithdrawalMethod] = useState<'CRYPTO' | 'WIRE'>('CRYPTO');
  const [sidebarFundingAmt, setSidebarFundingAmt] = useState('500.00');
  const [selectedCoin, setSelectedCoin] = useState('BTC');
  const [isProcessing, setIsProcessing] = useState(false);

  // ── Post-submit funding confirmation (shown after deposit/withdrawal submitted) ──
  const [fundingConfirm, setFundingConfirm] = useState<{
    type: 'DEPOSIT' | 'WITHDRAWAL';
    method: string;
    amount: number;
    refCode: string;
  } | null>(null);

  // ── NOWPayments invoice ───────────────────────────────────────────────────
  const [npInvoiceModalOpen, setNpInvoiceModalOpen] = useState(false);
  const [npInvoiceAmountUsd, setNpInvoiceAmountUsd] = useState(0);
  const [npInvoiceCoin, setNpInvoiceCoin] = useState('BTC');
  const [npInvoiceAddress, setNpInvoiceAddress] = useState('');
  const [npInvoiceStatus, setNpInvoiceStatus] = useState<'AWAITING' | 'CONFIRMING' | 'SUCCESS'>('AWAITING');

  // ── Settings ──────────────────────────────────────────────────────────────
  const [cryptoSettings, setCryptoSettings] = useState<Record<string, string>>({
    BTC: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    ETH: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    USDT: 'TR7NHqjkYnW3thTZbXcY2ywsT4Wa343Jt9',
    USDC: '0x89205A3A3b2A6ADF56747dD74D762B344D121B3A',
    LTC: 'LNTBfks7H4R3vVptxL3D2j8cAt8p5t84P3',
    DOGE: 'D7A1G7XpFTzL8Z7X5gTfH6SLmv7DivfNa9',
  });
  const [tempCryptoSettings, setTempCryptoSettings] = useState(cryptoSettings);
  const [wireSettings, setWireSettings] = useState<Record<string, string>>({
    bankName: 'Chase Bank N.A.',
    routingNumber: '021000021',
    accountNumber: '1234567890',
    swiftBic: 'CHASUS33XXX',
    beneficiaryName: 'John Doe',
    bankAddress: '270 Park Ave, New York, NY 10017',
  });
  const [tempWireSettings, setTempWireSettings] = useState(wireSettings);

  // ── Plaid modal ───────────────────────────────────────────────────────────
  const [showPlaidModal, setShowPlaidModal] = useState(false);
  const [plaidStep, setPlaidStep] = useState<'select' | 'connecting' | 'success'>('select');
  const [plaidSelectedBank, setPlaidSelectedBank] = useState('Chase Bank');

  // ── Landing page ──────────────────────────────────────────────────────────
  const [isLandingSidebarOpen, setIsLandingSidebarOpen] = useState(false);
  const [landingActivePage, setLandingActivePage] = useState<'home' | 'about' | 'contact'>('home');

  // ── Contact form ──────────────────────────────────────────────────────────
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactCategory, setContactCategory] = useState('general');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactTicketId, setContactTicketId] = useState('');

  // ── Support chat ──────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState<{ id: string; sender: 'user' | 'bot'; text: string; time: string }[]>([
    {
      id: 'msg-1',
      sender: 'bot',
      text: 'Hello! Welcome to TSLA Trade Operations Support. Ask me anything about your stock positions, available cash, or pending settlements.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTypingSupport, setIsTypingSupport] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // ── Onboarding form ───────────────────────────────────────────────────────
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [onboardingFirstName, setOnboardingFirstName] = useState('');
  const [onboardingLastName, setOnboardingLastName] = useState('');
  const [onboardingEmail, setOnboardingEmail] = useState('');
  const [onboardingPassword, setOnboardingPassword] = useState('');
  const [onboardingShowPassword, setOnboardingShowPassword] = useState(false);
  const [onboardingDob, setOnboardingDob] = useState('');
  const [onboardingAddress, setOnboardingAddress] = useState('');
  const [onboardingSsn, setOnboardingSsn] = useState('');

  // ── Login form ────────────────────────────────────────────────────────────
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrorMessage, setLoginErrorMessage] = useState<string | null>(null);
  const [loginIsLoading, setLoginIsLoading] = useState(false);

  // ─── Firebase Auth listener ───────────────────────────────────────────────
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (user) {
        await initUserData(user.uid);
      }
    });
    return unsub;
  }, []);

  // ─── Subscribe to Firestore data when logged in ───────────────────────────
  useEffect(() => {
    if (!firebaseUser) {
      setUserData(null);
      return;
    }
    const unsub = subscribeUserData(firebaseUser.uid, setUserData);
    return unsub;
  }, [firebaseUser]);

  // ─── Chat scroll ──────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTypingSupport]);

  // ─── Fetch live crypto rates from CoinGecko ────────────────────────────────
  useEffect(() => {
    let active = true;
    const fetchRates = async () => {
      const rates = await getLiveCoinRates();
      if (active) {
        setCoinRates(rates);
      }
    };
    fetchRates();
    const interval = setInterval(fetchRates, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // ─── Route sync ───────────────────────────────────────────────────────────
  const setCurrentPage = (val: 'landing' | 'onboarding' | 'dashboard' | 'login' | 'admin') => {
    _setCurrentPage(val);
    if (val === 'landing') navigate('/landing');
    else if (val === 'onboarding') navigate('/onboarding');
    else if (val === 'login') navigate('/login');
    else if (val === 'admin') navigate('/admin');
    else if (val === 'dashboard') {
      const sub = sidebarActiveTab === 'portfolio' ? '' : `/${sidebarActiveTab}`;
      navigate(`/dashboard${sub}`);
    }
  };

  const setSidebarActiveTab = (val: typeof sidebarActiveTab) => {
    _setSidebarActiveTab(val);
    if (currentPage === 'dashboard') {
      navigate(`/dashboard${val === 'portfolio' ? '' : `/${val}`}`);
    }
  };

  useEffect(() => {
    const isLoggedIn = !!firebaseUser;
    const path = location.pathname;
    if (path === '/google-auth') return;
    if (path === '/admin') { _setCurrentPage('admin'); return; }

    if (path.startsWith('/dashboard') && !isLoggedIn) {
      navigate('/login', { replace: true });
      return;
    }
    if (['/login', '/onboarding', '/landing', '/'].includes(path) && isLoggedIn) {
      navigate('/dashboard', { replace: true });
      return;
    }

    if (path === '/' || path === '/landing') _setCurrentPage('landing');
    else if (path === '/login') _setCurrentPage('login');
    else if (path === '/onboarding') _setCurrentPage('onboarding');
    else if (path.startsWith('/dashboard')) {
      _setCurrentPage('dashboard');
      const sub = path.split('/')[2];
      const valid = ['portfolio', 'funding', 'wallet', 'chat', 'settings'];
      _setSidebarActiveTab((sub && valid.includes(sub) ? sub : 'portfolio') as typeof sidebarActiveTab);
    }
  }, [location.pathname, firebaseUser]);

  // ─── Auth handlers ────────────────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut(auth);
    setUserData(null);
    _setCurrentPage('landing');
    navigate('/landing');
  };

  const handleGoogleLogin = async () => {
    setLoginIsLoading(true);
    setLoginErrorMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        await initUserData(user.uid);
        setCurrentPage('dashboard');
      }
    } catch {
      setLoginErrorMessage('Google sign-in failed. Please try again.');
    } finally {
      setLoginIsLoading(false);
    }
  };

  // ─── Order handlers ───────────────────────────────────────────────────────
  const currentValNum = parseFloat(inputValue) || 0;
  const estimatedSharesText = investMode === 'AMOUNT' ? (currentValNum / TSLA_PRICE).toFixed(4) : '0.0000';
  const estimatedCostText = investMode === 'SHARES'
    ? `$${(currentValNum * TSLA_PRICE).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
    : '$0.00';

  const executeBuyOrder = async () => {
    if (!userData || !firebaseUser) return;
    setReviewOrderModal(false);
    setErrorMessage(null);

    const amountToSpend = investMode === 'AMOUNT' ? currentValNum : currentValNum * TSLA_PRICE;
    if (amountToSpend <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    if (amountToSpend > userData.account.balances.buying_power) {
      setErrorMessage(`Insufficient buying power. Available: $${userData.account.balances.buying_power.toFixed(2)}`);
      return;
    }

    const sharesBought = amountToSpend / TSLA_PRICE;
    const { tsla_shares, avg_price } = userData.portfolio;
    const newShares = tsla_shares + sharesBought;
    const newAvg = (tsla_shares * avg_price + amountToSpend) / newShares;
    const newBalances = {
      ...userData.account.balances,
      cash_settled: userData.account.balances.cash_settled - amountToSpend,
      buying_power: userData.account.balances.buying_power - amountToSpend,
    };

    await Promise.all([
      updatePortfolio(firebaseUser.uid, { tsla_shares: newShares, avg_price: newAvg }),
      updateBalances(firebaseUser.uid, newBalances),
      addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'WITHDRAWAL', // Buying stock withdraws cash from balance
        amount: amountToSpend,
        status: 'SETTLED',
        timestamp: new Date().toISOString(),
        bankToken: 'tsla-buy',
      }),
    ]);
    setSuccessMessage(`Buy confirmed: ${sharesBought.toFixed(4)} TSLA shares purchased.`);
    setInputValue('');
  };

  const executeSellOrder = async () => {
    if (!userData || !firebaseUser) return;
    setReviewOrderModal(false);
    setErrorMessage(null);

    const sharesToSell = investMode === 'SHARES' ? currentValNum : currentValNum / TSLA_PRICE;
    if (sharesToSell <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    if (sharesToSell > userData.portfolio.tsla_shares) {
      setErrorMessage(`Insufficient shares. You hold ${userData.portfolio.tsla_shares.toFixed(4)} TSLA.`);
      return;
    }

    const proceeds = sharesToSell * TSLA_PRICE;
    const newShares = userData.portfolio.tsla_shares - sharesToSell;
    const newBalances = {
      ...userData.account.balances,
      cash_settled: userData.account.balances.cash_settled + proceeds,
      buying_power: userData.account.balances.buying_power + proceeds,
    };

    await Promise.all([
      updatePortfolio(firebaseUser.uid, { ...userData.portfolio, tsla_shares: newShares }),
      updateBalances(firebaseUser.uid, newBalances),
      addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'DEPOSIT', // Selling stock deposits cash to balance
        amount: proceeds,
        status: 'SETTLED',
        timestamp: new Date().toISOString(),
        bankToken: 'tsla-sell',
      }),
    ]);
    setSuccessMessage(`Sell confirmed: ${sharesToSell.toFixed(4)} TSLA sold for $${proceeds.toFixed(2)}.`);
    setInputValue('');
  };

  // ─── Funding handlers ─────────────────────────────────────────────────────
  const handleBankingDeposit = async (customAmt?: string) => {
    if (!userData || !firebaseUser || isProcessing) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount < 5) { setErrorMessage('Minimum deposit is $5.00.'); return; }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const newBalances = {
        ...userData.account.balances,
        cash_settled: userData.account.balances.cash_settled + amount,
        buying_power: userData.account.balances.buying_power + amount,
      };
      await Promise.all([
        updateBalances(firebaseUser.uid, newBalances),
        addTransaction(firebaseUser.uid, {
          account_id: firebaseUser.uid,
          type: 'DEPOSIT',
          amount,
          status: 'SETTLED',
          timestamp: new Date().toISOString(),
          bankToken: userData.account.connected_bank?.id ?? 'bank-1',
        }),
      ]);
      setSuccessMessage(`Deposit of $${amount.toFixed(2)} credited successfully.`);
      setSidebarFundingAmt('500.00');
    } catch {
      setErrorMessage('Deposit failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBankingWithdrawal = async (customAmt?: string) => {
    if (!userData || !firebaseUser || isProcessing) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    if (amount > userData.account.balances.cash_settled) {
      setErrorMessage(`Insufficient settled cash. Available: $${userData.account.balances.cash_settled.toFixed(2)}`);
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const newBalances = {
        ...userData.account.balances,
        cash_settled: userData.account.balances.cash_settled - amount,
        buying_power: userData.account.balances.buying_power - amount,
      };
      await Promise.all([
        updateBalances(firebaseUser.uid, newBalances),
        addTransaction(firebaseUser.uid, {
          account_id: firebaseUser.uid,
          type: 'WITHDRAWAL',
          amount,
          status: 'PENDING',
          timestamp: new Date().toISOString(),
          bankToken: userData.account.connected_bank?.id ?? 'bank-1',
        }),
      ]);
      setSuccessMessage(`Withdrawal of $${amount.toFixed(2)} submitted.`);
      setSidebarFundingAmt('500.00');
    } catch {
      setErrorMessage('Withdrawal failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCryptoWithdrawal = async (customAmt?: string) => {
    if (!userData || !firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    if (amount > userData.account.balances.cash_settled) {
      setErrorMessage(`Insufficient settled cash: $${userData.account.balances.cash_settled.toFixed(2)} available.`);
      return;
    }
    const wallet = userData.wallets.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase());
    if (!wallet) {
      setErrorMessage(`No ${selectedCoin} wallet linked. Add one in Wallet Manager.`);
      return;
    }

    setIsProcessing(true);
    try {
      // ⚠️ Balance is NOT deducted here. It is deducted only when admin approves.
      const txId = await addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'WITHDRAWAL',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        bankToken: `crypto-${selectedCoin.toLowerCase()}`,
        withdrawalAddress: wallet.address,
      });

      await addAdminRequest({
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'anonymous',
        transactionId: txId,
        type: 'WITHDRAWAL',
        method: 'CRYPTO',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        withdrawalAddress: wallet.address,
      });

      const msg = `📤 <b>New Crypto Withdrawal Request</b>\n\n` +
                  `• <b>User:</b> ${firebaseUser.email}\n` +
                  `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                  `• <b>Coin:</b> ${selectedCoin}\n` +
                  `• <b>Address:</b> <code>${wallet.address}</code>\n` +
                  `• <b>Status:</b> PENDING — awaiting admin approval\n` +
                  `• <b>Date:</b> ${new Date().toLocaleString()}`;
      await sendTelegramNotification(msg);

      setFundingConfirm({ type: 'WITHDRAWAL', method: `Crypto (${selectedCoin})`, amount, refCode: txId.slice(0, 8).toUpperCase() });
      setSidebarFundingAmt('500.00');
    } catch (e: any) {
      setErrorMessage(e.message || 'Error processing crypto withdrawal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleWireWithdrawal = async (customAmt?: string) => {
    if (!userData || !firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    if (amount > userData.account.balances.cash_settled) {
      setErrorMessage(`Insufficient settled cash: $${userData.account.balances.cash_settled.toFixed(2)} available.`);
      return;
    }
    if (!wireSettings.bankName || !wireSettings.accountNumber) {
      setErrorMessage('Configure wire beneficiary details in Settings first.');
      return;
    }

    setIsProcessing(true);
    try {
      // ⚠️ Balance is NOT deducted here. It is deducted only when admin approves.
      const txId = await addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'WITHDRAWAL',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        bankToken: 'wire',
        wireBankName: wireSettings.bankName,
        wireRouting: wireSettings.routingNumber,
        wireAccount: wireSettings.accountNumber,
        wireBeneficiary: wireSettings.beneficiaryName,
      });

      await addAdminRequest({
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'anonymous',
        transactionId: txId,
        type: 'WITHDRAWAL',
        method: 'WIRE',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        wireBankName: wireSettings.bankName,
        wireRouting: wireSettings.routingNumber,
        wireAccount: wireSettings.accountNumber,
        wireBeneficiary: wireSettings.beneficiaryName,
      });

      const msg = `📤 <b>New Bank Wire Withdrawal Request</b>\n\n` +
                  `• <b>User:</b> ${firebaseUser.email}\n` +
                  `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                  `• <b>Bank Name:</b> ${wireSettings.bankName}\n` +
                  `• <b>Beneficiary:</b> ${wireSettings.beneficiaryName}\n` +
                  `• <b>Routing:</b> <code>${wireSettings.routingNumber}</code>\n` +
                  `• <b>Account:</b> <code>${wireSettings.accountNumber}</code>\n` +
                  `• <b>Status:</b> PENDING — awaiting admin approval\n` +
                  `• <b>Date:</b> ${new Date().toLocaleString()}`;
      await sendTelegramNotification(msg);

      setFundingConfirm({ type: 'WITHDRAWAL', method: 'Bank Wire', amount, refCode: txId.slice(0, 8).toUpperCase() });
      setSidebarFundingAmt('500.00');
    } catch (e: any) {
      setErrorMessage(e.message || 'Error processing bank wire withdrawal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateNowPaymentsInvoice = async (customAmt?: string) => {
    if (!userData || !firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount < 5) { setErrorMessage('Minimum deposit is $5.00.'); return; }

    setIsProcessing(true);
    try {
      // Create PENDING transaction — balance credited only after admin approval
      const txId = await addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'DEPOSIT',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        bankToken: `crypto-${selectedCoin.toLowerCase()}`,
      });

      await addAdminRequest({
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'anonymous',
        transactionId: txId,
        type: 'DEPOSIT',
        method: 'CRYPTO',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
      });

      // Open the NOWPayments invoice modal to show deposit address
      const addresses: Record<string, string> = {
        BTC: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        ETH: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
        USDT: 'TR7NHqjkYnW3thTZbXcY2ywsT4Wa343Jt9',
        USDC: '0x89205A3A3b2A6ADF56747dD74D762B344D121B3A',
        LTC: 'LNTBfks7H4R3vVptxL3D2j8cAt8p5t84P3',
        DOGE: 'D7A1G7XpFTzL8Z7X5gTfH6SLmv7DivfNa9',
      };
      setNpInvoiceAmountUsd(amount);
      setNpInvoiceCoin(selectedCoin);
      setNpInvoiceAddress(addresses[selectedCoin] ?? '');
      setNpInvoiceStatus('AWAITING');
      setNpInvoiceModalOpen(true);

      const msg = `⚡ <b>New Crypto Deposit Invoice</b>\n\n` +
                  `• <b>User:</b> ${firebaseUser.email}\n` +
                  `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                  `• <b>Coin:</b> ${selectedCoin}\n` +
                  `• <b>Ref:</b> <code>${txId.slice(0, 8).toUpperCase()}-NP</code>\n` +
                  `• <b>Status:</b> AWAITING PAYMENT\n` +
                  `• <b>Date:</b> ${new Date().toLocaleString()}`;
      await sendTelegramNotification(msg);
    } catch (e: any) {
      setErrorMessage(e.message || 'Error generating deposit invoice.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleWireDepositNotice = async (customAmt?: string, screenshotBase64?: string) => {
    if (!userData || !firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount < 50) { setErrorMessage('Wire minimum is $50.00.'); return; }

    setIsProcessing(true);
    try {
      const txId = await addTransaction(firebaseUser.uid, {
        account_id: firebaseUser.uid,
        type: 'DEPOSIT',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        bankToken: 'wire',
        screenshotBase64,
      });

      await addAdminRequest({
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'anonymous',
        transactionId: txId,
        type: 'DEPOSIT',
        method: 'WIRE',
        amount,
        status: 'PENDING',
        timestamp: new Date().toISOString(),
        screenshotBase64,
      });

      const refCode = `${txId.slice(0, 8).toUpperCase()}-WIRE`;
      const msg = `⚡ <b>New Wire Deposit Notice</b>\n\n` +
                  `• <b>User:</b> ${firebaseUser.email}\n` +
                  `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
                  `• <b>Memo Reference:</b> <code>${refCode}</code>\n` +
                  `• <b>Status:</b> PENDING — awaiting admin verification\n` +
                  `• <b>Date:</b> ${new Date().toLocaleString()}`;
      await sendTelegramNotification(msg, screenshotBase64);

      setFundingConfirm({ type: 'DEPOSIT', method: 'Bank Wire', amount, refCode });
      setSidebarFundingAmt('500.00');
    } catch (e: any) {
      setErrorMessage(e.message || 'Error registering wire notice.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCryptoDepositComplete = async () => {
    if (!userData || !firebaseUser) return;
    setNpInvoiceStatus('CONFIRMING');
    setTimeout(async () => {
      const newBalances = {
        ...userData.account.balances,
        cash_settled: userData.account.balances.cash_settled + npInvoiceAmountUsd,
        buying_power: userData.account.balances.buying_power + npInvoiceAmountUsd,
      };
      await Promise.all([
        updateBalances(firebaseUser.uid, newBalances),
        addTransaction(firebaseUser.uid, {
          account_id: firebaseUser.uid,
          type: 'DEPOSIT',
          amount: npInvoiceAmountUsd,
          status: 'SETTLED',
          timestamp: new Date().toISOString(),
          bankToken: `crypto-${npInvoiceCoin.toLowerCase()}`,
        }),
      ]);
      setNpInvoiceStatus('SUCCESS');
      setTimeout(() => {
        setNpInvoiceModalOpen(false);
        setSuccessMessage(`$${npInvoiceAmountUsd.toFixed(2)} deposited via ${npInvoiceCoin}.`);
      }, 1200);
    }, 1500);
  };

  // ─── Wallet handlers ──────────────────────────────────────────────────────
  const handleAddWallet = async (nickname: string, coin: string, address: string) => {
    if (!firebaseUser) return;
    await addWallet(firebaseUser.uid, { nickname, coin, address, timestamp: new Date().toISOString() });
    setSuccessMessage(`${coin} wallet linked successfully.`);
  };

  const handleDeleteWallet = async (id: string) => {
    if (!firebaseUser) return;
    await deleteWallet(firebaseUser.uid, id);
    setSuccessMessage('Wallet removed.');
  };

  // ─── Settings handlers ────────────────────────────────────────────────────
  const handleSaveCryptoWithdrawalAddresses = () => {
    setCryptoSettings(tempCryptoSettings);
    setSuccessMessage('Crypto withdrawal addresses saved.');
  };

  const handleSaveWireSettings = () => {
    setWireSettings(tempWireSettings);
    setSuccessMessage('Wire settings saved.');
  };

  const handleComplianceChange = async (newStatus: string) => {
    if (!userData || !firebaseUser) return;
    await updateBalances(firebaseUser.uid, { ...userData.account.balances });
    // Update compliance via account doc
    const { updateAccount } = await import('./utils/db');
    await updateAccount(firebaseUser.uid, { compliance_status: newStatus as Account['compliance_status'] });
    setSuccessMessage(`Compliance status updated to ${newStatus}.`);
  };

  // ─── Plaid handler ────────────────────────────────────────────────────────
  const handlePlaidTriggerLink = (onComplete?: () => void) => {
    setPlaidStep('connecting');
    setShowPlaidModal(true);
    setTimeout(() => {
      setPlaidStep('success');
      setTimeout(() => {
        setShowPlaidModal(false);
        if (onComplete) onComplete();
      }, 1500);
    }, 1800);
  };

  // ─── Chat handler ─────────────────────────────────────────────────────────
  const handleSendChatMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || !userData) return;

    const userMsg = chatInput.trim();
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatMessages(prev => [...prev, { id: `msg-${Date.now()}`, sender: 'user', text: userMsg, time: now }]);
    setChatInput('');
    setIsTypingSupport(true);

    setTimeout(() => {
      const q = userMsg.toLowerCase();
      let reply = "I'm here to help with balances, trading, or funding questions. Use the Funding Desk tab to deposit or withdraw.";
      if (q.includes('balance') || q.includes('cash')) {
        reply = `Settled cash: $${userData.account.balances.cash_settled.toLocaleString('en-US', { minimumFractionDigits: 2 })} | Buying power: $${userData.account.balances.buying_power.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
      } else if (q.includes('tsla') || q.includes('shares') || q.includes('portfolio')) {
        const val = userData.portfolio.tsla_shares * TSLA_PRICE;
        reply = `You hold ${userData.portfolio.tsla_shares.toFixed(4)} TSLA shares worth ~$${val.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`;
      } else if (q.includes('deposit')) {
        reply = "Use the Funding Desk → Deposit tab to add cash via ACH, crypto, or wire.";
      } else if (q.includes('withdraw')) {
        reply = "Use the Funding Desk → Withdrawal tab. Only settled cash is withdrawable.";
      } else if (q.includes('hello') || q.includes('hi')) {
        reply = "Hello! How can I help you today?";
      }
      setChatMessages(prev => [...prev, { id: `msg-${Date.now()}`, sender: 'bot', text: reply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      setIsTypingSupport(false);
    }, 700);
  };

  // ─── Derived values ───────────────────────────────────────────────────────
  const act = userData?.account;
  const portfolio = userData?.portfolio ?? { tsla_shares: 0, avg_price: 0 };
  const currentTotalMarketValue = portfolio.tsla_shares * TSLA_PRICE;
  const currentTotalReturn = currentTotalMarketValue - portfolio.tsla_shares * portfolio.avg_price;
  const currentTotalReturnValuePercent = portfolio.avg_price > 0
    ? (currentTotalReturn / (portfolio.tsla_shares * portfolio.avg_price)) * 100 : 0;
  const currentPortfolioTotalValue = (act?.balances.cash_settled ?? 0) + currentTotalMarketValue;

  // ─── Loading screen ───────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-2">
          <RefreshCw className="h-6 w-6 text-[#A81C24] animate-spin" />
          <p className="text-xs text-slate-500 font-mono">Connecting...</p>
        </div>
      </div>
    );
  }

  // Wait for Firestore data after login before rendering dashboard
  if (firebaseUser && !userData && currentPage === 'dashboard') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-2">
          <RefreshCw className="h-6 w-6 text-[#A81C24] animate-spin" />
          <p className="text-xs text-slate-500 font-mono">Loading your portfolio...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#111827] font-sans selection:bg-red-500/10 selection:text-[#A81C24] flex flex-col pb-12" id="dashboard-canvas">

      {/* ================================================================= */}
      {/* LANDING PAGE                                                        */}
      {/* ================================================================= */}
      {currentPage === 'landing' && (
        <div className="flex-1 flex flex-col bg-white select-text">

          {/* Landing Side-Drawer */}
          <AnimatePresence>
            {isLandingSidebarOpen && (
              <>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }}
                  onClick={() => setIsLandingSidebarOpen(false)}
                  className="fixed inset-0 bg-black z-50 cursor-pointer" />
                <motion.div initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                  className="fixed top-0 bottom-0 left-0 w-80 bg-white border-r border-slate-200 z-50 shadow-2xl flex flex-col p-6 overflow-y-auto">
                  <div className="flex justify-between items-center pb-4 border-b border-slate-100 select-none">
                    <span className="font-bold text-[#A81C24] uppercase tracking-tight text-sm font-sans flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4" /><span>TSLA TRADE DESK</span>
                    </span>
                    <button type="button" onClick={() => setIsLandingSidebarOpen(false)}
                      className="p-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold cursor-pointer transition-colors">✕</button>
                  </div>
                  <div className="flex-1 py-8 space-y-4">
                    <span className="text-[9px] font-mono font-black text-slate-400 uppercase tracking-widest block select-none">Navigation Channels</span>
                    {(['home', 'about', 'contact'] as const).map((page, i) => (
                      <button key={page} type="button"
                        onClick={() => { setLandingActivePage(page); setIsLandingSidebarOpen(false); }}
                        className={`w-full p-3 rounded-xl border text-left font-bold text-xs uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer ${landingActivePage === page ? 'bg-[#A81C24] text-white border-red-500 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                        <span>{['🏠 Home', 'ℹ️ About Us', '✉️ Contact Us'][i]}</span>
                        <span className="text-[10px] font-mono text-slate-400">0{i + 1}</span>
                      </button>
                    ))}
                    <div className="h-px bg-slate-200 my-6" />
                    <span className="text-[9px] font-mono font-black text-slate-400 uppercase tracking-widest block select-none">Market Interaction</span>
                    <button type="button" onClick={() => { setCurrentPage('dashboard'); setIsLandingSidebarOpen(false); }}
                      className="w-full p-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-left font-bold text-xs uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer">
                      <span>📈 Real-Time TSLA Price</span><ArrowRight className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); setIsLandingSidebarOpen(false); }}
                      className="w-full p-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-left font-bold text-xs uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer">
                      <span>⚡ Open Trading Wallet</span><Check className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="pt-4 border-t border-slate-150 select-none text-center">
                    <p className="text-[9px] font-mono text-slate-400">APEX LEDGER TECHNOLOGY CORP</p>
                    <p className="text-[8px] font-mono text-slate-300">CALIFORNIA | REVISION 2026</p>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Header */}
          <header className="sticky top-0 z-40 bg-[#A81C24] text-white px-4 md:px-8 py-4 flex items-center justify-between shadow-sm select-none">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setIsLandingSidebarOpen(true)}
                className="p-1.5 px-3 bg-white text-slate-900 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer font-sans shadow-sm hover:bg-slate-50">
                <Menu className="h-4 w-4" /><span>MENU</span>
              </button>
              <div className="flex items-center gap-3 select-none">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 border border-white/20 flex items-center justify-center shadow-lg shrink-0 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
                  <TrendingUp className="h-5 w-5 text-white relative z-10" strokeWidth={3} />
                </div>
                <div className="hidden sm:block">
                  <span className="font-sans font-black text-sm tracking-tight block uppercase text-white">YieldMax FX</span>
                  <span className="text-[9px] font-mono tracking-widest text-red-200 opacity-90 font-medium uppercase mt-0.5 block">High-Yield Stocks</span>
                </div>
              </div>
              <div className="hidden md:flex items-center gap-6 ml-6 font-sans text-xs font-bold uppercase tracking-wider">
                {(['home', 'about', 'contact'] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setLandingActivePage(p)}
                    className={`hover:text-white transition-colors cursor-pointer ${landingActivePage === p ? 'text-white border-b border-white pb-0.5' : 'text-slate-300'}`}>
                    {p === 'home' ? 'Home' : p === 'about' ? 'About Us' : 'Contact Us'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1 sm:hidden">
              <span className="font-extrabold text-sm tracking-tight uppercase leading-none font-sans">YieldMax FX</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => { setCurrentPage('login'); setLoginErrorMessage(''); }}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl font-bold font-sans text-[11px] uppercase tracking-wider text-white transition-all cursor-pointer">SIGN IN</button>
              <button type="button" onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); }}
                className="px-4 py-2 bg-white hover:bg-slate-100 rounded-xl font-bold font-sans text-[11px] uppercase tracking-wider text-emerald-700 transition-all shadow-sm cursor-pointer">GET STARTED</button>
            </div>
          </header>

          {/* Home page */}
          {landingActivePage === 'home' && (
            <>
              <div className="bg-[#A81C24] text-white overflow-hidden py-12 md:py-20 relative px-4 md:px-8 border-b border-slate-200">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-12 xl:col-span-7 space-y-6">
                    <div className="inline-flex items-center gap-1.5 bg-red-950/40 border border-red-400/20 px-3.5 py-1 rounded-full font-mono text-[10px] uppercase font-bold tracking-wider select-none">
                      <span className="animate-pulse bg-emerald-400 h-2 w-2 rounded-full inline-block" />
                      <span>Instant Fractional Trading</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-white leading-tight tracking-tight uppercase font-sans">Own Tesla Shares with Zero Commissions</h1>
                    <p className="text-sm sm:text-base text-red-100 font-medium max-w-2xl leading-relaxed font-sans">
                      Invest in the future of mobility with as little as $1. A focused, high-performance platform for TSLA stock, built with institutional-grade security for serious, single-stock wealth building.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 pt-4">
                      <button type="button" onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); }}
                        className="px-8 py-4 bg-white hover:bg-slate-50 text-slate-900 border border-slate-100 shadow-sm transition-all rounded-xl text-center cursor-pointer font-bold uppercase tracking-wider text-xs font-sans">Get Started Instantly</button>
                      <button type="button" onClick={() => setCurrentPage('dashboard')}
                        className="px-8 py-4 bg-[#A81C24] hover:bg-red-700 text-white border border-red-500 shadow-sm transition-all rounded-xl text-center cursor-pointer font-bold uppercase tracking-wider text-xs font-sans">View Real-Time $TSLA Price</button>
                    </div>
                    <p className="text-[10px] text-red-200/90 font-mono italic select-none pt-2 font-bold tracking-wider">★ BUILT FOR PRECISION AND CLARITY. JOIN MILLIONS OF FOCUSED INVESTORS.</p>
                  </div>
                  <div className="lg:col-span-12 xl:col-span-5 relative w-full flex justify-center pt-6 xl:pt-0">
                    <div className="w-full max-w-md bg-white border border-slate-150 rounded-3xl p-3 shadow-lg hover:scale-[1.02] transition-all duration-500 relative overflow-hidden group">
                      <div className="aspect-[4/3] rounded-2xl overflow-hidden relative bg-slate-900 border border-slate-800">
                        <img src="/src/assets/images/tesla_holding_1781371029055.jpg" alt="Modern Tesla Vehicle Interface" referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-[4000ms]" />
                        <div className="absolute inset-0 bg-gradient-to-t from-red-950/70 via-transparent to-transparent pointer-events-none" />
                        <div className="absolute bottom-4 left-4 right-4 bg-slate-950/80 backdrop-blur-md border border-white/10 p-2.5 rounded-xl text-[9px] text-slate-300 select-none flex justify-between items-center font-sans font-medium uppercase">
                          <div><span className="font-bold text-white block">Visual Asset: Model S Platform</span><span>Source: Apex Direct Clearance Registry</span></div>
                          <span className="text-emerald-400 font-bold tracking-wider">● LIVE POWER</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 py-14 md:py-20 px-4 md:px-8 border-b border-slate-200">
                <div className="max-w-7xl mx-auto space-y-12">
                  <div className="text-center space-y-3 select-none">
                    <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight uppercase font-sans">Why Choose TSLA Trade?</h2>
                    <div className="w-16 h-1 mt-1 bg-[#A81C24] mx-auto rounded-full" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 pt-4">
                    {[
                      { icon: Activity, title: 'Focused Performance', desc: "We've streamlined the trading process specifically for TSLA, with instant execution and direct underlying clearing partnership." },
                      { icon: TrendingUp, title: 'Trade Fractional Block', desc: 'Invest absolute dollar amounts. Settle instantly. Maximize capital utilization with premium high-trust wire routing.' },
                      { icon: Percent, title: 'Direct Bank Link', desc: 'Open an account quickly, link checking accounts instantly, and access real-time trading power within under 5 minutes.' },
                    ].map(({ icon: Icon, title, desc }) => (
                      <div key={title} className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md hover:scale-[1.01] transition-all flex flex-col justify-between space-y-5">
                        <div className="space-y-3.5">
                          <div className="h-11 w-11 rounded-xl bg-red-50 flex items-center justify-center"><Icon className="h-5 w-5 text-[#A81C24]" /></div>
                          <div className="space-y-1">
                            <h4 className="font-bold text-[#111827] text-sm uppercase tracking-wider font-sans">{title}</h4>
                            <p className="text-xs text-slate-600 font-light leading-relaxed font-sans">{desc}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* About page */}
          {landingActivePage === 'about' && (
            <div className="max-w-7xl mx-auto py-12 md:py-16 px-4 md:px-8 space-y-12 select-text">
              <div className="relative p-6 md:p-10 bg-gradient-to-br from-[#A81C24] to-red-950 text-white rounded-3xl border border-red-500 shadow-md overflow-hidden">
                <div className="relative z-10 space-y-4">
                  <h1 className="text-2xl md:text-3xl font-extrabold uppercase tracking-tight font-sans">Our Heritage & Direct Custody Core</h1>
                  <p className="text-sm md:text-base text-red-100 max-w-3xl leading-relaxed font-semibold">
                    TSLA Trade was engineered specifically to solve the retail fragmentation problem. Our unified fractional clearing engine links directly with regulated counterparties to ensure instant, zero-commission allocations of genuine shares.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch font-sans">
                <div className="lg:col-span-12 xl:col-span-7 bg-white border border-slate-200 p-8 rounded-3xl shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 uppercase tracking-tight border-b border-slate-100 pb-3 font-sans">The Sovereign Allocation Strategy</h3>
                  <div className="space-y-4 text-xs text-slate-600 leading-relaxed font-sans font-normal mt-6">
                    <p>In legacy equities markets, retail investors are typically subjected to delayed batch-settlements, obscure broker fees, and platform volatility. TSLA Trade operates on a high-speed direct clearing framework.</p>
                    <p>Each fractional share is completely backed by corresponding underlying TSLA assets stored securely in specialized institutional vaults.</p>
                  </div>
                </div>
                <div className="lg:col-span-12 xl:col-span-5 bg-white border border-slate-200 p-3 rounded-3xl shadow-md">
                  <div className="overflow-hidden rounded-2xl border border-slate-100 aspect-video">
                    <img src="/src/assets/images/about_us_heritage_1781381165609.jpg" alt="Corporate Office Heritage" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Contact page */}
          {landingActivePage === 'contact' && (
            <div className="max-w-7xl mx-auto py-12 md:py-16 px-4 md:px-8 space-y-12 select-text">
              <div className="text-center space-y-3">
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight uppercase leading-none">Direct Support & Help Desk</h1>
              </div>
              <div className="max-w-2xl mx-auto bg-white border border-slate-200 p-6 md:p-8 rounded-3xl shadow-md">
                {contactSubmitted ? (
                  <motion.div initial={{ scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-6 py-12">
                    <div className="h-16 w-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center text-3xl mx-auto">✓</div>
                    <h3 className="text-xl font-bold text-slate-900 uppercase tracking-tight">Ticket Registered</h3>
                    <p className="text-xs text-slate-500 font-mono">{contactTicketId}</p>
                    <button type="button" onClick={() => { setContactSubmitted(false); setContactName(''); setContactEmail(''); setContactMessage(''); }}
                      className="px-6 py-2.5 bg-[#A81C24] hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all uppercase cursor-pointer">Open New Ticket</button>
                  </motion.div>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); setContactLoading(true); setTimeout(() => { setContactTicketId('TSLA-TKT-' + Math.floor(100 + Math.random() * 900)); setContactLoading(false); setContactSubmitted(true); }, 1000); }} className="space-y-4 text-xs font-sans">
                    <div className="grid grid-cols-2 gap-4">
                      <input type="text" required placeholder="Full name" value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-3.5 py-3 text-slate-900 rounded-xl focus:border-[#A81C24] focus:outline-none" />
                      <input type="email" required placeholder="Email address" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-3.5 py-3 text-slate-900 rounded-xl focus:border-[#A81C24] focus:outline-none" />
                    </div>
                    <textarea required rows={4} placeholder="Describe your query..." value={contactMessage} onChange={(e) => setContactMessage(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-3.5 py-3 text-slate-900 rounded-xl focus:border-[#A81C24] focus:outline-none" />
                    <button type="submit" disabled={contactLoading} className="w-full py-3.5 bg-slate-900 hover:bg-black text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2">
                      {contactLoading ? <><RefreshCw className="h-4 w-4 animate-spin" /><span>Sending...</span></> : <><Send className="h-4 w-4" /><span>Submit Ticket</span></>}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          <div className="h-16" />
          {/* Sticky footer CTA */}
          <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-100 py-3.5 px-4 md:px-8 shadow-md flex items-center justify-between select-none">
            <span className="text-[11px] font-mono text-slate-500 font-bold tracking-tight uppercase">SEC Registered Reg T partner: <strong className="text-slate-800">tslatrade.co.uk</strong></span>
            <button type="button" onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); }}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer font-sans uppercase shadow-sm">Open Account Now</button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ONBOARDING                                                          */}
      {/* ================================================================= */}
      {currentPage === 'onboarding' && (
        <div className="flex-1 flex flex-col bg-slate-50 select-text pb-20">
          <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between select-none font-sans">
            <button onClick={() => setCurrentPage('landing')} className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-600 hover:text-emerald-800 uppercase cursor-pointer">
              <span>➔</span><span>Back to Landing</span>
            </button>
            <div className="flex items-center gap-2 select-none">
              <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-lg shrink-0">
                <TrendingUp className="h-4 w-4 text-white" strokeWidth={3} />
              </div>
              <span className="font-sans font-black text-xs tracking-tight uppercase text-slate-900">YieldMax FX</span>
            </div>
            <span className="text-[10px] uppercase font-bold text-slate-400 font-mono tracking-widest bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full select-none">STEP {onboardingStep} OF 3</span>
          </header>

          <div className="flex-grow py-10 px-4 flex items-center justify-center">
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden font-sans">
              <div className="p-6 pb-4 border-b border-slate-100 bg-slate-50/50 select-none">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">STEP {onboardingStep} OF 3</span>
                <h2 className="text-xl font-black text-slate-900 tracking-tight leading-none mt-1 uppercase font-sans">
                  {onboardingStep === 1 ? 'Create Profile' : onboardingStep === 2 ? 'Verify Identity' : 'Link Bank'}
                </h2>
                <p className="text-xs text-slate-500 font-light mt-1.5 leading-normal">
                  {onboardingStep === 1 ? 'Enter your primary details to initialize your account.' : onboardingStep === 2 ? 'Federal regulations require secure identity checks.' : 'Connect your financial institution for deposits.'}
                </p>
              </div>
              <div className="p-6 space-y-4">
                {onboardingStep === 1 && (
                  <form onSubmit={(e) => { e.preventDefault(); setOnboardingStep(2); }} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">First Name</label>
                        <input type="text" required placeholder="John" value={onboardingFirstName} onChange={(e) => setOnboardingFirstName(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Last Name</label>
                        <input type="text" required placeholder="Doe" value={onboardingLastName} onChange={(e) => setOnboardingLastName(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                      </div>
                    </div>
                    <input type="email" required placeholder="name@example.com" value={onboardingEmail} onChange={(e) => setOnboardingEmail(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                    <div className="relative">
                      <input type={onboardingShowPassword ? 'text' : 'password'} required placeholder="••••••••" value={onboardingPassword} onChange={(e) => setOnboardingPassword(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors font-mono" />
                      <button type="button" onClick={() => setOnboardingShowPassword(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-blue-500 font-bold">{onboardingShowPassword ? 'Hide' : 'Show'}</button>
                    </div>
                    <button type="submit" className="w-full py-3.5 bg-black hover:bg-slate-900 text-white font-black rounded-full text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer">Continue</button>
                    <div className="text-center pt-2">
                      <span className="text-slate-400 text-xs">Already have an account? </span>
                      <button type="button" onClick={() => { setCurrentPage('login'); setLoginErrorMessage(''); }} className="text-blue-600 hover:text-blue-700 text-xs font-bold underline cursor-pointer">Log In</button>
                    </div>
                  </form>
                )}
                {onboardingStep === 2 && (
                  <form onSubmit={(e) => { e.preventDefault(); setOnboardingStep(3); }} className="space-y-4">
                    <input type="text" required placeholder="DD / MM / YYYY" value={onboardingDob} onChange={(e) => setOnboardingDob(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                    <input type="text" required placeholder="Street, City, Postal Code" value={onboardingAddress} onChange={(e) => setOnboardingAddress(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                    <input type="text" required placeholder="___ - __ - ____" value={onboardingSsn} onChange={(e) => setOnboardingSsn(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors font-mono" />
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={() => setOnboardingStep(1)} className="w-1/3 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-full text-xs transition-colors cursor-pointer">Back</button>
                      <button type="submit" className="flex-1 py-3.5 bg-black hover:bg-slate-900 text-white font-black rounded-full text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer">Next</button>
                    </div>
                  </form>
                )}
                {onboardingStep === 3 && (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 font-light leading-relaxed">Syncing a bank account grants up to $1,000 in immediate TSLA credit lines instantly.</p>
                    <button type="button" onClick={() => handlePlaidTriggerLink(() => { setCurrentPage('dashboard'); })}
                      className="w-full py-4 px-5 border border-slate-200 hover:border-slate-350 bg-white rounded-2xl shadow-sm transition-all cursor-pointer flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl group-hover:scale-110 transition-transform">🏦</span>
                        <div className="text-left">
                          <span className="block font-black text-xs text-slate-800 uppercase tracking-widest font-sans">Link with Plaid</span>
                          <span className="text-[9px] text-slate-400 font-mono">Connect securely</span>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <div className="text-center">
                      <button type="button" onClick={() => setCurrentPage('dashboard')} className="text-blue-600 hover:text-blue-800 text-[11px] font-bold underline cursor-pointer">Skip for now →</button>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={() => setOnboardingStep(2)} className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-650 font-extrabold rounded-full text-xs cursor-pointer text-center">Back</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-md border-t border-slate-200 py-4 px-6 fixed bottom-0 inset-x-0 z-40 flex items-center justify-between shadow-2xl">
            <span className="text-[11px] font-mono text-slate-500 font-semibold">SEC Registered Reg T partner: <strong className="text-slate-800">tslatrade.co.uk</strong></span>
            <button onClick={() => { if (onboardingStep < 3) setOnboardingStep(s => s + 1); else handlePlaidTriggerLink(() => setCurrentPage('dashboard')); }}
              className="px-6 py-2.5 bg-black hover:bg-slate-900 text-white text-xs font-black uppercase rounded-full shadow-md transition-all cursor-pointer font-sans">Open an account now</button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* LOGIN                                                               */}
      {/* ================================================================= */}
      {currentPage === 'login' && (
        <div className="min-h-screen flex flex-col bg-slate-50 pb-20 justify-center items-center">
          <header className="fixed top-0 inset-x-0 z-40 bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between select-none font-sans">
            <button onClick={() => setCurrentPage('landing')} className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-600 hover:text-emerald-800 uppercase cursor-pointer"><span>➔</span><span>Back to Landing</span></button>
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-lg shrink-0">
                <TrendingUp className="h-4 w-4 text-white" strokeWidth={3} />
              </div>
              <span className="font-sans font-black text-xs tracking-tight uppercase text-slate-900">YieldMax FX</span>
            </div>
            <button onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); }} className="text-xs font-bold text-[#A81C24] hover:text-red-700 underline cursor-pointer">Create Account</button>
          </header>

          <div className="mt-20 w-full max-w-sm px-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden font-sans">
              <div className="p-6 border-b border-slate-100 bg-slate-50/50 select-none">
                <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Sign In</h2>
                <p className="text-xs text-slate-500 font-light mt-1">Access your YieldMax FX portfolio.</p>
              </div>
              <div className="p-6 space-y-4">
                {loginErrorMessage && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3 py-2 rounded-xl flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />{loginErrorMessage}
                  </div>
                )}
                <button type="button" onClick={handleGoogleLogin} disabled={loginIsLoading}
                  className="w-full py-3 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl flex items-center justify-center gap-3 text-xs font-bold text-slate-700 transition-colors cursor-pointer shadow-sm disabled:opacity-50">
                  {loginIsLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : (
                    <div className="flex items-center gap-0.5 font-black text-base">
                      <span className="text-blue-500">G</span><span className="text-red-500">o</span><span className="text-amber-400">o</span><span className="text-blue-500">g</span><span className="text-green-500">l</span><span className="text-red-500">e</span>
                    </div>
                  )}
                  <span>{loginIsLoading ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
                <div className="text-center">
                  <span className="text-slate-400 text-xs">No account? </span>
                  <button type="button" onClick={() => { setCurrentPage('onboarding'); setOnboardingStep(1); }} className="text-blue-600 hover:text-blue-700 text-xs font-bold underline cursor-pointer">Get Started</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* DASHBOARD                                                           */}
      {/* ================================================================= */}
      {currentPage === 'dashboard' && act && (
        <div className="h-screen w-screen bg-slate-50 flex overflow-hidden font-sans text-slate-800" id="dashboard-view-layout">
          {/* Desktop sidebar */}
          <div className="hidden lg:block shrink-0 h-screen select-none">
            <DashboardSidebar complianceStatus={act.compliance_status} onLogout={handleLogout} />
          </div>

          <div className="flex-1 flex flex-col h-screen overflow-hidden">
            {/* Dashboard header */}
            <header className="bg-[#A81C24] text-white px-3 sm:px-6 md:px-8 py-3 flex items-center justify-between shadow-lg shrink-0 select-none" id="sticky-header-pro">
              {/* Left: menu + brand */}
              <div className="flex items-center gap-2 min-w-0">
                <button type="button" onClick={() => setIsMobileSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer border border-white/10 shrink-0">
                  <Menu className="h-4 w-4" />
                </button>
                <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 border border-white/20 flex items-center justify-center shadow-md shrink-0">
                  <TrendingUp className="h-4 w-4 text-white" strokeWidth={3} />
                </div>
                <div className="min-w-0">
                  <span className="font-sans font-black text-xs sm:text-sm tracking-tight block uppercase text-white leading-none truncate">YieldMax FX</span>
                  <span className="text-[8px] font-mono tracking-widest text-red-200/80 font-medium uppercase block leading-none mt-0.5 hidden xs:block sm:block">High-Yield Stocks</span>
                </div>
              </div>
              {/* Right: portfolio value + logout */}
              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                <div className="text-right hidden md:block">
                  <span className="block text-[9px] text-red-200 font-bold uppercase tracking-wider font-mono">Net Portfolio</span>
                  <strong className="block text-sm font-mono font-black text-white">${currentPortfolioTotalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
                <div className="h-6 w-px bg-red-800 hidden md:block" />
                <button type="button" onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg border border-red-800 bg-red-950/30 hover:bg-red-950/50 text-white font-extrabold text-[11px] tracking-wide transition-all cursor-pointer whitespace-nowrap">Sign Out</button>
              </div>
            </header>

            {/* Toast messages */}
            <div className="flex-1 overflow-y-auto w-full flex flex-col justify-between" id="dashboard-right-scrollable">
              <div className="w-full">
                <AnimatePresence>
                  {(errorMessage || successMessage) && (
                    <div className="max-w-5xl w-full mx-auto px-4 md:px-8 pt-4 shrink-0">
                      {errorMessage && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="bg-rose-50 border-l-4 border-rose-600 p-4 rounded-r-xl flex items-start justify-between gap-3 text-xs text-rose-800 shadow-sm mb-2">
                          <div className="flex items-start gap-2.5"><AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" /><span>{errorMessage}</span></div>
                          <button onClick={() => setErrorMessage(null)} className="text-rose-500 hover:text-rose-700 font-bold">&times;</button>
                        </motion.div>
                      )}
                      {successMessage && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-xl flex items-start justify-between gap-3 text-xs text-emerald-800 shadow-sm">
                          <div className="flex items-start gap-2.5"><Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" /><span>{successMessage}</span></div>
                          <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 font-bold">&times;</button>
                        </motion.div>
                      )}
                    </div>
                  )}
                </AnimatePresence>

                {/* Mobile sidebar drawer */}
                <AnimatePresence>
                  {isMobileSidebarOpen && (
                    <>
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }}
                        onClick={() => setIsMobileSidebarOpen(false)} className="fixed inset-0 bg-black z-50 lg:hidden cursor-pointer" />
                      <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                        className="fixed inset-y-0 left-0 w-72 bg-slate-50 border-r border-slate-200 shadow-2xl z-55 p-5 flex flex-col gap-4 lg:hidden select-none">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-lg shrink-0">
                              <TrendingUp className="h-4 w-4 text-white" strokeWidth={3} />
                            </div>
                            <span className="font-sans font-black text-xs tracking-tight block uppercase text-slate-900">YieldMax FX</span>
                          </div>
                          <button type="button" onClick={() => setIsMobileSidebarOpen(false)} className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors cursor-pointer"><X className="h-4 w-4" /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto pt-2">
                          <DashboardSidebar complianceStatus={act.compliance_status} onLogout={handleLogout} />
                        </div>
                      </motion.aside>
                    </>
                  )}
                </AnimatePresence>

                {/* Main content area */}
                <div className="max-w-5xl w-full mx-auto px-4 md:px-8 py-6">
                  <DashboardContent
                    sidebarActiveTab={sidebarActiveTab}
                    setSidebarActiveTab={setSidebarActiveTab}
                    tslaPrice={TSLA_PRICE}
                    portfolio={portfolio}
                    currentTotalMarketValue={currentTotalMarketValue}
                    currentTotalReturn={currentTotalReturn}
                    currentTotalReturnValuePercent={currentTotalReturnValuePercent}
                    currentPortfolioTotalValue={currentPortfolioTotalValue}
                    dbState={{ account: act, transactions: userData?.transactions ?? [], wallets: userData?.wallets ?? [] }}
                    refreshState={() => {}}
                    setSuccessMessage={setSuccessMessage}
                    setErrorMessage={setErrorMessage}
                    activeExecuteTab={activeExecuteTab}
                    setActiveExecuteTab={setActiveExecuteTab}
                    orderType={orderType}
                    setOrderType={setOrderType}
                    investMode={investMode}
                    setInvestMode={setInvestMode}
                    inputValue={inputValue}
                    setInputValue={setInputValue}
                    estimatedSharesText={estimatedSharesText}
                    estimatedCostText={estimatedCostText}
                    setReviewOrderModal={setReviewOrderModal}
                    act={act}
                    sidebarFlowType={sidebarFlowType}
                    setSidebarFlowType={setSidebarFlowType}
                    depositMethod={depositMethod}
                    setDepositMethod={setDepositMethod}
                    withdrawalMethod={withdrawalMethod}
                    setWithdrawalMethod={setWithdrawalMethod}
                    sidebarFundingAmt={sidebarFundingAmt}
                    setSidebarFundingAmt={setSidebarFundingAmt}
                    isSimulatingHold={isProcessing}
                    selectedCoin={selectedCoin}
                    setSelectedCoin={setSelectedCoin}
                    cryptoSettings={cryptoSettings}
                    handleCryptoWithdrawal={handleCryptoWithdrawal}
                    wireSettings={wireSettings}
                    handleWireWithdrawal={handleWireWithdrawal}
                    COIN_RATES={coinRates}
                    chatMessages={chatMessages}
                    isTypingSupport={isTypingSupport}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    handleSendChatMessage={handleSendChatMessage}
                    chatEndRef={chatEndRef}
                    plaidSelectedBank={plaidSelectedBank}
                    setPlaidSelectedBank={setPlaidSelectedBank}
                    handlePlaidTriggerLink={handlePlaidTriggerLink}
                    tempCryptoSettings={tempCryptoSettings}
                    setTempCryptoSettings={setTempCryptoSettings}
                    handleSaveCryptoWithdrawalAddresses={handleSaveCryptoWithdrawalAddresses}
                    tempWireSettings={tempWireSettings}
                    setTempWireSettings={setTempWireSettings}
                    handleSaveWireSettings={handleSaveWireSettings}
                    handleComplianceChange={handleComplianceChange}
                    handleReset={() => {}}
                    handleWireDepositNotice={handleWireDepositNotice}
                    handleGenerateNowPaymentsInvoice={handleGenerateNowPaymentsInvoice}
                    savedWallets={userData?.wallets ?? []}
                    onAddWallet={handleAddWallet}
                    onDeleteWallet={handleDeleteWallet}
                    fundingConfirm={fundingConfirm}
                    onDismissFundingConfirm={() => setFundingConfirm(null)}
                  />
                </div>
              </div>
              <footer className="py-4 bg-slate-100 border-t border-slate-200 text-center text-[10px] tracking-wide select-none shrink-0 font-mono text-slate-400">
                <p>YieldMax FX • Client Portfolio Hub</p>
              </footer>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ADMIN PORTAL (full-page, outside dashboard shell)                   */}
      {/* ================================================================= */}
      {currentPage === 'admin' && (
        <div className="fixed inset-0 z-[100]">
          <AdminPortal onBack={() => setCurrentPage('landing')} />
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: PLAID CONNECTION                                             */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showPlaidModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-100 font-sans">
              <div className="bg-[#111827] p-6 text-white pb-10 relative select-none">
                <button onClick={() => setShowPlaidModal(false)} className="absolute top-4 right-4 text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 cursor-pointer"><X className="h-4 w-4" /></button>
                <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">PLAID SECURED CONNECTION</div>
                <h3 className="text-2xl font-black tracking-tight text-white leading-tight">Link Bank</h3>
              </div>
              <div className="p-6 -mt-6 bg-white rounded-t-2xl relative z-10 space-y-5">
                {plaidStep === 'select' && (
                  <div className="space-y-4">
                    <div className="space-y-2 select-none">
                      {DEFAULT_BANKS.map((bank) => (
                        <button key={bank.id} type="button" onClick={() => setPlaidSelectedBank(bank.name)}
                          className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${plaidSelectedBank === bank.name ? 'border-[#A81C24] bg-red-50/10 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}>
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">{bank.name}</div>
                            <div className="text-[10px] text-slate-450 font-mono mt-0.5">{bank.type}</div>
                          </div>
                          {plaidSelectedBank === bank.name && <div className="h-5 w-5 rounded-full bg-[#A81C24] flex items-center justify-center"><Check className="h-3.5 w-3.5 text-white stroke-[3]" /></div>}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => handlePlaidTriggerLink()}
                      className="w-full py-3.5 bg-slate-950 hover:bg-black text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer">
                      <span>Agree & Link Instantly</span><ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
                {plaidStep === 'connecting' && (
                  <div className="py-8 flex flex-col items-center text-center space-y-4 select-none">
                    <RefreshCw className="h-8 w-8 text-[#A81C24] animate-spin" />
                    <div><h4 className="text-slate-800 font-extrabold text-sm">Authenticating...</h4><p className="text-[11px] text-slate-400 mt-1 font-mono">Securing handshake with {plaidSelectedBank}</p></div>
                  </div>
                )}
                {plaidStep === 'success' && (
                  <div className="py-8 flex flex-col items-center text-center space-y-4 select-none">
                    <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600"><Check className="h-6 w-6 stroke-[3]" /></div>
                    <div><h4 className="text-emerald-900 font-black text-base">Success!</h4><p className="text-[11px] text-slate-500 mt-1 font-light">Bank linked successfully.</p></div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL: REVIEW ORDER                                                 */}
      {/* ================================================================= */}
      <AnimatePresence>
        {reviewOrderModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200 font-sans">
              <div className="bg-[#A81C24] text-white p-5 select-none relative">
                <button onClick={() => setReviewOrderModal(false)} className="absolute top-4 right-4 text-white/85 hover:text-white hover:bg-white/10 p-1.5 rounded-full cursor-pointer"><X className="h-4 w-4" /></button>
                <div className="text-[10px] uppercase font-bold text-red-100 tracking-wider">Security Gate</div>
                <h3 className="text-lg font-extrabold text-white leading-tight">Review Order</h3>
              </div>
              <div className="p-5 space-y-5">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs font-semibold select-none text-slate-700">
                  <div className="flex justify-between"><span className="text-slate-500">Ticker:</span><span>Tesla, Inc. (TSLA)</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Action:</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${activeExecuteTab === 'BUY' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#A81C24]'}`}>{activeExecuteTab} TSLA</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 font-mono"><span className="text-slate-500">Price:</span><span>${TSLA_PRICE.toFixed(2)} USD</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Amount:</span><span>{investMode === 'AMOUNT' ? `$${parseFloat(inputValue).toFixed(2)}` : `${inputValue} Shares`}</span></div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 text-[#A81C24] font-bold text-sm">
                    <span>{investMode === 'AMOUNT' ? 'Est. Shares:' : 'Est. Cost:'}</span>
                    <span>{investMode === 'AMOUNT' ? `${estimatedSharesText} qty` : estimatedCostText}</span>
                  </div>
                </div>
                <div className="flex gap-2 text-[10px] text-slate-500 leading-normal font-light select-none">
                  <Info className="h-4 w-4 text-[#A81C24] shrink-0 mt-0.5" />
                  <p>Order routed to NASDAQ matching engines under Regulation NMS. Commission: $0.00.</p>
                </div>
                <button type="button" onClick={activeExecuteTab === 'BUY' ? executeBuyOrder : executeSellOrder}
                  className="w-full py-3 bg-[#A81C24] hover:bg-[#8f151c] text-white font-extrabold rounded-full text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer">Confirm Order</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL: NOWPayments Invoice                                          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {npInvoiceModalOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200 font-sans p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-slate-900">Crypto Deposit</h3>
                <button onClick={() => setNpInvoiceModalOpen(false)} className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4 text-slate-500" /></button>
              </div>
              {npInvoiceStatus === 'AWAITING' && (
                <>
                  <p className="text-xs text-slate-500">Send exactly <strong>${npInvoiceAmountUsd.toFixed(2)} USD</strong> in {npInvoiceCoin} to:</p>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-[10px] text-slate-700 break-all select-all">{npInvoiceAddress}</div>
                  <button type="button" onClick={handleCryptoDepositComplete} className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider cursor-pointer">I've Sent the Payment</button>
                </>
              )}
              {npInvoiceStatus === 'CONFIRMING' && (
                <div className="py-8 flex flex-col items-center text-center space-y-4">
                  <RefreshCw className="h-8 w-8 text-emerald-600 animate-spin" />
                  <p className="text-sm font-bold text-slate-700">Confirming on blockchain...</p>
                </div>
              )}
              {npInvoiceStatus === 'SUCCESS' && (
                <div className="py-8 flex flex-col items-center text-center space-y-4">
                  <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center"><Check className="h-6 w-6 text-emerald-600 stroke-[3]" /></div>
                  <p className="text-sm font-bold text-emerald-700">Payment confirmed!</p>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
