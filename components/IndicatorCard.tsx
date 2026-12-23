import React from 'react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  YAxis,
  XAxis,
  Tooltip,
  ReferenceLine
} from 'recharts';
import { ExternalLink } from 'lucide-react';
import { Indicator } from '../types';
import {
  formatAxisDate,
  formatIndicatorValue,
  formatShortDate,
  getRiskThreshold
} from '../constants';

interface IndicatorCardProps {
  indicator: Indicator;
  highlighted?: boolean;
}

interface MiniTooltipProps {
  active?: boolean;
  payload?: { value?: number; payload?: { date: string; value: number } }[];
  unit: string;
  decimals: number;
  signed?: boolean;
}

const MiniTooltip: React.FC<MiniTooltipProps> = ({ active, payload, unit, decimals, signed }) => {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-950/95 px-2.5 py-1.5 shadow-xl text-[11px]">
      <div className="text-slate-400">{formatShortDate(pt.date)}</div>
      <div className="font-bold mono text-white mt-0.5">
        {formatIndicatorValue(pt.value, unit, decimals, signed)}
      </div>
    </div>
  );
};

const ordinal = (n: number) => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
};

const IndicatorCard: React.FC<IndicatorCardProps> = ({ indicator, highlighted = false }) => {
  const threshold = getRiskThreshold(indicator.subScore);
  const color = threshold.color;

  const isMonthly = indicator.frequency === 'Monthly';
  const primaryGuide = indicator.thresholds?.[0];

  const formatDelta = (delta: number | null) => {
    if (delta === null) return null;
    const sign = delta > 0 ? '+' : '';
    return `${sign}${delta.toFixed(indicator.decimals)}${indicator.unit}`;
  };

  // Risk-aware coloring for change chip
  const deltaTone = (delta: number | null) => {
    if (delta === null || delta === 0) return 'text-slate-400';
    const isRiskier = indicator.direction === 'higher_is_risky' ? delta > 0 : delta < 0;
    return isRiskier ? 'text-rose-400' : 'text-emerald-400';
  };

  const statusPill =
    indicator.status === 'live'
      ? { dot: 'bg-emerald-400', label: 'Live', text: 'text-emerald-400' }
      : { dot: 'bg-amber-400', label: 'Live Proxy', text: 'text-amber-400' };

  return (
    <article
      id={`indicator-${indicator.id}`}
      className={`panel rounded-2xl p-5 flex flex-col transition-all duration-200 hover:border-slate-600/80 ${
        highlighted ? 'ring-1 ring-blue-400/70 border-blue-500/60' : ''
      }`}
    >
      {/* Header Row */}
      <div className="flex justify-between items-start gap-3 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-slate-100 font-semibold text-[15px] leading-snug">
              {indicator.name}
            </h3>
          </div>
          <div className="flex items-center gap-2 mt-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            <span>{indicator.category}</span>
            <span className="text-slate-600">•</span>
            <span className="mono text-slate-300">{Math.round(indicator.weight * 100)}% wt</span>
          </div>
        </div>

        <div
          className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold mono border"
          style={{
            backgroundColor: threshold.softBg,
            color,
            borderColor: threshold.border
          }}
        >
          {indicator.subScore}
        </div>
      </div>

      {/* Value & Context Chips */}
      <div className="flex items-end justify-between gap-3 mb-3">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold mono tracking-tight text-white">
            {formatIndicatorValue(
              indicator.value,
              indicator.unit,
              indicator.decimals,
              indicator.signed
            )}
          </span>
          {indicator.change1d !== null && (
            <span className={`text-xs font-medium mono ${deltaTone(indicator.change1d)}`}>
              {formatDelta(indicator.change1d)}
              <span className="text-slate-500 font-sans text-[10px] ml-0.5">
                {isMonthly ? 'MoM' : '1D'}
              </span>
            </span>
          )}
        </div>

        {indicator.percentile !== null && (
          <div className="text-right shrink-0">
            <div className="text-[11px] font-semibold mono text-slate-200">
              {ordinal(indicator.percentile)} pct
            </div>
            <div className="text-[10px] text-slate-500">{indicator.percentileWindow}</div>
          </div>
        )}
      </div>

      {/* Mini Risk Bar */}
      <div className="h-1 w-full rounded-full bg-slate-800/80 overflow-hidden mb-3.5">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${indicator.subScore}%`, backgroundColor: color }}
        />
      </div>

      {/* Interactive Sparkline */}
      <div className="h-[96px] w-full mb-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={indicator.history} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${indicator.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                <stop offset="95%" stopColor={color} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <YAxis hide domain={['auto', 'auto']} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              minTickGap={34}
              interval="preserveStartEnd"
              tickFormatter={(v) => formatAxisDate(String(v), isMonthly)}
              tick={{ fill: '#64748b', fontSize: 10 }}
            />
            {primaryGuide && (
              <ReferenceLine
                y={primaryGuide.value}
                stroke={primaryGuide.color ?? '#64748b'}
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
            )}
            <Tooltip
              content={
                <MiniTooltip
                  unit={indicator.unit}
                  decimals={indicator.decimals}
                  signed={indicator.signed}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="value"
              baseValue="dataMin"
              stroke={color}
              strokeWidth={1.85}
              fill={`url(#grad-${indicator.id})`}
              isAnimationActive={false}
              activeDot={{ r: 3.5, fill: '#f8fafc', stroke: color, strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Description & Guide */}
      <p className="text-slate-400 text-xs leading-relaxed flex-1">
        {indicator.explanation}
      </p>

      {/* Extra meta row */}
      {(indicator.change1m !== null || primaryGuide) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-[10px]">
          {indicator.change1m !== null ? (
            <span className="text-slate-500">
              {indicator.change1mLabel} change:{' '}
              <span className={`mono font-medium ${deltaTone(indicator.change1m)}`}>
                {formatDelta(indicator.change1m)}
              </span>
            </span>
          ) : (
            <span />
          )}
          {primaryGuide && (
            <span className="mono text-slate-500">Ref: {primaryGuide.label}</span>
          )}
        </div>
      )}

      {/* Footer: Status + Actual Date + Source */}
      <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/70 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusPill.dot}`} />
          <span className={`font-semibold shrink-0 ${statusPill.text}`}>{statusPill.label}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400 truncate mono" title={indicator.statusNote}>
            {formatShortDate(indicator.asOf)}
          </span>
        </div>

        <a
          href={indicator.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-400 transition-colors shrink-0"
          title={`View source: ${indicator.sourceName}`}
        >
          <span>{indicator.sourceName}</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </a>
      </div>
    </article>
  );
};

export default IndicatorCard;
