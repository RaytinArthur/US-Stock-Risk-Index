import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ChevronDown,
  Database,
  ExternalLink,
  Info,
  RefreshCw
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
  <div className="min-h-screen px-4 sm:px-6 lg:px-8 py-10 max-w-6xl mx-auto">
    <div className="h-9 w-52 bg-white/[0.06] rounded-full animate-pulse mb-8" />
    <div className="panel rounded-[32px] p-8 md:p-11 mb-8">
      <div className="h-6 w-64 bg-white/[0.06] rounded-full animate-pulse mb-8" />
      <div className="grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 flex flex-col items-center gap-5">
          <div className="w-80 h-48 rounded-t-full bg-white/[0.05] animate-pulse" />
          <div className="h-8 w-40 rounded-full bg-white/[0.06] animate-pulse" />
        </div>
        <div className="lg:col-span-6 space-y-5">
          <div className="h-8 w-52 bg-white/[0.06] rounded-xl animate-pulse" />
          <div className="h-16 w-full bg-white/[0.04] rounded-2xl animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 bg-white/[0.04] rounded-2xl animate-pulse" />
            <div className="h-24 bg-white/[0.04] rounded-2xl animate-pulse" />
            <div className="h-24 bg-white/[0.04] rounded-2xl animate-pulse" />
            <div className="h-24 bg-white/[0.04] rounded-2xl animate-pulse" />
          </div>
        </div>
      </div>
    </div>
    <div className="flex flex-col items-center gap-2.5 text-zinc-500 text-sm mt-8">
      <RefreshCw className="w-4 h-4 text-zinc-400 animate-spin" />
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
    document.title =
      lang === 'zh'
        ? '定海神针指数 (ANIX) — 美股实时择时监控'
        : 'Anchor Needle Index (ANIX) — US Equity Timing Monitor';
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
        <div className="panel rounded-[28px] p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FF453A]/12 border border-[#FF453A]/25 flex items-center justify-center text-[#FF453A]">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-[#f5f5f7] tracking-tight">
            {t.unavailableTitle}
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {errorMessage || t.unavailableFallback}
          </p>
          <button
            type="button"
            onClick={() => loadData(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] hover:bg-white text-black px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  const allPrimaryLive = data.liveCount === data.totalCount;
  const isIntradayLive = Boolean(data.isIntraday && data.marketOpen);
  const spx = data.marketContext.spx;

  return (
    <div className="min-h-screen pb-16">
      {/* Ultra-Minimal Apple Frosted Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-black/72 backdrop-blur-2xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[9px] bg-white/[0.08] border border-white/[0.12] flex items-center justify-center shrink-0">
              <Anchor className="w-3.5 h-3.5 text-[#f5f5f7]" />
            </div>
            <h1 className="text-[15px] sm:text-base font-semibold tracking-[-0.015em] text-[#f5f5f7] truncate">
              {t.appTitle}
            </h1>
            <span className="inline-flex items-center rounded-md bg-white/[0.08] border border-white/[0.11] px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-zinc-200 shrink-0">
              {t.ticker}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Apple Capsule Segmented Language Switch */}
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center rounded-full bg-white/[0.06] border border-white/[0.08] p-0.5"
            >
              <button
                type="button"
                onClick={() => handleToggleLang('zh')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  lang === 'zh'
                    ? 'bg-[#f5f5f7] text-black shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                中
              </button>
              <button
                type="button"
                onClick={() => handleToggleLang('en')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#f5f5f7] text-black shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-zinc-200 border border-white/[0.09] px-3.5 py-1.5 text-xs font-medium transition-all disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t.refresh}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8 space-y-7 sm:space-y-8">
        {data.fallbackNotice && (
          <div className="rounded-2xl border border-[#FF9F0A]/25 bg-[#FF9F0A]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-[#FFD60A]">
            <Info className="w-4 h-4 text-[#FF9F0A] shrink-0 mt-0.5" />
            <span>{data.fallbackNotice}</span>
          </div>
        )}

        {/* Section 1: Enlarged Apple Hero Dashboard (Top Date Strip + Enlarged Gauge + Spacious Right Column) */}
        <section className="panel rounded-[32px] p-6 sm:p-9 lg:p-11 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full opacity-[0.09] blur-3xl transition-colors duration-700"
            style={{ backgroundColor: currentThreshold.color }}
          />

          {/* Prominent Date & Live Market Strip at Top of Hero Dashboard */}
          <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-5 mb-7 sm:mb-9 border-b border-white/[0.075]">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide border ${
                  allPrimaryLive
                    ? 'bg-[#30D158]/12 border-[#30D158]/28 text-[#30D158]'
                    : 'bg-[#FF9F0A]/12 border-[#FF9F0A]/28 text-[#FF9F0A]'
                }`}
              >
                <span className="relative flex h-1.5 w-1.5">
                  {isIntradayLive && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#30D158] opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                      allPrimaryLive ? 'bg-[#30D158]' : 'bg-[#FF9F0A]'
                    }`}
                  />
                </span>
                {isIntradayLive ? t.liveIntraday : t.eodTag}
              </span>
              <span className="text-[15px] sm:text-base font-medium text-[#f5f5f7] tabular-nums tracking-tight">
                {formatDateByLang(data.dataAsOf, lang)}
              </span>
            </div>

            {spx && (
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-zinc-400">
                <span>
                  {t.sp500}{' '}
                  <strong className="tabular-nums font-semibold text-[#f5f5f7] ml-1">
                    {spx.price.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </strong>
                </span>
                {spx.change1dPct !== null && (
                  <span
                    className={`tabular-nums font-medium ${
                      spx.change1dPct >= 0 ? 'text-[#30D158]' : 'text-[#FF453A]'
                    }`}
                  >
                    {spx.change1dPct >= 0 ? '+' : ''}
                    {spx.change1dPct.toFixed(2)}% {t.today}
                  </span>
                )}
                {spx.drawdown52wPct !== null && (
                  <span className="hidden sm:inline tabular-nums text-zinc-400">
                    {spx.drawdown52wPct.toFixed(1)}% {t.from1yHigh}
                  </span>
                )}
                {data.spxRsi14 !== null && data.spxRsi14 !== undefined && (
                  <span className="hidden md:inline tabular-nums text-zinc-500">
                    RSI {data.spxRsi14.toFixed(0)}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Enlarged Centerpiece Gauge + Spacious Editorial & 2x2 Bento Action Scale */}
          <div className="relative grid lg:grid-cols-12 gap-9 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex items-center justify-center py-1">
              <RiskGauge
                score={data.totalScore}
                delta1w={data.scoreDelta1w}
                delta1m={data.scoreDelta1m}
                lang={lang}
              />
            </div>

            <div className="lg:col-span-6 space-y-6 lg:pl-2">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-[26px] sm:text-[32px] font-semibold text-[#f5f5f7] tracking-[-0.025em] leading-[1.15]">
                    {t.pulseTitle}
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-white/[0.07] border border-white/[0.11] px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.12em] text-zinc-300">
                    {t.ticker}
                  </span>
                </div>
                <p className="text-[15px] sm:text-[15.5px] text-zinc-300/90 leading-[1.7]">
                  {localizedSummary}
                </p>
              </div>

              {data.termInverted && (
                <div className="rounded-2xl border border-[#FF9F0A]/28 bg-[#FF9F0A]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-[#FFD60A]">
                  <AlertTriangle className="w-4 h-4 text-[#FF9F0A] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{t.termWarning}</span>
                </div>
              )}

              {/* Spacious 2x2 Apple Bento Action Guide using human-friendly round ranges */}
              <div>
                <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500 mb-3">
                  {t.howToRead}
                </div>
                <div className="grid grid-cols-2 gap-3">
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
                    const displayRange = isDipCard ? '70+' : zone.range;
                    const displayTitle = isDipCard
                      ? lang === 'zh'
                        ? '分批抄底'
                        : 'Dip-Buy Zone'
                      : zCopy.label;
                    const displayHint = isDipCard
                      ? lang === 'zh'
                        ? '70–80 试探 · 80+ 重仓黄金坑'
                        : '70–80 scale in · 80+ prime buy'
                      : zCopy.hint;
                    return (
                      <div
                        key={zone.id}
                        className="rounded-2xl p-3.5 sm:p-4 border transition-all"
                        style={{
                          backgroundColor: isActive ? zone.softBg : 'rgba(255, 255, 255, 0.028)',
                          borderColor: isActive ? zone.border : 'rgba(255, 255, 255, 0.07)'
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[13px] font-semibold tabular-nums"
                            style={{ color: zone.color }}
                          >
                            {displayRange}
                          </span>
                          {isActive && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider shrink-0"
                              style={{ color: zone.color }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: zone.color }}
                              />
                              {t.now}
                            </span>
                          )}
                        </div>
                        <div className="text-[13px] font-semibold text-[#f5f5f7] mt-1.5">
                          {displayTitle}
                        </div>
                        <div className="text-[11.5px] text-zinc-400 mt-1 leading-relaxed">
                          {displayHint}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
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
          <div className="flex items-baseline justify-between gap-3 px-0.5">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[#f5f5f7]">
              {t.keyDrivers}
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">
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
            className="w-full panel-subtle hover:border-white/[0.15] hover:bg-white/[0.045] rounded-[22px] px-6 py-4.5 flex items-center justify-between gap-4 text-left transition-all cursor-pointer"
          >
            <div>
              <div className="text-sm font-semibold text-[#f5f5f7]">
                {showDetails ? t.hideMore : t.showMore}
              </div>
              <div className="text-xs text-zinc-400 mt-1">{t.moreSub}</div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform duration-200 ${
                showDetails ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showDetails && (
            <div className="space-y-6 pt-1">
              {extraIndicators.length > 0 && (
                <div className="space-y-3.5">
                  <h3 className="text-sm font-semibold text-zinc-300 px-0.5">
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

              <div className="panel rounded-[26px] p-6 sm:p-7">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2 rounded-xl bg-white/[0.06] border border-white/[0.09] text-[#64D2FF]">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#f5f5f7]">{t.sourcesTitle}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{t.sourcesSub}</p>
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
                        className="group flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.028] border border-white/[0.065] hover:border-white/[0.16] hover:bg-white/[0.05] transition-all"
                      >
                        <div className="min-w-0">
                          <div className="text-zinc-200 text-xs font-semibold truncate group-hover:text-white">
                            {source.title}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-1">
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
                                <span className="text-[#30D158]/90 tabular-nums">
                                  {formatDateByLang(source.asOf, lang)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-300 shrink-0 mt-0.5 transition-colors" />
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="panel-subtle rounded-[22px] px-6 py-4.5 text-xs text-zinc-400 leading-relaxed space-y-1.5">
                <div className="font-semibold text-zinc-200">{t.methodTitle}</div>
                <p>{t.methodBody}</p>
              </div>
            </div>
          )}
        </section>

        {/* Minimal Apple-style Footer Disclaimer */}
        <footer className="pt-5 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span>{t.disclaimer}</span>
          </div>
          <span className="shrink-0 tabular-nums">
            {t.footerRight} · v{data.methodologyVersion}
          </span>
        </footer>
      </main>
    </div>
  );
};

export default App;
