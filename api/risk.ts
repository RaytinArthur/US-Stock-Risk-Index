import type {
  CompositePoint,
  ContributionItem,
  DataPoint,
  GroundingSource,
  Indicator,
  MarketContext,
  RiskData,
  YieldCurvePoint,
  ZoneId,
  ZoneStat
} from '../types';

const METHODOLOGY_VERSION = '3.0';
const FETCH_USER_AGENT = 'Mozilla/5.0 (compatible; USStockRiskIndex/2.0)';

// Official free public endpoints (zero API key required for core stack)
const CBOE_URLS = {
  vix: 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv',
  vix3m: 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX3M_History.csv',
  skew: 'https://cdn.cboe.com/api/global/us_indices/daily_prices/SKEW_History.csv',
  spx: 'https://cdn.cboe.com/api/global/us_indices/daily_prices/SPX_History.csv'
};

const CNBC_INTRADAY_URL =
  'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=.SPX|.VIX|.VIX3M&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1';
const CBOE_DELAYED_QUOTE_URLS = {
  spx: 'https://cdn.cboe.com/api/global/delayed_quotes/quotes/_SPX.json',
  vix: 'https://cdn.cboe.com/api/global/delayed_quotes/quotes/_VIX.json',
  vix3m: 'https://cdn.cboe.com/api/global/delayed_quotes/quotes/_VIX3M.json'
};

const OFR_FSI_URL = 'https://www.financialresearch.gov/financial-stress-index/data/fsi.csv';
const OFR_HOME_URL = 'https://www.financialresearch.gov/financial-stress-index/';
const SHILLER_CSV_URL = 'https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv';
const SHILLER_PAGE_URL = 'https://github.com/datasets/s-and-p-500';
const NYFED_SOFR_URL = 'https://markets.newyorkfed.org/api/rates/secured/sofr/last/30.json';
const NYFED_EFFR_URL = 'https://markets.newyorkfed.org/api/rates/unsecured/effr/last/30.json';
const NYFED_PAGE_URL = 'https://www.newyorkfed.org/markets/reference-rates';
const TREASURY_PAGE_URL =
  'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve';

const buildTreasuryYieldUrl = (year: number, kind: 'nominal' | 'real') => {
  const type = kind === 'nominal' ? 'daily_treasury_yield_curve' : 'daily_treasury_real_yield_curve';
  return `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=${type}&field_tdr_date_value=${year}&page&_format=csv`;
};

const getFredApiKey = () => process.env.FRED_API_KEY || process.env.VITE_FRED_API_KEY || '';

// --- Utilities ---

const fetchText = async (
  url: string,
  timeoutMs = 8500,
  extraHeaders?: Record<string, string>
): Promise<string> => {
  const response = await fetch(url, {
    headers: {
      'User-Agent': FETCH_USER_AGENT,
      Accept: 'text/csv,application/json,text/plain,*/*',
      ...extraHeaders
    },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return await response.text();
};

const parseCsvRows = (text: string): Record<string, string>[] => {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (current.trim().length > 0) lines.push(current);
      current = '';
      if (ch === '\r' && cleaned[i + 1] === '\n') i += 1;
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) lines.push(current);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const fields: string[] = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        fields.push(field.trim());
        field = '';
      } else {
        field += ch;
      }
    }
    fields.push(field.trim());
    return fields;
  };

  const headers = splitLine(lines[0]);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const values = splitLine(lines[i]);
    if (values.length === 0) continue;
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      row[headers[j]] = values[j] ?? '';
    }
    rows.push(row);
  }
  return rows;
};

const parseNum = (raw: string | undefined | null): number | null => {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '.' || trimmed.toLowerCase() === 'n/a') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

const normalizeMdyDate = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parts = trimmed.split('/');
  if (parts.length !== 3) return null;
  const [m, d, y] = parts;
  const year = y.length === 2 ? `20${y}` : y;
  if (!/^\d{4}$/.test(year)) return null;
  return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
};

const roundTo = (n: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
};

const clampScore = (s: number): number => Math.min(100, Math.max(0, Math.round(s)));

const piecewiseScore = (value: number, anchors: [number, number][]): number => {
  if (value <= anchors[0][0]) return clampScore(anchors[0][1]);
  const last = anchors[anchors.length - 1];
  if (value >= last[0]) return clampScore(last[1]);

  for (let i = 0; i < anchors.length - 1; i += 1) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (value >= x0 && value <= x1) {
      const t = (value - x0) / (x1 - x0);
      return clampScore(y0 + t * (y1 - y0));
    }
  }
  return 50;
};

const empiricalPercentile = (values: number[], current: number): number | null => {
  if (values.length < 10) return null;
  let belowOrEqual = 0;
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] <= current) belowOrEqual += 1;
  }
  return Math.round((belowOrEqual / values.length) * 100);
};

const deltaAtOffset = (series: DataPoint[], offset: number, decimals: number): number | null => {
  if (series.length <= offset) return null;
  const latest = series[series.length - 1].value;
  const prev = series[series.length - 1 - offset].value;
  return roundTo(latest - prev, decimals);
};

const sliceRecent = (series: DataPoint[], count: number): DataPoint[] =>
  series.length > count ? series.slice(series.length - count) : series.slice();

// --- Two-Sided 0–100 Normalized Formula Anchors ---
// Low (<20 / <40) = Overheated / Escape Top; 40–70 = Normal; 70–80 = Pullback; 80+ = Prime Dip-Buy
const NORM_ANCHORS = {
  vix: [
    [10.0, 4],
    [12.5, 22],
    [16.0, 45],
    [19.0, 55],
    [24.0, 68],
    [31.0, 81],
    [42.0, 92],
    [65.0, 100]
  ] as [number, number][],
  term3m: [
    [0.76, 5],
    [0.83, 25],
    [0.89, 46],
    [0.95, 60],
    [1.01, 75],
    [1.10, 89],
    [1.22, 100]
  ] as [number, number][],
  d200AtHighs: [
    [0.0, 48],
    [5.0, 40],
    [9.0, 28],
    [13.0, 16],
    [18.0, 4]
  ] as [number, number][],
  dd252: [
    [-34.0, 100],
    [-24.0, 88],
    [-18.0, 81],
    [-12.0, 71],
    [-7.0, 60],
    [-3.5, 51],
    [-1.5, 44]
  ] as [number, number][],
  d50: [
    [-22.0, 100],
    [-14.0, 94],
    [-9.0, 83],
    [-5.0, 70],
    [-1.5, 55],
    [1.2, 45],
    [3.8, 25],
    [7.0, 5]
  ] as [number, number][],
  rsi14: [
    [16.0, 100],
    [25.0, 87],
    [33.0, 74],
    [44.0, 58],
    [55.0, 46],
    [65.0, 31],
    [74.0, 15],
    [84.0, 3]
  ] as [number, number][],
  ofrFsi: [
    [-4.2, 12],
    [-2.5, 32],
    [-1.2, 46],
    [0.0, 58],
    [2.0, 76],
    [5.0, 90],
    [9.0, 100]
  ] as [number, number][],
  calibration: [
    [10.0, 8],
    [18.0, 20],
    [30.0, 40],
    [48.0, 54],
    [65.0, 69],
    [74.0, 75],
    [81.0, 80],
    [86.5, 85],
    [91.0, 90],
    [96.3, 98],
    [100.0, 100]
  ] as [number, number][]
};

const piecewiseFloat = (value: number, anchors: [number, number][]): number => {
  if (value <= anchors[0][0]) return anchors[0][1];
  const last = anchors[anchors.length - 1];
  if (value >= last[0]) return last[1];
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (value >= x0 && value <= x1) {
      const t = (value - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return 50;
};

const computeNormalizedDayScore = (params: {
  vix: number;
  term3m: number;
  dd252: number;
  d50: number;
  d200: number;
  rsi14: number;
  ofrFsi: number;
}): number => {
  const sVix = piecewiseFloat(params.vix, NORM_ANCHORS.vix);
  const sTerm = piecewiseFloat(params.term3m, NORM_ANCHORS.term3m);
  const sDd =
    params.dd252 >= -1.5
      ? piecewiseFloat(params.d200, NORM_ANCHORS.d200AtHighs)
      : piecewiseFloat(params.dd252, NORM_ANCHORS.dd252);
  const sD50 = piecewiseFloat(params.d50, NORM_ANCHORS.d50);
  const sRsi = piecewiseFloat(params.rsi14, NORM_ANCHORS.rsi14);
  const sOfr = piecewiseFloat(params.ofrFsi, NORM_ANCHORS.ofrFsi);

  const raw =
    sVix * 0.22 +
    sTerm * 0.18 +
    sDd * 0.22 +
    sD50 * 0.15 +
    sRsi * 0.11 +
    sOfr * 0.12;

  return clampScore(piecewiseFloat(raw, NORM_ANCHORS.calibration));
};

// --- Empirical Scoring Anchors for Individual Card Badges ---

const ANCHORS = {
  vix: [
    [11, 5],
    [15, 20],
    [20, 42],
    [28, 68],
    [38, 88],
    [55, 100]
  ] as [number, number][],
  vixTerm: [
    [0.76, 5],
    [0.85, 22],
    [0.92, 42],
    [1.0, 65],
    [1.12, 88],
    [1.25, 100]
  ] as [number, number][],
  skew: [
    [112, 5],
    [125, 25],
    [135, 45],
    [145, 68],
    [155, 86],
    [165, 98]
  ] as [number, number][],
  hyOas: [
    [2.6, 8],
    [3.2, 22],
    [4.0, 42],
    [5.0, 62],
    [6.5, 82],
    [9.0, 100]
  ] as [number, number][],
  ofrCredit: [
    [-1.5, 5],
    [-0.7, 20],
    [0.0, 45],
    [1.5, 70],
    [3.5, 88],
    [6.0, 100]
  ] as [number, number][],
  yieldCurve: [
    [-0.8, 100],
    [-0.3, 82],
    [0.0, 62],
    [0.5, 42],
    [1.2, 20],
    [2.2, 5]
  ] as [number, number][],
  realYield: [
    [-0.5, 10],
    [0.5, 25],
    [1.25, 42],
    [2.0, 62],
    [2.75, 82],
    [3.5, 96]
  ] as [number, number][],
  cape: [
    [14, 8],
    [18, 22],
    [23, 40],
    [28, 58],
    [33, 74],
    [39, 90],
    [45, 100]
  ] as [number, number][],
  ofrFsi: [
    [-4.0, 5],
    [-2.0, 22],
    [0.0, 48],
    [2.5, 70],
    [6.0, 88],
    [12.0, 100]
  ] as [number, number][]
};

// --- Individual Real Data Loaders ---

interface IntradaySnapshot {
  date: string;
  timestamp: string | null;
  provider: string;
  uri: string;
  marketOpen: boolean;
  spx: number | null;
  vix: number | null;
  vix3m: number | null;
}

const parseQuoteNum = (raw: unknown): number | null => {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const extractIsoDate = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
};

const loadCnbcIntraday = async (): Promise<IntradaySnapshot | null> => {
  try {
    const text = await fetchText(CNBC_INTRADAY_URL, 4500);
    const json = JSON.parse(text) as {
      FormattedQuoteResult?: {
        FormattedQuote?: {
          symbol?: string;
          last?: string;
          last_time?: string;
          curmktstatus?: string;
        }[];
      };
    };
    const quotes = json.FormattedQuoteResult?.FormattedQuote ?? [];
    let spx: number | null = null;
    let vix: number | null = null;
    let vix3m: number | null = null;
    let latestDate: string | null = null;
    let latestTime: string | null = null;
    let marketOpen = false;

    for (const q of quotes) {
      const val = parseQuoteNum(q.last);
      const d = extractIsoDate(q.last_time);
      if (d && (!latestDate || d > latestDate)) latestDate = d;
      if (q.last_time && (!latestTime || q.last_time > latestTime)) latestTime = q.last_time;
      if (q.curmktstatus === 'REG_MKT') marketOpen = true;
      if (q.symbol === '.SPX') spx = val;
      else if (q.symbol === '.VIX') vix = val;
      else if (q.symbol === '.VIX3M') vix3m = val;
    }

    if (!latestDate || (spx === null && vix === null)) return null;
    return {
      date: latestDate,
      timestamp: latestTime,
      provider: 'CNBC Real-Time Quotes',
      uri: 'https://www.cnbc.com/quotes/.SPX',
      marketOpen,
      spx,
      vix,
      vix3m
    };
  } catch {
    return null;
  }
};

const loadCboeDelayedIntraday = async (): Promise<IntradaySnapshot | null> => {
  try {
    const headers = { Referer: 'https://www.cboe.com/' };
    const [spxRes, vixRes, vix3mRes] = await Promise.allSettled([
      fetchText(CBOE_DELAYED_QUOTE_URLS.spx, 4500, headers),
      fetchText(CBOE_DELAYED_QUOTE_URLS.vix, 4500, headers),
      fetchText(CBOE_DELAYED_QUOTE_URLS.vix3m, 4500, headers)
    ]);

    const parseOne = (res: PromiseSettledResult<string>) => {
      if (res.status !== 'fulfilled') return null;
      try {
        const json = JSON.parse(res.value) as {
          timestamp?: string;
          data?: { current_price?: number; last_trade_time?: string };
        };
        const price = parseQuoteNum(json.data?.current_price);
        const date = extractIsoDate(json.data?.last_trade_time);
        const tradeTime = json.data?.last_trade_time ?? json.timestamp ?? null;
        return price !== null && date ? { price, date, tradeTime } : null;
      } catch {
        return null;
      }
    };

    const spxQ = parseOne(spxRes);
    const vixQ = parseOne(vixRes);
    const vix3mQ = parseOne(vix3mRes);
    const dates = [spxQ?.date, vixQ?.date, vix3mQ?.date].filter((d): d is string => Boolean(d)).sort();
    if (dates.length === 0) return null;

    const latestDate = dates[dates.length - 1];
    const latestTime = spxQ?.tradeTime ?? vixQ?.tradeTime ?? vix3mQ?.tradeTime ?? null;
    // Detect regular US equity session (Mon–Fri 09:30–16:00 America/New_York)
    let marketOpen = false;
    try {
      const etParts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const wd = etParts.find((p) => p.type === 'weekday')?.value ?? '';
      const hh = Number(etParts.find((p) => p.type === 'hour')?.value ?? '0');
      const mm = Number(etParts.find((p) => p.type === 'minute')?.value ?? '0');
      const mins = hh * 60 + mm;
      marketOpen = !['Sat', 'Sun'].includes(wd) && mins >= 570 && mins < 960;
    } catch {
      marketOpen = false;
    }

    return {
      date: latestDate,
      timestamp: latestTime,
      provider: 'Cboe Delayed Quotes (15m)',
      uri: 'https://www.cboe.com/tradable_products/vix/',
      marketOpen,
      spx: spxQ?.price ?? null,
      vix: vixQ?.price ?? null,
      vix3m: vix3mQ?.price ?? null
    };
  } catch {
    return null;
  }
};

const loadLiveIntradaySnapshot = async (): Promise<IntradaySnapshot | null> => {
  const cnbc = await loadCnbcIntraday();
  if (cnbc && cnbc.spx !== null && cnbc.vix !== null && cnbc.vix3m !== null) {
    return cnbc;
  }
  const cboe = await loadCboeDelayedIntraday();
  if (!cnbc) return cboe;
  if (!cboe) return cnbc;
  return {
    ...cnbc,
    spx: cnbc.spx ?? cboe.spx,
    vix: cnbc.vix ?? cboe.vix,
    vix3m: cnbc.vix3m ?? cboe.vix3m
  };
};

const upsertIntradayPoint = (
  series: DataPoint[],
  date: string,
  value: number | null,
  allowSameDayUpdate: boolean
): boolean => {
  if (value === null || series.length === 0) return false;
  const last = series[series.length - 1];
  if (date > last.date) {
    series.push({ date, value: roundTo(value, 2) });
    return true;
  }
  if (date === last.date && allowSameDayUpdate) {
    series[series.length - 1] = { date, value: roundTo(value, 2) };
    return true;
  }
  return false;
};

const loadCboeSeries = async (url: string, valueColumns: string[]): Promise<DataPoint[]> => {
  const csv = await fetchText(url);
  const rows = parseCsvRows(csv);
  const points: DataPoint[] = [];
  for (const row of rows) {
    const date = normalizeMdyDate(row.DATE ?? row.Date ?? '');
    if (!date) continue;
    let value: number | null = null;
    for (const col of valueColumns) {
      value = parseNum(row[col]);
      if (value !== null) break;
    }
    if (value !== null) {
      points.push({ date, value });
    }
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  return points;
};

interface OfrRow {
  date: string;
  fsi: number;
  credit: number;
  equityValuation: number;
  safeAssets: number;
  funding: number;
  volatility: number;
}

const loadOfrFsi = async (): Promise<OfrRow[]> => {
  const csv = await fetchText(OFR_FSI_URL);
  const rows = parseCsvRows(csv);
  const out: OfrRow[] = [];
  for (const row of rows) {
    const date = row.Date?.trim();
    const fsi = parseNum(row['OFR FSI']);
    const credit = parseNum(row.Credit);
    const equityValuation = parseNum(row['Equity valuation']);
    const safeAssets = parseNum(row['Safe assets']);
    const funding = parseNum(row.Funding);
    const volatility = parseNum(row.Volatility);
    if (!date || fsi === null || credit === null) continue;
    out.push({
      date,
      fsi,
      credit,
      equityValuation: equityValuation ?? 0,
      safeAssets: safeAssets ?? 0,
      funding: funding ?? 0,
      volatility: volatility ?? 0
    });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out;
};

interface ShillerData {
  capeSeries: DataPoint[];
  latestEarnings: { date: string; value: number } | null;
}

const loadShillerData = async (): Promise<ShillerData> => {
  const csv = await fetchText(SHILLER_CSV_URL);
  const rows = parseCsvRows(csv);
  const capeSeries: DataPoint[] = [];
  let latestEarnings: { date: string; value: number } | null = null;

  for (const row of rows) {
    const date = row.Date?.trim();
    if (!date) continue;
    const pe10 = parseNum(row.PE10);
    if (pe10 !== null && pe10 > 0) {
      capeSeries.push({ date, value: pe10 });
    }
    const earn = parseNum(row.Earnings);
    if (earn !== null && earn > 0) {
      latestEarnings = { date, value: earn };
    }
  }
  capeSeries.sort((a, b) => a.date.localeCompare(b.date));
  return { capeSeries, latestEarnings };
};

interface TreasuryNominalRow {
  date: string;
  tenors: Record<string, number | null>;
  spread10y2y: number | null;
  spread10y3m: number | null;
}

const NOMINAL_TENORS: { label: string; keys: string[] }[] = [
  { label: '1M', keys: ['1 Mo'] },
  { label: '3M', keys: ['3 Mo'] },
  { label: '6M', keys: ['6 Mo'] },
  { label: '1Y', keys: ['1 Yr'] },
  { label: '2Y', keys: ['2 Yr'] },
  { label: '3Y', keys: ['3 Yr'] },
  { label: '5Y', keys: ['5 Yr'] },
  { label: '7Y', keys: ['7 Yr'] },
  { label: '10Y', keys: ['10 Yr'] },
  { label: '20Y', keys: ['20 Yr'] },
  { label: '30Y', keys: ['30 Yr'] }
];

const loadTreasuryNominal = async (years: number[]): Promise<TreasuryNominalRow[]> => {
  const texts = await Promise.allSettled(
    years.map((y) => fetchText(buildTreasuryYieldUrl(y, 'nominal'), 8000))
  );
  const byDate = new Map<string, TreasuryNominalRow>();
  for (const res of texts) {
    if (res.status !== 'fulfilled') continue;
    const rows = parseCsvRows(res.value);
    for (const row of rows) {
      const date = normalizeMdyDate(row.Date ?? '');
      if (!date) continue;
      const tenors: Record<string, number | null> = {};
      for (const t of NOMINAL_TENORS) {
        let val: number | null = null;
        for (const k of t.keys) {
          val = parseNum(row[k]);
          if (val !== null) break;
        }
        tenors[t.label] = val;
      }
      const y10 = tenors['10Y'];
      const y2 = tenors['2Y'];
      const y3m = tenors['3M'];
      if (y10 === null && y2 === null) continue;
      byDate.set(date, {
        date,
        tenors,
        spread10y2y: y10 !== null && y2 !== null ? roundTo(y10 - y2, 2) : null,
        spread10y3m: y10 !== null && y3m !== null ? roundTo(y10 - y3m, 2) : null
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
};

interface TreasuryRealRow {
  date: string;
  y5: number | null;
  y7: number | null;
  y10: number | null;
  y20: number | null;
  y30: number | null;
}

const loadTreasuryReal = async (years: number[]): Promise<TreasuryRealRow[]> => {
  const texts = await Promise.allSettled(
    years.map((y) => fetchText(buildTreasuryYieldUrl(y, 'real'), 8000))
  );
  const byDate = new Map<string, TreasuryRealRow>();
  for (const res of texts) {
    if (res.status !== 'fulfilled') continue;
    const rows = parseCsvRows(res.value);
    for (const row of rows) {
      const date = normalizeMdyDate(row.Date ?? '');
      if (!date) continue;
      const y10 = parseNum(row['10 YR']);
      if (y10 === null) continue;
      byDate.set(date, {
        date,
        y5: parseNum(row['5 YR']),
        y7: parseNum(row['7 YR']),
        y10,
        y20: parseNum(row['20 YR']),
        y30: parseNum(row['30 YR'])
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
};

interface NyFedRate {
  effectiveDate: string;
  percentRate: number;
  percentPercentile1?: number;
  percentPercentile99?: number;
}

const loadNyFedRates = async (): Promise<{ sofr: NyFedRate | null; effr: NyFedRate | null }> => {
  const [sofrRes, effrRes] = await Promise.allSettled([
    fetchText(NYFED_SOFR_URL, 6000),
    fetchText(NYFED_EFFR_URL, 6000)
  ]);

  const parseFirst = (res: PromiseSettledResult<string>): NyFedRate | null => {
    if (res.status !== 'fulfilled') return null;
    try {
      const json = JSON.parse(res.value) as { refRates?: NyFedRate[] };
      const first = json.refRates?.[0];
      return first && typeof first.percentRate === 'number' ? first : null;
    } catch {
      return null;
    }
  };

  return { sofr: parseFirst(sofrRes), effr: parseFirst(effrRes) };
};

const loadFredSeries = async (seriesId: string, limit = 760): Promise<DataPoint[] | null> => {
  const apiKey = getFredApiKey();

  // Attempt 1: Official FRED JSON API when API key is configured (preferred on Vercel)
  if (apiKey) {
    try {
      const params = new URLSearchParams({
        series_id: seriesId,
        file_type: 'json',
        sort_order: 'desc',
        limit: String(limit),
        api_key: apiKey
      });
      const text = await fetchText(
        `https://api.stlouisfed.org/fred/series/observations?${params.toString()}`,
        4500
      );
      const data = JSON.parse(text) as { observations?: { date: string; value: string }[] };
      const pts = (data.observations ?? [])
        .map((obs) => ({ date: obs.date, value: parseNum(obs.value) }))
        .filter((obs): obs is DataPoint => obs.value !== null)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (pts.length > 0) return pts;
    } catch {
      // fall through to public CSV endpoint
    }
  }

  // Attempt 2: Public FRED CSV graph endpoint (no API key needed)
  try {
    const startYear = new Date().getUTCFullYear() - 3;
    const text = await fetchText(
      `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}&cosd=${startYear}-01-01`,
      4500
    );
    const rows = parseCsvRows(text);
    const pts: DataPoint[] = [];
    for (const row of rows) {
      const date = row.observation_date ?? row.DATE ?? '';
      const val = parseNum(row[seriesId]);
      if (date && val !== null) pts.push({ date, value: val });
    }
    pts.sort((a, b) => a.date.localeCompare(b.date));
    if (pts.length > 0) return pts;
  } catch {
    return null;
  }

  return null;
};

// --- History Alignment & Composite Builder ---

const ZONE_STATS_START = '2010-01-01';

const computeZoneStats = (daily: CompositePoint[]): ZoneStat[] => {
  const defs: { id: ZoneId; label: string; range: string; min: number; max: number }[] = [
    { id: 'escape', label: 'Escape Top', range: '0–20', min: 0, max: 20 },
    { id: 'overheat', label: 'Overheated', range: '20–40', min: 20, max: 40 },
    { id: 'normal', label: 'Normal', range: '40–70', min: 40, max: 70 },
    { id: 'pullback', label: 'Dip Watch', range: '70–80', min: 70, max: 80 },
    { id: 'panic', label: 'Prime Dip-Buy', range: '80+', min: 80, max: 101 }
  ];

  const avg = (arr: number[]): number | null =>
    arr.length > 0 ? roundTo(arr.reduce((a, b) => a + b, 0) / arr.length, 1) : null;

  return defs.map((def) => {
    const r3m: number[] = [];
    const r6m: number[] = [];
    const r12m: number[] = [];
    let days = 0;

    for (let i = 0; i < daily.length; i += 1) {
      const pt = daily[i];
      if (pt.score < def.min || pt.score >= def.max || pt.spx === null || pt.spx <= 0) continue;
      days += 1;
      if (i + 63 < daily.length && daily[i + 63].spx !== null) {
        r3m.push(((daily[i + 63].spx! / pt.spx) - 1) * 100);
      }
      if (i + 126 < daily.length && daily[i + 126].spx !== null) {
        r6m.push(((daily[i + 126].spx! / pt.spx) - 1) * 100);
      }
      if (i + 252 < daily.length && daily[i + 252].spx !== null) {
        r12m.push(((daily[i + 252].spx! / pt.spx) - 1) * 100);
      }
    }

    const winRate12mPct =
      r12m.length > 0 ? Math.round((r12m.filter((v) => v > 0).length / r12m.length) * 100) : null;

    return {
      id: def.id,
      label: def.label,
      range: def.range,
      min: def.min,
      max: def.max,
      days,
      avg3mPct: avg(r3m),
      avg6mPct: avg(r6m),
      avg12mPct: avg(r12m),
      winRate12mPct
    };
  });
};

const buildCompositeHistory = (
  vixSeries: DataPoint[],
  vix3mSeries: DataPoint[],
  spxSeries: DataPoint[],
  ofrRows: OfrRow[]
): {
  sampled: CompositePoint[];
  dailyRecent: CompositePoint[];
  spxDrawdownSeries: DataPoint[];
  latestScore: number | null;
  latestRsi14: number | null;
  latestTermRatio: number | null;
  delta1w: number | null;
  delta1m: number | null;
  zoneStats: ZoneStat[];
} => {
  if (ofrRows.length === 0 || vixSeries.length === 0 || spxSeries.length < 252) {
    return {
      sampled: [],
      dailyRecent: [],
      spxDrawdownSeries: [],
      latestScore: null,
      latestRsi14: null,
      latestTermRatio: null,
      delta1w: null,
      delta1m: null,
      zoneStats: []
    };
  }

  const vixMap = new Map(vixSeries.map((p) => [p.date, p.value]));
  const vix3mMap = new Map(vix3mSeries.map((p) => [p.date, p.value]));
  const spxMap = new Map(spxSeries.map((p) => [p.date, p.value]));
  const ofrMap = new Map(ofrRows.map((r) => [r.date, r]));

  // Start scanning from 2008-06-01 so 252-day rolling SPX windows are fully warmed up before 2010-01-01
  const WARMUP_START = '2008-06-01';
  const dateSet = new Set<string>();
  for (const p of spxSeries) if (p.date >= WARMUP_START) dateSet.add(p.date);
  for (const p of vixSeries) if (p.date >= WARMUP_START) dateSet.add(p.date);
  const allDates = Array.from(dateSet).sort();

  const latestDateStr = allDates[allDates.length - 1] ?? ofrRows[ofrRows.length - 1].date;
  const chartCutoff = new Date(`${latestDateStr}T00:00:00Z`);
  chartCutoff.setUTCFullYear(chartCutoff.getUTCFullYear() - 5);
  chartCutoff.setUTCDate(chartCutoff.getUTCDate() - 40);
  const chartCutoffStr = chartCutoff.toISOString().slice(0, 10);

  const dailyCutoff = new Date(`${latestDateStr}T00:00:00Z`);
  dailyCutoff.setUTCFullYear(dailyCutoff.getUTCFullYear() - 1);
  dailyCutoff.setUTCDate(dailyCutoff.getUTCDate() - 15);
  const dailyCutoffStr = dailyCutoff.toISOString().slice(0, 10);

  let lastVix: number | null = null;
  let lastVix3m: number | null = null;
  let lastOfr: OfrRow | null = null;
  for (const r of ofrRows) if (r.date < WARMUP_START) lastOfr = r;

  const spxWindow: number[] = [];
  const fullDaily: CompositePoint[] = [];
  const spxDrawdownSeries: DataPoint[] = [];
  let latestRsi14: number | null = null;
  let latestTermRatio: number | null = null;

  for (const date of allDates) {
    if (vixMap.has(date)) lastVix = vixMap.get(date)!;
    if (vix3mMap.has(date)) lastVix3m = vix3mMap.get(date)!;
    if (ofrMap.has(date)) lastOfr = ofrMap.get(date)!;
    const spxVal = spxMap.get(date);
    if (spxVal === undefined) continue;

    spxWindow.push(spxVal);
    if (spxWindow.length > 260) spxWindow.shift();
    if (spxWindow.length < 252 || date < ZONE_STATS_START) continue;
    if (lastVix === null || lastVix3m === null || lastVix3m === 0 || lastOfr === null) continue;

    const len = spxWindow.length;
    let hi252 = spxWindow[len - 252];
    for (let k = len - 251; k < len; k += 1) {
      if (spxWindow[k] > hi252) hi252 = spxWindow[k];
    }
    let sum50 = 0;
    for (let k = len - 50; k < len; k += 1) sum50 += spxWindow[k];
    let sum200 = 0;
    for (let k = len - 200; k < len; k += 1) sum200 += spxWindow[k];

    let gains = 0;
    let losses = 0;
    for (let k = len - 14; k < len; k += 1) {
      const diff = spxWindow[k] - spxWindow[k - 1];
      if (diff > 0) gains += diff;
      else losses -= diff;
    }
    const rsi14 = losses > 0 ? 100 - 100 / (1 + gains / losses) : 100;
    const dd252 = (spxVal / hi252 - 1) * 100;
    const d50 = (spxVal / (sum50 / 50) - 1) * 100;
    const d200 = (spxVal / (sum200 / 200) - 1) * 100;
    const term3m = lastVix / lastVix3m;

    const score = computeNormalizedDayScore({
      vix: lastVix,
      term3m,
      dd252,
      d50,
      d200,
      rsi14,
      ofrFsi: lastOfr.fsi
    });

    latestRsi14 = roundTo(rsi14, 1);
    latestTermRatio = roundTo(term3m, 2);
    spxDrawdownSeries.push({ date, value: roundTo(dd252, 2) });

    fullDaily.push({
      date,
      score,
      spx: roundTo(spxVal, 2),
      vix: roundTo(lastVix, 2),
      fsi: roundTo(lastOfr.fsi, 2)
    });
  }

  const zoneStats = computeZoneStats(fullDaily);
  const daily5y = fullDaily.filter((pt) => pt.date >= chartCutoffStr);
  const dailyRecent = fullDaily.filter((pt) => pt.date >= dailyCutoffStr);

  const lastIdx = daily5y.length - 1;
  const latestScore = lastIdx >= 0 ? daily5y[lastIdx].score : null;
  const delta1w = lastIdx >= 5 ? daily5y[lastIdx].score - daily5y[lastIdx - 5].score : null;
  const delta1m = lastIdx >= 21 ? daily5y[lastIdx].score - daily5y[lastIdx - 21].score : null;

  if (daily5y.length <= 270) {
    return {
      sampled: daily5y,
      dailyRecent,
      spxDrawdownSeries,
      latestScore,
      latestRsi14,
      latestTermRatio,
      delta1w,
      delta1m,
      zoneStats
    };
  }

  const sampled: CompositePoint[] = [];
  for (let i = lastIdx; i >= 0; i -= 5) {
    sampled.push(daily5y[i]);
  }
  sampled.reverse();
  return {
    sampled,
    dailyRecent,
    spxDrawdownSeries,
    latestScore,
    latestRsi14,
    latestTermRatio,
    delta1w,
    delta1m,
    zoneStats
  };
};

const buildAutoSummary = (totalScore: number, termInverted: boolean): string => {
  if (totalScore < 20) {
    return 'ANIX is in extreme froth (<20). Stocks are stretched far above trend with ultra-low fear — historically a high-risk zone where taking profits or trimming leverage makes sense.';
  }
  if (totalScore < 40) {
    return 'ANIX is running hot (<40) with low volatility and stretched prices. Avoid chasing rallies here and wait for better pullbacks.';
  }
  if (totalScore < 70) {
    return 'ANIX sits in its normal 40–70 range — neither overheated euphoria nor panic discount. Stick to your regular investment plan.';
  }
  if (totalScore < 80) {
    return termInverted
      ? 'A meaningful pullback has pushed ANIX into the 70+ dip-watch zone. Options remain inverted (>1.0), so scale in gradually rather than all at once.'
      : 'A meaningful pullback has pushed ANIX into the 70+ dip-watch zone — historically a solid area to start scaling in.';
  }
  return termInverted
    ? 'ANIX surged above 80 into extreme panic — a rare once-every-1–2-years panic discount. Options remain inverted, so deploy heavy dip-buying tranches step by step.'
    : 'ANIX surged above 80 into extreme panic — a rare once-every-1–2-years capitulation zone that has historically aligned with major S&P 500 bottoms.';
};

// --- Main Risk Data Aggregator ---

export const fetchRiskData = async (): Promise<RiskData> => {
  const currentYear = new Date().getUTCFullYear();
  const treasuryYears = [currentYear - 1, currentYear];

  const [
    vixRes,
    vix3mRes,
    skewRes,
    spxRes,
    ofrRes,
    shillerRes,
    treasuryNomRes,
    treasuryRealRes,
    nyFedRes,
    fredHyRes,
    fredT10y2yRes,
    fredReal10yRes,
    intradayRes
  ] = await Promise.allSettled([
    loadCboeSeries(CBOE_URLS.vix, ['CLOSE', 'VIX']),
    loadCboeSeries(CBOE_URLS.vix3m, ['CLOSE', 'VIX3M']),
    loadCboeSeries(CBOE_URLS.skew, ['SKEW', 'CLOSE']),
    loadCboeSeries(CBOE_URLS.spx, ['SPX', 'CLOSE']),
    loadOfrFsi(),
    loadShillerData(),
    loadTreasuryNominal(treasuryYears),
    loadTreasuryReal(treasuryYears),
    loadNyFedRates(),
    loadFredSeries('BAMLH0A0HYM2', 760),
    loadFredSeries('T10Y2Y', 520),
    loadFredSeries('DFII10', 520),
    loadLiveIntradaySnapshot()
  ]);

  const vixSeries = vixRes.status === 'fulfilled' ? vixRes.value : [];
  const vix3mSeries = vix3mRes.status === 'fulfilled' ? vix3mRes.value : [];
  const skewSeries = skewRes.status === 'fulfilled' ? skewRes.value : [];
  const spxSeries = spxRes.status === 'fulfilled' ? spxRes.value : [];
  const ofrRows = ofrRes.status === 'fulfilled' ? ofrRes.value : [];
  const shiller =
    shillerRes.status === 'fulfilled' ? shillerRes.value : { capeSeries: [], latestEarnings: null };
  const treasuryNom = treasuryNomRes.status === 'fulfilled' ? treasuryNomRes.value : [];
  const treasuryReal = treasuryRealRes.status === 'fulfilled' ? treasuryRealRes.value : [];
  const nyFed = nyFedRes.status === 'fulfilled' ? nyFedRes.value : { sofr: null, effr: null };
  const fredHy = fredHyRes.status === 'fulfilled' ? fredHyRes.value : null;
  const fredT10y2y = fredT10y2yRes.status === 'fulfilled' ? fredT10y2yRes.value : null;
  const fredReal10y = fredReal10yRes.status === 'fulfilled' ? fredReal10yRes.value : null;
  const intraday = intradayRes.status === 'fulfilled' ? intradayRes.value : null;

  // Merge today's live intraday/delayed quotes into SPX, VIX, and VIX3M so the index reflects TODAY
  let isIntraday = false;
  let marketOpen = false;
  let intradayTimestamp: string | null = null;
  let intradayProvider: string | null = null;

  if (intraday) {
    const latestCsvDate = spxSeries[spxSeries.length - 1]?.date ?? '';
    const isNewerThanCsv = intraday.date > latestCsvDate;
    const allowUpdate = isNewerThanCsv || intraday.marketOpen;

    const uSpx = upsertIntradayPoint(spxSeries, intraday.date, intraday.spx, allowUpdate);
    const uVix = upsertIntradayPoint(vixSeries, intraday.date, intraday.vix, allowUpdate);
    const uVix3m = upsertIntradayPoint(vix3mSeries, intraday.date, intraday.vix3m, allowUpdate);

    if (uSpx || uVix || uVix3m) {
      isIntraday = isNewerThanCsv || intraday.marketOpen;
      marketOpen = intraday.marketOpen;
      intradayTimestamp = intraday.timestamp;
      intradayProvider = intraday.provider;
    }
  }

  const indicators: Indicator[] = [];
  const sources: GroundingSource[] = [];
  const fallbackNotes: string[] = [];

  // 1. Cboe VIX (Volatility, 15%)
  if (vixSeries.length > 0) {
    const latest = vixSeries[vixSeries.length - 1];
    const allVals = vixSeries.map((p) => p.value);
    indicators.push({
      id: 'vix',
      name: 'Cboe VIX (Fear Index)',
      shortName: 'VIX',
      category: 'Volatility',
      value: roundTo(latest.value, 2),
      unit: '',
      decimals: 2,
      subScore: piecewiseScore(latest.value, ANCHORS.vix),
      weight: 0.15,
      change1d: deltaAtOffset(vixSeries, 1, 2),
      change1m: deltaAtOffset(vixSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `since ${vixSeries[0].date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: '30-day S&P 500 options-implied volatility.',
      explanation:
        'Measures expected 30-day S&P 500 turbulence priced by options. Readings below 15 indicate complacency; above 25 signal stress and active hedging.',
      history: sliceRecent(vixSeries, 90),
      sourceName: 'Cboe Global Markets',
      sourceUrl: CBOE_URLS.vix,
      status: 'live',
      thresholds: [
        { label: 'Calm 15', value: 15, color: '#22c55e' },
        { label: 'Watch 20', value: 20, color: '#eab308' },
        { label: 'Stress 30', value: 30, color: '#ef4444' }
      ]
    });
    sources.push({
      title: 'Cboe VIX Daily Volatility Index (OHLC)',
      provider: 'Cboe Global Markets',
      uri: CBOE_URLS.vix,
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  }

  // 2. VIX / VIX3M Term Structure (Volatility, 10%)
  if (vixSeries.length > 0 && vix3mSeries.length > 0) {
    const vix3mMap = new Map(vix3mSeries.map((p) => [p.date, p.value]));
    const termSeries: DataPoint[] = [];
    for (const p of vixSeries) {
      const v3m = vix3mMap.get(p.date);
      if (v3m !== undefined && v3m > 0) {
        termSeries.push({ date: p.date, value: roundTo(p.value / v3m, 3) });
      }
    }
    if (termSeries.length > 0) {
      const latest = termSeries[termSeries.length - 1];
      const allVals = termSeries.map((p) => p.value);
      indicators.push({
        id: 'vix-term',
        name: 'VIX / VIX3M Ratio',
        shortName: 'VIX/VIX3M',
        category: 'Volatility',
        value: roundTo(latest.value, 2),
        unit: '',
        decimals: 2,
        subScore: piecewiseScore(latest.value, ANCHORS.vixTerm),
        weight: 0.1,
        change1d: deltaAtOffset(termSeries, 1, 2),
        change1m: deltaAtOffset(termSeries, 21, 2),
        change1mLabel: '1M',
        percentile: empiricalPercentile(allVals, latest.value),
        percentileWindow: `since ${termSeries[0].date.slice(0, 4)}`,
        asOf: latest.date,
        frequency: 'Daily',
        direction: 'higher_is_risky',
        description: 'Ratio of 30-day to 3-month implied volatility.',
        explanation:
          'Normally below 0.92 (contango). Crossing above 1.00 (backwardation) signals traders are paying up for immediate crash protection.',
        history: sliceRecent(termSeries, 90),
        sourceName: 'Cboe Global Markets',
        sourceUrl: CBOE_URLS.vix3m,
        status: 'live',
        thresholds: [{ label: 'Inversion 1.00', value: 1.0, color: '#ef4444' }]
      });
      sources.push({
        title: 'Cboe VIX3M (3-Month Volatility Index)',
        provider: 'Cboe Global Markets',
        uri: CBOE_URLS.vix3m,
        asOf: latest.date,
        frequency: 'Daily',
        status: 'live'
      });
    }
  }

  // 3. Cboe SKEW Tail Risk Index (Volatility, 5%)
  if (skewSeries.length > 0) {
    const latest = skewSeries[skewSeries.length - 1];
    const allVals = skewSeries.map((p) => p.value);
    indicators.push({
      id: 'skew',
      name: 'Cboe SKEW (Tail Risk)',
      shortName: 'SKEW',
      category: 'Volatility',
      value: roundTo(latest.value, 1),
      unit: '',
      decimals: 1,
      subScore: piecewiseScore(latest.value, ANCHORS.skew),
      weight: 0.05,
      change1d: deltaAtOffset(skewSeries, 1, 1),
      change1m: deltaAtOffset(skewSeries, 21, 1),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `since ${skewSeries[0].date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: 'Implied probability of extreme downside S&P 500 moves.',
      explanation:
        'Tracks deep out-of-the-money put demand. Elevated SKEW (>145) during calm VIX regimes reflects institutional hedging against tail shocks.',
      history: sliceRecent(skewSeries, 90),
      sourceName: 'Cboe Global Markets',
      sourceUrl: CBOE_URLS.skew,
      status: 'live',
      thresholds: [{ label: 'Elevated 145', value: 145, color: '#f97316' }]
    });
    sources.push({
      title: 'Cboe SKEW Index (Tail-Risk Pricing)',
      provider: 'Cboe Global Markets',
      uri: CBOE_URLS.skew,
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  }

  // 4. Credit Stress (15%): Primary FRED High Yield OAS -> Live Treasury OFR Credit fallback
  if (fredHy && fredHy.length > 0) {
    const latest = fredHy[fredHy.length - 1];
    const allVals = fredHy.map((p) => p.value);
    indicators.push({
      id: 'hy-spread',
      name: 'High Yield OAS',
      shortName: 'HY OAS',
      category: 'Credit/Stress',
      value: roundTo(latest.value, 2),
      unit: '%',
      decimals: 2,
      subScore: piecewiseScore(latest.value, ANCHORS.hyOas),
      weight: 0.15,
      change1d: deltaAtOffset(fredHy, 1, 2),
      change1m: deltaAtOffset(fredHy, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `${fredHy[0].date.slice(0, 4)}–${latest.date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: 'ICE BofA US High Yield Option-Adjusted Spread.',
      explanation:
        'Extra yield demanded to hold sub-investment-grade corporate bonds over Treasuries. Widening spreads expose corporate refinancing and default stress.',
      history: sliceRecent(fredHy, 90),
      sourceName: 'FRED / ICE BofA',
      sourceUrl: 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2',
      status: 'live',
      thresholds: [
        { label: 'Watch 4.0%', value: 4.0, color: '#eab308' },
        { label: 'Stress 5.5%', value: 5.5, color: '#ef4444' }
      ]
    });
    sources.push({
      title: 'ICE BofA US High Yield Index OAS (BAMLH0A0HYM2)',
      provider: 'FRED / St. Louis Fed',
      uri: 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2',
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  } else if (ofrRows.length > 0) {
    const creditSeries = ofrRows.map((r) => ({ date: r.date, value: roundTo(r.credit, 2) }));
    const latest = creditSeries[creditSeries.length - 1];
    const allVals = creditSeries.map((p) => p.value);
    fallbackNotes.push(
      'FRED High Yield OAS was unreachable from this runtime; displaying live U.S. Treasury OFR Credit Stress Sub-Index instead.'
    );
    indicators.push({
      id: 'ofr-credit',
      name: 'OFR Credit Stress',
      shortName: 'OFR Credit',
      category: 'Credit/Stress',
      value: roundTo(latest.value, 2),
      unit: '',
      decimals: 2,
      signed: true,
      subScore: piecewiseScore(latest.value, ANCHORS.ofrCredit),
      weight: 0.15,
      change1d: deltaAtOffset(creditSeries, 1, 2),
      change1m: deltaAtOffset(creditSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `since ${creditSeries[0].date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: 'U.S. Treasury credit spread stress sub-index.',
      explanation:
        'Live composite credit-spread component from the Office of Financial Research (0 = historical average, positive = tighter/stressful credit markets).',
      history: sliceRecent(creditSeries, 90),
      sourceName: 'U.S. Treasury OFR',
      sourceUrl: OFR_HOME_URL,
      status: 'fallback_source',
      statusNote: 'Live Treasury proxy (FRED HY OAS unreachable)',
      thresholds: [{ label: 'Avg 0.0', value: 0, color: '#eab308' }]
    });
  }

  // 5. 10Y–2Y Treasury Yield Spread (Macro, 15%): U.S. Treasury primary -> FRED backup
  const treasurySpreadSeries: DataPoint[] = treasuryNom
    .filter((r) => r.spread10y2y !== null)
    .map((r) => ({ date: r.date, value: r.spread10y2y! }));
  const spreadSeries = treasurySpreadSeries.length > 0 ? treasurySpreadSeries : (fredT10y2y ?? []);
  const spreadFromTreasury = treasurySpreadSeries.length > 0;

  if (spreadSeries.length > 0) {
    const latest = spreadSeries[spreadSeries.length - 1];
    const allVals = spreadSeries.map((p) => p.value);
    indicators.push({
      id: 'yield-curve',
      name: '10Y–2Y Treasury Spread',
      shortName: '10Y-2Y',
      category: 'Macro',
      value: roundTo(latest.value, 2),
      unit: '%',
      decimals: 2,
      signed: true,
      subScore: piecewiseScore(latest.value, ANCHORS.yieldCurve),
      weight: 0.15,
      change1d: deltaAtOffset(spreadSeries, 1, 2),
      change1m: deltaAtOffset(spreadSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `${spreadSeries[0].date.slice(0, 4)}–${latest.date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'lower_is_risky',
      description: 'Slope between 10-year and 2-year U.S. Treasury yields.',
      explanation:
        'Flat or inverted curves (negative spread) indicate tight monetary policy relative to growth expectations and historically precede economic slowdowns.',
      history: sliceRecent(spreadSeries, 90),
      sourceName: spreadFromTreasury ? 'U.S. Treasury' : 'FRED',
      sourceUrl: spreadFromTreasury
        ? TREASURY_PAGE_URL
        : 'https://fred.stlouisfed.org/series/T10Y2Y',
      status: 'live',
      thresholds: [{ label: 'Inversion 0.0%', value: 0, color: '#ef4444' }]
    });
    sources.push({
      title: spreadFromTreasury
        ? 'Daily Treasury Par Yield Curve Rates (1M–30Y)'
        : '10-Year Minus 2-Year Treasury Spread (T10Y2Y)',
      provider: spreadFromTreasury ? 'U.S. Dept. of the Treasury' : 'FRED / St. Louis Fed',
      uri: spreadFromTreasury ? TREASURY_PAGE_URL : 'https://fred.stlouisfed.org/series/T10Y2Y',
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  }

  // 6. 10Y TIPS Real Yield (Macro, 10%): U.S. Treasury primary -> FRED DFII10 backup
  const treasuryRealSeries: DataPoint[] = treasuryReal
    .filter((r) => r.y10 !== null)
    .map((r) => ({ date: r.date, value: r.y10! }));
  const realSeries = treasuryRealSeries.length > 0 ? treasuryRealSeries : (fredReal10y ?? []);
  const realFromTreasury = treasuryRealSeries.length > 0;

  if (realSeries.length > 0) {
    const latest = realSeries[realSeries.length - 1];
    const allVals = realSeries.map((p) => p.value);
    indicators.push({
      id: 'real-yield',
      name: '10Y TIPS Real Yield',
      shortName: '10Y Real',
      category: 'Macro',
      value: roundTo(latest.value, 2),
      unit: '%',
      decimals: 2,
      subScore: piecewiseScore(latest.value, ANCHORS.realYield),
      weight: 0.1,
      change1d: deltaAtOffset(realSeries, 1, 2),
      change1m: deltaAtOffset(realSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `${realSeries[0].date.slice(0, 4)}–${latest.date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: 'Inflation-adjusted 10-year Treasury discount rate.',
      explanation:
        'Measures the real risk-free hurdle rate competing with equities. Sustained real yields above 2% compress valuation multiples and raise financing costs.',
      history: sliceRecent(realSeries, 90),
      sourceName: realFromTreasury ? 'U.S. Treasury' : 'FRED',
      sourceUrl: realFromTreasury
        ? TREASURY_PAGE_URL
        : 'https://fred.stlouisfed.org/series/DFII10',
      status: 'live',
      thresholds: [{ label: 'Tight 2.0%', value: 2.0, color: '#f97316' }]
    });
    sources.push({
      title: realFromTreasury
        ? 'Daily Treasury Par Real Yield Curve Rates (TIPS)'
        : '10-Year TIPS Real Yield (DFII10)',
      provider: realFromTreasury ? 'U.S. Dept. of the Treasury' : 'FRED / St. Louis Fed',
      uri: realFromTreasury ? TREASURY_PAGE_URL : 'https://fred.stlouisfed.org/series/DFII10',
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  }

  // 7. S&P 500 Shiller CAPE / PE10 (Valuation, 15%)
  if (shiller.capeSeries.length > 0) {
    const latest = shiller.capeSeries[shiller.capeSeries.length - 1];
    const modernVals = shiller.capeSeries
      .filter((p) => p.date >= '1996-01-01')
      .map((p) => p.value);
    const trailingNote =
      shiller.latestEarnings && spxSeries.length > 0
        ? ` (est. trailing P/E ~${(spxSeries[spxSeries.length - 1].value / shiller.latestEarnings.value).toFixed(1)}x using ${shiller.latestEarnings.date.slice(0, 7)} TTM EPS)`
        : '';
    indicators.push({
      id: 'cape',
      name: 'S&P 500 Shiller CAPE',
      shortName: 'CAPE (PE10)',
      category: 'Valuation',
      value: roundTo(latest.value, 2),
      unit: 'x',
      decimals: 2,
      subScore: piecewiseScore(latest.value, ANCHORS.cape),
      weight: 0.15,
      change1d: deltaAtOffset(shiller.capeSeries, 1, 2),
      change1m: deltaAtOffset(shiller.capeSeries, 12, 2),
      change1mLabel: '1Y',
      percentile: empiricalPercentile(modernVals, latest.value),
      percentileWindow: 'since 1996',
      asOf: latest.date,
      frequency: 'Monthly',
      direction: 'higher_is_risky',
      description: 'Cyclically adjusted 10-year real P/E ratio.',
      explanation: `Smooths business-cycle earnings over 10 inflation-adjusted years. Above 30x signals elevated long-term valuation risk${trailingNote}.`,
      history: sliceRecent(shiller.capeSeries, 36),
      sourceName: 'Shiller Dataset',
      sourceUrl: SHILLER_PAGE_URL,
      status: 'live',
      thresholds: [
        { label: '1996+ Med 27.6x', value: 27.6, color: '#eab308' },
        { label: 'Stretched 35x', value: 35, color: '#ef4444' }
      ]
    });
    sources.push({
      title: 'Shiller S&P 500 CAPE Ratio (PE10, 1871–present)',
      provider: 'Robert Shiller / datasets',
      uri: SHILLER_PAGE_URL,
      asOf: latest.date,
      frequency: 'Monthly',
      status: 'live'
    });
  }

  // 8. OFR Financial Stress Index (Liquidity / Systemic Stress, 15%) — replaces dead TED Spread!
  if (ofrRows.length > 0) {
    const fsiSeries = ofrRows.map((r) => ({ date: r.date, value: roundTo(r.fsi, 2) }));
    const latest = fsiSeries[fsiSeries.length - 1];
    const allVals = fsiSeries.map((p) => p.value);
    indicators.push({
      id: 'ofr-fsi',
      name: 'OFR Financial Stress Index',
      shortName: 'OFR FSI',
      category: 'Liquidity',
      value: roundTo(latest.value, 2),
      unit: '',
      decimals: 2,
      signed: true,
      subScore: piecewiseScore(latest.value, ANCHORS.ofrFsi),
      weight: 0.15,
      change1d: deltaAtOffset(fsiSeries, 1, 2),
      change1m: deltaAtOffset(fsiSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(allVals, latest.value),
      percentileWindow: `since ${fsiSeries[0].date.slice(0, 4)}`,
      asOf: latest.date,
      frequency: 'Daily',
      direction: 'higher_is_risky',
      description: 'U.S. Treasury systemic stress gauge (replaces discontinued TED).',
      explanation:
        'Aggregates 33 global market variables spanning credit, equity valuation, safe assets, funding, and volatility. Zero equals historical average stress; positive values indicate strained liquidity.',
      history: sliceRecent(fsiSeries, 90),
      sourceName: 'U.S. Treasury OFR',
      sourceUrl: OFR_HOME_URL,
      status: 'live',
      thresholds: [
        { label: 'Avg 0.0', value: 0, color: '#eab308' },
        { label: 'Elevated +2.5', value: 2.5, color: '#ef4444' }
      ]
    });
    sources.push({
      title: 'OFR Financial Stress Index (Daily Composite)',
      provider: 'Office of Financial Research',
      uri: OFR_HOME_URL,
      asOf: latest.date,
      frequency: 'Daily',
      status: 'live'
    });
  }

  if (intraday && isIntraday) {
    sources.unshift({
      title: 'Live Intraday Quotes (.SPX, .VIX, .VIX3M)',
      provider: intraday.provider,
      uri: intraday.uri,
      asOf: intraday.date,
      frequency: 'Intraday',
      status: 'live'
    });
  }

  // Record SPX & NY Fed sources for full transparency
  if (spxSeries.length > 0) {
    sources.push({
      title: 'S&P 500 Daily Index (SPX)',
      provider: 'Cboe Global Markets',
      uri: CBOE_URLS.spx,
      asOf: spxSeries[spxSeries.length - 1].date,
      frequency: 'Daily',
      status: 'live'
    });
  }
  if (nyFed.sofr || nyFed.effr) {
    sources.push({
      title: 'NY Fed Reference Rates (SOFR & EFFR)',
      provider: 'Federal Reserve Bank of NY',
      uri: NYFED_PAGE_URL,
      asOf: nyFed.sofr?.effectiveDate ?? nyFed.effr?.effectiveDate,
      frequency: 'Daily',
      status: 'live'
    });
  }

  if (indicators.length === 0) {
    throw new Error('All live market data sources failed to respond.');
  }

  // Market Context: SPX technicals, Treasury curve, NY Fed funding, OFR 5 pillars
  let spxContext: MarketContext['spx'] = null;
  if (spxSeries.length >= 2) {
    const latest = spxSeries[spxSeries.length - 1];
    const prev = spxSeries[spxSeries.length - 2];
    const mAgo = spxSeries.length > 21 ? spxSeries[spxSeries.length - 22] : null;
    const ma200Window = spxSeries.length >= 200 ? spxSeries.slice(-200) : null;
    const ma200 = ma200Window
      ? roundTo(ma200Window.reduce((sum, p) => sum + p.value, 0) / ma200Window.length, 2)
      : null;
    const high52wWindow = spxSeries.slice(-252);
    const high52w = roundTo(Math.max(...high52wWindow.map((p) => p.value)), 2);

    spxContext = {
      price: roundTo(latest.value, 2),
      asOf: latest.date,
      change1dPct: prev.value ? roundTo(((latest.value - prev.value) / prev.value) * 100, 2) : null,
      change1mPct:
        mAgo && mAgo.value ? roundTo(((latest.value - mAgo.value) / mAgo.value) * 100, 2) : null,
      ma200,
      distMa200Pct: ma200 ? roundTo(((latest.value - ma200) / ma200) * 100, 2) : null,
      high52w,
      drawdown52wPct: high52w ? roundTo(((latest.value - high52w) / high52w) * 100, 2) : null
    };
  }

  let yieldCurveContext: MarketContext['yieldCurve'] = null;
  if (treasuryNom.length > 0) {
    const latest = treasuryNom[treasuryNom.length - 1];
    const prev = treasuryNom.length > 21 ? treasuryNom[treasuryNom.length - 22] : null;
    const latestReal = treasuryReal.length > 0 ? treasuryReal[treasuryReal.length - 1] : null;
    const realMap: Record<string, number | null> = latestReal
      ? {
          '5Y': latestReal.y5,
          '7Y': latestReal.y7,
          '10Y': latestReal.y10,
          '20Y': latestReal.y20,
          '30Y': latestReal.y30
        }
      : {};
    const points: YieldCurvePoint[] = NOMINAL_TENORS.map((t) => ({
      tenor: t.label,
      yield: latest.tenors[t.label] ?? NaN,
      prevMonthYield: prev ? prev.tenors[t.label] ?? null : null,
      realYield: realMap[t.label] ?? null
    })).filter((p) => Number.isFinite(p.yield));

    yieldCurveContext = {
      asOf: latest.date,
      prevAsOf: prev?.date ?? null,
      spread10y2y: latest.spread10y2y,
      spread10y3m: latest.spread10y3m,
      real10y: latestReal?.y10 ?? null,
      points
    };
  }

  const fundingContext: MarketContext['funding'] =
    nyFed.sofr || nyFed.effr
      ? {
          sofr: nyFed.sofr?.percentRate ?? null,
          sofrDate: nyFed.sofr?.effectiveDate ?? null,
          effr: nyFed.effr?.percentRate ?? null,
          effrDate: nyFed.effr?.effectiveDate ?? null,
          sofrEffrSpreadBps:
            nyFed.sofr && nyFed.effr
              ? Math.round((nyFed.sofr.percentRate - nyFed.effr.percentRate) * 100)
              : null,
          sofrDispersionBps:
            nyFed.sofr?.percentPercentile99 != null && nyFed.sofr?.percentPercentile1 != null
              ? Math.round((nyFed.sofr.percentPercentile99 - nyFed.sofr.percentPercentile1) * 100)
              : null
        }
      : null;

  const latestOfr = ofrRows.length > 0 ? ofrRows[ofrRows.length - 1] : null;
  const stressPillarsContext: MarketContext['stressPillars'] = latestOfr
    ? {
        asOf: latestOfr.date,
        total: roundTo(latestOfr.fsi, 2),
        credit: roundTo(latestOfr.credit, 2),
        equityValuation: roundTo(latestOfr.equityValuation, 2),
        safeAssets: roundTo(latestOfr.safeAssets, 2),
        funding: roundTo(latestOfr.funding, 2),
        volatility: roundTo(latestOfr.volatility, 2)
      }
    : null;

  const marketContext: MarketContext = {
    spx: spxContext,
    funding: fundingContext,
    yieldCurve: yieldCurveContext,
    stressPillars: stressPillarsContext
  };

  // Build 5Y weekly + 1Y daily normalized 0–100 index through latest official trading day
  const {
    sampled: history,
    dailyRecent: dailyHistory,
    spxDrawdownSeries,
    latestScore,
    latestRsi14,
    latestTermRatio,
    delta1w: scoreDelta1w,
    delta1m: scoreDelta1m,
    zoneStats
  } = buildCompositeHistory(vixSeries, vix3mSeries, spxSeries, ofrRows);

  // Add S&P 500 Drawdown card (core pillar of the 3D normalized dip index!)
  if (spxDrawdownSeries.length > 0) {
    const latestDd = spxDrawdownSeries[spxDrawdownSeries.length - 1];
    const allDd = spxDrawdownSeries.map((p) => p.value);
    const ddSubScore = piecewiseScore(latestDd.value, [
      [-30, 100],
      [-20, 86],
      [-12, 70],
      [-6, 48],
      [-2, 24],
      [0, 10]
    ]);
    indicators.unshift({
      id: 'spx-drawdown',
      name: 'S&P 500 Drawdown',
      shortName: 'SPX Drawdown',
      category: 'Momentum',
      value: roundTo(latestDd.value, 2),
      unit: '%',
      decimals: 2,
      signed: false,
      subScore: ddSubScore,
      weight: 0.48,
      change1d: deltaAtOffset(spxDrawdownSeries, 1, 2),
      change1m: deltaAtOffset(spxDrawdownSeries, 21, 2),
      change1mLabel: '1M',
      percentile: empiricalPercentile(
        allDd.map((v) => -v),
        -latestDd.value
      ),
      percentileWindow: 'since 2010',
      asOf: latestDd.date,
      frequency: 'Daily',
      direction: 'lower_is_risky',
      description: 'Percentage distance from S&P 500 52-week closing high.',
      explanation:
        'Measures actual price damage from the 1-year peak. Combining real drawdown and RSI with VIX avoids premature top-ticking in grinding bear markets.',
      history: sliceRecent(spxDrawdownSeries, 90),
      sourceName: 'Cboe Global Markets',
      sourceUrl: CBOE_URLS.spx,
      status: 'live'
    });
  }

  // Re-weight display metadata cleanly: core 3D score pillars show exact formula weights,
  // while long-term macro/valuation context indicators carry weight 0 (reference-only).
  const CORE_WEIGHTS: Record<string, number> = {
    'spx-drawdown': 0.48, // 22% 52W DD + 15% 50D MA + 11% RSI14
    vix: 0.22,
    'vix-term': 0.18,
    'ofr-fsi': 0.12
  };
  const finalIndicators = indicators.map((ind) => ({
    ...ind,
    weight: CORE_WEIGHTS[ind.id] ?? 0
  }));

  const contributions: ContributionItem[] = finalIndicators
    .filter((ind) => ind.weight > 0)
    .map((ind) => ({
      id: ind.id,
      name: ind.name,
      shortName: ind.shortName,
      category: ind.category,
      weight: ind.weight,
      subScore: ind.subScore,
      impact: roundTo(ind.subScore * ind.weight, 1)
    }))
    .sort((a, b) => b.impact - a.impact);

  const totalScore =
    latestScore ??
    clampScore(
      finalIndicators
        .filter((i) => i.weight > 0)
        .reduce((acc, ind) => acc + ind.subScore * ind.weight, 0)
    );

  const termInverted = latestTermRatio !== null && latestTermRatio >= 1.0;

  // Latest real observation date across daily indicators
  const dataAsOf = finalIndicators
    .filter((i) => i.frequency === 'Daily')
    .map((i) => i.asOf)
    .sort()
    .pop() ?? finalIndicators[0].asOf;

  const liveCount = finalIndicators.filter((i) => i.status === 'live').length;
  const autoSummary = buildAutoSummary(totalScore, termInverted);

  return {
    totalScore,
    termInverted,
    termRatio: latestTermRatio,
    spxRsi14: latestRsi14,
    isIntraday,
    marketOpen,
    intradayTimestamp,
    intradayProvider,
    scoreDelta1w,
    scoreDelta1m,
    lastUpdated: new Date().toISOString(),
    dataAsOf,
    liveCount,
    totalCount: finalIndicators.length,
    fallbackNotice: fallbackNotes.length > 0 ? fallbackNotes.join(' ') : null,
    autoSummary,
    methodologyVersion: METHODOLOGY_VERSION,
    indicators: finalIndicators,
    contributions,
    history,
    dailyHistory,
    zoneStats,
    zoneStatsSince: ZONE_STATS_START.slice(0, 4),
    marketContext,
    sources
  };
};

interface VercelLikeResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(_req: unknown, res: VercelLikeResponse) {
  try {
    const payload = await fetchRiskData();
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json(payload);
  } catch (error) {
    console.error('Risk API failed:', error);
    res.status(502).json({
      error: 'Unable to fetch live market data from official sources right now.'
    });
  }
}
