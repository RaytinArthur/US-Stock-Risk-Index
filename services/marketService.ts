import { RiskData } from '../types';

const RISK_CACHE_KEY = 'us-stock-risk-index:v6:last-live-snapshot';

const loadCachedRiskData = (): RiskData | null => {
  try {
    const raw = localStorage.getItem(RISK_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RiskData;
    if (!parsed?.indicators?.length || !parsed?.methodologyVersion) return null;
    return parsed;
  } catch {
    return null;
  }
};

const saveCachedRiskData = (data: RiskData) => {
  try {
    localStorage.setItem(RISK_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
};

export interface MarketFetchResult {
  data: RiskData;
  isStaleCache: boolean;
}

export const fetchRealMarketData = async (forceRefresh = false): Promise<MarketFetchResult> => {
  try {
    const url = forceRefresh ? `/api/risk?refresh=1&t=${Date.now()}` : '/api/risk';
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: forceRefresh ? 'no-store' : 'default'
    });
    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }
    const payload = (await response.json()) as RiskData;
    if (!payload?.indicators?.length) {
      throw new Error('Malformed API payload');
    }
    saveCachedRiskData(payload);
    return { data: payload, isStaleCache: false };
  } catch (error) {
    const cached = loadCachedRiskData();
    if (cached) {
      return {
        data: {
          ...cached,
          fallbackNotice: `Unable to reach /api/risk right now. Displaying your last verified live snapshot from ${new Date(cached.lastUpdated).toLocaleString()}.`
        },
        isStaleCache: true
      };
    }
    throw error;
  }
};
