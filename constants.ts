import { RiskLevel } from './types';

export interface RiskThreshold {
  min: number;
  max: number;
  level: RiskLevel;
  color: string;
  softBg: string;
  border: string;
}

export const RISK_THRESHOLDS: RiskThreshold[] = [
  {
    min: 0,
    max: 20,
    level: RiskLevel.VERY_LOW,
    color: '#22c55e',
    softBg: 'rgba(34, 197, 94, 0.12)',
    border: 'rgba(34, 197, 94, 0.30)'
  },
  {
    min: 20,
    max: 40,
    level: RiskLevel.LOW,
    color: '#84cc16',
    softBg: 'rgba(132, 204, 22, 0.12)',
    border: 'rgba(132, 204, 22, 0.30)'
  },
  {
    min: 40,
    max: 60,
    level: RiskLevel.MODERATE,
    color: '#eab308',
    softBg: 'rgba(234, 179, 8, 0.12)',
    border: 'rgba(234, 179, 8, 0.30)'
  },
  {
    min: 60,
    max: 80,
    level: RiskLevel.ELEVATED,
    color: '#f97316',
    softBg: 'rgba(249, 115, 22, 0.12)',
    border: 'rgba(249, 115, 22, 0.30)'
  },
  {
    min: 80,
    max: 100,
    level: RiskLevel.EXTREME,
    color: '#ef4444',
    softBg: 'rgba(239, 68, 68, 0.14)',
    border: 'rgba(239, 68, 68, 0.35)'
  }
];

export interface ActionZone {
  id: 'calm' | 'normal' | 'fear';
  label: string;
  range: string;
  min: number;
  max: number;
  color: string;
  softBg: string;
  border: string;
  hint: string;
}

export const ACTION_ZONES: ActionZone[] = [
  {
    id: 'calm',
    label: 'Calm',
    range: '0–34',
    min: 0,
    max: 35,
    color: '#eab308',
    softBg: 'rgba(234, 179, 8, 0.10)',
    border: 'rgba(234, 179, 8, 0.30)',
    hint: 'Low fear — avoid chasing highs'
  },
  {
    id: 'normal',
    label: 'Normal',
    range: '35–49',
    min: 35,
    max: 50,
    color: '#94a3b8',
    softBg: 'rgba(148, 163, 184, 0.10)',
    border: 'rgba(148, 163, 184, 0.30)',
    hint: 'Balanced — stick to your plan'
  },
  {
    id: 'fear',
    label: 'Fear / Dip Zone',
    range: '50+',
    min: 50,
    max: 101,
    color: '#22c55e',
    softBg: 'rgba(34, 197, 94, 0.12)',
    border: 'rgba(34, 197, 94, 0.32)',
    hint: 'High stress — look to buy dips'
  }
];

export const getActionZone = (score: number): ActionZone => {
  if (score < 35) return ACTION_ZONES[0];
  if (score < 50) return ACTION_ZONES[1];
  return ACTION_ZONES[2];
};

export const getRiskThreshold = (score: number): RiskThreshold => {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 100) return RISK_THRESHOLDS[RISK_THRESHOLDS.length - 1];
  return (
    RISK_THRESHOLDS.find((t) => clamped >= t.min && clamped < t.max) ??
    RISK_THRESHOLDS[RISK_THRESHOLDS.length - 1]
  );
};

export const getSimpleStatusLabel = (score: number, id?: string): string => {
  if (id === 'cape') {
    if (score >= 70) return 'Expensive';
    if (score >= 45) return 'Fair';
    return 'Cheap';
  }
  if (score >= 65) return 'High';
  if (score >= 40) return 'Watch';
  return 'Calm';
};

export const PRIMARY_INDICATOR_IDS = ['vix', 'ofr-fsi', 'yield-curve', 'cape'] as const;

export const PLAIN_INDICATOR_COPY: Record<string, { title: string; subtitle: string; oneLiner: string }> = {
  vix: {
    title: 'Market Panic',
    subtitle: 'VIX Index',
    oneLiner: 'Tracks near-term stock market fear from options.'
  },
  'ofr-fsi': {
    title: 'Financial Stress',
    subtitle: 'U.S. Treasury OFR',
    oneLiner: 'Below 0 means banking and funding stay healthy.'
  },
  'yield-curve': {
    title: 'Bond Curve',
    subtitle: '10Y–2Y Spread',
    oneLiner: 'Flat or negative rates often signal slower growth.'
  },
  cape: {
    title: 'Stock Valuations',
    subtitle: 'Shiller CAPE',
    oneLiner: 'Measures how expensive stocks are vs. 10Y earnings.'
  },
  'vix-term': {
    title: 'Short-Term Fear',
    subtitle: 'VIX / VIX3M',
    oneLiner: 'Above 1.0 signals urgent demand for crash hedges.'
  },
  skew: {
    title: 'Tail-Risk Hedging',
    subtitle: 'Cboe SKEW',
    oneLiner: 'High readings show buyers hedging big drops.'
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
  'real-yield': {
    title: 'Real Interest Rate',
    subtitle: '10Y TIPS Yield',
    oneLiner: 'Higher real yields put pressure on stock prices.'
  }
};

export const formatShortDate = (isoDate: string): string => {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
};

export const formatCompactDate = (isoDate: string): string => {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
};

export const formatAxisDate = (isoDate: string, includeYear = false): string => {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  if (Number.isNaN(dt.getTime())) return isoDate;
  if (includeYear) {
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC'
    });
  }
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}`;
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
