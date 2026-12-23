import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { Landmark, Layers } from 'lucide-react';
import { MarketContext } from '../types';
import { Lang, UI_TEXT, formatDateByLang } from '../i18n';

interface MarketInternalsProps {
  context: MarketContext;
  lang: Lang;
}

interface YieldTooltipEntry {
  dataKey?: string;
  value?: number;
  payload?: { tenor: string; yield: number; prevMonthYield: number | null; realYield: number | null };
}

const YieldTooltip: React.FC<{ active?: boolean; payload?: YieldTooltipEntry[]; lang: Lang }> = ({
  active,
  payload,
  lang
}) => {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  const t = UI_TEXT[lang];
  const deltaBps =
    pt.prevMonthYield !== null ? Math.round((pt.yield - pt.prevMonthYield) * 100) : null;

  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/95 px-3 py-2 shadow-xl text-xs">
      <div className="font-semibold text-white mb-1.5">{pt.tenor}</div>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">{t.current}</span>
          <span className="mono font-semibold text-blue-300">{pt.yield.toFixed(2)}%</span>
        </div>
        {pt.prevMonthYield !== null && (
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">{t.oneMonthAgo}</span>
            <span className="mono text-slate-300">
              {pt.prevMonthYield.toFixed(2)}%
              {deltaBps !== null && (
                <span className={`ml-1.5 ${deltaBps >= 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  ({deltaBps > 0 ? `+${deltaBps}` : deltaBps}bp)
                </span>
              )}
            </span>
          </div>
        )}
        {pt.realYield !== null && (
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">{t.tipsReal}</span>
            <span className="mono text-purple-300">{pt.realYield.toFixed(2)}%</span>
          </div>
        )}
      </div>
    </div>
  );
};

const PillarBar: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const maxAbs = 2.0;
  const pct = Math.min(100, (Math.abs(value) / maxAbs) * 100);
  const isStress = value > 0;

  return (
    <div className="grid grid-cols-[118px_1fr_54px] items-center gap-3 text-xs">
      <span className="text-slate-300 truncate">{label}</span>
      <div className="relative h-2.5 rounded-full bg-slate-900/90 border border-slate-800/70 overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-600/80 z-10" />
        {isStress ? (
          <div
            className="absolute top-0 bottom-0 left-1/2 rounded-r-full bg-gradient-to-r from-amber-500 to-rose-500"
            style={{ width: `${pct / 2}%` }}
          />
        ) : (
          <div
            className="absolute top-0 bottom-0 right-1/2 rounded-l-full bg-gradient-to-l from-emerald-500 to-teal-400"
            style={{ width: `${pct / 2}%` }}
          />
        )}
      </div>
      <span
        className={`mono font-semibold text-right ${
          isStress ? 'text-rose-400' : 'text-emerald-400'
        }`}
      >
        {value > 0 ? `+${value.toFixed(2)}` : value.toFixed(2)}
      </span>
    </div>
  );
};

const MarketInternals: React.FC<MarketInternalsProps> = ({ context, lang }) => {
  const { yieldCurve, stressPillars, funding, spx } = context;
  const t = UI_TEXT[lang];
  if (!yieldCurve && !stressPillars) return null;

  return (
    <section className="grid lg:grid-cols-2 gap-6">
      {/* Live U.S. Treasury Yield Curve */}
      {yieldCurve && (
        <div className="panel rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white leading-tight">
                  {t.yieldCurveTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {t.yieldCurveSub} · {t.asOf} {formatDateByLang(yieldCurve.asOf, lang)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {yieldCurve.spread10y2y !== null && (
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold mono border ${
                    yieldCurve.spread10y2y < 0
                      ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
                      : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                  }`}
                >
                  2s10s {yieldCurve.spread10y2y > 0 ? '+' : ''}
                  {yieldCurve.spread10y2y.toFixed(2)}%
                </span>
              )}
              {yieldCurve.spread10y3m !== null && (
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold mono border ${
                    yieldCurve.spread10y3m < 0
                      ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
                      : 'text-slate-300 bg-slate-800/70 border-slate-700/70'
                  }`}
                >
                  3m10y {yieldCurve.spread10y3m > 0 ? '+' : ''}
                  {yieldCurve.spread10y3m.toFixed(2)}%
                </span>
              )}
            </div>
          </div>

          <div className="h-[205px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yieldCurve.points} margin={{ top: 8, right: 10, left: -16, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(51, 65, 85, 0.35)" vertical={false} />
                <XAxis
                  dataKey="tenor"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(51, 65, 85, 0.5)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<YieldTooltip lang={lang} />} />
                <Line
                  type="monotone"
                  dataKey="prevMonthYield"
                  stroke="#64748b"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="yield"
                  stroke="#60a5fa"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0b1120', stroke: '#60a5fa', strokeWidth: 2 }}
                  activeDot={{ r: 4.5, fill: '#93c5fd' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/60 text-[11px] text-slate-400">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 rounded bg-blue-400" />
                {t.currentCurve}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-slate-500" />
                {t.oneMonthPrior} {yieldCurve.prevAsOf ? `(${yieldCurve.prevAsOf.slice(5)})` : ''}
              </span>
            </div>
            {yieldCurve.real10y !== null && (
              <span className="mono text-purple-300">
                {t.realTipsLabel}: {yieldCurve.real10y.toFixed(2)}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* OFR Systemic Stress Pillars & NY Fed Funding */}
      <div className="panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
        {stressPillars && (
          <div>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white leading-tight">
                    {t.ofrTitle}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t.ofrSub} · {t.asOf} {formatDateByLang(stressPillars.asOf, lang)}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-bold mono border ${
                  stressPillars.total > 0
                    ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
                    : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                }`}
              >
                {stressPillars.total > 0 ? `+${stressPillars.total.toFixed(2)}` : stressPillars.total.toFixed(2)}
              </span>
            </div>

            <div className="space-y-3">
              <PillarBar label={t.pillars.credit} value={stressPillars.credit} />
              <PillarBar label={t.pillars.volatility} value={stressPillars.volatility} />
              <PillarBar label={t.pillars.equityValuation} value={stressPillars.equityValuation} />
              <PillarBar label={t.pillars.safeAssets} value={stressPillars.safeAssets} />
              <PillarBar label={t.pillars.funding} value={stressPillars.funding} />
            </div>
          </div>
        )}

        {/* Compact NY Fed Funding + SPX Technicals Strip */}
        {(funding || spx) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-800/60">
            {funding?.sofr !== null && funding?.sofr !== undefined && (
              <div className="rounded-xl bg-slate-950/55 border border-slate-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold whitespace-nowrap">
                  {t.sofrRate}
                </div>
                <div className="text-sm font-bold mono text-slate-100 mt-0.5">
                  {funding.sofr.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {funding.sofrDispersionBps !== null
                    ? `${t.dispersionLabel}: ${funding.sofrDispersionBps}bp`
                    : t.overnightRepo}
                </div>
              </div>
            )}
            {funding?.effr !== null && funding?.effr !== undefined && (
              <div className="rounded-xl bg-slate-950/55 border border-slate-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold whitespace-nowrap">
                  {t.fedFunds}
                </div>
                <div className="text-sm font-bold mono text-slate-100 mt-0.5">
                  {funding.effr.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {funding.sofrEffrSpreadBps !== null
                    ? `${t.spreadLabel}: ${funding.sofrEffrSpreadBps > 0 ? '+' : ''}${funding.sofrEffrSpreadBps}bp`
                    : t.unsecured}
                </div>
              </div>
            )}
            {spx && spx.distMa200Pct !== null && (
              <div className="rounded-xl bg-slate-950/55 border border-slate-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold whitespace-nowrap">
                  {t.vs200d}
                </div>
                <div
                  className={`text-sm font-bold mono mt-0.5 ${
                    spx.distMa200Pct >= 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {spx.distMa200Pct >= 0 ? '+' : ''}
                  {spx.distMa200Pct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 mono mt-0.5">
                  {t.maLabel} {spx.ma200?.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            )}
            {spx && spx.drawdown52wPct !== null && (
              <div className="rounded-xl bg-slate-950/55 border border-slate-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold whitespace-nowrap">
                  {t.drawdown1y}
                </div>
                <div
                  className={`text-sm font-bold mono mt-0.5 ${
                    spx.drawdown52wPct > -5 ? 'text-emerald-400' : spx.drawdown52wPct > -12 ? 'text-amber-400' : 'text-rose-400'
                  }`}
                >
                  {spx.drawdown52wPct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 mono mt-0.5">
                  {t.hiLabel} {spx.high52w?.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default MarketInternals;
