import React from 'react';
import { MinimapData } from '../three/trackBuilder';

interface TrackMinimapProps {
  minimap: MinimapData;
  playerXY: [number, number];
  rivalXY: [number, number];
  rivalsXY?: { xy: [number, number]; color: string }[];
  showRival: boolean;
  cornerRadius: number | null;
  playerColor: string;
  rivalColor: string;
  variant?: 'card' | 'gt';
}

export const TrackMinimap: React.FC<TrackMinimapProps> = ({
  minimap,
  playerXY,
  rivalXY,
  rivalsXY,
  showRival,
  cornerRadius,
  playerColor,
  rivalColor,
  variant = 'gt',
}) => {
  const poly = minimap.pathPoints.map(([x, y]) => `${x},${y}`).join(' ');
  const dots =
    rivalsXY && rivalsXY.length > 0
      ? rivalsXY
      : showRival
      ? [{ xy: rivalXY, color: rivalColor }]
      : [];

  return (
    <div
      className={
        variant === 'gt'
          ? 'w-40 sm:w-44 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]'
          : 'bg-[#0e131d]/92 border border-slate-700/80 rounded-xl p-3 w-44'
      }
    >
      <div className="flex items-center justify-between gap-2 mb-0.5 px-1">
        <span className="text-[11px] font-semibold text-white truncate drop-shadow">
          {minimap.name}
        </span>
        <span className="text-[10px] font-mono-num text-amber-300 shrink-0 drop-shadow">
          {cornerRadius && Number.isFinite(cornerRadius) ? `R${Math.round(cornerRadius)}m` : 'STR'}
        </span>
      </div>
      <svg viewBox="0 0 100 100" className="w-full h-32 block">
        <polygon
          points={poly}
          fill="none"
          stroke="rgba(15,23,42,0.78)"
          strokeWidth="9.5"
          strokeLinejoin="round"
        />
        <polygon
          points={poly}
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        {/* Start / Finish marker */}
        <circle
          cx={minimap.startPoint[0]}
          cy={minimap.startPoint[1]}
          r="3.2"
          fill="#f59e0b"
          stroke="#0f172a"
          strokeWidth="1"
        />
        {/* Rival pack markers */}
        {showRival &&
          dots.map((d, idx) => (
            <circle
              key={idx}
              cx={d.xy[0]}
              cy={d.xy[1]}
              r="3.8"
              fill={d.color}
              stroke="#0b0e14"
              strokeWidth="1.2"
            />
          ))}
        {/* Player marker */}
        <circle
          cx={playerXY[0]}
          cy={playerXY[1]}
          r="5.2"
          fill="#ef4444"
          stroke="#ffffff"
          strokeWidth="1.8"
        />
        <circle cx={playerXY[0]} cy={playerXY[1]} r="1.8" fill={playerColor} />
      </svg>
    </div>
  );
};
