import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { RISK_THRESHOLDS, getRiskThreshold } from '../constants';

interface RiskGaugeProps {
  score: number;
  delta1w?: number | null;
  delta1m?: number | null;
}

const CX = 160;
const CY = 162;
const R = 112;

const arcPoint = (score: number, radius: number) => {
  const theta = Math.PI - (score / 100) * Math.PI;
  return {
    x: CX + radius * Math.cos(theta),
    y: CY - radius * Math.sin(theta)
  };
};

const describeArc = (startScore: number, endScore: number, radius: number) => {
  const clampedStart = Math.max(0, Math.min(100, startScore));
  const clampedEnd = Math.max(0, Math.min(100, endScore));
  const start = arcPoint(clampedStart, radius);
  const end = arcPoint(clampedEnd, radius);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
};

const DeltaBadge: React.FC<{ label: string; value: number | null | undefined }> = ({
  label,
  value
}) => {
  if (value === null || value === undefined) return null;
  const isUp = value > 0;
  const isDown = value < 0;
  const colorClass = isUp
    ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
    : isDown
      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
      : 'text-slate-400 bg-slate-800/70 border-slate-700/60';
  const Icon = isUp ? ArrowUpRight : isDown ? ArrowDownRight : Minus;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium mono ${colorClass}`}
    >
      <Icon className="w-3 h-3" />
      <span>
        {value > 0 ? `+${value}` : value} pts
      </span>
      <span className="text-slate-400 font-sans ml-0.5">{label}</span>
    </span>
  );
};

const RiskGauge: React.FC<RiskGaugeProps> = ({ score, delta1w, delta1m }) => {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const threshold = getRiskThreshold(clampedScore);
  const needleRotation = -90 + (clampedScore / 100) * 180;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-[360px] select-none">
        <svg
          viewBox="0 0 320 198"
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`US Stock Risk Index gauge showing ${clampedScore} out of 100, ${threshold.level}`}
        >
          <defs>
            <linearGradient id="riskActiveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="28%" stopColor="#84cc16" />
              <stop offset="52%" stopColor="#eab308" />
              <stop offset="76%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
            <filter id="arcGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="markerGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor={threshold.color} floodOpacity="0.9" />
            </filter>
          </defs>

          {/* Subtle inner guide ring */}
          <path
            d={describeArc(0, 100, R - 20)}
            fill="none"
            stroke="rgba(51, 65, 85, 0.35)"
            strokeWidth="1"
            strokeDasharray="2 5"
          />

          {/* Track backing */}
          <path
            d={describeArc(0, 100, R)}
            fill="none"
            stroke="rgba(30, 41, 59, 0.85)"
            strokeWidth="18"
            strokeLinecap="round"
          />

          {/* Segmented regime bands (subtle) */}
          {RISK_THRESHOLDS.map((zone, idx) => {
            const gapStart = idx === 0 ? 0 : 0.7;
            const gapEnd = idx === RISK_THRESHOLDS.length - 1 ? 0 : 0.7;
            return (
              <path
                key={zone.level}
                d={describeArc(zone.min + gapStart, zone.max - gapEnd, R)}
                fill="none"
                stroke={zone.color}
                strokeOpacity={0.22}
                strokeWidth="14"
                strokeLinecap="butt"
              />
            );
          })}

          {/* Active score arc */}
          {clampedScore > 0 && (
            <path
              d={describeArc(0, clampedScore, R)}
              fill="none"
              stroke="url(#riskActiveGradient)"
              strokeWidth="14"
              strokeLinecap="round"
              filter="url(#arcGlow)"
              style={{ transition: 'd 700ms ease-out' }}
            />
          )}

          {/* Outer scale ticks and labels (guaranteed inside viewBox 0..320 x 0..198) */}
          {[0, 20, 40, 60, 80, 100].map((tick) => {
            const p1 = arcPoint(tick, R + 11);
            const p2 = arcPoint(tick, R + 17);
            const lbl = arcPoint(tick, R + 30);
            const isMajor = tick === 0 || tick === 50 || tick === 100;
            const anchor = tick === 0 ? 'end' : tick === 100 ? 'start' : 'middle';
            const dx = tick === 0 ? 8 : tick === 100 ? -8 : 0;
            const dy = tick === 0 || tick === 100 ? 13 : 0;

            return (
              <g key={tick}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isMajor ? '#94a3b8' : '#64748b'}
                  strokeWidth={isMajor ? 1.75 : 1.25}
                  strokeLinecap="round"
                />
                <text
                  x={lbl.x + dx}
                  y={lbl.y + dy}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={isMajor ? 600 : 400}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Precision arc-band pointer (confined strictly to R-22..R+11, never overlaps center readout) */}
          <g
            style={{
              transform: `rotate(${needleRotation}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          >
            {/* Inner precision chevron pointing outward to exact score */}
            <polygon
              points={`${CX},${CY - R + 11} ${CX - 5.5},${CY - R + 21} ${CX + 5.5},${CY - R + 21}`}
              fill="#f8fafc"
              opacity={0.95}
            />
            {/* Thin radial tick across the ring */}
            <line
              x1={CX}
              y1={CY - R - 10}
              x2={CX}
              y2={CY - R + 9}
              stroke="#0f172a"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <line
              x1={CX}
              y1={CY - R - 10}
              x2={CX}
              y2={CY - R + 9}
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Luminous ring thumb on arc centerline */}
            <circle
              cx={CX}
              cy={CY - R}
              r="7.5"
              fill="#0b1120"
              stroke={threshold.color}
              strokeWidth="3"
              filter="url(#markerGlow)"
            />
            <circle cx={CX} cy={CY - R} r="2.6" fill="#ffffff" />
          </g>

          {/* Center readout rendered cleanly inside the arc cavity */}
          <text
            x={CX}
            y={CY - 30}
            textAnchor="middle"
            dominantBaseline="auto"
            fill="#f8fafc"
            fontSize="54"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
            style={{ letterSpacing: '-0.03em' }}
          >
            {clampedScore}
          </text>
          <text
            x={CX}
            y={CY - 8}
            textAnchor="middle"
            dominantBaseline="auto"
            fill="#94a3b8"
            fontSize="11"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
            style={{ letterSpacing: '0.18em' }}
          >
            OUT OF 100
          </text>
        </svg>
      </div>

      {/* Regime Pill */}
      <div className="flex flex-col items-center gap-3 -mt-2">
        <span
          className="inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-sm font-bold uppercase tracking-[0.16em] shadow-lg"
          style={{
            backgroundColor: threshold.softBg,
            color: threshold.color,
            border: `1px solid ${threshold.border}`
          }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: threshold.color, boxShadow: `0 0 8px ${threshold.color}` }}
          />
          {threshold.level}
        </span>

        {(delta1w !== null && delta1w !== undefined) || (delta1m !== null && delta1m !== undefined) ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <DeltaBadge label="1W" value={delta1w} />
            <DeltaBadge label="1M" value={delta1m} />
          </div>
        ) : null}
      </div>

      {/* Compact 5-zone scale legend */}
      <div className="grid grid-cols-5 gap-1.5 w-full max-w-[340px] mt-5">
        {RISK_THRESHOLDS.map((zone) => {
          const isActive = zone.level === threshold.level;
          return (
            <div
              key={zone.level}
              className={`rounded-lg px-1 py-1.5 text-center transition-all border ${
                isActive ? 'bg-slate-800/90 border-slate-600/80' : 'bg-slate-900/40 border-slate-800/50 opacity-60'
              }`}
            >
              <div
                className="h-1 w-full rounded-full mb-1"
                style={{ backgroundColor: zone.color, opacity: isActive ? 1 : 0.6 }}
              />
              <div className="text-[10px] font-semibold mono text-slate-300 leading-tight">
                {zone.min}–{zone.max}
              </div>
              <div className="text-[9px] text-slate-400 truncate mt-0.5">
                {zone.level.replace(' Risk', '')}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RiskGauge;
