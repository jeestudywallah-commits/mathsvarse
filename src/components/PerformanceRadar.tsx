import React from 'react';
import { ComputedCarStats } from '../math/carPhysics';

interface PerformanceRadarProps {
  stats: ComputedCarStats;
}

export const PerformanceRadar: React.FC<PerformanceRadarProps> = ({ stats }) => {
  // Normalize 5 key vehicle axes to [0.18, 1.0] for crisp radar visualization
  const speedScore = Math.min(1, Math.max(0.18, stats.topSpeedKmh / 380));
  const accelScore = Math.min(1, Math.max(0.18, (5.5 - stats.zeroTo100s) / 3.8));
  const handlingScore = Math.min(1, Math.max(0.18, stats.cornerSpeedR60Kmh / 122));
  const brakingScore = Math.min(1, Math.max(0.18, (58 - stats.braking100To0m) / 34));
  const aeroScore = Math.min(1, Math.max(0.18, stats.ldRatio / 4.2));

  const axes = [
    { label: 'SPD', val: speedScore },
    { label: 'ACC', val: accelScore },
    { label: 'HND', val: handlingScore },
    { label: 'BRK', val: brakingScore },
    { label: 'AERO', val: aeroScore },
  ];

  const cx = 64;
  const cy = 62;
  const maxR = 42;

  const pt = (i: number, radius: number) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
  };

  const ringPoly = (scale: number) =>
    axes.map((_, i) => pt(i, maxR * scale).map((n) => n.toFixed(1)).join(',')).join(' ');

  const dataPoly = axes
    .map((a, i) => pt(i, maxR * a.val).map((n) => n.toFixed(1)).join(','))
    .join(' ');

  return (
    <svg viewBox="0 0 128 124" className="w-[116px] h-[112px] shrink-0" aria-label="Performance prediction radar chart">
      {[0.33, 0.66, 1].map((s) => (
        <polygon
          key={s}
          points={ringPoly(s)}
          fill="none"
          stroke="rgba(56, 189, 248, 0.22)"
          strokeWidth="1"
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = pt(i, maxR);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="rgba(56, 189, 248, 0.2)"
            strokeWidth="1"
          />
        );
      })}
      <polygon
        points={dataPoly}
        fill="rgba(14, 165, 233, 0.30)"
        stroke="#38bdf8"
        strokeWidth="1.8"
      />
      {axes.map((a, i) => {
        const [x, y] = pt(i, maxR * a.val);
        const [lx, ly] = pt(i, maxR + 11);
        return (
          <g key={a.label}>
            <circle cx={x} cy={y} r="2.2" fill="#7dd3fc" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="7.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {a.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
