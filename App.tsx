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
  getActionZone,
  getRiskThreshold
} from './constants';
import {
  Lang,
  UI_TEXT,
  buildLocalizedSummary,
  formatDateByLang,
  getInitialLang,
  getZoneCopy,
  saveLang
} from './i18n';
import RiskGauge from './components/RiskGauge';
import CompositeHistoryChart from './components/CompositeHistoryChart';
import MarketInternals from './components/MarketInternals';
import IndicatorCard from './components/IndicatorCard';

const LoadingSkeleton: React.FC<{ lang: Lang }> = ({ lang }) => (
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
      <span>{UI_TEXT[lang].loading}</span>
    </div>
  </div>
);

const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [data, setData] = useState<RiskData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const t = UI_TEXT[lang];

  const handleToggleLang = (next: Lang) => {
    setLang(next);
    saveLang(next);
  };

  useEffect(() => {
    document.title = lang === 'zh' ? '美股风险指数 — 实时市场风险监控' : 'US Stock Risk Index — Live Market Risk Monitor';
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const loadData = useCallback(async (forceRefresh = false) => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const result = await fetchRealMarketData(forceRefresh);
      setData(result.data);
    } catch (error) {
      console.error('Failed to fetch market risk data:', error);
      setErrorMessage(error instanceof Error ? error.message : null);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const currentThreshold = useMemo(
    () => (data ? getRiskThreshold(data.totalScore) : null),
    [data]
  );

  const currentZone = useMemo(
    () => (data ? getActionZone(data.totalScore) : null),
    [data]
  );

  const localizedSummary = useMemo(
    () => (data ? buildLocalizedSummary(data.totalScore, Boolean(data.termInverted), lang) : ''),
    [data, lang]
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
    return <LoadingSkeleton lang={lang} />;
  }

  if (!data || !currentThreshold || !currentZone) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="panel rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">{t.unavailableTitle}</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {errorMessage || t.unavailableFallback}
          </p>
          <button
            type="button"
            onClick={() => loadData(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  const allPrimaryLive = data.liveCount === data.totalCount;
  const spx = data.marketContext.spx;

  return (
    <div className="min-h-screen pb-14">
      {/* Minimal Sticky Header with Top Language Switch */}
      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#070b14]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/30 shrink-0">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
              {t.appTitle}
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                allPrimaryLive
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <span className="relative flex h-1.5 w-1.5">
                {data.isIntraday && data.marketOpen && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                    allPrimaryLive ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              </span>
              {data.isIntraday && data.marketOpen ? t.liveIntraday : t.live}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-400 mono">
              {formatDateByLang(data.dataAsOf, lang)}
              {data.isIntraday && data.marketOpen ? ` · ${t.todayTag}` : ''}
            </span>

            {/* Language Toggle */}
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center rounded-xl bg-slate-900/80 border border-slate-700/80 p-0.5"
            >
              <button
                type="button"
                onClick={() => handleToggleLang('zh')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  lang === 'zh'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                中
              </button>
              <button
                type="button"
                onClick={() => handleToggleLang('en')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-100 border border-slate-700/80 px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t.refresh}</span>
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
                lang={lang}
              />
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {t.pulseTitle}
                </h2>
                <p className="text-[15px] text-slate-300 leading-relaxed mt-2.5 max-w-xl">
                  {localizedSummary}
                </p>
              </div>

              {data.termInverted && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{t.termWarning}</span>
                </div>
              )}

              {/* Normalized 5-Zone Scale Guide (grouped cleanly into 4 intuitive cards) */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  {t.howToRead}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    ACTION_ZONES[0],
                    ACTION_ZONES[1],
                    ACTION_ZONES[2],
                    currentZone.id === 'pullback' ? ACTION_ZONES[3] : ACTION_ZONES[4]
                  ].map((zone, idx) => {
                    const isDipCard = idx === 3;
                    const isActive = isDipCard
                      ? currentZone.id === 'pullback' || currentZone.id === 'panic'
                      : zone.id === currentZone.id;
                    const zCopy = getZoneCopy(zone.id, lang);
                    const displayRange = isDipCard ? '70+ / 80+' : zone.range;
                    const displayTitle = isDipCard
                      ? lang === 'zh'
                        ? '分批抄底'
                        : 'Dip-Buy Zone'
                      : zCopy.label;
                    const displayHint = isDipCard
                      ? lang === 'zh'
                        ? '70+ 试探 · 80+ 重仓黄金坑'
                        : '70+ scale in · 80+ prime buy'
                      : zCopy.hint;
                    return (
                      <div
                        key={zone.id}
                        className="rounded-xl p-3 border transition-all"
                        style={{
                          backgroundColor: isActive ? zone.softBg : 'rgba(15, 23, 42, 0.48)',
                          borderColor: isActive ? zone.border : 'rgba(51, 65, 85, 0.45)'
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold mono" style={{ color: zone.color }}>
                            {displayRange}
                          </span>
                          {isActive && (
                            <span
                              className="text-[9px] font-bold uppercase tracking-wider shrink-0"
                              style={{ color: zone.color }}
                            >
                              {t.now}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-white mt-1 truncate">
                          {displayTitle}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                          {displayHint}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* One clean S&P 500 reference line */}
              {spx && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400 pt-0.5">
                  <span>
                    {t.sp500}{' '}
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
                      {spx.change1dPct.toFixed(2)}% {t.today}
                    </span>
                  )}
                  {spx.drawdown52wPct !== null && (
                    <span className="mono text-slate-400">
                      {spx.drawdown52wPct.toFixed(1)}% {t.from1yHigh}
                    </span>
                  )}
                  {data.spxRsi14 !== null && data.spxRsi14 !== undefined && (
                    <span className="mono text-slate-500">RSI {data.spxRsi14.toFixed(0)}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Risk Index vs. S&P 500 + Real Historical Return Proof */}
        <CompositeHistoryChart
          history={data.history}
          dailyHistory={data.dailyHistory}
          zoneStats={data.zoneStats}
          zoneStatsSince={data.zoneStatsSince}
          currentScore={data.totalScore}
          lang={lang}
        />

        {/* Section 3: 4 Core Drivers */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">{t.keyDrivers}</h2>
            <span className="text-xs text-slate-500">
              {data.liveCount}/{data.totalCount} {t.feedsLive}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {primaryIndicators.map((ind) => (
              <IndicatorCard key={ind.id} indicator={ind} compact lang={lang} />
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
                {showDetails ? t.hideMore : t.showMore}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{t.moreSub}</div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                showDetails ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showDetails && (
            <div className="space-y-6 pt-1">
              {extraIndicators.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-300">
                    {t.supportingIndicators}
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {extraIndicators.map((ind) => (
                      <IndicatorCard key={ind.id} indicator={ind} compact={false} lang={lang} />
                    ))}
                  </div>
                </div>
              )}

              <MarketInternals context={data.marketContext} lang={lang} />

              <div className="panel rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/70 text-blue-400">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">{t.sourcesTitle}</h3>
                    <p className="text-xs text-slate-400">{t.sourcesSub}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.sources.map((source, idx) => {
                    const freqLabel =
                      source.frequency === 'Intraday'
                        ? t.intraday
                        : source.frequency === 'Daily'
                          ? t.daily
                          : source.frequency === 'Monthly'
                            ? t.monthly
                            : source.frequency;
                    return (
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
                            {freqLabel && (
                              <>
                                <span>·</span>
                                <span>{freqLabel}</span>
                              </>
                            )}
                            {source.asOf && (
                              <>
                                <span>·</span>
                                <span className="text-emerald-400/90 mono">
                                  {formatDateByLang(source.asOf, lang)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 shrink-0 mt-0.5 transition-colors" />
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="panel-subtle rounded-2xl px-5 py-4 text-xs text-slate-400 leading-relaxed space-y-1.5">
                <div className="font-semibold text-slate-200">{t.methodTitle}</div>
                <p>{t.methodBody}</p>
              </div>
            </div>
          )}
        </section>

        {/* Minimal Footer Disclaimer */}
        <footer className="pt-4 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500/70 shrink-0" />
            <span>{t.disclaimer}</span>
          </div>
          <span className="shrink-0">
            {t.footerRight} · v{data.methodologyVersion}
          </span>
        </footer>
      </main>
    </div>
  );
};

export default App;
