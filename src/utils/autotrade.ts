import type { AutoTradeDay, AutoTradePlan } from '../types';

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isActiveAutoTradeCycle(
  plan: AutoTradePlan | null | undefined,
  today = todayIsoDate()
): boolean {
  if (!plan?.enabled) return false;
  return Boolean(plan.endDate && plan.endDate >= today && plan.startDate <= today);
}

export function getAutoTradeRealized(plan: AutoTradePlan | null | undefined, today = todayIsoDate()): number {
  if (!plan?.days?.length) return 0;
  return plan.days
    .filter((d) => d.date <= today)
    .reduce((sum, d) => sum + (d.credited ? d.projectedProfit : 0), 0);
}

export function getAutoTradeProjectedElapsed(
  plan: AutoTradePlan | null | undefined,
  today = todayIsoDate()
): number {
  if (!plan?.days?.length) return 0;
  return plan.days
    .filter((d) => d.date <= today)
    .reduce((sum, d) => sum + d.projectedProfit, 0);
}

export function getAutoTradeTodayEntry(
  plan: AutoTradePlan | null | undefined,
  today = todayIsoDate()
): AutoTradeDay | null {
  return plan?.days?.find((d) => d.date === today) ?? null;
}
