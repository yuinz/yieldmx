export type ComplianceStatus = 'APPROVED' | 'PENDING_REVIEW' | 'FLAGGED';

export interface AccountBalances {
  cash_settled: number;    // Fully settled cash, available to withdraw
  buying_power: number;    // Settled cash + instant credit on pending deposits
  pending_deposits: number; // In-flight deposit total
}

export interface BankAccount {
  id: string;
  name: string;
  mask: string;
  type: string;
}

export interface Account {
  id: string;
  clearing_account_id: string;
  compliance_status: ComplianceStatus;
  balances: AccountBalances;
  connected_bank: BankAccount;
}

export interface Transaction {
  id: string;
  account_id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  amount: number;
  status: 'PENDING' | 'SETTLED' | 'FAILED';
  timestamp: string;
  bankToken: string;
  screenshotBase64?: string;
  withdrawalAddress?: string;
  wireBankName?: string;
  wireRouting?: string;
  wireAccount?: string;
  wireBeneficiary?: string;
}

export interface Wallet {
  id: string;
  nickname: string;
  coin: string;
  address: string;
  timestamp: string;
}
