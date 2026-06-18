export interface AutoTradeDay {
  day: number;
  date: string;
  tradeNotional: number;
  projectedProfit: number;
  status: 'PENDING' | 'COMPLETED';
  credited?: boolean;
}

export interface AutoTradePlan {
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

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localIsoFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isActiveCycle(plan: AutoTradePlan | null | undefined, today = todayIsoDate()): boolean {
  if (!plan?.enabled) return false;
  return Boolean(plan.endDate && plan.endDate >= today && plan.startDate <= today);
}

export function buildAutoTradePlan(uid: string, amount: number, enabled: boolean): AutoTradePlan {
  const clampedAmount = Math.max(100, round2(amount));
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const seed = hashSeed(`${uid}:${clampedAmount}:${localIsoFromDate(start)}`);
  const rand = mulberry32(seed);
  const targetMultiplier = round2(3 + rand());
  const projectedFinalValue = round2(clampedAmount * targetMultiplier);
  const targetProfit = round2(projectedFinalValue - clampedAmount);

  const rawWeights = Array.from({ length: 30 }, () => 0.5 + rand() * 1.5);
  const sumWeights = rawWeights.reduce((acc, w) => acc + w, 0);

  let allocatedProfit = 0;
  const todayIso = todayIsoDate();
  const days: AutoTradeDay[] = rawWeights.map((weight, idx) => {
    const dayProfit =
      idx === rawWeights.length - 1
        ? round2(targetProfit - allocatedProfit)
        : round2((targetProfit * weight) / sumWeights);
    allocatedProfit = round2(allocatedProfit + dayProfit);

    const date = new Date(start);
    date.setDate(start.getDate() + idx);
    const isoDate = localIsoFromDate(date);

    const tradeNotional = round2(clampedAmount * (0.04 + rand() * 0.08));

    return {
      day: idx + 1,
      date: isoDate,
      tradeNotional,
      projectedProfit: dayProfit,
      status: isoDate <= todayIso ? 'COMPLETED' : 'PENDING',
      credited: false,
    };
  });

  return {
    enabled,
    amount: clampedAmount,
    targetMultiplier,
    targetProfit,
    projectedFinalValue,
    startDate: days[0].date,
    endDate: days[days.length - 1].date,
    updatedAt: new Date().toISOString(),
    days,
  };
}

export function getUncreditedElapsedDays(plan: AutoTradePlan, today = todayIsoDate()): AutoTradeDay[] {
  return plan.days.filter((d) => d.date <= today && !d.credited && d.projectedProfit > 0);
}
