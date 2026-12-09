import React, { useState } from 'react';
import { formatCurrency } from '../../utils/formatters';

const PALETTE = [
  '#8B5CF6', // violet - Venue
  '#06B6D4', // cyan - Food and Catering
  '#EC4899', // pink - Decoration
  '#6366F1', // indigo - Entertainment
  '#F59E0B', // amber - Photography
  '#38BDF8', // sky - Transportation
  '#A855F7', // purple - Marketing
  '#94A3B8', // slate - Miscellaneous
  '#10B981', // emerald - Emergency Reserve
];

export function PieChart({ data = [], currency = 'INR' }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const filtered = data.filter((d) => (Number(d.value) || 0) > 0);
  const total = filtered.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  let cumulativeAngle = -Math.PI / 2; // Start at 12 o'clock
  const slices = filtered.map((item, idx) => {
    const value = Number(item.value) || 0;
    const fraction = total > 0 ? value / total : 0;
    const angle = fraction * 2 * Math.PI;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle = endAngle;

    const r = hoveredIdx === idx ? 84 : 78;
    const cx = 90;
    const cy = 90;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;

    // Handle full 100% single slice cleanly
    const pathData =
      fraction >= 0.9999
        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
        : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    return {
      ...item,
      value,
      fraction,
      color: PALETTE[idx % PALETTE.length],
      pathData,
    };
  });

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-48 h-48 shrink-0 flex flex-col items-center justify-center">
        {total <= 0 ? (
          <div className="w-40 h-40 rounded-full border border-dashed border-white/15 flex items-center justify-center text-xs text-slate-400">
            ₹0 Allocated
          </div>
        ) : (
          <svg viewBox="0 0 180 180" className="w-full h-full drop-shadow-[0_8px_24px_rgba(6,182,212,0.18)]">
            {slices.map((slice, idx) => (
              <path
                key={slice.label}
                d={slice.pathData}
                fill={slice.color}
                stroke="#070B19"
                strokeWidth="2"
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            ))}
          </svg>
        )}
        {activeSlice && (
          <div className="mt-1 text-center text-xs">
            <span className="text-slate-300 font-medium">{activeSlice.label}: </span>
            <span className="font-mono font-bold text-cyan-300">
              {formatCurrency(activeSlice.value, currency)} ({Math.round(activeSlice.fraction * 100)}%)
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 w-full space-y-1.5 max-h-56 overflow-y-auto pr-1">
        {slices.length === 0 ? (
          <p className="text-sm text-slate-400">Allocate budget amounts to render the pie chart.</p>
        ) : (
          slices.map((slice, idx) => (
            <div
              key={slice.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                hoveredIdx === idx ? 'bg-white/10' : 'hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-slate-200 truncate">{slice.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono">
                <span className="text-slate-400">{Math.round(slice.fraction * 100)}%</span>
                <span className="text-white font-medium">
                  {formatCurrency(slice.value, currency)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function DonutChart({ data = [], currency = 'USD', centerLabel = 'Allocated' }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  const radius = 64;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = data.map((item, idx) => {
    const value = Number(item.value) || 0;
    const percent = total > 0 ? value / total : 0;
    const dashArray = `${percent * circumference} ${circumference}`;
    const dashOffset = -cumulativePercent * circumference;
    cumulativePercent += percent;
    return {
      ...item,
      value,
      percent,
      color: PALETTE[idx % PALETTE.length],
      dashArray,
      dashOffset,
    };
  });

  const activeSegment = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="transparent"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg, idx) => (
            <circle
              key={seg.label}
              cx="90"
              cy="90"
              r={radius}
              fill="transparent"
              stroke={seg.color}
              strokeWidth={hoveredIdx === idx ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={seg.dashArray}
              strokeDashoffset={seg.dashOffset}
              strokeLinecap="butt"
              className="transition-all duration-300 cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-[11px] uppercase tracking-wider text-slate-400">
            {activeSegment ? activeSegment.label : centerLabel}
          </span>
          <span className="font-display text-lg font-bold text-white">
            {formatCurrency(activeSegment ? activeSegment.value : total, currency)}
          </span>
          {activeSegment && (
            <span className="text-xs text-cyan-300 font-medium">
              {Math.round(activeSegment.percent * 100)}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.length === 0 ? (
          <p className="text-sm text-slate-400">No budget allocations yet.</p>
        ) : (
          segments.map((seg, idx) => (
            <div
              key={seg.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                hoveredIdx === idx ? 'bg-white/10' : 'hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-slate-200 truncate">{seg.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono">
                <span className="text-slate-400">{Math.round(seg.percent * 100)}%</span>
                <span className="text-white font-medium">
                  {formatCurrency(seg.value, currency)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function BarComparisonChart({ items = [], currency = 'USD' }) {
  const maxVal = Math.max(
    1,
    ...items.map((i) => Math.max(Number(i.estimated) || 0, Number(i.actual) || 0))
  );

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const estPct = Math.round(((Number(item.estimated) || 0) / maxVal) * 100);
        const actPct = Math.round(((Number(item.actual) || 0) / maxVal) * 100);
        return (
          <div key={item.id || item.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200 truncate pr-2">{item.category}</span>
              <span className="font-mono text-slate-400 shrink-0">
                <span className="text-cyan-300">{formatCurrency(item.actual, currency)}</span>
                {' / '}
                <span className="text-slate-200">{formatCurrency(item.estimated, currency)}</span>
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 rounded-full bg-navy-950/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-400 transition-all duration-500"
                  style={{ width: `${estPct}%` }}
                />
              </div>
              <div className="h-1.5 rounded-full bg-navy-950/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${actPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-5 pt-2 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-sm bg-violet-500" /> Estimated
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-sm bg-cyan-400" /> Actual Spent
        </span>
      </div>
    </div>
  );
}

export function ReadinessGauge({ score = 90 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 85 ? '#10B981' : clamped >= 70 ? '#06B6D4' : '#F59E0B';

  return (
    <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
      <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
        <circle
          cx="66"
          cy="66"
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="12"
        />
        <circle
          cx="66"
          cy="66"
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth="12"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-white">{clamped}%</span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">Readiness</span>
      </div>
    </div>
  );
}
