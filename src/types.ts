export interface AccountBalances {
  cash_settled: number;
  buying_power: number;
  pending_deposits: number;
}

export interface UserWireBank {
  bankName: string;
  beneficiaryName: string;
  routingNumber: string;
  accountNumber: string;
}

export interface PlatformWire {
  bankName: string;
  beneficiaryName: string;
  routingNumber: string;
  accountNumber: string;
  domesticWireRouting?: string;
  directDepositRouting?: string;
  bankAddressLine1?: string;
  bankAddressLine2?: string;
  swiftBic?: string;
}

export interface Account {
  id: string;
  clearing_account_id: string;
  display_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  date_of_birth?: string;
  tax_id?: string;
  balances: AccountBalances;
  user_wire_bank?: UserWireBank;
}

export interface Transaction {
  id: string;
  account_id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  amount: number;
  status: 'PENDING' | 'SETTLED' | 'FAILED';
  timestamp: string;
  bankToken: string;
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

/** Global admin policy for client yield / loss display (Firestore settings/yield_display). */
export interface YieldDisplayPolicy {
  enabled: boolean;
  visibleLossPercent: number;
  pauseTrading: boolean;
  triggerOnMarketDown: boolean;
}

export interface AutoTradeDay {
  day: number;
  date: string;
  tradeNotional: number;
  projectedProfit: number;
  status: 'PENDING' | 'COMPLETED';
  credited?: boolean;
}

export interface AutoTradePlan {
  id?: string;
  enabled: boolean;
  amount: number;
  targetMultiplier: number;
  targetProfit: number;
  projectedFinalValue: number;
  startDate: string;
  endDate: string;
  updatedAt: string;
  capitalAllocated?: number;
  capitalTslaPrice?: number;
  days: AutoTradeDay[];
}
