/**
 * db.ts — Firebase Firestore data service.
 * Sensitive writes (balances, portfolio, trades) are server-only via /api routes.
 */
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
  collectionGroup,
  getDocs,
} from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  Account,
  Transaction,
  Wallet,
  UserWireBank,
  PlatformWire,
  YieldDisplayPolicy,
  AutoTradePlan,
} from '../types';
import { DEFAULT_YIELD_DISPLAY_POLICY, normalizeYieldDisplayPolicy } from './positionDisplay';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

const DEFAULT_ACCOUNT: Omit<Account, 'id'> = {
  clearing_account_id: 'clg_partner_ch_00192',
  balances: {
    cash_settled: 0,
    buying_power: 0,
    pending_deposits: 0,
  },
};

const DEFAULT_PORTFOLIO: Portfolio = {
  tsla_shares: 0,
  avg_price: 0,
};

export interface Portfolio {
  tsla_shares: number;
  avg_price: number;
}

export interface UserData {
  account: Account;
  portfolio: Portfolio;
  transactions: Transaction[];
  wallets: Wallet[];
  autotrade: AutoTradePlan | null;
}

export interface SignupIdentity {
  date_of_birth?: string;
  tax_id?: string;
  address?: string;
}

export async function initUserData(
  uid: string,
  displayName?: string,
  email?: string,
  identity?: SignupIdentity
): Promise<void> {
  const accountRef = doc(db, 'users', uid, 'data', 'account');
  const snap = await getDoc(accountRef);
  if (snap.exists()) {
    const existing = snap.data();
    const updates: Record<string, string> = {};
    if (email && !existing.email) updates.email = email;
    if (displayName && !existing.display_name) updates.display_name = displayName;
    if (identity?.date_of_birth && !existing.date_of_birth) updates.date_of_birth = identity.date_of_birth;
    if (identity?.tax_id && !existing.tax_id) updates.tax_id = identity.tax_id;
    if (identity?.address && !existing.address) updates.address = identity.address;
    if (Object.keys(updates).length > 0) {
      await updateDoc(accountRef, updates);
    }
    return;
  }

  await Promise.all([
    setDoc(accountRef, {
      id: uid,
      display_name: displayName ?? '',
      email: email ?? '',
      date_of_birth: identity?.date_of_birth ?? '',
      tax_id: identity?.tax_id ?? '',
      address: identity?.address ?? '',
      ...DEFAULT_ACCOUNT,
    }),
    setDoc(doc(db, 'users', uid, 'data', 'portfolio'), DEFAULT_PORTFOLIO),
  ]);
}

export function subscribeUserData(
  uid: string,
  onChange: (data: UserData) => void
): Unsubscribe {
  let account: Account | null = null;
  let portfolio: Portfolio | null = null;
  let transactions: Transaction[] = [];
  let wallets: Wallet[] = [];
  let autotrade: AutoTradePlan | null = null;

  const emit = () => {
    if (account && portfolio) {
      onChange({ account, portfolio, transactions, wallets, autotrade });
    }
  };

  const unsubAccount = onSnapshot(doc(db, 'users', uid, 'data', 'account'), (snap) => {
    if (snap.exists()) {
      account = { id: uid, ...(snap.data() as Omit<Account, 'id'>) };
      emit();
    }
  });

  const unsubPortfolio = onSnapshot(doc(db, 'users', uid, 'data', 'portfolio'), (snap) => {
    if (snap.exists()) {
      portfolio = snap.data() as Portfolio;
      emit();
    }
  });

  const unsubTx = onSnapshot(
    query(collection(db, 'users', uid, 'transactions'), orderBy('timestamp', 'desc')),
    (snap) => {
      transactions = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }));
      emit();
    }
  );

  const unsubWallets = onSnapshot(collection(db, 'users', uid, 'wallets'), (snap) => {
    wallets = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Wallet, 'id'>) }));
    emit();
  });

  const unsubAutoTrade = onSnapshot(doc(db, 'users', uid, 'data', 'autotrade'), (snap) => {
    autotrade = snap.exists() ? (snap.data() as AutoTradePlan) : null;
    emit();
  });

  return () => {
    unsubAccount();
    unsubPortfolio();
    unsubTx();
    unsubWallets();
    unsubAutoTrade();
  };
}

export function subscribePlatformWire(onChange: (wire: PlatformWire | null) => void): Unsubscribe {
  return onSnapshot(doc(db, 'settings', 'platform_wire'), (snap) => {
    onChange(snap.exists() ? (snap.data() as PlatformWire) : null);
  });
}

export function subscribeYieldDisplayPolicy(onChange: (policy: YieldDisplayPolicy) => void): Unsubscribe {
  return onSnapshot(doc(db, 'settings', 'yield_display'), (snap) => {
    onChange(
      snap.exists()
        ? normalizeYieldDisplayPolicy(snap.data() as Partial<YieldDisplayPolicy>)
        : DEFAULT_YIELD_DISPLAY_POLICY
    );
  });
}

export async function updateUserProfile(
  uid: string,
  fields: { display_name?: string; phone?: string; address?: string; tax_id?: string }
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'data', 'account'), fields);
}

export async function updateUserWireBank(uid: string, bank: UserWireBank): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'data', 'account'), { user_wire_bank: bank });
}

export async function saveAutoTradePlan(uid: string, plan: AutoTradePlan): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'data', 'autotrade'), plan, { merge: true });
}

export async function addWallet(uid: string, wallet: Omit<Wallet, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'users', uid, 'wallets'), wallet);
  return ref.id;
}

export async function deleteWallet(uid: string, walletId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'wallets', walletId));
}

export interface AdminRequest {
  id: string;
  userId: string;
  userEmail: string;
  transactionId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  method: 'WIRE' | 'CRYPTO';
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  timestamp: string;
  screenshotBase64?: string;
  withdrawalAddress?: string;
  wireBankName?: string;
  wireRouting?: string;
  wireAccount?: string;
  wireBeneficiary?: string;
}

export function subscribeAdminRequests(onChange: (requests: AdminRequest[]) => void): Unsubscribe {
  return onSnapshot(query(collection(db, 'admin_requests'), orderBy('timestamp', 'desc')), (snap) => {
    onChange(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminRequest, 'id'>),
      }))
    );
  });
}

export async function approveDepositRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'APPROVED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'SETTLED',
  });

  const accountRef = doc(db, 'users', req.userId, 'data', 'account');
  const accountSnap = await getDoc(accountRef);
  if (accountSnap.exists()) {
    const acc = accountSnap.data() as Account;
    const balances = acc.balances;
    await updateDoc(accountRef, {
      balances: {
        cash_settled: (balances.cash_settled || 0) + req.amount,
        buying_power: (balances.buying_power || 0) + req.amount,
        pending_deposits: Math.max(0, (balances.pending_deposits || 0) - req.amount),
      },
    });
  }
}

export async function rejectDepositRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'REJECTED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'FAILED',
  });

  const accountRef = doc(db, 'users', req.userId, 'data', 'account');
  const accountSnap = await getDoc(accountRef);
  if (accountSnap.exists()) {
    const acc = accountSnap.data() as Account;
    await updateDoc(accountRef, {
      'balances.pending_deposits': Math.max(0, (acc.balances.pending_deposits || 0) - req.amount),
    });
  }
}

export async function approveWithdrawalRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'APPROVED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'SETTLED',
  });

  const accountRef = doc(db, 'users', req.userId, 'data', 'account');
  const accountSnap = await getDoc(accountRef);
  if (accountSnap.exists()) {
    const acc = accountSnap.data() as Account;
    const balances = acc.balances;
    await updateDoc(accountRef, {
      balances: {
        cash_settled: Math.max(0, (balances.cash_settled || 0) - req.amount),
        buying_power: Math.max(0, (balances.buying_power || 0) - req.amount),
        pending_deposits: balances.pending_deposits || 0,
      },
    });
  }
}

export async function rejectWithdrawalRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'REJECTED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'FAILED',
  });
}

export function subscribeChatMessages(uid: string, onData: (messages: any[]) => void): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'chat'), orderBy('timestamp', 'asc'));
  return onSnapshot(q, (snapshot) => {
    onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function sendChatMessage(uid: string, text: string, sender: 'user' | 'support' = 'user') {
  await addDoc(collection(db, 'users', uid, 'chat'), {
    text,
    sender,
    timestamp: new Date(),
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
}

export interface AdminUserListItem {
  uid: string;
  account: Account;
  portfolio: Portfolio;
}

export async function getAllUsers(): Promise<AdminUserListItem[]> {
  const querySnapshot = await getDocs(collectionGroup(db, 'data'));
  const userMap: Record<string, { account?: Account; portfolio?: Portfolio }> = {};

  querySnapshot.forEach((docSnap) => {
    const parentDoc = docSnap.ref.parent.parent;
    if (!parentDoc) return;
    const uid = parentDoc.id;
    if (!userMap[uid]) userMap[uid] = {};
    if (docSnap.id === 'account') {
      userMap[uid].account = { id: uid, ...(docSnap.data() as Omit<Account, 'id'>) } as Account;
    } else if (docSnap.id === 'portfolio') {
      userMap[uid].portfolio = docSnap.data() as Portfolio;
    }
  });

  return Object.keys(userMap)
    .filter((uid) => userMap[uid].account)
    .map((uid) => ({
      uid,
      account: userMap[uid].account!,
      portfolio: userMap[uid].portfolio || { tsla_shares: 0, avg_price: 0 },
    }));
}

export async function updateUserBalancesAndPortfolio(
  uid: string,
  cash_settled: number,
  buying_power: number,
  tsla_shares: number,
  avg_price: number
): Promise<void> {
  const accountRef = doc(db, 'users', uid, 'data', 'account');
  const portfolioRef = doc(db, 'users', uid, 'data', 'portfolio');
  const accountSnap = await getDoc(accountRef);
  const pending = accountSnap.exists() ? (accountSnap.data() as Account).balances.pending_deposits || 0 : 0;

  await Promise.all([
    updateDoc(accountRef, {
      'balances.cash_settled': cash_settled,
      'balances.buying_power': buying_power,
      'balances.pending_deposits': pending,
    }),
    setDoc(portfolioRef, { tsla_shares, avg_price }),
  ]);
}
