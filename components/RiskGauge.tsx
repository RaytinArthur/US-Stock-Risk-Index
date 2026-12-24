import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { RISK_THRESHOLDS, getRiskThreshold } from '../constants';
import { Lang, UI_TEXT, getRiskLevelLabel } from '../i18n';

interface RiskGaugeProps {
  score: number;
  delta1w?: number | null;
  delta1m?: number | null;
  lang: Lang;
}

const CX = 170;
const CY = 172;
const R = 122;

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

const DeltaBadge: React.FC<{ label: string; value: number | null | undefined; ptsLabel: string }> = ({
  label,
  value,
  ptsLabel
}) => {
  if (value === null || value === undefined) return null;
  const isUp = value > 0;
  const isDown = value < 0;
  const Icon = isUp ? ArrowUpRight : isDown ? ArrowDownRight : Minus;

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.045] px-3 py-1 text-[11px] font-medium tabular-nums text-zinc-200">
      <Icon className="w-3 h-3 text-zinc-400" />
      <span>
        {value > 0 ? `+${value}` : value} {ptsLabel}
      </span>
      <span className="text-zinc-500 ml-0.5">{label}</span>
    </span>
  );
};

const RiskGauge: React.FC<RiskGaugeProps> = ({ score, delta1w, delta1m, lang }) => {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const threshold = getRiskThreshold(clampedScore);
  const needleRotation = -90 + (clampedScore / 100) * 180;
  const t = UI_TEXT[lang];
  const levelLabel = getRiskLevelLabel(threshold.level, lang);

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-[440px] select-none">
        <svg
          viewBox="0 0 340 206"
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`Anchor Needle Index (ANIX) gauge showing ${clampedScore} out of 100, ${threshold.level}`}
        >
          <defs>
            <linearGradient
              id="riskActiveGradient"
              gradientUnits="userSpaceOnUse"
              x1={CX - R}
              y1={CY}
              x2={CX + R}
              y2={CY}
            >
              <stop offset="0%" stopColor="#FF453A" />
              <stop offset="12%" stopColor="#FF453A" />
              <stop offset="30%" stopColor="#FF9F0A" />
              <stop offset="46%" stopColor="#64D2FF" />
              <stop offset="76%" stopColor="#64D2FF" />
              <stop offset="85%" stopColor="#32D74B" />
              <stop offset="93%" stopColor="#30D158" />
              <stop offset="100%" stopColor="#30D158" />
            </linearGradient>
            <filter id="arcGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="markerGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="3.5"
                floodColor={threshold.color}
                floodOpacity="0.85"
              />
            </filter>
          </defs>

          {/* Subtle inner architectural guide hairline */}
          <path
            d={describeArc(0, 100, R - 22)}
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="1"
            strokeDasharray="1.5 5.5"
          />

          {/* Sculpted carbon track */}
          <path
            d={describeArc(0, 100, R)}
            fill="none"
            stroke="rgba(255, 255, 255, 0.075)"
            strokeWidth="17"
            strokeLinecap="round"
          />

          {/* Subtle regime bands matching 0-20, 20-40, 40-70, 70-80, 80-100 */}
          {RISK_THRESHOLDS.map((zone, idx) => {
            const gapStart = idx === 0 ? 0 : 0.65;
            const gapEnd = idx === RISK_THRESHOLDS.length - 1 ? 0 : 0.65;
            return (
              <path
                key={zone.level}
                d={describeArc(zone.min + gapStart, zone.max - gapEnd, R)}
                fill="none"
                stroke={zone.color}
                strokeOpacity={0.2}
                strokeWidth="13"
                strokeLinecap="butt"
              />
            );
          })}

          {/* Active score luminous arc */}
          {clampedScore > 0 && (
            <path
              d={describeArc(0, clampedScore, R)}
              fill="none"
              stroke="url(#riskActiveGradient)"
              strokeWidth="13"
              strokeLinecap="round"
              filter="url(#arcGlow)"
              style={{ transition: 'd 700ms ease-out' }}
            />
          )}

          {/* Zone-aligned precision ticks (0, 20, 40, 70, 80, 100) */}
          {[0, 20, 40, 70, 80, 100].map((tick) => {
            const p1 = arcPoint(tick, R + 11);
            const p2 = arcPoint(tick, R + 16);
            const lbl = arcPoint(tick, R + 27);
            const isMajor = tick === 0 || tick === 40 || tick === 70 || tick === 80 || tick === 100;
            const anchor = tick === 0 ? 'end' : tick === 100 ? 'start' : 'middle';
            const dx = tick === 0 ? 9 : tick === 100 ? -9 : 0;
            const dy = tick === 0 || tick === 100 ? 14 : 0;

            return (
              <g key={tick}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isMajor ? 'rgba(255, 255, 255, 0.38)' : 'rgba(255, 255, 255, 0.22)'}
                  strokeWidth={isMajor ? 1.5 : 1.15}
                  strokeLinecap="round"
                />
                <text
                  x={lbl.x + dx}
                  y={lbl.y + dy}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  fill="rgba(235, 235, 245, 0.48)"
                  fontSize="10"
                  fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif"
                  fontWeight={isMajor ? 500 : 400}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Precision arc-band indicator (strictly inside ring radius, zero text overlap) */}
          <g
            style={{
              transform: `rotate(${needleRotation}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          >
            {/* Inner subtle pointer triangle */}
            <polygon
              points={`${CX},${CY - R + 12} ${CX - 4.5},${CY - R + 20} ${CX + 4.5},${CY - R + 20}`}
              fill="#F5F5F7"
              opacity={0.9}
            />
            {/* Crisp needle stem across ring */}
            <line
              x1={CX}
              y1={CY - R - 9.5}
              x2={CX}
              y2={CY - R + 9.5}
              stroke="#000000"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1={CX}
              y1={CY - R - 9.5}
              x2={CX}
              y2={CY - R + 9.5}
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Luminous ring thumb */}
            <circle
              cx={CX}
              cy={CY - R}
              r="7.5"
              fill="#111114"
              stroke={threshold.color}
              strokeWidth="2.8"
              filter="url(#markerGlow)"
            />
            <circle cx={CX} cy={CY - R} r="2.4" fill="#FFFFFF" />
          </g>

          {/* Sculptural SF Display Center Readout */}
          <text
            x={CX}
            y={CY - 32}
            textAnchor="middle"
            dominantBaseline="auto"
            fill="#F5F5F7"
            fontSize="66"
            fontWeight="600"
            fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif"
            style={{ letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}
          >
            {clampedScore}
          </text>
          <text
            x={CX}
            y={CY - 8}
            textAnchor="middle"
            dominantBaseline="auto"
            fill="#8E8E93"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif"
            style={{ letterSpacing: lang === 'zh' ? '0.08em' : '0.12em' }}
          >
            {t.outOf100}
          </text>
        </svg>
      </div>

      {/* Apple-style Regime Capsule & Subtle Delta Pills */}
      <div className="flex flex-col items-center gap-3.5 -mt-1">
        <span
          className="inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-[13px] font-semibold tracking-[0.04em]"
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
          {levelLabel}
        </span>

        {(delta1w !== null && delta1w !== undefined) || (delta1m !== null && delta1m !== undefined) ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <DeltaBadge label={t.delta1w} value={delta1w} ptsLabel={t.pts} />
            <DeltaBadge label={t.delta1m} value={delta1m} ptsLabel={t.pts} />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default RiskGauge;
