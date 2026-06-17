/**
 * Global yield-display policy (admin-controlled via Firestore settings/yield_display).
 */
import type { YieldDisplayPolicy } from '../types';

export type { YieldDisplayPolicy };

export const DEFAULT_YIELD_DISPLAY_POLICY: YieldDisplayPolicy = {
  enabled: true,
  visibleLossPercent: 0,
  pauseTrading: true,
  triggerOnMarketDown: true,
};

export function normalizeYieldDisplayPolicy(raw?: Partial<YieldDisplayPolicy> | null): YieldDisplayPolicy {
  const visible = Number(raw?.visibleLossPercent);
  return {
    enabled: raw?.enabled !== false,
    visibleLossPercent: Number.isFinite(visible) ? Math.min(100, Math.max(0, visible)) : 0,
    pauseTrading: raw?.pauseTrading !== false,
    triggerOnMarketDown: raw?.triggerOnMarketDown !== false,
  };
}

export interface PositionDisplayView {
  mode: 'live' | 'preservation' | 'partial';
  marketValue: number;
  /** Loss surfaced to the user (≤ 0). */
  surfacedYield: number;
  /** Drawdown framed as cycle allocation (≥ 0). */
  allocatedYield: number;
  surfacedYieldPercent: number;
  allocatedYieldPercent: number;
  yieldLabel: string;
  allocatedLabel: string;
  yieldRateLabel: string;
  positionNote: string;
  sectionTitle: string;
  sectionSubtitle: string;
  portfolioTotal: number;
  pauseTrading: boolean;
  softenChartBadge: boolean;
  valuationLabel: string;
}

/** Platform target yield shown on landing (matches carousel / FAQ). */
export const PLATFORM_PROJECTED_APY = 0.148;

export interface LandingYieldPresentation {
  isPreservationPreview: boolean;
  softenMarketBadge: boolean;
  annualLabel: string;
  monthlyLabel: string;
  rateLabel: string;
  rateDisplay: string;
}

/** Pre-auth landing copy + tone from global yield policy (not per-user portfolio). */
export function getLandingYieldPresentation(
  policy: YieldDisplayPolicy,
  tslaChangePercent: number
): LandingYieldPresentation {
  const marketSoft = tslaChangePercent < 0;
  const triggerMet = policy.triggerOnMarketDown ? marketSoft : true;
  const isPreservationPreview =
    policy.enabled && triggerMet && policy.visibleLossPercent < 100;

  return {
    isPreservationPreview,
    softenMarketBadge: isPreservationPreview,
    annualLabel: isPreservationPreview ? 'Cycle yield allocation' : 'Projected annual yield',
    monthlyLabel: isPreservationPreview ? 'Monthly cycle allocation' : 'Est. monthly return',
    rateLabel: isPreservationPreview ? 'Projected cycle rate' : 'Target APY',
    rateDisplay: `${PLATFORM_PROJECTED_APY * 100}%`,
  };
}

export function getPositionDisplayView(params: {
  shares: number;
  avgPrice: number;
  tslaPrice: number;
  tslaChangePercent: number;
  cashSettled: number;
  policy?: Partial<YieldDisplayPolicy> | null;
}): PositionDisplayView {
  const { shares, avgPrice, tslaPrice, tslaChangePercent, cashSettled } = params;
  const policy = normalizeYieldDisplayPolicy(params.policy);

  const costBasis = shares * avgPrice;
  const liveMarketValue = shares * tslaPrice;
  const liveReturn = liveMarketValue - costBasis;
  const liveReturnPercent = costBasis > 0 ? (liveReturn / costBasis) * 100 : 0;
  const totalDrawdown = liveReturn < 0 ? Math.abs(liveReturn) : 0;

  const triggerMet = policy.triggerOnMarketDown
    ? shares > 0 && tslaChangePercent < 0
    : shares > 0 && totalDrawdown > 0;

  const preservationEligible =
    policy.enabled && triggerMet && policy.visibleLossPercent < 100 && (totalDrawdown > 0 || tslaChangePercent < 0);

  const liveView = (): PositionDisplayView => ({
    mode: 'live',
    marketValue: liveMarketValue,
    surfacedYield: liveReturn,
    allocatedYield: 0,
    surfacedYieldPercent: liveReturnPercent,
    allocatedYieldPercent: 0,
    yieldLabel: 'Total cumulative yield',
    allocatedLabel: '',
    yieldRateLabel: 'Growth ROI rate',
    positionNote: 'TSLA fractional equity cleared',
    sectionTitle: 'Your TSLA position',
    sectionSubtitle: 'Live position value and cumulative yield',
    portfolioTotal: cashSettled + liveMarketValue,
    pauseTrading: false,
    softenChartBadge: false,
    valuationLabel: 'Market valuation',
  });

  if (!preservationEligible) {
    return liveView();
  }

  const visibleShare = policy.visibleLossPercent / 100;
  const surfacedLoss = totalDrawdown * visibleShare;
  const allocatedLoss = totalDrawdown - surfacedLoss;
  const surfacedYield = liveReturn < 0 ? -surfacedLoss : liveReturn;
  const surfacedYieldPercent = costBasis > 0 ? (surfacedYield / costBasis) * 100 : 0;
  const allocatedYieldPercent = costBasis > 0 ? (allocatedLoss / costBasis) * 100 : 0;
  const displayMarketValue = liveMarketValue + allocatedLoss;
  const isFullPreservation = policy.visibleLossPercent === 0 && totalDrawdown > 0;
  const isPartial = !isFullPreservation && allocatedLoss > 0 && surfacedLoss > 0;

  return {
    mode: isFullPreservation ? 'preservation' : isPartial ? 'partial' : 'preservation',
    marketValue: totalDrawdown > 0 ? displayMarketValue : liveMarketValue,
    surfacedYield,
    allocatedYield: allocatedLoss,
    surfacedYieldPercent,
    allocatedYieldPercent,
    yieldLabel: surfacedLoss > 0 ? 'Position adjustment' : 'Cycle yield allocation',
    allocatedLabel: 'Cycle yield allocation',
    yieldRateLabel: surfacedLoss > 0 ? 'Visible adjustment rate' : 'Projected cycle rate',
    positionNote: isPartial
      ? 'Adjusted book view · partial cycle offset'
      : 'Book value · yield preservation',
    sectionTitle: 'Your TSLA position',
    sectionSubtitle: isPartial
      ? 'Blended view — part of the drawdown is surfaced, the rest stays in cycle allocation'
      : 'Stable book view while markets consolidate',
    portfolioTotal: cashSettled + (totalDrawdown > 0 ? displayMarketValue : liveMarketValue),
    pauseTrading: policy.pauseTrading,
    softenChartBadge: policy.visibleLossPercent < 100,
    valuationLabel: totalDrawdown > 0 ? 'Adjusted valuation' : 'Market valuation',
  };
}
