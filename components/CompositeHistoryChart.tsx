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
  ReferenceLine
} from 'recharts';
import { Activity, Eye, EyeOff } from 'lucide-react';
import { CompositePoint } from '../types';
import { formatAxisDate, formatShortDate, getRiskThreshold } from '../constants';

interface CompositeHistoryChartProps {
  history: CompositePoint[];
}

type RangeKey = '3M' | '1Y' | '3Y' | '5Y';

const RANGE_OPTIONS: { key: RangeKey; label: string; months: number }[] = [
  { key: '3M', label: '3M', months: 3 },
  { key: '1Y', label: '1Y', months: 12 },
  { key: '3Y', label: '3Y', months: 36 },
  { key: '5Y', label: '5Y', months: 60 }
];

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: CompositePoint;
}

const CustomTooltip: React.FC<{ active?: boolean; payload?: TooltipPayloadEntry[] }> = ({
  active,
  payload
}) => {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  const threshold = getRiskThreshold(pt.score);

  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl text-xs min-w-[180px]">
      <div className="text-slate-400 font-medium mb-2">{formatShortDate(pt.date)}</div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-400">Risk Index</span>
          <span className="font-bold mono" style={{ color: threshold.color }}>
            {pt.score}/100 ({threshold.level.replace(' Risk', '')})
          </span>
        </div>
        {pt.spx !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">S&amp;P 500</span>
            <span className="font-semibold mono text-sky-300">
              {pt.spx.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
        {pt.vix !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">VIX</span>
            <span className="mono text-slate-200">{pt.vix.toFixed(2)}</span>
          </div>
        )}
        {pt.fsi !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">OFR FSI</span>
            <span className="mono text-slate-200">
              {pt.fsi > 0 ? `+${pt.fsi.toFixed(2)}` : pt.fsi.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const CompositeHistoryChart: React.FC<CompositeHistoryChartProps> = ({ history }) => {
  const [range, setRange] = useState<RangeKey>('3Y');
  const [showSpx, setShowSpx] = useState(true);

  const filtered = useMemo(() => {
    if (!history.length) return [];
    const opt = RANGE_OPTIONS.find((r) => r.key === range) ?? RANGE_OPTIONS[2];
    const latest = new Date(`${history[history.length - 1].date}T00:00:00Z`);
    latest.setUTCMonth(latest.getUTCMonth() - opt.months);
    const cutoff = latest.toISOString().slice(0, 10);
    return history.filter((pt) => pt.date >= cutoff);
  }, [history, range]);

  const stats = useMemo(() => {
    if (!filtered.length) return null;
    const scores = filtered.map((d) => d.score);
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const peakPt = filtered.find((d) => d.score === max);
    return { min, max, avg, peakDate: peakPt?.date };
  }, [filtered]);

  if (!history.length) return null;

  const includeYear = range === '3Y' || range === '5Y' || range === '1Y';

  return (
    <section className="panel rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white leading-tight">
              Historical Risk Regime vs. S&amp;P 500
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Weekly composite built strictly from real Cboe (VIX, VIX/VIX3M, SKEW), U.S. Treasury OFR (FSI, Credit), and Shiller CAPE archives.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            S&amp;P 500 Overlay
          </button>

          <div className="inline-flex items-center rounded-lg bg-slate-950/70 border border-slate-800/80 p-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold mono transition-all cursor-pointer ${
                  range === opt.key
                    ? 'bg-slate-700/90 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-3 mb-4 max-w-md">
          <div className="rounded-xl bg-slate-950/50 border border-slate-800/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              {range} High
            </div>
            <div className="text-sm font-bold mono text-orange-400 mt-0.5">
              {stats.max}
              {stats.peakDate && (
                <span className="text-[10px] text-slate-500 font-normal ml-1.5">
                  {stats.peakDate.slice(0, 7)}
                </span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950/50 border border-slate-800/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              {range} Average
            </div>
            <div className="text-sm font-bold mono text-slate-200 mt-0.5">{stats.avg}</div>
          </div>
          <div className="rounded-xl bg-slate-950/50 border border-slate-800/60 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              {range} Low
            </div>
            <div className="text-sm font-bold mono text-emerald-400 mt-0.5">{stats.min}</div>
          </div>
        </div>
      )}

      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={filtered} margin={{ top: 10, right: showSpx ? 8 : 8, left: -12, bottom: 2 }}>
            <defs>
              <linearGradient id="compositeRiskFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.34} />
                <stop offset="55%" stopColor="#eab308" stopOpacity={0.14} />
                <stop offset="100%" stopColor="#22c55e" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(51, 65, 85, 0.35)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => formatAxisDate(String(d), includeYear)}
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={{ stroke: 'rgba(51, 65, 85, 0.5)' }}
              tickLine={false}
              minTickGap={38}
            />
            <YAxis
              yAxisId="risk"
              domain={[0, 100]}
              ticks={[0, 20, 40, 60, 80, 100]}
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
            <ReferenceLine yAxisId="risk" y={60} stroke="rgba(249, 115, 22, 0.35)" strokeDasharray="4 4" />
            <ReferenceLine yAxisId="risk" y={40} stroke="rgba(234, 179, 8, 0.22)" strokeDasharray="4 4" />
            <Tooltip content={<CustomTooltip />} />
            <Area
              yAxisId="risk"
              type="monotone"
              dataKey="score"
              stroke="#eab308"
              strokeWidth={2}
              fill="url(#compositeRiskFill)"
              isAnimationActive={false}
            />
            {showSpx && (
              <Line
                yAxisId="spx"
                type="monotone"
                dataKey="spx"
                stroke="#38bdf8"
                strokeWidth={1.6}
                strokeOpacity={0.85}
                dot={false}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded bg-amber-400" />
          Historical Risk Proxy (0–100)
        </span>
        {showSpx && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded bg-sky-400" />
            S&amp;P 500 Close (right axis)
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 border-t border-dashed border-orange-400/70" />
          60 Elevated Risk Threshold
        </span>
      </div>
    </section>
  );
};

export default CompositeHistoryChart;
