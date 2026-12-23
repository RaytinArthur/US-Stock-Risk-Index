import { RiskLevel, ZoneId } from './types';

export interface RiskThreshold {
  id: ZoneId;
  min: number;
  max: number;
  level: RiskLevel;
  color: string;
  softBg: string;
  border: string;
}

// Apple iOS/macOS Dark System Palette — Unified 0–100 Normalized Scale:
// 0–20:   Extreme Froth / Escape Top (System Red)
// 20–40:  Overheated / Caution (System Orange)
// 40–70:  Normal Market (System Cyan/Blue)
// 70–80:  Pullback / Start Scaling In (System Mint)
// 80+:    Extreme Panic / Prime Dip-Buy (System Green)
export const RISK_THRESHOLDS: RiskThreshold[] = [
  {
    id: 'escape',
    min: 0,
    max: 20,
    level: RiskLevel.EXTREME_FROTH,
    color: '#FF453A',
    softBg: 'rgba(255, 69, 58, 0.12)',
    border: 'rgba(255, 69, 58, 0.28)'
  },
  {
    id: 'overheat',
    min: 20,
    max: 40,
    level: RiskLevel.OVERHEATED,
    color: '#FF9F0A',
    softBg: 'rgba(255, 159, 10, 0.12)',
    border: 'rgba(255, 159, 10, 0.28)'
  },
  {
    id: 'normal',
    min: 40,
    max: 70,
    level: RiskLevel.NORMAL,
    color: '#64D2FF',
    softBg: 'rgba(100, 210, 255, 0.11)',
    border: 'rgba(100, 210, 255, 0.28)'
  },
  {
    id: 'pullback',
    min: 70,
    max: 80,
    level: RiskLevel.PULLBACK,
    color: '#32D74B',
    softBg: 'rgba(50, 215, 75, 0.12)',
    border: 'rgba(50, 215, 75, 0.28)'
  },
  {
    id: 'panic',
    min: 80,
    max: 100,
    level: RiskLevel.EXTREME_PANIC,
    color: '#30D158',
    softBg: 'rgba(48, 209, 88, 0.15)',
    border: 'rgba(48, 209, 88, 0.34)'
  }
];

export const getRiskThreshold = (score: number): RiskThreshold => {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 80) return RISK_THRESHOLDS[4];
  return (
    RISK_THRESHOLDS.find((t) => clamped >= t.min && clamped < t.max) ??
    RISK_THRESHOLDS[2]
  );
};

// Individual indicator card colors (Apple System Palette)
export const getIndicatorTone = (subScore: number) => {
  if (subScore >= 75) {
    return {
      color: '#FF9F0A',
      softBg: 'rgba(255, 159, 10, 0.12)',
      border: 'rgba(255, 159, 10, 0.26)'
    };
  }
  if (subScore >= 48) {
    return {
      color: '#FFD60A',
      softBg: 'rgba(255, 214, 10, 0.11)',
      border: 'rgba(255, 214, 10, 0.24)'
    };
  }
  return {
    color: '#64D2FF',
    softBg: 'rgba(100, 210, 255, 0.10)',
    border: 'rgba(100, 210, 255, 0.24)'
  };
};

export interface ActionZone {
  id: ZoneId;
  range: string;
  min: number;
  max: number;
  color: string;
  softBg: string;
  border: string;
}

const HUMAN_RANGES: Record<ZoneId, string> = {
  escape: '0–20',
  overheat: '20–40',
  normal: '40–70',
  pullback: '70–80',
  panic: '80+'
};

export const ACTION_ZONES: ActionZone[] = RISK_THRESHOLDS.map((t) => ({
  id: t.id,
  range: HUMAN_RANGES[t.id],
  min: t.min,
  max: t.id === 'panic' ? 101 : t.max,
  color: t.color,
  softBg: t.softBg,
  border: t.border
}));

export const getActionZone = (score: number): ActionZone => {
  if (score < 20) return ACTION_ZONES[0];
  if (score < 40) return ACTION_ZONES[1];
  if (score < 70) return ACTION_ZONES[2];
  if (score < 80) return ACTION_ZONES[3];
  return ACTION_ZONES[4];
};

// 4 primary cards directly reflecting the 3D normalized index (Drawdown/RSI + VIX + VIX/VIX3M + OFR)
export const PRIMARY_INDICATOR_IDS = ['spx-drawdown', 'vix', 'vix-term', 'ofr-fsi'] as const;

export const PLAIN_INDICATOR_COPY: Record<string, { title: string; subtitle: string; oneLiner: string }> = {
  'spx-drawdown': {
    title: 'Price Drawdown',
    subtitle: 'S&P 500 vs. 1Y High',
    oneLiner: 'Deeper pullbacks push the dip-buying score higher.'
  },
  vix: {
    title: 'Market Panic',
    subtitle: 'VIX Index',
    oneLiner: 'Tracks near-term stock market fear from options.'
  },
  'vix-term': {
    title: 'Panic Term Slope',
    subtitle: 'VIX / VIX3M',
    oneLiner: 'Above 1.0 signals acute crash hedging — scale in gradually.'
  },
  'ofr-fsi': {
    title: 'Financial Stress',
    subtitle: 'U.S. Treasury OFR',
    oneLiner: 'Below 0 means banking and funding stay healthy.'
  },
  cape: {
    title: 'Stock Valuations',
    subtitle: 'Shiller CAPE',
    oneLiner: 'Long-term valuation gauge (10Y real earnings).'
  },
  'yield-curve': {
    title: 'Bond Curve',
    subtitle: '10Y–2Y Spread',
    oneLiner: 'Macro cycle indicator from Treasury yields.'
  },
  'real-yield': {
    title: 'Real Interest Rate',
    subtitle: '10Y TIPS Yield',
    oneLiner: 'Higher real yields pressure long-term stock multiples.'
  },
  'hy-spread': {
    title: 'Junk Bond Stress',
    subtitle: 'High Yield OAS',
    oneLiner: 'Wider spreads mean higher corporate default fear.'
  },
  'ofr-credit': {
    title: 'Credit Stress',
    subtitle: 'OFR Credit Index',
    oneLiner: 'Above 0 means tighter corporate borrowing markets.'
  },
  skew: {
    title: 'Tail-Risk Hedging',
    subtitle: 'Cboe SKEW',
    oneLiner: 'High readings show institutions hedging deep drops.'
  }
};

export const formatIndicatorValue = (
  value: number,
  unit: string,
  decimals = 2,
  signed = false
): string => {
  const prefix = signed && value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}${unit}`;
};
