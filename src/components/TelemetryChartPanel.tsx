import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { computeTelemetryPeaks, TelemetryPoint } from '../math/telemetry';

export type TelemetrySeriesFilter = 'all' | 'power' | 'gforce';

interface TelemetryChartPanelProps {
  points: TelemetryPoint[];
  title?: string;
  subtitle?: string;
  compact?: boolean;
  isLive?: boolean;
  onToggleLive?: () => void;
  onReset?: () => void;
  emptyHint?: string;
  className?: string;
}

export const TelemetryChartPanel: React.FC<TelemetryChartPanelProps> = ({
  points,
  title = 'Live Telemetry Trace',
  subtitle = 'Speed · RPM · G-Forces',
  compact = false,
  isLive,
  onToggleLive,
  onReset,
  emptyHint,
  className = '',
}) => {
  const [filter, setFilter] = useState<TelemetrySeriesFilter>('all');

  const latest = points[points.length - 1] ?? {
    timeS: 0,
    tLabel: '0.0s',
    speedKmh: 0,
    rpmK: 1.8,
    rpm: 1800,
    lateralG: 0,
    longitudinalG: 0,
    totalG: 0,
    gear: 1,
  };

  const peaks = useMemo(() => computeTelemetryPeaks(points), [points]);

  const showSpeed = filter === 'all' || filter === 'power';
  const showRpm = filter === 'all' || filter === 'power';
  const showG = filter === 'all' || filter === 'gforce';

  return (
    <section
      data-testid="telemetry-chart-panel"
      className={`bg-[#071326]/92 backdrop-blur-md border border-sky-400/25 rounded-2xl ${
        compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-4'
      } ${className}`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className={`font-display font-bold text-white leading-tight ${compact ? 'text-xs' : 'text-base'}`}>
            {title}
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            role="group"
            aria-label="Telemetry series filter"
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0b1b36] border border-sky-400/20"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'power', label: 'Speed & RPM' },
                { id: 'gforce', label: 'G-Forces' },
              ] as { id: TelemetrySeriesFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === opt.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {onToggleLive && (
            <button
              type="button"
              onClick={onToggleLive}
              aria-label={isLive ? 'Pause live telemetry' : 'Resume live telemetry'}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                isLive
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-[#0b1b36] border-sky-400/25 text-slate-200 hover:text-white'
              }`}
            >
              {isLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {isLive ? 'Live' : 'Paused'}
            </button>
          )}

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset telemetry trace"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b1b36] hover:bg-[#11264a] border border-sky-400/20 text-[10px] font-semibold text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Live Numeric Readout Strip (clean hairline grid, tabular-nums) */}
      <div className="grid grid-cols-4 gap-2 pt-2 pb-2 border-y border-sky-400/15 text-xs">
        <div>
          <div className="text-[10px] text-slate-400">Speed</div>
          <div className="font-mono-num tabular-nums font-bold text-sky-300 text-sm">
            {latest.speedKmh} <span className="text-[10px] font-normal text-slate-400">km/h</span>
          </div>
          {!compact && (
            <div className="text-[10px] font-mono-num tabular-nums text-slate-400">
              Peak {peaks.peakSpeedKmh}
            </div>
          )}
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Engine · G{latest.gear}</div>
          <div className="font-mono-num tabular-nums font-bold text-amber-300 text-sm">
            {latest.rpm.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">rpm</span>
          </div>
          {!compact && (
            <div className="text-[10px] font-mono-num tabular-nums text-slate-400">
              Peak {peaks.peakRpm.toLocaleString()}
            </div>
          )}
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Lateral G</div>
          <div className="font-mono-num tabular-nums font-bold text-emerald-300 text-sm">
            {latest.lateralG.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">G</span>
          </div>
          {!compact && (
            <div className="text-[10px] font-mono-num tabular-nums text-slate-400">
              Max {peaks.peakLatG.toFixed(2)} G
            </div>
          )}
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Long. G</div>
          <div className="font-mono-num tabular-nums font-bold text-pink-300 text-sm">
            {latest.longitudinalG >= 0 ? '+' : ''}
            {latest.longitudinalG.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">G</span>
          </div>
          {!compact && (
            <div className="text-[10px] font-mono-num tabular-nums text-slate-400">
              Peak {peaks.peakTotalG.toFixed(2)} G
            </div>
          )}
        </div>
      </div>

      {/* Empty Hint when stationary */}
      {points.length <= 1 && emptyHint && (
        <div className="text-[11px] text-sky-200/80">{emptyHint}</div>
      )}

      {/* Recharts Live Multi-Axis Graph */}
      <div className="w-full" style={{ height: compact ? 156 : 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.14)" strokeDasharray="3 3" />
            <XAxis
              dataKey="tLabel"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              stroke="rgba(148, 163, 184, 0.25)"
              minTickGap={22}
            />
            {showSpeed && (
              <YAxis
                yAxisId="speed"
                domain={[0, (dataMax: number) => Math.max(120, Math.ceil(dataMax / 40) * 40)]}
                tick={{ fill: '#38bdf8', fontSize: 10 }}
                stroke="rgba(56, 189, 248, 0.35)"
                width={42}
              />
            )}
            {(showRpm || showG) && (
              <YAxis
                yAxisId="scaled"
                orientation="right"
                domain={filter === 'gforce' ? [-2, 2.5] : filter === 'power' ? [0, 9] : [-2, 9]}
                tick={{ fill: '#cbd5e1', fontSize: 10 }}
                stroke="rgba(203, 213, 225, 0.28)"
                width={34}
              />
            )}
            <Tooltip
              contentStyle={{
                backgroundColor: '#07132b',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                borderRadius: '10px',
                fontSize: '11px',
                color: '#eaf4ff',
              }}
              labelStyle={{ color: '#93c5fd', fontWeight: 600, marginBottom: 4 }}
              formatter={(value, name) => {
                const num = Number(value ?? 0);
                if (name === 'Speed') return [`${num} km/h`, 'Speed'];
                if (name === 'RPM (×1k)') return [`${Math.round(num * 1000).toLocaleString()} rpm`, 'RPM'];
                return [`${num.toFixed(2)} G`, String(name)];
              }}
            />
            {showG && (
              <ReferenceLine
                yAxisId="scaled"
                y={0}
                stroke="rgba(148, 163, 184, 0.28)"
                strokeDasharray="2 2"
              />
            )}
            {showSpeed && (
              <Line
                yAxisId="speed"
                type="monotone"
                dataKey="speedKmh"
                name="Speed"
                stroke="#38bdf8"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
            )}
            {showRpm && (
              <Line
                yAxisId="scaled"
                type="monotone"
                dataKey="rpmK"
                name="RPM (×1k)"
                stroke="#f59e0b"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
            )}
            {showG && (
              <Line
                yAxisId="scaled"
                type="monotone"
                dataKey="lateralG"
                name="Lateral G"
                stroke="#34d399"
                strokeWidth={1.9}
                dot={false}
                isAnimationActive={false}
              />
            )}
            {showG && (
              <Line
                yAxisId="scaled"
                type="monotone"
                dataKey="longitudinalG"
                name="Longitudinal G"
                stroke="#f472b6"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Compact Legend Footer */}
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
        {showSpeed && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-sky-400 inline-block" />
            Speed (km/h)
          </span>
        )}
        {showRpm && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-400 inline-block" />
            RPM (×1,000)
          </span>
        )}
        {showG && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
              Lateral G
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-pink-400 inline-block" />
              Longitudinal G
            </span>
          </>
        )}
      </div>
    </section>
  );
};
