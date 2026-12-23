import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine
} from 'recharts';
import { Eye, EyeOff } from 'lucide-react';
import { CompositePoint, ZoneStat } from '../types';
import { ACTION_ZONES, getActionZone } from '../constants';
import {
  Lang,
  UI_TEXT,
  formatAxisDateByLang,
  formatDateByLang,
  getZoneCopy
} from '../i18n';

interface CompositeHistoryChartProps {
  history: CompositePoint[];
  dailyHistory?: CompositePoint[];
  zoneStats?: ZoneStat[];
  zoneStatsSince?: string;
  currentScore: number;
  lang: Lang;
}

type RangeKey = '3M' | '1Y' | '3Y' | '5Y';

const RANGE_OPTIONS: { key: RangeKey; months: number }[] = [
  { key: '3M', months: 3 },
  { key: '1Y', months: 12 },
  { key: '3Y', months: 36 },
  { key: '5Y', months: 60 }
];

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: CompositePoint;
}

const CustomTooltip: React.FC<{ active?: boolean; payload?: TooltipPayloadEntry[]; lang: Lang }> = ({
  active,
  payload,
  lang
}) => {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  const zone = getActionZone(pt.score);
  const zCopy = getZoneCopy(zone.id, lang);
  const t = UI_TEXT[lang];

  return (
    <div className="rounded-2xl border border-white/[0.12] bg-[#141417]/92 backdrop-blur-xl px-4 py-3 shadow-2xl text-xs min-w-[185px]">
      <div className="text-zinc-400 font-medium mb-2 tabular-nums">
        {formatDateByLang(pt.date, lang)}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-400">{t.riskIndexLabel}</span>
          <span className="font-semibold tabular-nums" style={{ color: zone.color }}>
            {pt.score} ({zCopy.short})
          </span>
        </div>
        {pt.spx !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-400">{t.sp500}</span>
            <span className="font-semibold tabular-nums text-[#64D2FF]">
              {pt.spx.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const CompositeHistoryChart: React.FC<CompositeHistoryChartProps> = ({
  history,
  dailyHistory = [],
  zoneStats = [],
  zoneStatsSince = '2010',
  currentScore,
  lang
}) => {
  const [range, setRange] = useState<RangeKey>('3Y');
  const [showSpx, setShowSpx] = useState(true);
  const t = UI_TEXT[lang];

  const isDailyRange = range === '3M' || range === '1Y';
  const sourceSeries = isDailyRange && dailyHistory.length > 0 ? dailyHistory : history;

  const filtered = useMemo(() => {
    if (!sourceSeries.length) return [];
    const opt = RANGE_OPTIONS.find((r) => r.key === range) ?? RANGE_OPTIONS[2];
    const latest = new Date(`${sourceSeries[sourceSeries.length - 1].date}T00:00:00Z`);
    latest.setUTCMonth(latest.getUTCMonth() - opt.months);
    const cutoff = latest.toISOString().slice(0, 10);
    return sourceSeries.filter((pt) => pt.date >= cutoff);
  }, [sourceSeries, range]);

  if (!sourceSeries.length) return null;

  const includeYear = range !== '3M';
  const currentZone = getActionZone(currentScore);
  const latestPtDate = filtered.length > 0 ? filtered[filtered.length - 1].date : null;

  return (
    <section className="panel rounded-[28px] p-6 sm:p-8">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[#f5f5f7] leading-tight">
            {t.chartTitle}
          </h2>
          <p className="text-xs sm:text-[13px] text-zinc-400 mt-1.5 leading-relaxed max-w-2xl">
            {t.chartSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSpx((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all cursor-pointer ${
              showSpx
                ? 'bg-[#64D2FF]/12 text-[#64D2FF] border-[#64D2FF]/28'
                : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
            }`}
          >
            {showSpx ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {t.sp500}
          </button>

          {/* Apple Capsule Segmented Control */}
          <div className="inline-flex items-center rounded-full bg-white/[0.06] border border-white/[0.08] p-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  range === opt.key
                    ? 'bg-[#f5f5f7] text-black shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.ranges[opt.key]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-[310px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={filtered} margin={{ top: 10, right: 8, left: -12, bottom: 2 }}>
            <defs>
              <linearGradient id="compositeRiskFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#30D158" stopOpacity={0.24} />
                <stop offset="52%" stopColor="#FFD60A" stopOpacity={0.11} />
                <stop offset="100%" stopColor="#FF453A" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            {/* 80+ Prime Dip-Buy Zone + 70–80 Dip Watch + 0–20 Escape Top */}
            <ReferenceArea yAxisId="risk" y1={80} y2={100} fill="rgba(48, 209, 88, 0.13)" />
            <ReferenceArea yAxisId="risk" y1={70} y2={80} fill="rgba(50, 215, 75, 0.05)" />
            <ReferenceArea yAxisId="risk" y1={0} y2={20} fill="rgba(255, 69, 58, 0.10)" />

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.06)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => formatAxisDateByLang(String(d), lang, includeYear)}
              tick={{ fill: '#8E8E93', fontSize: 10.5 }}
              axisLine={{ stroke: 'rgba(255, 255, 255, 0.08)' }}
              tickLine={false}
              minTickGap={42}
            />
            <YAxis
              yAxisId="risk"
              domain={[0, 100]}
              ticks={[0, 20, 40, 70, 80, 100]}
              tick={{ fill: '#8E8E93', fontSize: 10.5 }}
              axisLine={false}
              tickLine={false}
            />
            {showSpx && (
              <YAxis
                yAxisId="spx"
                orientation="right"
                domain={['auto', 'auto']}
                tickFormatter={(v) => `${Math.round(Number(v) / 100) / 10}k`}
                tick={{ fill: '#64D2FF', fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
            )}
            <ReferenceLine
              yAxisId="risk"
              y={80}
              stroke="rgba(48, 209, 88, 0.6)"
              strokeDasharray="4 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={70}
              stroke="rgba(50, 215, 75, 0.32)"
              strokeDasharray="3 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={40}
              stroke="rgba(255, 159, 10, 0.25)"
              strokeDasharray="3 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={20}
              stroke="rgba(255, 69, 58, 0.55)"
              strokeDasharray="4 4"
            />
            <Tooltip content={<CustomTooltip lang={lang} />} />
            <Area
              yAxisId="risk"
              type="monotone"
              dataKey="score"
              stroke="#FFD60A"
              strokeWidth={2}
              fill="url(#compositeRiskFill)"
              isAnimationActive={false}
              activeDot={{ r: 3.5, fill: '#FFD60A', stroke: '#000000', strokeWidth: 1.5 }}
            />
            {showSpx && (
              <Line
                yAxisId="spx"
                type="monotone"
                dataKey="spx"
                stroke="#64D2FF"
                strokeWidth={1.65}
                strokeOpacity={0.88}
                dot={false}
                activeDot={{ r: 3.5, fill: '#64D2FF', stroke: '#000000', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5 text-[11px] text-zinc-400">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded bg-[#FFD60A]" />
            {t.riskIndexLabel}
          </span>
          {showSpx && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded bg-[#64D2FF]" />
              {t.spxRightAxis}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[#30D158]/85" />
            {t.dipZoneLine}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[#FF453A]/85" />
            {t.escapeZoneLine}
          </span>
        </div>
        <span className="text-zinc-500 tabular-nums text-[10.5px]">
          {isDailyRange ? t.granularityDaily : t.granularityWeekly}
          {latestPtDate ? ` · ${t.asOf} ${formatDateByLang(latestPtDate, lang, true)}` : ''}
        </span>
      </div>

      {/* Real 2010–present historical return proof across all 5 human-friendly zones */}
      {zoneStats.length > 0 && (
        <div className="mt-6 pt-5 border-t border-white/[0.07]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <span className="text-xs font-semibold text-zinc-200">{t.zoneStatsTitle}</span>
            <span className="text-[11px] text-zinc-500">
              {lang === 'zh'
                ? `${t.sincePrefix} ${zoneStatsSince} 年 · ${t.dailyOfficial}`
                : `${t.sincePrefix} ${zoneStatsSince} · ${t.dailyOfficial}`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {zoneStats.map((stat) => {
              const zone = ACTION_ZONES.find((z) => z.id === stat.id) ?? ACTION_ZONES[2];
              const zCopy = getZoneCopy(stat.id, lang);
              const isCurrent = currentZone.id === stat.id;
              return (
                <div
                  key={stat.id}
                  className="rounded-2xl px-3.5 py-3 border transition-all"
                  style={{
                    backgroundColor: isCurrent ? zone.softBg : 'rgba(255, 255, 255, 0.028)',
                    borderColor: isCurrent ? zone.border : 'rgba(255, 255, 255, 0.068)'
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11.5px] font-medium text-zinc-200 truncate">
                      <span
                        className="tabular-nums font-semibold mr-1"
                        style={{ color: zone.color }}
                      >
                        {zone.range}
                      </span>
                      {zCopy.short}
                    </span>
                    {isCurrent && (
                      <span
                        className="text-[9.5px] font-semibold uppercase tracking-wider shrink-0"
                        style={{ color: zone.color }}
                      >
                        {t.now}
                      </span>
                    )}
                  </div>
                  <div className="text-[18px] font-semibold tabular-nums text-[#f5f5f7] mt-1.5 tracking-tight">
                    {stat.avg12mPct !== null
                      ? `${stat.avg12mPct > 0 ? '+' : ''}${stat.avg12mPct.toFixed(1)}%`
                      : '—'}
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-0.5 whitespace-nowrap">
                    {t.avg12m}
                    {stat.winRate12mPct !== null ? ` · ${stat.winRate12mPct}% ${t.upPct}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

export default CompositeHistoryChart;
