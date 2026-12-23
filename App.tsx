import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Database,
  ExternalLink,
  Info,
  RefreshCw,
  TrendingUp
} from 'lucide-react';
import { fetchRealMarketData } from './services/marketService';
import { RiskData } from './types';
import {
  ACTION_ZONES,
  PRIMARY_INDICATOR_IDS,
  formatShortDate,
  getActionZone,
  getRiskThreshold
} from './constants';
import RiskGauge from './components/RiskGauge';
import CompositeHistoryChart from './components/CompositeHistoryChart';
import MarketInternals from './components/MarketInternals';
import IndicatorCard from './components/IndicatorCard';

const LoadingSkeleton: React.FC = () => (
  <div className="min-h-screen px-4 sm:px-6 lg:px-8 py-8 max-w-6xl mx-auto">
    <div className="h-10 w-60 bg-slate-800/60 rounded-xl animate-pulse mb-8" />
    <div className="panel rounded-3xl p-8 md:p-10 mb-8 grid md:grid-cols-12 gap-8 items-center">
      <div className="md:col-span-5 flex flex-col items-center gap-4">
        <div className="w-72 h-44 rounded-t-full bg-slate-800/50 animate-pulse" />
        <div className="h-8 w-36 rounded-full bg-slate-800/60 animate-pulse" />
      </div>
      <div className="md:col-span-7 space-y-4">
        <div className="h-8 w-52 bg-slate-800/60 rounded-lg animate-pulse" />
        <div className="h-14 w-full bg-slate-800/40 rounded-xl animate-pulse" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
    <div className="flex flex-col items-center gap-2 text-slate-400 text-sm mt-8">
      <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
      <span>Loading live market data...</span>
    </div>
  </div>
);

const App: React.FC = () => {
  const [data, setData] = useState<RiskData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const result = await fetchRealMarketData();
      setData(result.data);
    } catch (error) {
      console.error('Failed to fetch market risk data:', error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load live market risk data. Please try refreshing.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentThreshold = useMemo(
    () => (data ? getRiskThreshold(data.totalScore) : null),
    [data]
  );

  const currentZone = useMemo(
    () => (data ? getActionZone(data.totalScore) : null),
    [data]
  );

  const { primaryIndicators, extraIndicators } = useMemo(() => {
    if (!data) return { primaryIndicators: [], extraIndicators: [] };
    const primarySet = new Set<string>(PRIMARY_INDICATOR_IDS);
    const primary = PRIMARY_INDICATOR_IDS
      .map((id) => data.indicators.find((ind) => ind.id === id))
      .filter((ind): ind is NonNullable<typeof ind> => Boolean(ind));
    const extra = data.indicators.filter((ind) => !primarySet.has(ind.id));
    return { primaryIndicators: primary, extraIndicators: extra };
  }, [data]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!data || !currentThreshold || !currentZone) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="panel rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Live Data Unavailable</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {errorMessage || 'Could not reach the official market data endpoints.'}
          </p>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const allPrimaryLive = data.liveCount === data.totalCount;
  const spx = data.marketContext.spx;

  return (
    <div className="min-h-screen pb-14">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#070b14]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/30 shrink-0">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
              US Stock Risk Index
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                allPrimaryLive
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  allPrimaryLive ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              Live
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-400 mono">
              {formatShortDate(data.dataAsOf)}
            </span>
            <button
              type="button"
              onClick={loadData}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-100 border border-slate-700/80 px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8 space-y-6 sm:space-y-8">
        {data.fallbackNotice && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-200">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{data.fallbackNotice}</span>
          </div>
        )}

        {/* Section 1: Clean Hero (Gauge + Verdict + 3-Zone Guide) */}
        <section className="panel rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full opacity-[0.11] blur-3xl transition-colors duration-700"
            style={{ backgroundColor: currentThreshold.color }}
          />

          <div className="relative grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 flex items-center justify-center">
              <RiskGauge
                score={data.totalScore}
                delta1w={data.scoreDelta1w}
                delta1m={data.scoreDelta1m}
              />
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Market Risk Pulse
                </h2>
                <p className="text-[15px] text-slate-300 leading-relaxed mt-3 max-w-xl">
                  {data.autoSummary}
                </p>
              </div>

              {/* Simple 3-Step Reading Guide */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  How to read this score
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  {ACTION_ZONES.map((zone) => {
                    const isActive = zone.id === currentZone.id;
                    return (
                      <div
                        key={zone.id}
                        className="rounded-xl p-3.5 border transition-all"
                        style={{
                          backgroundColor: isActive ? zone.softBg : 'rgba(15, 23, 42, 0.48)',
                          borderColor: isActive ? zone.border : 'rgba(51, 65, 85, 0.45)'
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold mono" style={{ color: zone.color }}>
                            {zone.range}
                          </span>
                          {isActive && (
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: zone.color }}
                            >
                              Now
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-white mt-1">
                          {zone.label}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                          {zone.hint}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* One clean S&P 500 reference line */}
              {spx && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400 pt-1">
                  <span>
                    S&amp;P 500{' '}
                    <strong className="mono text-white ml-1">
                      {spx.price.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </strong>
                  </span>
                  {spx.change1dPct !== null && (
                    <span
                      className={`mono font-medium ${
                        spx.change1dPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {spx.change1dPct >= 0 ? '+' : ''}
                      {spx.change1dPct.toFixed(2)}% today
                    </span>
                  )}
                  {spx.drawdown52wPct !== null && (
                    <span className="mono text-slate-400">
                      {spx.drawdown52wPct.toFixed(1)}% from 1Y high
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Risk Index vs. S&P 500 + Real Historical Return Proof */}
        <CompositeHistoryChart
          history={data.history}
          zoneStats={data.zoneStats}
          zoneStatsSince={data.zoneStatsSince}
          currentScore={data.totalScore}
        />

        {/* Section 3: 4 Core Drivers (Plain English) */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Key Drivers</h2>
            <span className="text-xs text-slate-500">
              {data.liveCount}/{data.totalCount} official feeds live
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {primaryIndicators.map((ind) => (
              <IndicatorCard key={ind.id} indicator={ind} compact />
            ))}
          </div>
        </section>

        {/* Progressive Disclosure: All Details, Charts & Sources */}
        <section className="space-y-5">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="w-full panel-subtle hover:border-slate-600/80 rounded-2xl px-5 py-4 flex items-center justify-between gap-4 text-left transition-all cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-slate-100">
                {showDetails ? 'Hide' : 'Show'} more details &amp; data sources
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Other 4 indicators, Treasury yield curve, OFR stress breakdown, and official source links
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                showDetails ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showDetails && (
            <div className="space-y-6 pt-1">
              {/* Remaining 4 Indicators */}
              {extraIndicators.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-300">
                    Supporting Indicators
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {extraIndicators.map((ind) => (
                      <IndicatorCard key={ind.id} indicator={ind} compact={false} />
                    ))}
                  </div>
                </div>
              )}

              {/* Yield Curve + OFR Breakdown & NY Fed */}
              <MarketInternals context={data.marketContext} />

              {/* Verified Data Sources (5x2 symmetric grid) */}
              <div className="panel rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/70 text-blue-400">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Verified Data Sources</h3>
                    <p className="text-xs text-slate-400">
                      Every score pulls directly from free official public archives.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.sources.map((source, idx) => (
                    <a
                      key={`${source.uri}-${idx}`}
                      href={source.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-3 p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/70 hover:border-blue-500/40 hover:bg-slate-900/70 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-200 text-xs font-semibold truncate group-hover:text-white">
                          {source.title}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                          <span className="truncate">{source.provider}</span>
                          {source.frequency && (
                            <>
                              <span>·</span>
                              <span>{source.frequency}</span>
                            </>
                          )}
                          {source.asOf && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-400/90 mono">
                                {formatShortDate(source.asOf)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 shrink-0 mt-0.5 transition-colors" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Concise Methodology Note */}
              <div className="panel-subtle rounded-2xl px-5 py-4 text-xs text-slate-400 leading-relaxed space-y-1.5">
                <div className="font-semibold text-slate-200">How the score is calculated</div>
                <p>
                  Live headline score (0–100) blends 8 real indicators across Volatility (30%: VIX 15%, VIX/VIX3M 10%, SKEW 5%), Credit (15%: High Yield OAS), Macro (25%: 10Y–2Y spread 15%, 10Y real yield 10%), Valuation (15%: Shiller CAPE), and Systemic Stress (15%: OFR FSI). The historical chart uses the 6 continuous daily/monthly series available since 2010 for apples-to-apples comparisons.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Minimal Footer Disclaimer */}
        <footer className="pt-4 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500/70 shrink-0" />
            <span>For research and reference only — not financial advice. Past patterns do not guarantee future returns.</span>
          </div>
          <span className="shrink-0">Official public market data · v{data.methodologyVersion}</span>
        </footer>
      </main>
    </div>
  );
};

export default App;
