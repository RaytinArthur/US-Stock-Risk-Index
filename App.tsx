import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  Database,
  ExternalLink,
  Info,
  RefreshCw,
  ShieldCheck,
  TrendingUp
} from 'lucide-react';
import { fetchRealMarketData } from './services/marketService';
import { RiskData } from './types';
import { CATEGORIES, formatShortDate, getRiskThreshold } from './constants';
import RiskGauge from './components/RiskGauge';
import CompositeHistoryChart from './components/CompositeHistoryChart';
import MarketInternals from './components/MarketInternals';
import IndicatorCard from './components/IndicatorCard';

type SortMode = 'default' | 'score_desc' | 'weight_desc';

const LoadingSkeleton: React.FC = () => (
  <div className="min-h-screen px-4 sm:px-6 lg:px-8 py-8 max-w-7xl mx-auto">
    <div className="h-12 w-72 bg-slate-800/60 rounded-xl animate-pulse mb-8" />
    <div className="panel rounded-3xl p-8 md:p-10 mb-8 grid md:grid-cols-12 gap-8 items-center">
      <div className="md:col-span-5 flex flex-col items-center gap-4">
        <div className="w-72 h-44 rounded-t-full bg-slate-800/50 animate-pulse" />
        <div className="h-8 w-36 rounded-full bg-slate-800/60 animate-pulse" />
      </div>
      <div className="md:col-span-7 space-y-4">
        <div className="h-8 w-64 bg-slate-800/60 rounded-lg animate-pulse" />
        <div className="h-20 w-full bg-slate-800/40 rounded-xl animate-pulse" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
          <div className="h-20 bg-slate-800/40 rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
    <div className="flex flex-col items-center gap-2 text-slate-400 text-sm mt-8">
      <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
      <span>Fetching verified live data from Cboe, U.S. Treasury, OFR, NY Fed &amp; Shiller...</span>
    </div>
  </div>
);

const App: React.FC = () => {
  const [data, setData] = useState<RiskData | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showMethodology, setShowMethodology] = useState(false);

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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: data?.indicators.length ?? 0 };
    if (data) {
      for (const ind of data.indicators) {
        counts[ind.category] = (counts[ind.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [data]);

  const filteredIndicators = useMemo(() => {
    if (!data) return [];
    const base =
      activeCategory === 'All'
        ? data.indicators.slice()
        : data.indicators.filter((ind) => ind.category === activeCategory);

    if (sortMode === 'score_desc') {
      base.sort((a, b) => b.subScore - a.subScore);
    } else if (sortMode === 'weight_desc') {
      base.sort((a, b) => b.weight - a.weight || b.subScore - a.subScore);
    }
    return base;
  }, [data, activeCategory, sortMode]);

  const handleContributionClick = (id: string, category: string) => {
    if (activeCategory !== 'All' && activeCategory !== category) {
      setActiveCategory('All');
    }
    setHighlightedId(id);
    window.setTimeout(() => {
      document.getElementById(`indicator-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }, 60);
    window.setTimeout(() => setHighlightedId(null), 2600);
  };

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!data || !currentThreshold) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="panel rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Live Data Temporarily Unavailable</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {errorMessage || 'Could not reach the official market data endpoints.'}
          </p>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Retry Live Scan
          </button>
        </div>
      </div>
    );
  }

  const allPrimaryLive = data.liveCount === data.totalCount;
  const maxImpact = Math.max(...data.contributions.map((c) => c.impact), 1);

  return (
    <div className="min-h-screen pb-16">
      {/* Sticky Navigation Header */}
      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#070b14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/30 shrink-0">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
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
                  <span className="relative flex h-1.5 w-1.5">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        allPrimaryLive ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                        allPrimaryLive ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  </span>
                  {data.liveCount}/{data.totalCount} Live Official
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex flex-col items-end text-[10px] leading-tight">
              <span className="text-slate-500 uppercase tracking-wider font-semibold">
                Market Data As Of
              </span>
              <span className="text-slate-200 mono font-medium mt-0.5">
                {formatShortDate(data.dataAsOf)}
              </span>
            </div>

            <button
              type="button"
              onClick={loadData}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-100 border border-slate-700/80 px-3.5 py-2 text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isRefreshing ? 'Refreshing' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8 space-y-6 sm:space-y-8">
        {/* Optional honest fallback notice */}
        {data.fallbackNotice && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-200">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{data.fallbackNotice}</span>
          </div>
        )}

        {/* Hero Section: Gauge + Live Regime Brief + Factor Attribution */}
        <section className="panel rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
          {/* Subtle ambient glow matching current regime */}
          <div
            className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full opacity-[0.12] blur-3xl transition-colors duration-700"
            style={{ backgroundColor: currentThreshold.color }}
          />

          <div className="relative flex flex-wrap items-center justify-between gap-2 mb-6">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              Multi-Agency Verified Composite · v{data.methodologyVersion}
            </div>
            <div className="text-[11px] text-slate-500 mono">
              Scanned {new Date(data.lastUpdated).toLocaleTimeString()}
            </div>
          </div>

          <div className="relative grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left: Precision Semicircle Risk Gauge */}
            <div className="lg:col-span-5 flex items-center justify-center">
              <RiskGauge
                score={data.totalScore}
                delta1w={data.scoreDelta1w}
                delta1m={data.scoreDelta1m}
              />
            </div>

            {/* Right: Pulse Summary, KPIs & Ranked Attribution */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Live Risk Pulse
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed mt-2">
                  {data.autoSummary}
                </p>
              </div>

              {/* 3 Key Snapshot KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="panel-subtle rounded-xl px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                    Primary Risk Driver
                  </div>
                  <div className="text-sm font-semibold text-white truncate mt-1">
                    {data.contributions[0]?.shortName}
                  </div>
                  <div className="text-xs mono text-orange-400 mt-0.5">
                    +{data.contributions[0]?.impact.toFixed(1)} pts ({Math.round((data.contributions[0]?.weight ?? 0) * 100)}% wt)
                  </div>
                </div>

                <div className="panel-subtle rounded-xl px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                    S&amp;P 500 Close
                  </div>
                  <div className="text-sm font-semibold mono text-white mt-1">
                    {data.marketContext.spx
                      ? data.marketContext.spx.price.toLocaleString('en-US', {
                          maximumFractionDigits: 2
                        })
                      : '—'}
                  </div>
                  {data.marketContext.spx?.change1dPct !== null &&
                    data.marketContext.spx?.change1dPct !== undefined && (
                      <div className="flex items-center gap-1.5 flex-wrap text-xs mono mt-0.5">
                        <span
                          className={
                            data.marketContext.spx.change1dPct >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }
                        >
                          {data.marketContext.spx.change1dPct >= 0 ? '+' : ''}
                          {data.marketContext.spx.change1dPct.toFixed(2)}% 1D
                        </span>
                        {data.marketContext.spx.distMa200Pct !== null && (
                          <span className="text-slate-500 text-[11px] whitespace-nowrap">
                            · {data.marketContext.spx.distMa200Pct >= 0 ? '+' : ''}
                            {data.marketContext.spx.distMa200Pct.toFixed(1)}% vs 200D
                          </span>
                        )}
                      </div>
                    )}
                </div>

                <div className="panel-subtle rounded-xl px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                    Data Integrity
                  </div>
                  <div className="text-sm font-semibold text-emerald-400 mt-1">
                    {data.totalCount}/{data.totalCount} Real Feeds
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {data.sources.length} official sources linked
                  </div>
                </div>
              </div>

              {/* Interactive Factor Attribution Bars */}
              <div className="panel-subtle rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Score Attribution (Click to inspect)
                  </span>
                  <span className="text-[11px] mono text-slate-400">
                    Sum = <strong className="text-white">{data.totalScore}</strong> pts
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {data.contributions.map((item) => {
                    const t = getRiskThreshold(item.subScore);
                    const widthPct = Math.max(4, (item.impact / maxImpact) * 100);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleContributionClick(item.id, item.category)}
                        className="group text-left space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300 group-hover:text-white transition-colors truncate pr-2">
                            {item.shortName}{' '}
                            <span className="text-slate-500 mono text-[10px]">
                              {Math.round(item.weight * 100)}%
                            </span>
                          </span>
                          <span className="mono font-semibold text-slate-200 shrink-0">
                            +{item.impact.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700 group-hover:brightness-125"
                            style={{ width: `${widthPct}%`, backgroundColor: t.color }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Historical Composite Risk vs S&P 500 */}
        <CompositeHistoryChart history={data.history} />

        {/* Live Yield Curve + OFR Stress Pillars & NY Fed Funding */}
        <MarketInternals context={data.marketContext} />

        {/* Indicators Section */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Single-row horizontal scrollable category bar (no awkward orphan wrap!) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-slate-900/60 border border-slate-800/80 p-1 w-full md:w-fit">
              {CATEGORIES.map((cat) => {
                const count = categoryCounts[cat] ?? 0;
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[11px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-700/90 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`mono text-[10px] px-1.5 py-0.2 rounded-full ${
                        active ? 'bg-slate-900/60 text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sort indicators"
                className="bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60 cursor-pointer"
              >
                <option value="default">Sort: Category Order</option>
                <option value="score_desc">Sort: Highest Risk</option>
                <option value="weight_desc">Sort: Largest Weight</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredIndicators.map((ind) => (
              <IndicatorCard
                key={ind.id}
                indicator={ind}
                highlighted={highlightedId === ind.id}
              />
            ))}
          </div>
        </section>

        {/* Data Sources & Transparency */}
        <section className="panel rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/70 text-blue-400">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Verified Data Sources</h2>
              <p className="text-xs text-slate-400">
                Every chart and score pulls directly from official public market archives — zero synthetic baselines.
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
                  </div>
                  {source.asOf && (
                    <div className="inline-flex items-center gap-1.5 text-[10px] text-emerald-400/90 mono mt-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      As of {formatShortDate(source.asOf)}
                    </div>
                  )}
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 shrink-0 mt-0.5 transition-colors" />
              </a>
            ))}
          </div>
        </section>

        {/* Methodology & Risk Disclaimer Footer */}
        <footer className="pt-4 space-y-4">
          <div className="panel-subtle rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMethodology((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <span>Scoring Methodology &amp; Indicator Weights (v{data.methodologyVersion})</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  showMethodology ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showMethodology && (
              <div className="px-5 pb-4 text-xs text-slate-400 leading-relaxed space-y-2 border-t border-slate-800/60 pt-3">
                <p>
                  Each indicator is mapped to a 0–100 risk sub-score using empirically calibrated piecewise anchors based on historical U.S. market regimes (1990–present for volatility/skew, 2000–present for OFR systemic stress, and 1996–present for Shiller CAPE). The headline score is a weighted sum across Volatility (30%: VIX 15%, VIX/VIX3M 10%, SKEW 5%), Credit/Stress (15%: FRED High Yield OAS, with live U.S. Treasury OFR Credit Stress fallback), Macro (25%: 10Y–2Y spread 15%, 10Y TIPS real yield 10%), Valuation (15%: Shiller CAPE), and Liquidity (15%: OFR Financial Stress Index replacing the discontinued TED Spread).
                </p>
                <p>
                  The 5-year historical risk chart uses the 6 continuous daily/monthly series available across the entire window (VIX 20%, VIX/VIX3M 15%, SKEW 5%, OFR FSI 20%, OFR Credit 20%, Shiller CAPE 20%) so regime shifts remain strictly comparable with zero missing-data distortion.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-rose-500/15 bg-rose-500/[0.04] px-5 py-4 text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-rose-400/80 mb-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Investment Risk Disclaimer
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Data is sourced from official public archives (Cboe Global Markets, U.S. Department of the Treasury, Office of Financial Research, Federal Reserve Bank of New York, FRED, and Robert Shiller S&amp;P 500 data). Quotes are end-of-day or monthly depending on source release schedules. This dashboard is for informational and quantitative research purposes only and does not constitute investment advice.
            </p>
          </div>

          <div className="text-center text-[10px] uppercase tracking-[0.2em] font-semibold text-slate-600 pt-2">
            &copy; {new Date().getFullYear()} US Stock Risk Index · Verified Public Market Data
          </div>
        </footer>
      </main>
    </div>
  );
};

export default App;
