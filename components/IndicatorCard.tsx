import React from 'react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  YAxis,
  XAxis,
  Tooltip
} from 'recharts';
import { ExternalLink } from 'lucide-react';
import { Indicator } from '../types';
import {
  PLAIN_INDICATOR_COPY,
  formatIndicatorValue,
  getIndicatorTone
} from '../constants';
import {
  Lang,
  UI_TEXT,
  formatAxisDateByLang,
  formatDateByLang,
  getIndicatorCopy,
  getSimpleStatusLabel
} from '../i18n';

interface IndicatorCardProps {
  indicator: Indicator;
  compact?: boolean;
  lang: Lang;
}

interface MiniTooltipProps {
  active?: boolean;
  payload?: { value?: number; payload?: { date: string; value: number } }[];
  unit: string;
  decimals: number;
  signed?: boolean;
  lang: Lang;
}

const MiniTooltip: React.FC<MiniTooltipProps> = ({ active, payload, unit, decimals, signed, lang }) => {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-950/95 px-2.5 py-1.5 shadow-xl text-[11px]">
      <div className="text-slate-400">{formatDateByLang(pt.date, lang)}</div>
      <div className="font-bold mono text-white mt-0.5">
        {formatIndicatorValue(pt.value, unit, decimals, signed)}
      </div>
    </div>
  );
};

const IndicatorCard: React.FC<IndicatorCardProps> = ({ indicator, compact = true, lang }) => {
  const tone = getIndicatorTone(indicator.subScore);
  const color = tone.color;
  const isMonthly = indicator.frequency === 'Monthly';
  const fallback = PLAIN_INDICATOR_COPY[indicator.id] ?? {
    title: indicator.name,
    subtitle: indicator.category,
    oneLiner: indicator.description
  };
  const copy = getIndicatorCopy(indicator.id, lang, fallback);
  const statusLabel = getSimpleStatusLabel(indicator.subScore, lang, indicator.id);
  const t = UI_TEXT[lang];

  return (
    <article
      id={`indicator-${indicator.id}`}
      className="panel rounded-2xl p-5 flex flex-col transition-all duration-200 hover:border-slate-600/80"
    >
      {/* Clean Header */}
      <div className="flex justify-between items-start gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="text-slate-100 font-semibold text-[15px] leading-tight truncate">
            {copy.title}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{copy.subtitle}</p>
        </div>
        <span
          className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap"
          style={{
            backgroundColor: tone.softBg,
            color,
            borderColor: tone.border
          }}
        >
          {statusLabel}
        </span>
      </div>

      {/* Big readable value + date */}
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <span className="text-3xl font-bold mono tracking-tight text-white">
          {formatIndicatorValue(
            indicator.value,
            indicator.unit,
            indicator.decimals,
            indicator.signed
          )}
        </span>
        <span className="text-[11px] text-slate-500 mono shrink-0">
          {formatDateByLang(indicator.asOf, lang, true)}
        </span>
      </div>

      {/* Clean Sparkline */}
      <div className="h-[82px] w-full mb-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={indicator.history} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${indicator.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.26} />
                <stop offset="95%" stopColor={color} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <YAxis hide domain={['auto', 'auto']} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              minTickGap={40}
              interval="preserveStartEnd"
              tickFormatter={(v) => formatAxisDateByLang(String(v), lang, isMonthly)}
              tick={{ fill: '#64748b', fontSize: 10 }}
            />
            <Tooltip
              content={
                <MiniTooltip
                  unit={indicator.unit}
                  decimals={indicator.decimals}
                  signed={indicator.signed}
                  lang={lang}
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

      {/* Single plain sentence */}
      <p className="text-xs text-slate-400 leading-relaxed flex-1">
        {copy.oneLiner}
      </p>

      {/* Extra details only inside expanded drawer */}
      {!compact && (
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/70 text-[11px] text-slate-500">
          <span className="mono whitespace-nowrap shrink-0">
            {indicator.weight > 0
              ? `${t.scoreLabel} ${indicator.subScore} · ${Math.round(indicator.weight * 100)}%`
              : `${t.contextOnly} · ${indicator.subScore}/100`}
          </span>
          <a
            href={indicator.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-400 transition-colors min-w-0"
          >
            <span className="truncate">
              {indicator.sourceName.replace(' Global Markets', '').replace(' / ICE BofA', '')}
            </span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>
      )}
    </article>
  );
};

export default IndicatorCard;
