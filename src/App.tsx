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
  Star,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, signInWithGoogle, signUpWithEmail, signInWithEmail, getFirebaseAuthErrorMessage } from './utils/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { YieldMaxLogo } from './components/YieldMaxLogo';
import {
  initUserData,
  subscribeUserData,
  subscribePlatformWire,
  subscribeYieldDisplayPolicy,
  updateUserProfile,
  updateUserWireBank,
  addWallet,
  deleteWallet,
  subscribeChatMessages,
  sendChatMessage,
  UserData,
} from './utils/db';
import type { PlatformWire, UserWireBank, YieldDisplayPolicy } from './types';
import DashboardSidebar from './components/DashboardSidebar';
import DashboardContent from './components/DashboardContent';
import AdminPortal from './components/AdminPortal';
import TrustComplianceBar, { LANDING_TESTIMONIALS } from './components/TrustComplianceBar';
import { sendTelegramNotification, sendTelegramSignupNotification } from './utils/telegram';
import { apiPost } from './utils/api';
import { getLiveCoinRates, DEFAULT_COIN_RATES } from './utils/coingecko';
import { getLiveTslaQuote, DEFAULT_TSLA_QUOTE } from './utils/tsla';
import { ADMIN_EMAIL } from './constants/admin';
import { getPositionDisplayView, DEFAULT_YIELD_DISPLAY_POLICY, getLandingYieldPresentation } from './utils/positionDisplay';
import { isActiveAutoTradeCycle, todayIsoDate } from './utils/autotrade';

const LANDING_IMAGES = {
  tradingTerminal: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1200&q=80',
  cybertruck: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=1200&q=80',
  vanguard: 'https://images.unsplash.com/photo-1642790106117-e829e14a795f?w=1200&q=80',
  teslaHolding: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=1200&q=80',
  aboutHeritage: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1200&q=80',
} as const;

const DEFAULT_PLATFORM_WIRE: PlatformWire = {
  bankName: 'Wells Fargo',
  beneficiaryName: 'YieldMax FX',
  routingNumber: '121000248',
  accountNumber: '5924351124',
  domesticWireRouting: '121000248',
  directDepositRouting: '054001220',
  bankAddressLine1: '215 Pennsylvania Ave SE',
  bankAddressLine2: 'Washington, DC 20003',
};

function formatTaxIdInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 9);
  if (digits.length <= 3) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
}

function taxIdDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [coinRates, setCoinRates] = useState<Record<string, number>>(DEFAULT_COIN_RATES);
  const [tslaQuote, setTslaQuote] = useState(DEFAULT_TSLA_QUOTE);
  const tslaPrice = tslaQuote.price;

  // ── Auth ─────────────────────────────────────────────────────────────────
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const pathname = location.pathname;

  const currentPage =
    pathname.startsWith('/admin') ? 'admin' as const
    : pathname.startsWith('/dashboard') ? 'dashboard' as const
    : pathname === '/login' ? 'login' as const
    : pathname === '/onboarding' ? 'onboarding' as const
    : 'landing' as const;

  const sidebarActiveTab =
    pathname === '/dashboard/funding' ? 'funding' as const
    : pathname === '/dashboard/wallet' || pathname === '/dashboard/wire' ? 'wallet' as const
    : pathname === '/dashboard/support' ? 'chat' as const
    : pathname === '/dashboard/settings' ? 'settings' as const
    : 'portfolio' as const;

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [platformWire, setPlatformWire] = useState<PlatformWire | null>(null);
  const [yieldDisplayPolicy, setYieldDisplayPolicy] = useState<YieldDisplayPolicy>(DEFAULT_YIELD_DISPLAY_POLICY);
  const [userWireForm, setUserWireForm] = useState<UserWireBank>({
    bankName: '', beneficiaryName: '', routingNumber: '', accountNumber: '',
  });
  const [isEditingUserWire, setIsEditingUserWire] = useState(false);

  // ── UI feedback ───────────────────────────────────────────────────────────
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // ── Trade desk ────────────────────────────────────────────────────────────
  const [activeExecuteTab, setActiveExecuteTab] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState('Market Order');
  const [investMode, setInvestMode] = useState<'AMOUNT' | 'SHARES'>('AMOUNT');
  const [inputValue, setInputValue] = useState('500.00');
  const [reviewOrderModal, setReviewOrderModal] = useState(false);
  const [tradeExecuting, setTradeExecuting] = useState(false);

  // ── Funding desk ──────────────────────────────────────────────────────────
  const [sidebarFlowType, setSidebarFlowType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [depositMethod, setDepositMethod] = useState<'NOWPAYMENTS' | 'WIRE'>('NOWPAYMENTS');
  const [withdrawalMethod, setWithdrawalMethod] = useState<'CRYPTO' | 'WIRE'>('CRYPTO');
  const [sidebarFundingAmt, setSidebarFundingAmt] = useState('500.00');
  const [selectedCoin, setSelectedCoin] = useState('BTC');
  const [isProcessing, setIsProcessing] = useState(false);
  const [autoTradeSaving, setAutoTradeSaving] = useState(false);
  const autoTradeSyncRef = useRef<string | null>(null);

  // ── Post-submit funding confirmation (shown after deposit/withdrawal submitted) ──
  const [fundingConfirm, setFundingConfirm] = useState<{
    type: 'DEPOSIT' | 'WITHDRAWAL';
    method: string;
    amount: number;
    refCode: string;
  } | null>(null);

  // ── Landing page ──────────────────────────────────────────────────────────
  const [landingActivePage, setLandingActivePage] = useState<'home' | 'about' | 'contact'>('home');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [calcAmount, setCalcAmount] = useState(1000);
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(null);

  // ── Contact form ──────────────────────────────────────────────────────────
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactCategory, setContactCategory] = useState('general');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactTicketId, setContactTicketId] = useState('');

  // ── Support chat ──────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isTypingSupport, setIsTypingSupport] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (firebaseUser) {
      const unsub = subscribeChatMessages(firebaseUser.uid, (msgs) => {
        setChatMessages(msgs);
        setIsTypingSupport(false);
      });
      return () => unsub();
    } else {
      setChatMessages([]);
    }
  }, [firebaseUser]);

  // ── Onboarding form ───────────────────────────────────────────────────────
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [onboardingFirstName, setOnboardingFirstName] = useState('');
  const [onboardingLastName, setOnboardingLastName] = useState('');
  const [onboardingEmail, setOnboardingEmail] = useState('');
  const [onboardingPassword, setOnboardingPassword] = useState('');
  const [onboardingDob, setOnboardingDob] = useState('');
  const [onboardingTaxId, setOnboardingTaxId] = useState('');
  const [onboardingAddress, setOnboardingAddress] = useState('');
  const [onboardingShowPassword, setOnboardingShowPassword] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(false);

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
        await initUserData(user.uid, user.displayName || undefined, user.email || undefined);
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

  // Credit elapsed AutoTrade yield sessions into settled balance (server-authoritative).
  useEffect(() => {
    if (!firebaseUser || !userData?.autotrades?.length) return;
    const today = todayIsoDate();
    const active = userData.autotrades.filter((p) => isActiveAutoTradeCycle(p));
    if (active.length === 0) return;

    const syncKey = active
      .map((p) => `${p.id}:${p.days.filter((d) => d.date <= today && !d.credited).length}`)
      .join('|');
    if (autoTradeSyncRef.current === syncKey) return;
    autoTradeSyncRef.current = syncKey;

    apiPost('/api/sync-autotrade', {}).catch((err) => {
      console.warn('AutoTrade sync skipped:', err);
      autoTradeSyncRef.current = null;
    });
  }, [firebaseUser, userData?.autotrades]);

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

  // ─── Fetch live TSLA quote for trading ───────────────────────────────────
  useEffect(() => {
    let active = true;
    const fetchQuote = async () => {
      const quote = await getLiveTslaQuote();
      if (active) setTslaQuote(quote);
    };
    fetchQuote();
    const interval = setInterval(fetchQuote, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribePlatformWire(setPlatformWire);
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = subscribeYieldDisplayPolicy(setYieldDisplayPolicy);
    return unsub;
  }, []);

  useEffect(() => {
    const bank = userData?.account.user_wire_bank;
    if (bank && !isEditingUserWire) {
      setUserWireForm(bank);
    }
  }, [userData?.account.user_wire_bank, isEditingUserWire]);

  // ─── Auth route guards + legacy /wire redirect ─────────────────────────────
  useEffect(() => {
    if (pathname === '/google-auth') return;
    if (pathname === '/dashboard/wire') {
      navigate('/dashboard/wallet', { replace: true });
      return;
    }
    if (pathname.startsWith('/dashboard') && !firebaseUser && !authLoading) {
      navigate('/login', { replace: true });
      return;
    }
    if (firebaseUser && ['/login', '/onboarding', '/landing', '/'].includes(pathname)) {
      navigate(pathname === '/login' && firebaseUser.email === ADMIN_EMAIL ? '/admin/queue' : '/dashboard', { replace: true });
    }
  }, [pathname, firebaseUser, authLoading, navigate]);

  // ─── SEO metadata (route-aware, SPA-safe) ───────────────────────────────
  useEffect(() => {
    const siteUrl = 'https://tslatrade.co.uk';

    let title = 'YieldMax FX | Fractional TSLA Trading Platform';
    let description =
      'YieldMax FX offers fractional TSLA exposure, secure funding rails, and live portfolio tracking in one streamlined client hub.';
    let canonicalPath = pathname === '/' ? '/landing' : pathname;
    let robots = 'index, follow, max-image-preview:large';

    if (currentPage === 'landing') {
      canonicalPath = '/landing';
      if (landingActivePage === 'about') {
        title = 'About YieldMax FX | Fractional TSLA Infrastructure';
        description =
          'Learn how YieldMax FX handles fractional TSLA allocations, custody-aligned infrastructure, and secure account operations.';
      } else if (landingActivePage === 'contact') {
        title = 'Contact YieldMax FX | Support & Funding Help Desk';
        description =
          'Contact YieldMax FX support for funding operations, account onboarding, and platform assistance.';
      } else {
        title = 'YieldMax FX | Fractional TSLA Trading & Yield Allocation';
        description =
          'Access fractional TSLA trading, live quote tracking, and secure client funding workflows through YieldMax FX.';
      }
    } else if (currentPage === 'login') {
      title = 'Client Login | YieldMax FX';
      description = 'Sign in to your YieldMax FX account to access portfolio, funding, and support tools.';
      canonicalPath = '/login';
    } else if (currentPage === 'onboarding') {
      title = 'Open an Account | YieldMax FX Onboarding';
      description = 'Create your YieldMax FX account and complete secure onboarding in a few minutes.';
      canonicalPath = '/onboarding';
    } else if (currentPage === 'dashboard' || currentPage === 'admin') {
      title = 'YieldMax FX';
      description = 'YieldMax FX secure client platform.';
      robots = 'noindex, nofollow';
    }

    document.title = title;

    const upsertMeta = (selector: string, attrs: Record<string, string>) => {
      let el = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        document.head.appendChild(el);
      }
      Object.entries(attrs).forEach(([key, value]) => el!.setAttribute(key, value));
    };

    const absoluteUrl = `${siteUrl}${canonicalPath}`;

    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: absoluteUrl });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
    upsertMeta('meta[name="twitter:url"]', { name: 'twitter:url', content: absoluteUrl });

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.href = absoluteUrl;
  }, [currentPage, landingActivePage, pathname]);

  const goTo = (path: string) => navigate(path);
  const goDashboardTab = (tab: typeof sidebarActiveTab) => {
    const sub =
      tab === 'funding' ? '/funding'
      : tab === 'wallet' ? '/wallet'
      : tab === 'chat' ? '/support'
      : tab === 'settings' ? '/settings'
      : '';
    navigate(`/dashboard${sub}`);
  };

  // ─── Auth handlers ────────────────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut(auth);
    setUserData(null);
    navigate('/landing');
  };

  const handleGoogleLogin = async () => {
    setLoginIsLoading(true);
    setLoginErrorMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        await initUserData(user.uid, user.displayName || undefined, user.email || undefined);
        navigate('/dashboard');
      }
    } catch (err: unknown) {
      setLoginErrorMessage(getFirebaseAuthErrorMessage(err, 'Google sign-in failed. Please try again.'));
    } finally {
      setLoginIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) return;
    setLoginIsLoading(true);
    setLoginErrorMessage(null);
    try {
      await signInWithEmail(loginEmail.trim(), loginPassword);
      // Auth state listener will route to dashboard automatically
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setLoginErrorMessage('Invalid email or password. Please try again.');
      } else if (code === 'auth/too-many-requests') {
        setLoginErrorMessage('Too many failed attempts. Please try again later.');
      } else {
        setLoginErrorMessage('Sign-in failed. Please check your credentials.');
      }
    } finally {
      setLoginIsLoading(false);
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingEmail.trim() || !onboardingPassword) return;
    if (onboardingPassword.length < 6) {
      setOnboardingError('Password must be at least 6 characters.');
      return;
    }
    if (!onboardingDob) {
      setOnboardingError('Date of birth is required.');
      return;
    }
    const taxDigits = taxIdDigits(onboardingTaxId);
    if (taxDigits.length !== 9) {
      setOnboardingError('Enter a valid 9-digit SSN or Tax ID.');
      return;
    }
    if (!onboardingAddress.trim()) {
      setOnboardingError('Residential address is required.');
      return;
    }

    setOnboardingLoading(true);
    setOnboardingError(null);
    try {
      const displayName = `${onboardingFirstName} ${onboardingLastName}`.trim();
      const user = await signUpWithEmail(onboardingEmail.trim(), onboardingPassword, displayName);
      await initUserData(user.uid, displayName, user.email || onboardingEmail.trim(), {
        date_of_birth: onboardingDob,
        tax_id: taxDigits,
        address: onboardingAddress.trim(),
      });
      await sendTelegramSignupNotification({
        fullName: displayName || 'Not provided',
        email: user.email || onboardingEmail.trim(),
        dateOfBirth: onboardingDob,
        taxId: formatTaxIdInput(taxDigits),
        address: onboardingAddress.trim(),
      });
      navigate('/dashboard');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        setOnboardingError('An account with this email already exists. Please log in.');
      } else if (code === 'auth/invalid-email') {
        setOnboardingError('Please enter a valid email address.');
      } else if (code === 'auth/weak-password') {
        setOnboardingError('Password must be at least 6 characters.');
      } else {
        setOnboardingError('Account creation failed. Please try again.');
      }
    } finally {
      setOnboardingLoading(false);
    }
  };

  // ─── Order handlers ───────────────────────────────────────────────────────
  const currentValNum = parseFloat(inputValue) || 0;
  const estimatedSharesText = investMode === 'AMOUNT' ? (currentValNum / tslaPrice).toFixed(4) : '0.0000';
  const estimatedCostText = investMode === 'SHARES'
    ? `$${(currentValNum * tslaPrice).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
    : '$0.00';

  const executeBuyOrder = async () => {
    if (!userData || !firebaseUser || tradeExecuting) return;
    setTradeExecuting(true);
    setErrorMessage(null);
    try {
      const data = await apiPost<{ message: string }>('/api/execute-trade', {
        action: 'BUY',
        investMode,
        inputValue: currentValNum,
        tslaPrice,
      });
      setReviewOrderModal(false);
      setSuccessMessage(data.message);
      setInputValue('');
    } catch (e: any) {
      setErrorMessage(e.message || 'Buy order failed.');
    } finally {
      setTradeExecuting(false);
    }
  };

  const executeSellOrder = async () => {
    if (!userData || !firebaseUser || tradeExecuting) return;
    setTradeExecuting(true);
    setErrorMessage(null);
    try {
      const data = await apiPost<{ message: string }>('/api/execute-trade', {
        action: 'SELL',
        investMode,
        inputValue: currentValNum,
        tslaPrice,
      });
      setReviewOrderModal(false);
      setSuccessMessage(data.message);
      setInputValue('');
    } catch (e: any) {
      setErrorMessage(e.message || 'Sell order failed.');
    } finally {
      setTradeExecuting(false);
    }
  };

  // ─── Funding handlers ─────────────────────────────────────────────────────
  const handleCryptoWithdrawal = async (customAmt?: string) => {
    if (!userData || !firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount <= 0) { setErrorMessage('Please enter a valid amount.'); return; }
    const wallet = userData.wallets.find(w => w.coin.toUpperCase() === selectedCoin.toUpperCase());
    if (!wallet) {
      setErrorMessage(`No ${selectedCoin} wallet linked. Add one in Wallet.`);
      return;
    }

    setIsProcessing(true);
    try {
      const data = await apiPost<{ refCode: string }>('/api/submit-funding', {
        type: 'CRYPTO_WITHDRAWAL',
        amount,
        selectedCoin,
        walletAddress: wallet.address,
      });
      setFundingConfirm({ type: 'WITHDRAWAL', method: `Crypto (${selectedCoin})`, amount, refCode: data.refCode });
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

    setIsProcessing(true);
    try {
      const data = await apiPost<{ refCode: string }>('/api/submit-funding', {
        type: 'WIRE_WITHDRAWAL',
        amount,
      });
      setFundingConfirm({ type: 'WITHDRAWAL', method: 'Bank Wire', amount, refCode: data.refCode });
      setSidebarFundingAmt('500.00');
    } catch (e: any) {
      setErrorMessage(e.message || 'Error processing bank wire withdrawal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateNowPaymentsInvoice = async (customAmt?: string) => {
    if (!firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount < 5) { setErrorMessage('Minimum deposit is $5.00.'); return; }

    setIsProcessing(true);
    try {
      const data = await apiPost<{ invoice_url: string }>('/api/create-invoice', {
        amount,
        currency: selectedCoin,
      });
      window.location.href = data.invoice_url;
    } catch (e: any) {
      setErrorMessage(e.message || 'Error generating deposit invoice.');
      setIsProcessing(false);
    }
  };

  const handleWireDepositNotice = async (customAmt?: string, screenshotBase64?: string) => {
    if (!firebaseUser) return;
    const amount = parseFloat(customAmt ?? sidebarFundingAmt);
    if (isNaN(amount) || amount < 50) { setErrorMessage('Wire minimum is $50.00.'); return; }

    setIsProcessing(true);
    try {
      const data = await apiPost<{ refCode: string }>('/api/submit-funding', {
        type: 'WIRE_DEPOSIT',
        amount,
        screenshotBase64,
      });
      setFundingConfirm({ type: 'DEPOSIT', method: 'Bank Wire', amount, refCode: data.refCode });
      setSidebarFundingAmt('500.00');
    } catch (e: any) {
      setErrorMessage(e.message || 'Error registering wire notice.');
    } finally {
      setIsProcessing(false);
    }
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

  const handleSaveProfile = async (fields: { display_name?: string; phone?: string; address?: string; tax_id?: string }) => {
    if (!firebaseUser) return;
    await updateUserProfile(firebaseUser.uid, fields);
    setSuccessMessage('Profile updated.');
  };

  const handleSaveAutoTrade = async (enabled: boolean, amount: number, planId?: string) => {
    if (!firebaseUser) return;
    setAutoTradeSaving(true);
    setErrorMessage(null);
    try {
      const data = await apiPost<{ message: string }>('/api/save-autotrade', {
        enabled,
        amount,
        tslaPrice,
        planId,
      });
      if (enabled) {
        await apiPost('/api/sync-autotrade', {}).catch(() => undefined);
      }
      setSuccessMessage(data.message);
    } catch (err: unknown) {
      console.error('AutoTrade save failed', err);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save AutoTrade settings. Please try again.');
    } finally {
      setAutoTradeSaving(false);
    }
  };

  const handleSaveUserWireBank = async () => {
    if (!firebaseUser) return;
    await updateUserWireBank(firebaseUser.uid, userWireForm);
    setIsEditingUserWire(false);
    setSuccessMessage('Bank details saved.');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactLoading(true);
    setContactError(null);
    try {
      const data = await apiPost<{ ticketId: string }>('/api/contact-ticket', {
        name: contactName.trim(),
        email: contactEmail.trim(),
        message: contactMessage.trim(),
        category: contactCategory,
      });
      setContactTicketId(data.ticketId);
      setContactSubmitted(true);
    } catch (err: any) {
      setContactError(err?.message || 'Failed to submit ticket. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };

  const platformWireDisplay: PlatformWire = { ...(platformWire || {}), ...DEFAULT_PLATFORM_WIRE };
  // ─── Chat handler ─────────────────────────────────────────────────────────
  const handleSendChatMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || !firebaseUser) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    setIsTypingSupport(true);

    try {
      // 1. Write to Firestore
      await sendChatMessage(firebaseUser.uid, userMsg, 'user');

      // 2. Alert Admin on Telegram
      const msgBody = `💬 <b>New Support Message</b>\n\n` +
        `• <b>User:</b> ${firebaseUser.email}\n` +
        `• <b>UID:</b> <code>[UID:${firebaseUser.uid}]</code>\n\n` +
        `<i>User says:</i>\n` +
        `"${userMsg}"`;

      await sendTelegramNotification(msgBody);
    } catch (err) {
      console.error('Failed to send message:', err);
      setIsTypingSupport(false);
    }
  };

  // ─── Derived values ───────────────────────────────────────────────────────
  const act = userData?.account;
  const portfolio = userData?.portfolio ?? { tsla_shares: 0, avg_price: 0 };
  const currentTotalMarketValue = portfolio.tsla_shares * tslaPrice;
  const currentTotalReturn = currentTotalMarketValue - portfolio.tsla_shares * portfolio.avg_price;
  const currentTotalReturnValuePercent = portfolio.avg_price > 0
    ? (currentTotalReturn / (portfolio.tsla_shares * portfolio.avg_price)) * 100 : 0;
  const currentPortfolioTotalValue = (act?.balances.cash_settled ?? 0) + currentTotalMarketValue;

  const positionView = getPositionDisplayView({
    shares: portfolio.tsla_shares,
    avgPrice: portfolio.avg_price,
    tslaPrice,
    tslaChangePercent: tslaQuote.changePercent,
    cashSettled: act?.balances.cash_settled ?? 0,
    policy: yieldDisplayPolicy,
  });

  const displayPortfolioTotal = positionView.portfolioTotal;
  const displayPositionReturn = positionView.mode !== 'live'
    ? positionView.surfacedYield - positionView.allocatedYield
    : positionView.surfacedYield;

  const tslaChangeLabel = `${tslaQuote.changePercent >= 0 ? '+' : ''}${tslaQuote.changePercent.toFixed(2)}%`;
  const landingTickerItems = [
    { label: `TSLA: $${tslaPrice.toFixed(2)}`, change: tslaChangeLabel, up: tslaQuote.changePercent >= 0 },
    { label: `BTC/USD: $${(coinRates.BTC ?? DEFAULT_COIN_RATES.BTC).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, change: '', up: true },
    { label: `ETH/USD: $${(coinRates.ETH ?? DEFAULT_COIN_RATES.ETH).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, change: '', up: true },
  ];
  const landingTickerRow = [...landingTickerItems, ...landingTickerItems];

  const estDepositShares = calcAmount / tslaPrice;
  const estDepositSharesDisplay = estDepositShares.toFixed(4);
  const projected30dPortfolioValue = calcAmount * 4;
  const projected30dProfit = projected30dPortfolioValue - calcAmount;
  const projectedDailyTarget = projected30dProfit / 30;
  const fmtUsd = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const landingYield = getLandingYieldPresentation(yieldDisplayPolicy, tslaQuote.changePercent);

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
        <div className="flex-1 flex flex-col bg-white select-text overflow-x-hidden">

          {/* Header */}
          <header className="sticky top-0 z-40 bg-[#A81C24] text-white px-4 md:px-8 py-3.5 flex items-center justify-between shadow-md select-none border-b border-red-850">
            <div className="flex items-center gap-2 min-w-0">
              {/* Brand Logo & Title */}
              <div className="flex items-center gap-2.5 select-none cursor-pointer" onClick={() => setLandingActivePage('home')}>
                <YieldMaxLogo className="h-9 w-9 shrink-0 drop-shadow-[0_2px_8px_rgba(239,68,68,0.35)]" />
                <div>
                  <span className="font-sans font-black text-sm tracking-tight block uppercase text-white leading-none">YieldMax FX</span>
                  <span className="text-[9px] font-mono tracking-widest text-red-200 opacity-90 font-medium uppercase mt-0.5 block leading-none">EQUITIES & FX CUSTODY</span>
                </div>
              </div>

              {/* Desktop Inline Navigation Links */}
              <div className="hidden md:flex items-center gap-6 ml-8 font-sans text-xs font-bold uppercase tracking-wider">
                {(['home', 'about', 'contact'] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setLandingActivePage(p)}
                    className={`hover:text-white transition-colors cursor-pointer relative py-1 ${landingActivePage === p ? 'text-white font-extrabold border-b-2 border-white' : 'text-red-200/80 hover:text-white'}`}>
                    {p === 'home' ? 'Home' : p === 'about' ? 'About Us' : 'Contact Us'}
                  </button>
                ))}
              </div>
            </div>

            {/* Right-side action buttons */}
            <div className="flex items-center gap-3">
              {/* Mobile-only inline navigation mini-menu to replace the sidebar */}
              <div className="flex md:hidden items-center gap-2.5 font-sans text-[10px] font-bold uppercase tracking-wide border-r border-white/10 pr-2.5 mr-0.5">
                {(['home', 'about', 'contact'] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setLandingActivePage(p)}
                    className={`hover:text-white transition-colors cursor-pointer px-1.5 py-1 rounded-md ${landingActivePage === p ? 'bg-white/10 text-white' : 'text-red-200/80'}`}>
                    {p === 'home' ? 'Home' : p === 'about' ? 'About' : 'Contact'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => { goTo('/login'); setLoginErrorMessage(''); }}
                className="px-2.5 md:px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl font-bold font-sans text-[9px] md:text-[11px] uppercase tracking-wider text-white transition-all cursor-pointer whitespace-nowrap">
                Sign In
              </button>
              <button type="button" onClick={() => { setOnboardingStep(1); goTo('/onboarding'); }}
                className="px-2.5 md:px-4 py-2 bg-white hover:bg-slate-100 rounded-xl font-bold font-sans text-[9px] md:text-[11px] uppercase tracking-wider text-[#A81C24] transition-all shadow-sm cursor-pointer whitespace-nowrap">
                Get Started
              </button>
            </div>
          </header>

          {/* Home page */}
          {landingActivePage === 'home' && (
            <>
              {/* Hero Section */}
              <div className="bg-[#A81C24] text-white overflow-hidden py-12 md:py-20 relative px-4 md:px-8 border-b border-red-800">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-12 xl:col-span-7 space-y-6">
                    <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-white leading-tight tracking-tight uppercase font-sans">
                      300% Returns on Your Stock Investments with Our Intelligent AI Trader
                    </h1>
                    <p className="text-sm sm:text-base text-red-100 font-medium max-w-2xl leading-relaxed font-sans">
                      Stop guessing. Start winning. Our AI-powered trading system analyzes millions of data points in real-time to help you open the right stocks at the right time — turning average investments into exceptional gains. Ready to 300%X e.g.: put 5k and get 20k in 4 weeks or more on your capital?
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 pt-4">
                      <button type="button" onClick={() => { setOnboardingStep(1); goTo('/onboarding'); }}
                        className="w-full sm:w-auto px-5 sm:px-8 py-4 bg-white hover:bg-slate-55 text-slate-900 border border-slate-100 shadow-sm transition-all rounded-xl text-center cursor-pointer font-bold uppercase tracking-wider text-xs font-sans">
                        Get Started Free →
                      </button>
                      <button type="button" onClick={() => goTo('/dashboard')}
                        className="w-full sm:w-auto px-5 sm:px-8 py-4 bg-[#A81C24] hover:bg-red-700 text-white border border-red-500 shadow-sm transition-all rounded-xl text-center cursor-pointer font-bold uppercase tracking-wider text-xs font-sans">
                        Claim Your Free Trial Now →
                      </button>
                    </div>
                    <p className="text-[10px] text-red-200/90 font-mono italic select-none pt-2 font-bold tracking-wider">
                      ★ BACKED BY ADVANCED MACHINE LEARNING MODELS TRAINED ON DECADES OF MARKET DATA.
                    </p>
                  </div>
                  <div className="lg:col-span-12 xl:col-span-5 relative w-full flex justify-center pt-6 xl:pt-0">
                    <div className="w-full max-w-lg bg-slate-900 border border-red-800/20 rounded-3xl p-2 shadow-2xl hover:scale-[1.01] transition-transform duration-500 overflow-hidden relative">
                      <div className="aspect-[4/3] rounded-2xl overflow-hidden relative bg-slate-950 border border-slate-800">
                        <img src={LANDING_IMAGES.tradingTerminal} alt="Tesla Fractional Equities Desk" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Market Scrolling Ticker */}
              <div className="bg-slate-900 border-b border-slate-800 py-3 overflow-hidden select-none">
                <div className="flex whitespace-nowrap animate-marquee">
                  <div className="flex gap-12 text-[10px] font-mono font-bold tracking-wider text-slate-300 uppercase shrink-0">
                    {landingTickerRow.map((item, i) => (
                      <span key={i} className="flex items-center gap-1.5">
                        <TrendingUp className={`h-3 w-3 ${item.up ? 'text-emerald-400' : 'text-red-400 rotate-180'}`} />
                        {item.label}
                        {item.change && (
                          <span className={item.up ? 'text-emerald-400' : 'text-red-400'}>{item.change}</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Busy Framer-Motion  Section */}
              <div className="max-w-7xl mx-auto w-full px-4 md:px-8 py-12 animate-fade-in">
                <div className="text-center space-y-3 mb-8 select-none">
                  <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight uppercase font-sans">
                    Operational Divisions & Allocation Desks
                  </h2>
                  <div className="w-12 h-1 bg-[#A81C24] mx-auto rounded-full" />
                </div>

                <div className="relative w-full h-[400px] md:h-[500px] rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-slate-900 group">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentSlide}
                      initial={{ opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ duration: 0.55 }}
                      className="absolute inset-0 w-full h-full"
                    >
                      <img
                        src={[
                          LANDING_IMAGES.tradingTerminal,
                          LANDING_IMAGES.cybertruck,
                          LANDING_IMAGES.vanguard,
                          LANDING_IMAGES.teslaHolding
                        ][currentSlide]}
                        alt="Operational Division"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />

                      <div className="absolute bottom-0 inset-x-0 p-6 md:p-12 text-white flex flex-col justify-end">
                        <div className="max-w-3xl space-y-3">
                          <h3 className="text-lg md:text-2xl font-black uppercase tracking-tight font-sans text-white">
                            {[
                              "300%+ Potential Returns",
                              "Smart, Data-Driven Decisions",
                              "Built for Real Investors",
                              "24/7 Market Vigilance"
                            ][currentSlide]}
                          </h3>
                          <p className="text-[11px] md:text-xs text-slate-300 font-light leading-relaxed max-w-2xl font-sans">
                            {[
                              "Users are seeing their portfolios grow dramatically by following AI-recommended entries and exits on high-potential stocks.",
                              "Our AI scans market trends, news sentiment, technical indicators, and institutional flow — faster and more accurately than any human trader.",
                              "Whether you’re opening your first position or managing a six-figure portfolio, the AI adapts to your risk level and goals.",
                              "Never miss a profitable opportunity again. The AI works around the clock while you focus on life."
                            ][currentSlide]}
                          </p>

                          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 mt-6 max-w-xl">
                            {[
                              [
                                { label: "Clearing Latency", value: "< 5ms" },
                                { label: "Order Routing", value: "Direct Reg T" },
                                { label: "Execution Model", value: "Fully Backed" }
                              ],
                              [
                                { label: "Fractional Minimum", value: "$1.00 USD" },
                                { label: "Daily Volume", value: "$4.8M+" },
                                { label: "Settlement", value: "T+0 Real-Time" }
                              ],
                              [
                                { label: "Custody Partners", value: "Apex / Apex Pro" },
                                { label: "Insurance Cap", value: "$500k SIPC Limit" },
                                { label: "Audit Frequency", value: "Daily Verification" }
                              ],
                              [
                                { label: "Target Model", value: "200–300% in 30 Days" },
                                { label: "Custodial Structure", value: "Direct Solvency" },
                                { label: "Clearing Vaults", value: "Off-Balance Sheet" }
                              ]
                            ][currentSlide].map((m) => (
                              <div key={m.label} className="space-y-1">
                                <span className="block text-[8px] font-mono tracking-widest text-slate-400 uppercase font-semibold">{m.label}</span>
                                <span className="block text-[11px] md:text-xs font-black text-white font-sans">{m.value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <div className="absolute bottom-6 right-6 md:right-12 z-20 flex gap-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentSlide(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${currentSlide === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/60'}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Yield estimator — pre-auth platform preview (global policy, not per-user) */}
              <div className="bg-white border-y border-slate-100 py-12 px-4 md:px-8">
                <div className="max-w-4xl mx-auto bg-slate-50 border border-slate-200/60 p-6 md:p-10 rounded-3xl shadow-xl">
                  <div className="space-y-6">
                    <div className="text-center space-y-2 select-none">
                      <h3 className="text-lg md:text-xl font-bold uppercase tracking-tight text-slate-900 font-sans">Projected Yield Estimator</h3>
                      <p className="text-xs text-slate-500 font-light leading-relaxed max-w-lg mx-auto">
                        Platform-wide preview at live TSLA prices — what every client sees before and after opening an account.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wide">
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                        TSLA ${tslaPrice.toFixed(2)}
                      </span>
                      <span className={`px-2.5 py-1 rounded-lg border ${
                        landingYield.softenMarketBadge
                          ? 'bg-slate-100 border-slate-200 text-slate-600'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      }`}>
                        {landingYield.softenMarketBadge
                          ? 'Market consolidating'
                          : `${tslaQuote.changePercent >= 0 ? '+' : ''}${tslaQuote.changePercent.toFixed(2)}% today`}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-500">
                        Min $5 crypto · $50 wire
                      </span>
                    </div>

                    <div className="space-y-4">
                      <div className="flex justify-between items-center text-[10px] font-mono uppercase font-bold text-slate-700 select-none">
                        <span>Sample allocation</span>
                        <span className="text-xs font-sans font-black text-[#A81C24] bg-red-50 border border-red-100 px-3 py-1 rounded-lg">
                          ${fmtUsd(calcAmount)} USD
                        </span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="25000"
                        step="5"
                        value={calcAmount}
                        onChange={(e) => setCalcAmount(Number(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#A81C24] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-slate-200">
                      <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                        <span className="block text-[8px] font-mono font-bold text-slate-400 uppercase tracking-widest leading-none">Fractional TSLA shares</span>
                        <span className="block text-base font-black text-slate-800 mt-2 font-mono">{estDepositSharesDisplay}</span>
                        <span className="block text-[10px] text-slate-400 mt-2">At live NASDAQ price · 4-decimal precision</span>
                      </div>
                      <div className={`p-4 rounded-xl border ${
                        landingYield.isPreservationPreview
                          ? 'bg-slate-50 border-slate-200/80'
                          : 'bg-white border-emerald-200/60'
                      }`}>
                        <span className={`block text-[8px] font-mono font-bold uppercase tracking-widest leading-none ${
                          landingYield.isPreservationPreview ? 'text-slate-600' : 'text-emerald-700'
                        }`}>Projected 30-day profit (300%)</span>
                        <span className={`block text-base font-black mt-2 ${
                          landingYield.isPreservationPreview ? 'text-slate-800' : 'text-emerald-600'
                        }`}>${fmtUsd(projected30dProfit)}</span>
                        <span className="block text-[10px] text-slate-400 mt-2">Example model: $5,000 → $20,000 in 30 days</span>
                      </div>
                      <div className={`p-4 rounded-xl border ${
                        landingYield.isPreservationPreview
                          ? 'bg-slate-50 border-slate-200/80'
                          : 'bg-white border-emerald-200/60'
                      }`}>
                        <span className={`block text-[8px] font-mono font-bold uppercase tracking-widest leading-none ${
                          landingYield.isPreservationPreview ? 'text-slate-600' : 'text-emerald-700'
                        }`}>Estimated 30-day portfolio value</span>
                        <span className={`block text-base font-black mt-2 ${
                          landingYield.isPreservationPreview ? 'text-slate-800' : 'text-emerald-600'
                        }`}>${fmtUsd(projected30dPortfolioValue)}</span>
                        <span className="block text-[10px] text-slate-400 mt-2">
                          {landingYield.isPreservationPreview
                            ? `Daily projected gain target: ${fmtUsd(projectedDailyTarget)}`
                            : `Daily projected gain target: ${fmtUsd(projectedDailyTarget)}`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Why Choose Section */}
              <div className="bg-slate-50 py-14 md:py-20 px-4 md:px-8 border-b border-slate-200">
                <div className="max-w-7xl mx-auto space-y-12">
                  <div className="text-center space-y-3 select-none">
                    <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight uppercase font-sans">How It Works</h2>
                    <div className="w-16 h-1 mt-1 bg-[#A81C24] mx-auto rounded-full" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 pt-4">
                    {[
                      { icon: Activity, title: '1. Sign Up & Connect', desc: "Create your account and link your brokerage (or trade manually)." },
                      { icon: TrendingUp, title: '2. AI Analyzes & Recommends', desc: 'Our system identifies the best stocks to open based on powerful predictive models.' },
                      { icon: Percent, title: '3. Execute & Profit', desc: 'Follow clear entry/exit signals. Watch your returns compound.' },
                    ].map(({ icon: Icon, title, desc }) => (
                      <div key={title} className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md hover:scale-[1.01] transition-all flex flex-col justify-between space-y-5">
                        <div className="space-y-3.5">
                          <div className="h-11 w-11 rounded-xl bg-red-50 flex items-center justify-center"><Icon className="h-5 w-5 text-[#A81C24]" /></div>
                          <div className="space-y-1">
                            <h4 className="font-bold text-[#111827] text-sm uppercase tracking-wider font-sans">{title}</h4>
                            <p className="text-xs text-slate-650 font-light leading-relaxed font-sans">{desc}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Testimonials */}
              <div className="bg-white py-16 px-4 md:px-8 border-b border-slate-200">
                <div className="max-w-7xl mx-auto space-y-10">
                  <div className="text-center space-y-2 select-none">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-2">
                      <Star className="h-3 w-3 fill-emerald-500 text-emerald-500" />
                      Rated 4.8 on Trustpilot
                    </div>
                    <h3 className="text-xl md:text-2xl font-bold uppercase tracking-tight text-slate-900 font-sans">What Investors Say</h3>
                    <p className="text-xs text-slate-500 font-light leading-relaxed max-w-lg mx-auto">
                      Real results from verified YieldMax FX clients.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {LANDING_TESTIMONIALS.map((item) => (
                      <div
                        key={item.name}
                        className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={item.photo}
                            alt={item.name}
                            className="h-12 w-12 rounded-full object-cover border-2 border-white shadow-md shrink-0"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 font-sans truncate">{item.name}</h4>
                            <p className="text-[10px] text-slate-500 font-mono truncate">{item.location}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: item.stars }).map((_, i) => (
                            <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-600 font-light leading-relaxed font-sans flex-1">
                          &ldquo;{item.quote}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                  <TrustComplianceBar variant="inline" className="pt-2" />
                </div>
              </div>

              {/* FAQ Accordion Section */}
              <div className="bg-slate-50 py-16 px-4 md:px-8 border-b border-slate-200">
                <div className="max-w-3xl mx-auto space-y-10">
                  <div className="text-center space-y-2 select-none">
                    <h3 className="text-xl md:text-2xl font-bold uppercase tracking-tight text-slate-900 font-sans">Frequently Asked Questions</h3>
                    <p className="text-xs text-slate-500 font-light leading-relaxed">
                      Common operational details concerning YieldMax FX balances, trades, and clearance.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {[
                      {
                        question: "How do fractional shares work at YieldMax FX?",
                        answer: "Our clearing engines work directly with Reg T regulated prime brokers to acquire genuine shares of TSLA. We split these shares into fractional portions down to 0.001 units, maintaining strict 1:1 asset backing in separate custody."
                      },
                      {
                        question: "What deposit methods are currently supported?",
                        answer: "We support secure Wire Transfers and automated NOWPayments integrations. Wire details are available in the funding portal, and deposits are approved securely by our operations team."
                      },
                      {
                        question: "How are projected returns modeled?",
                        answer: "The landing estimator uses a 30-day target model shown as an example scenario (such as $5,000 to $20,000). Actual day-by-day allocations are managed by execution strategy settings and can vary."
                      },
                      {
                        question: "Is my personal data and identity secure?",
                        answer: "Account data is protected with Firebase Authentication and Firestore security rules. Sensitive balance and ledger writes are server-only; profile fields are editable by you alone."
                      }
                    ].map((item, idx) => {
                      const isOpen = faqOpenIndex === idx;
                      return (
                        <div key={idx} className="border-b border-slate-200 pb-4">
                          <button
                            type="button"
                            onClick={() => setFaqOpenIndex(isOpen ? null : idx)}
                            className="w-full flex justify-between items-center text-left py-2 font-bold text-xs uppercase tracking-wider text-slate-800 hover:text-[#A81C24] transition-colors cursor-pointer"
                          >
                            <span>{item.question}</span>
                            <span className="text-sm font-bold font-mono">{isOpen ? '−' : '+'}</span>
                          </button>
                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <p className="text-xs text-slate-650 font-light leading-relaxed mt-2 pt-1 font-sans">
                                  {item.answer}
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* About page */}
          {landingActivePage === 'about' && (
            <div className="max-w-7xl mx-auto py-12 md:py-16 px-4 md:px-8 space-y-12 select-text animate-fade-in">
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
                    <img src={LANDING_IMAGES.aboutHeritage} alt="Corporate Office Heritage" className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Contact page */}
          {landingActivePage === 'contact' && (
            <div className="max-w-7xl mx-auto py-12 md:py-16 px-4 md:px-8 space-y-12 select-text animate-fade-in">
              <div className="text-center space-y-3 select-none">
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
                  <form onSubmit={handleContactSubmit} className="space-y-4 text-xs font-sans">
                    {contactError && (
                      <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl">{contactError}</div>
                    )}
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

          <div className="h-20" />
          {/* Sticky footer CTA */}
          <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-md select-none">
            <TrustComplianceBar variant="footer" />
            <div className="flex items-center justify-between px-4 md:px-8 py-3 border-t border-slate-100">
              <span className="text-[10px] font-mono text-slate-500 font-bold tracking-tight uppercase hidden sm:inline">
                Open your account in minutes
              </span>
              <button type="button" onClick={() => { setOnboardingStep(1); goTo('/onboarding'); }}
                className="ml-auto px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer font-sans uppercase shadow-sm">Open Account Now</button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ONBOARDING                                                          */}
      {/* ================================================================= */}
      {currentPage === 'onboarding' && (
        <div className="flex-1 flex flex-col bg-slate-50 select-text pb-28">
          <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between select-none font-sans">
            <button onClick={() => goTo('/landing')} className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-600 hover:text-emerald-800 uppercase cursor-pointer">
              <span>➔</span><span>Back to Landing</span>
            </button>
            <div className="flex items-center gap-2 select-none">
              <YieldMaxLogo className="h-7 w-7 shrink-0 drop-shadow-[0_1px_5px_rgba(239,68,68,0.25)]" />
              <span className="font-sans font-black text-xs tracking-tight uppercase text-slate-900">YieldMax FX</span>
            </div>
            <span className="text-[10px] uppercase font-bold text-slate-400 font-mono tracking-widest bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full select-none">Step {onboardingStep} of 2</span>
          </header>

          <div className="flex-grow py-10 px-4 flex items-center justify-center">
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden font-sans">
              <div className="p-6 pb-4 border-b border-slate-100 bg-slate-50/50 select-none">
                <h2 className="text-xl font-black text-slate-900 tracking-tight leading-none mt-1 uppercase font-sans">
                  {onboardingStep === 1 ? 'Account Details' : 'Identity Verification'}
                </h2>
                <p className="text-xs text-slate-500 font-light mt-1.5 leading-normal">
                  {onboardingStep === 1
                    ? 'Create your login credentials to access the platform.'
                    : 'Required for account compliance. Your data is encrypted and admin-protected.'}
                </p>
              </div>
              <div className="p-6 space-y-4">
                {onboardingError && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />{onboardingError}
                  </motion.div>
                )}
                {onboardingStep === 1 && (
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    setOnboardingError(null);
                    if (!onboardingFirstName.trim() || !onboardingLastName.trim()) {
                      setOnboardingError('First and last name are required.');
                      return;
                    }
                    if (onboardingPassword.length < 6) {
                      setOnboardingError('Password must be at least 6 characters.');
                      return;
                    }
                    setOnboardingStep(2);
                  }} className="space-y-4">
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
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Email Address</label>
                      <input type="email" required placeholder="name@example.com" value={onboardingEmail} onChange={(e) => setOnboardingEmail(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Password</label>
                      <div className="relative">
                        <input type={onboardingShowPassword ? 'text' : 'password'} required placeholder="At least 6 characters" value={onboardingPassword} onChange={(e) => setOnboardingPassword(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors font-mono pr-12" />
                        <button type="button" onClick={() => setOnboardingShowPassword(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-blue-500 font-bold cursor-pointer">{onboardingShowPassword ? 'Hide' : 'Show'}</button>
                      </div>
                    </div>
                    <button type="submit" className="w-full py-3.5 bg-[#A81C24] hover:bg-red-800 text-white font-black rounded-xl text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer">Continue</button>
                    <div className="text-center pt-2">
                      <span className="text-slate-400 text-xs">Already have an account? </span>
                      <button type="button" onClick={() => { goTo('/login'); setLoginErrorMessage(null); }} className="text-[#A81C24] hover:text-red-700 text-xs font-bold underline cursor-pointer">Log In</button>
                    </div>
                  </form>
                )}
                {onboardingStep === 2 && (
                  <form onSubmit={handleEmailSignup} className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Date of Birth</label>
                      <input type="date" required value={onboardingDob} onChange={(e) => setOnboardingDob(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors font-mono" />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Residential Address</label>
                      <input type="text" required placeholder="Street, City, State, ZIP" value={onboardingAddress} onChange={(e) => setOnboardingAddress(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors" />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">SSN / Tax ID</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="XXX-XX-XXXX"
                        value={onboardingTaxId}
                        onChange={(e) => setOnboardingTaxId(formatTaxIdInput(e.target.value))}
                        className="w-full px-3.5 py-2.5 border border-slate-200 bg-white text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] transition-colors font-mono tracking-wider"
                      />
                      <p className="text-[10px] text-slate-400 leading-relaxed">Stored securely. Used only for compliance and account verification.</p>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={() => { setOnboardingStep(1); setOnboardingError(null); }} className="w-1/3 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer">Back</button>
                      <button type="submit" disabled={onboardingLoading} className="flex-1 py-3.5 bg-[#A81C24] hover:bg-red-800 text-white font-black rounded-xl text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2">
                        {onboardingLoading ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" /><span>Creating Account...</span></> : 'Create Account'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-2xl">
            <TrustComplianceBar variant="footer" />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* LOGIN                                                               */}
      {/* ================================================================= */}
      {currentPage === 'login' && (
        <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100 pb-28 justify-center items-center">
          <header className="fixed top-0 inset-x-0 z-40 bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between select-none font-sans">
            <button onClick={() => goTo('/landing')} className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-600 hover:text-emerald-800 uppercase cursor-pointer"><span>➔</span><span>Back</span></button>
            <div className="flex items-center gap-2">
              <YieldMaxLogo className="h-7 w-7 shrink-0 drop-shadow-[0_1px_5px_rgba(239,68,68,0.25)]" />
              <span className="font-sans font-black text-xs tracking-tight uppercase text-slate-900">YieldMax FX</span>
            </div>
            <button onClick={() => { setOnboardingStep(1); goTo('/onboarding'); }} className="text-xs font-bold text-[#A81C24] hover:text-red-700 underline cursor-pointer">Create Account</button>
          </header>

          <div className="mt-20 w-full max-w-sm px-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden font-sans">
              <div className="p-7 border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white select-none">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Welcome Back</h2>
                <p className="text-xs text-slate-500 font-light mt-1">Sign in to access your portfolio.</p>
              </div>
              <div className="p-7 space-y-4">
                {loginErrorMessage && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />{loginErrorMessage}
                  </motion.div>
                )}

                {/* Email / Password Form */}
                <form onSubmit={handleEmailLogin} className="space-y-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Email Address</label>
                    <input
                      type="email" required autoComplete="email"
                      placeholder="you@example.com"
                      value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full px-3.5 py-3 border border-slate-200 bg-slate-50 text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] focus:ring-1 focus:ring-[#A81C24]/20 transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Password</label>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? 'text' : 'password'} required autoComplete="current-password"
                        placeholder="••••••••"
                        value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full px-3.5 py-3 border border-slate-200 bg-slate-50 text-slate-900 rounded-xl text-xs focus:outline-none focus:border-[#A81C24] focus:ring-1 focus:ring-[#A81C24]/20 transition-all font-mono pr-12"
                      />
                      <button type="button" onClick={() => setShowLoginPassword(p => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-blue-500 font-bold hover:text-blue-700 cursor-pointer">
                        {showLoginPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                  <button type="submit" disabled={loginIsLoading}
                    className="w-full py-3.5 bg-[#A81C24] hover:bg-red-800 text-white font-black rounded-xl text-xs uppercase tracking-widest transition-all shadow-md cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 mt-1">
                    {loginIsLoading ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" /><span>Signing in...</span></> : 'Sign In'}
                  </button>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 my-1">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">or</span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                {/* Google Sign In */}
                <button type="button" onClick={handleGoogleLogin} disabled={loginIsLoading}
                  className="w-full py-3 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl flex items-center justify-center gap-3 text-xs font-bold text-slate-700 transition-colors cursor-pointer shadow-sm disabled:opacity-50">
                  <div className="flex items-center gap-0.5 font-black text-base">
                    <span className="text-blue-500">G</span><span className="text-red-500">o</span><span className="text-amber-400">o</span><span className="text-blue-500">g</span><span className="text-green-500">l</span><span className="text-red-500">e</span>
                  </div>
                  <span>Continue with Google</span>
                </button>

                <div className="text-center pt-1">
                  <span className="text-slate-400 text-xs">No account? </span>
                  <button type="button" onClick={() => { setOnboardingStep(1); goTo('/onboarding'); }} className="text-[#A81C24] hover:text-red-700 text-xs font-bold underline cursor-pointer">Get Started Free</button>
                </div>
              </div>
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 z-30">
            <TrustComplianceBar variant="footer" />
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
            <DashboardSidebar onLogout={handleLogout} />
          </div>

          <div className="flex-1 flex flex-col h-screen overflow-hidden">
            {/* Dashboard header */}
            <header className="bg-[#A81C24] text-white px-3 sm:px-6 md:px-8 h-[60px] flex items-center justify-between shadow-lg shrink-0 select-none" id="sticky-header-pro">
              {/* Left: menu + brand */}
              <div className="flex items-center gap-2 min-w-0">
                <button type="button" onClick={() => setIsMobileSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer border border-white/10 shrink-0">
                  <Menu className="h-4 w-4" />
                </button>
                <YieldMaxLogo className="h-8 w-8 shrink-0 drop-shadow-[0_2px_8px_rgba(239,68,68,0.35)]" />
                <div className="min-w-0">
                  <span className="font-sans font-black text-xs sm:text-sm tracking-tight block uppercase text-white leading-none truncate">YieldMax FX</span>
                  <span className="text-[8px] font-mono tracking-widest text-red-200/80 font-medium uppercase block leading-none mt-0.5 hidden xs:block sm:block">High-Yield Stocks</span>
                </div>
              </div>
              {/* Right: portfolio value + logout */}
              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                <div className="text-right hidden md:block">
                  <span className="block text-[9px] text-red-200 font-bold uppercase tracking-wider font-mono">Net Portfolio</span>
                  <strong className="block text-sm font-mono font-black text-white">${displayPortfolioTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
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
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} exit={{ opacity: 0 }}
                        onClick={() => setIsMobileSidebarOpen(false)} className="fixed inset-0 bg-black z-50 lg:hidden cursor-pointer" />
                      <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 230 }}
                        className="fixed inset-y-0 left-0 w-[280px] bg-white shadow-2xl z-[55] flex flex-col lg:hidden select-none overflow-hidden rounded-r-3xl">
                        {/* Sidebar Brand Header - Red, matches desktop */}
                        <div className="bg-[#A81C24] px-5 h-[60px] flex items-center justify-between shrink-0 shadow-md">
                          <div className="flex items-center gap-2.5">
                            <YieldMaxLogo className="h-8 w-8 shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.25)]" />
                            <div className="min-w-0">
                              <span className="font-sans font-black text-sm tracking-tight block uppercase text-white leading-none">YieldMax FX</span>
                              <span className="text-[8px] font-mono tracking-widest text-red-200/80 font-medium uppercase block leading-none mt-0.5">High-Yield Stocks</span>
                            </div>
                          </div>
                          <button type="button" onClick={() => setIsMobileSidebarOpen(false)}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer">
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Nav content */}
                        <div className="flex-1 overflow-y-auto">
                          <DashboardSidebar onLogout={handleLogout} />
                        </div>

                        {/* Portfolio snapshot footer */}
                        <div className="border-t border-slate-100 px-4 py-3 bg-slate-50 shrink-0">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">Net Portfolio</span>
                              <strong className="block text-sm font-mono font-black text-slate-900">${displayPortfolioTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                            </div>
                            <div className={`text-right ${
                              positionView.mode !== 'live' && positionView.allocatedYield > 0
                                ? 'text-slate-600'
                                : displayPositionReturn >= 0
                                  ? 'text-emerald-600'
                                  : 'text-rose-600'
                            }`}>
                              <span className="block text-[9px] font-mono font-bold uppercase tracking-wider opacity-70">
                                {positionView.mode !== 'live' && positionView.allocatedYield > 0
                                  ? 'Net position view'
                                  : 'Total P&L'}
                              </span>
                              <strong className="block text-sm font-mono font-black">
                                {positionView.mode !== 'live' && positionView.allocatedYield > 0
                                  ? `$${Math.abs(displayPositionReturn).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                  : `${displayPositionReturn >= 0 ? '+' : '-'}$${Math.abs(displayPositionReturn).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                              </strong>
                            </div>
                          </div>
                        </div>
                      </motion.aside>
                    </>
                  )}
                </AnimatePresence>

                {/* Main content area */}
                <div className="max-w-5xl w-full mx-auto px-4 md:px-8 py-6">
                  <DashboardContent
                    sidebarActiveTab={sidebarActiveTab}
                    setSidebarActiveTab={goDashboardTab}
                    tslaPrice={tslaPrice}
                    tslaChangePercent={tslaQuote.changePercent}
                    portfolio={portfolio}
                    currentTotalMarketValue={currentTotalMarketValue}
                    currentTotalReturn={currentTotalReturn}
                    currentTotalReturnValuePercent={currentTotalReturnValuePercent}
                    currentPortfolioTotalValue={currentPortfolioTotalValue}
                    dbState={{ account: act, transactions: userData?.transactions ?? [], wallets: userData?.wallets ?? [] }}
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
                    isProcessing={isProcessing}
                    selectedCoin={selectedCoin}
                    setSelectedCoin={setSelectedCoin}
                    platformWire={platformWireDisplay}
                    userWireBank={userData?.account.user_wire_bank}
                    userWireForm={userWireForm}
                    setUserWireForm={setUserWireForm}
                    isEditingUserWire={isEditingUserWire}
                    setIsEditingUserWire={setIsEditingUserWire}
                    handleSaveUserWireBank={handleSaveUserWireBank}
                    handleCryptoWithdrawal={handleCryptoWithdrawal}
                    handleWireWithdrawal={handleWireWithdrawal}
                    COIN_RATES={coinRates}
                    chatMessages={chatMessages}
                    isTypingSupport={isTypingSupport}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    handleSendChatMessage={handleSendChatMessage}
                    chatEndRef={chatEndRef}
                    handleSaveProfile={handleSaveProfile}
                    handleWireDepositNotice={handleWireDepositNotice}
                    handleGenerateNowPaymentsInvoice={handleGenerateNowPaymentsInvoice}
                    savedWallets={userData?.wallets ?? []}
                    onAddWallet={handleAddWallet}
                    onDeleteWallet={handleDeleteWallet}
                    autoTradePlans={userData?.autotrades ?? []}
                    onSaveAutoTrade={handleSaveAutoTrade}
                    autoTradeSaving={autoTradeSaving}
                    tradeExecuting={tradeExecuting}
                    fundingConfirm={fundingConfirm}
                    onDismissFundingConfirm={() => setFundingConfirm(null)}
                    firebaseUser={firebaseUser}
                    yieldDisplayPolicy={yieldDisplayPolicy}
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
        <div className="fixed inset-0 z-[100] h-dvh w-full overflow-hidden">
          <AdminPortal firebaseUser={firebaseUser} onBack={() => goTo('/landing')} />
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: REVIEW ORDER                                                 */}
      {/* ================================================================= */}
      <AnimatePresence>
        {reviewOrderModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200 font-sans">
              <div className="bg-[#A81C24] text-white p-5 select-none relative">
                <button
                  type="button"
                  onClick={() => !tradeExecuting && setReviewOrderModal(false)}
                  disabled={tradeExecuting}
                  className="absolute top-4 right-4 text-white/85 hover:text-white hover:bg-white/10 p-1.5 rounded-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <X className="h-4 w-4" />
                </button>
                <h3 className="text-lg font-extrabold text-white leading-tight">Order summary</h3>
              </div>
              <div className="p-5 space-y-5">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs font-semibold select-none text-slate-700">
                  <div className="flex justify-between"><span className="text-slate-500">Ticker:</span><span>Tesla, Inc. (TSLA)</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Action:</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${activeExecuteTab === 'BUY' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#A81C24]'}`}>{activeExecuteTab} TSLA</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 font-mono"><span className="text-slate-500">Price:</span><span>${tslaPrice.toFixed(2)} USD</span></div>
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
                <button
                  type="button"
                  onClick={activeExecuteTab === 'BUY' ? executeBuyOrder : executeSellOrder}
                  disabled={tradeExecuting}
                  className="w-full py-3 bg-[#A81C24] hover:bg-[#8f151c] disabled:bg-[#A81C24]/70 text-white font-extrabold rounded-full text-xs uppercase tracking-widest transition-colors shadow-md cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {tradeExecuting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Placing order...</span>
                    </>
                  ) : (
                    <span>Confirm</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
