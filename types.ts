export enum RiskLevel {
  EXTREME_FROTH = 'Escape Top',
  OVERHEATED = 'Overheated',
  NORMAL = 'Normal',
  PULLBACK = 'Dip Watch',
  EXTREME_PANIC = 'Prime Dip-Buy'
}

export type IndicatorStatus = 'live' | 'fallback_source' | 'stale';

export interface DataPoint {
  date: string;
  value: number;
}

export interface ThresholdGuide {
  label: string;
  value: number;
  color?: string;
}

export interface Indicator {
  id: string;
  name: string;
  shortName: string;
  category: string;
  value: number;
  unit: string;
  decimals: number;
  signed?: boolean;
  subScore: number;
  weight: number;
  change1d: number | null;
  change1m: number | null;
  change1mLabel: string;
  percentile: number | null;
  percentileWindow: string;
  asOf: string;
  frequency: 'Daily' | 'Monthly';
  description: string;
  direction: 'higher_is_risky' | 'lower_is_risky';
  history: DataPoint[];
  explanation: string;
  sourceName: string;
  sourceUrl: string;
  status: IndicatorStatus;
  statusNote?: string;
  thresholds?: ThresholdGuide[];
}

export interface GroundingSource {
  title: string;
  provider: string;
  uri: string;
  asOf?: string;
  frequency?: string;
  status?: IndicatorStatus;
}

export interface ContributionItem {
  id: string;
  name: string;
  shortName: string;
  category: string;
  weight: number;
  subScore: number;
  impact: number;
}

export interface CompositePoint {
  date: string;
  score: number;
  spx: number | null;
  vix: number | null;
  fsi: number | null;
}

export interface YieldCurvePoint {
  tenor: string;
  yield: number;
  prevMonthYield: number | null;
  realYield: number | null;
}

export interface MarketContext {
  spx: {
    price: number;
    asOf: string;
    change1dPct: number | null;
    change1mPct: number | null;
    ma200: number | null;
    distMa200Pct: number | null;
    high52w: number | null;
    drawdown52wPct: number | null;
  } | null;
  funding: {
    sofr: number | null;
    sofrDate: string | null;
    effr: number | null;
    effrDate: string | null;
    sofrEffrSpreadBps: number | null;
    sofrDispersionBps: number | null;
  } | null;
  yieldCurve: {
    asOf: string;
    prevAsOf: string | null;
    spread10y2y: number | null;
    spread10y3m: number | null;
    real10y: number | null;
    points: YieldCurvePoint[];
  } | null;
  stressPillars: {
    asOf: string;
    total: number;
    credit: number;
    equityValuation: number;
    safeAssets: number;
    funding: number;
    volatility: number;
  } | null;
}

export type ZoneId = 'escape' | 'overheat' | 'normal' | 'pullback' | 'panic';

export interface ZoneStat {
  id: ZoneId;
  label: string;
  range: string;
  min: number;
  max: number;
  days: number;
  avg3mPct: number | null;
  avg6mPct: number | null;
  avg12mPct: number | null;
  winRate12mPct: number | null;
}

export interface RiskData {
  totalScore: number;
  termInverted: boolean;
  termRatio: number | null;
  spxRsi14: number | null;
  isIntraday: boolean;
  marketOpen: boolean;
  intradayTimestamp: string | null;
  intradayProvider: string | null;
  scoreDelta1w: number | null;
  scoreDelta1m: number | null;
  lastUpdated: string;
  dataAsOf: string;
  liveCount: number;
  totalCount: number;
  fallbackNotice: string | null;
  autoSummary: string;
  methodologyVersion: string;
  indicators: Indicator[];
  contributions: ContributionItem[];
  history: CompositePoint[];
  dailyHistory: CompositePoint[];
  zoneStats: ZoneStat[];
  zoneStatsSince: string;
  marketContext: MarketContext;
  sources: GroundingSource[];
}
