import { RiskLevel } from './types';

export interface RiskThreshold {
  min: number;
  max: number;
  level: RiskLevel;
  color: string;
  softBg: string;
  border: string;
  summary: string;
}

export const RISK_THRESHOLDS: RiskThreshold[] = [
  {
    min: 0,
    max: 20,
    level: RiskLevel.VERY_LOW,
    color: '#22c55e',
    softBg: 'rgba(34, 197, 94, 0.12)',
    border: 'rgba(34, 197, 94, 0.30)',
    summary: 'Broad calm across volatility, credit, funding, and macro conditions.'
  },
  {
    min: 20,
    max: 40,
    level: RiskLevel.LOW,
    color: '#84cc16',
    softBg: 'rgba(132, 204, 22, 0.12)',
    border: 'rgba(132, 204, 22, 0.30)',
    summary: 'Contained systemic stress with localized watchpoints.'
  },
  {
    min: 40,
    max: 60,
    level: RiskLevel.MODERATE,
    color: '#eab308',
    softBg: 'rgba(234, 179, 8, 0.12)',
    border: 'rgba(234, 179, 8, 0.30)',
    summary: 'Balanced tension between calm market stress and tighter valuation or rate pressures.'
  },
  {
    min: 60,
    max: 80,
    level: RiskLevel.ELEVATED,
    color: '#f97316',
    softBg: 'rgba(249, 115, 22, 0.12)',
    border: 'rgba(249, 115, 22, 0.30)',
    summary: 'Multiple risk pillars are stretched; downside sensitivity is elevated.'
  },
  {
    min: 80,
    max: 100,
    level: RiskLevel.EXTREME,
    color: '#ef4444',
    softBg: 'rgba(239, 68, 68, 0.14)',
    border: 'rgba(239, 68, 68, 0.35)',
    summary: 'Acute market stress across volatility, liquidity, and credit channels.'
  }
];

export const getRiskThreshold = (score: number): RiskThreshold => {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 100) return RISK_THRESHOLDS[RISK_THRESHOLDS.length - 1];
  return (
    RISK_THRESHOLDS.find((t) => clamped >= t.min && clamped < t.max) ??
    RISK_THRESHOLDS[RISK_THRESHOLDS.length - 1]
  );
};

export const CATEGORIES = [
  'All',
  'Volatility',
  'Credit/Stress',
  'Valuation',
  'Liquidity',
  'Macro'
] as const;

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
