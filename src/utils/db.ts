/**
 * db.ts — Firebase Firestore data service.
 * All app state is persisted here. No localStorage, no simulation.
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
  serverTimestamp,
  Unsubscribe,
  collectionGroup,
  getDocs,
} from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Account, Transaction, Wallet } from '../types';

// Ensure Firebase is only initialized once
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = firebaseConfig.firestoreDatabaseId 
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// ─── Default seed data for a brand-new user ───────────────────────────────────

const DEFAULT_ACCOUNT: Omit<Account, 'id'> = {
  clearing_account_id: 'clg_partner_ch_00192',
  compliance_status: 'APPROVED',
  balances: {
    cash_settled: 0,
    buying_power: 0,
    pending_deposits: 0,
  },
  connected_bank: {
    id: '',
    name: '',
    mask: '',
    type: '',
  },
};

const DEFAULT_PORTFOLIO: Portfolio = {
  tsla_shares: 0,
  avg_price: 0,
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Portfolio {
  tsla_shares: number;
  avg_price: number;
}

export interface UserData {
  account: Account;
  portfolio: Portfolio;
  transactions: Transaction[];
  wallets: Wallet[];
}

export async function initUserData(uid: string, displayName?: string, email?: string): Promise<void> {
  const accountRef = doc(db, 'users', uid, 'data', 'account');
  const snap = await getDoc(accountRef);
  if (snap.exists()) {
    const existing = snap.data();
    const updates: any = {};
    if (email && !existing.email) updates.email = email;
    if (displayName && !existing.display_name) updates.display_name = displayName;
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
      ...DEFAULT_ACCOUNT 
    }),
    setDoc(doc(db, 'users', uid, 'data', 'portfolio'), DEFAULT_PORTFOLIO),
  ]);
}

// ─── Real-time listener — returns an unsubscribe fn ──────────────────────────

export function subscribeUserData(
  uid: string,
  onChange: (data: UserData) => void
): Unsubscribe {
  let account: Account | null = null;
  let portfolio: Portfolio | null = null;
  let transactions: Transaction[] = [];
  let wallets: Wallet[] = [];

  const emit = () => {
    if (account && portfolio) {
      onChange({ account, portfolio, transactions, wallets });
    }
  };

  const unsubAccount = onSnapshot(
    doc(db, 'users', uid, 'data', 'account'),
    (snap) => {
      if (snap.exists()) {
        account = { id: uid, ...(snap.data() as Omit<Account, 'id'>) };
        emit();
      }
    }
  );

  const unsubPortfolio = onSnapshot(
    doc(db, 'users', uid, 'data', 'portfolio'),
    (snap) => {
      if (snap.exists()) {
        portfolio = snap.data() as Portfolio;
        emit();
      }
    }
  );

  const unsubTx = onSnapshot(
    query(
      collection(db, 'users', uid, 'transactions'),
      orderBy('timestamp', 'desc')
    ),
    (snap) => {
      transactions = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }));
      emit();
    }
  );

  const unsubWallets = onSnapshot(
    collection(db, 'users', uid, 'wallets'),
    (snap) => {
      wallets = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Wallet, 'id'>) }));
      emit();
    }
  );

  return () => {
    unsubAccount();
    unsubPortfolio();
    unsubTx();
    unsubWallets();
  };
}

// ─── Account mutations ────────────────────────────────────────────────────────

export async function updateAccount(uid: string, fields: Partial<Account>): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'data', 'account'), fields as Record<string, unknown>);
}

export async function updateBalances(
  uid: string,
  balances: Account['balances']
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'data', 'account'), { balances });
}

// ─── Portfolio mutations ──────────────────────────────────────────────────────

export async function updatePortfolio(uid: string, portfolio: Portfolio): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'data', 'portfolio'), portfolio);
}

// ─── Transaction mutations ────────────────────────────────────────────────────

export async function addTransaction(
  uid: string,
  tx: Omit<Transaction, 'id'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'users', uid, 'transactions'), tx);
  return ref.id;
}

export async function settleTransaction(uid: string, transactionId: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
    status: 'SETTLED',
  });
}

// ─── Wallet mutations ─────────────────────────────────────────────────────────

export async function addWallet(
  uid: string,
  wallet: Omit<Wallet, 'id'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'users', uid, 'wallets'), wallet);
  return ref.id;
}

export async function deleteWallet(uid: string, walletId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'wallets', walletId));
}

// ─── Admin requests management ───────────────────────────────────────────────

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

export async function addAdminRequest(req: Omit<AdminRequest, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'admin_requests'), req);
  return ref.id;
}

export function subscribeAdminRequests(onChange: (requests: AdminRequest[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'admin_requests'), orderBy('timestamp', 'desc')),
    (snap) => {
      const requests = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminRequest, 'id'>),
      }));
      onChange(requests);
    }
  );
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
    const balances = {
      ...acc.balances,
      cash_settled: (acc.balances.cash_settled || 0) + req.amount,
      buying_power: (acc.balances.buying_power || 0) + req.amount,
    };
    await updateDoc(accountRef, { balances });
  }
}

export async function rejectDepositRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'REJECTED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'FAILED',
  });
}

export async function approveWithdrawalRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'APPROVED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'SETTLED',
  });

  // Deduct balance now that admin has approved the withdrawal
  const accountRef = doc(db, 'users', req.userId, 'data', 'account');
  const accountSnap = await getDoc(accountRef);
  if (accountSnap.exists()) {
    const acc = accountSnap.data() as Account;
    const balances = {
      ...acc.balances,
      cash_settled: Math.max(0, (acc.balances.cash_settled || 0) - req.amount),
      buying_power: Math.max(0, (acc.balances.buying_power || 0) - req.amount),
    };
    await updateDoc(accountRef, { balances });
  }
}

export async function rejectWithdrawalRequest(req: AdminRequest): Promise<void> {
  await updateDoc(doc(db, 'admin_requests', req.id), { status: 'REJECTED' });
  await updateDoc(doc(db, 'users', req.userId, 'transactions', req.transactionId), {
    status: 'FAILED',
  });
  // Balance is NOT modified — nothing was deducted when the request was submitted.
}
// ─── Chat Data Service ────────────────────────────────────────────────────────
export function subscribeChatMessages(
  uid: string,
  onData: (messages: any[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'chat'),
    orderBy('timestamp', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
    onData(messages);
  });
}

export async function sendChatMessage(uid: string, text: string, sender: 'user' | 'support' = 'user') {
  const chatRef = collection(db, 'users', uid, 'chat');
  await addDoc(chatRef, {
    text,
    sender,
    timestamp: serverTimestamp(),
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
    if (!userMap[uid]) {
      userMap[uid] = {};
    }
    if (docSnap.id === 'account') {
      userMap[uid].account = { id: uid, ...(docSnap.data() as Omit<Account, 'id'>) } as Account;
    } else if (docSnap.id === 'portfolio') {
      userMap[uid].portfolio = docSnap.data() as Portfolio;
    }
  });

  const list: AdminUserListItem[] = [];
  for (const uid of Object.keys(userMap)) {
    const item = userMap[uid];
    if (item.account) {
      list.push({
        uid,
        account: item.account,
        portfolio: item.portfolio || { tsla_shares: 0, avg_price: 0 },
      });
    }
  }
  return list;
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
  
  await Promise.all([
    updateDoc(accountRef, {
      'balances.cash_settled': cash_settled,
      'balances.buying_power': buying_power,
    }),
    setDoc(portfolioRef, {
      tsla_shares,
      avg_price,
    }),
  ]);
}

