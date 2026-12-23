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
import { Activity, Eye, EyeOff } from 'lucide-react';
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
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl text-xs min-w-[180px]">
      <div className="text-slate-400 font-medium mb-2">{formatDateByLang(pt.date, lang)}</div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">{t.riskIndexLabel}</span>
          <span className="font-bold mono" style={{ color: zone.color }}>
            {pt.score} ({zCopy.short})
          </span>
        </div>
        {pt.spx !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">{t.sp500}</span>
            <span className="font-semibold mono text-sky-300">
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
    <section className="panel rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white leading-tight">
              {t.chartTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{t.chartSub}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSpx((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-all cursor-pointer ${
              showSpx
                ? 'bg-sky-500/12 text-sky-300 border-sky-500/30'
                : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {showSpx ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {t.sp500}
          </button>

          <div className="inline-flex items-center rounded-lg bg-slate-950/70 border border-slate-800/80 p-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  range === opt.key
                    ? 'bg-slate-700/90 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.ranges[opt.key]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={filtered} margin={{ top: 10, right: 8, left: -12, bottom: 2 }}>
            <defs>
              <linearGradient id="compositeRiskFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity={0.28} />
                <stop offset="50%" stopColor="#eab308" stopOpacity={0.12} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            {/* 80+ Prime Dip-Buy Zone (Emerald) + 70–80 Dip Watch (Soft Teal) + <20 Escape Top (Soft Rose) */}
            <ReferenceArea yAxisId="risk" y1={80} y2={100} fill="rgba(34, 197, 94, 0.14)" />
            <ReferenceArea yAxisId="risk" y1={70} y2={80} fill="rgba(16, 185, 129, 0.06)" />
            <ReferenceArea yAxisId="risk" y1={0} y2={20} fill="rgba(239, 68, 68, 0.11)" />

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(51, 65, 85, 0.32)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => formatAxisDateByLang(String(d), lang, includeYear)}
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={{ stroke: 'rgba(51, 65, 85, 0.5)' }}
              tickLine={false}
              minTickGap={42}
            />
            <YAxis
              yAxisId="risk"
              domain={[0, 100]}
              ticks={[0, 20, 40, 70, 80, 100]}
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            {showSpx && (
              <YAxis
                yAxisId="spx"
                orientation="right"
                domain={['auto', 'auto']}
                tickFormatter={(v) => `${Math.round(Number(v) / 100) / 10}k`}
                tick={{ fill: '#38bdf8', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
            )}
            <ReferenceLine
              yAxisId="risk"
              y={80}
              stroke="rgba(34, 197, 94, 0.65)"
              strokeDasharray="4 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={70}
              stroke="rgba(16, 185, 129, 0.35)"
              strokeDasharray="3 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={40}
              stroke="rgba(245, 158, 11, 0.25)"
              strokeDasharray="3 4"
            />
            <ReferenceLine
              yAxisId="risk"
              y={20}
              stroke="rgba(239, 68, 68, 0.55)"
              strokeDasharray="4 4"
            />
            <Tooltip content={<CustomTooltip lang={lang} />} />
            <Area
              yAxisId="risk"
              type="monotone"
              dataKey="score"
              stroke="#eab308"
              strokeWidth={2}
              fill="url(#compositeRiskFill)"
              isAnimationActive={false}
              activeDot={{ r: 3.5, fill: '#facc15', stroke: '#0b1120', strokeWidth: 1.5 }}
            />
            {showSpx && (
              <Line
                yAxisId="spx"
                type="monotone"
                dataKey="spx"
                stroke="#38bdf8"
                strokeWidth={1.65}
                strokeOpacity={0.85}
                dot={false}
                activeDot={{ r: 3.5, fill: '#38bdf8', stroke: '#0b1120', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded bg-amber-400" />
            {t.riskIndexLabel}
          </span>
          {showSpx && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded bg-sky-400" />
              {t.spxRightAxis}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-emerald-400/85" />
            {t.dipZoneLine}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-rose-400/85" />
            {t.escapeZoneLine}
          </span>
        </div>
        <span className="text-slate-500 mono text-[10px]">
          {isDailyRange ? t.granularityDaily : t.granularityWeekly}
          {latestPtDate ? ` · ${t.asOf} ${formatDateByLang(latestPtDate, lang, true)}` : ''}
        </span>
      </div>

      {/* Real 2010–present historical return proof across all 5 normalized zones */}
      {zoneStats.length > 0 && (
        <div className="mt-5 pt-4 border-t border-slate-800/60">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-slate-200">
              {t.zoneStatsTitle}
            </span>
            <span className="text-[11px] text-slate-500">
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
                  className="rounded-xl px-3 py-2.5 border transition-all"
                  style={{
                    backgroundColor: isCurrent ? zone.softBg : 'rgba(15, 23, 42, 0.48)',
                    borderColor: isCurrent ? zone.border : 'rgba(51, 65, 85, 0.45)'
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-200 truncate">
                      <span className="mono mr-1" style={{ color: zone.color }}>
                        {stat.range}
                      </span>
                      {zCopy.short}
                    </span>
                    {isCurrent && (
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider shrink-0"
                        style={{ color: zone.color }}
                      >
                        {t.now}
                      </span>
                    )}
                  </div>
                  <div className="text-base font-bold mono text-white mt-1">
                    {stat.avg12mPct !== null
                      ? `${stat.avg12mPct > 0 ? '+' : ''}${stat.avg12mPct.toFixed(1)}%`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">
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
