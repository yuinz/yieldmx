import type { AutoTradeDay, AutoTradePlan } from '../types';

/** Calendar date in the user's local timezone (not UTC). */
export function localIsoDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayIsoDate(): string {
  return localIsoDate();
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

/** 1-based cycle day from plan start (day 1 on start date). */
export function getAutoTradeDayNumber(plan: AutoTradePlan, today = todayIsoDate()): number {
  const todayEntry = getAutoTradeTodayEntry(plan, today);
  if (todayEntry) return todayEntry.day;

  const start = plan.startDate;
  if (!start || today < start) return 1;

  const [sy, sm, sd] = start.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const diff = Math.floor(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / 86400000
  );
  const maxDay = plan.days?.length ?? 30;
  return Math.min(Math.max(diff + 1, 1), maxDay);
}
