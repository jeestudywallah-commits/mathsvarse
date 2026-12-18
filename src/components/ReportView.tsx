import React from 'react';
import { ArrowRight, RotateCcw, Trash2, Trophy } from 'lucide-react';
import {
  CarDesign,
  ComputedCarStats,
  generateOptimizationInsights,
  RaceResultSummary,
} from '../math/carPhysics';

interface ReportViewProps {
  latestResult: RaceResultSummary | null;
  history: RaceResultSummary[];
  playerDesign: CarDesign;
  playerStats: ComputedCarStats;
  rivalDesign: CarDesign;
  rivalStats: ComputedCarStats;
  onStartRace: () => void;
  onBackToGarage: () => void;
  onClearHistory: () => void;
}

function MetricCompareRow({
  label,
  formula,
  playerVal,
  rivalVal,
  unit,
  higherIsBetter = true,
}: {
  label: string;
  formula: string;
  playerVal: number;
  rivalVal: number;
  unit: string;
  higherIsBetter?: boolean;
}) {
  const playerBetter = higherIsBetter ? playerVal >= rivalVal : playerVal <= rivalVal;
  const maxRef = Math.max(Math.abs(playerVal), Math.abs(rivalVal), 0.01);
  const pPct = Math.max(8, Math.round((Math.abs(playerVal) / maxRef) * 100));
  const rPct = Math.max(8, Math.round((Math.abs(rivalVal) / maxRef) * 100));

  return (
    <div className="py-3.5 border-b border-slate-800/90 last:border-b-0">
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <div className="min-w-0">
          <span className="text-sm font-medium text-slate-100">{label}</span>
          <span className="text-xs font-mono-num text-slate-500 ml-2">{formula}</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-num shrink-0">
          <span className={playerBetter ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
            You: {playerVal} {unit}
          </span>
          <span className="text-slate-500">·</span>
          <span className={!playerBetter ? 'text-amber-400 font-semibold' : 'text-slate-400'}>
            Rival: {rivalVal} {unit}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${playerBetter ? 'bg-emerald-500' : 'bg-amber-500'}`}
            style={{ width: `${pPct}%` }}
          />
        </div>
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full rounded-full bg-slate-500" style={{ width: `${rPct}%` }} />
        </div>
      </div>
    </div>
  );
}

export const ReportView: React.FC<ReportViewProps> = ({
  latestResult,
  history,
  playerDesign,
  playerStats,
  rivalDesign,
  rivalStats,
  onStartRace,
  onBackToGarage,
  onClearHistory,
}) => {
  const insights = latestResult?.insights ?? generateOptimizationInsights(playerDesign, playerStats);
  const pStats = latestResult?.playerStats ?? playerStats;
  const rStats = latestResult?.rivalStats ?? rivalStats;

  return (
    <div className="h-full overflow-y-auto mv-scroll bg-[#050c1d] pt-20 pb-14 px-6">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Outcome Banner */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-sky-400/20">
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2">
              {latestResult
                ? `${latestResult.trackName} · ${latestResult.playerName} vs ${latestResult.rivalName}`
                : 'Pre-Race Mathematical Comparison'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              {latestResult
                ? latestResult.won
                  ? `Victory by ${latestResult.marginS.toFixed(2)} s`
                  : `Finished +${latestResult.marginS.toFixed(2)} s behind`
                : 'Performance & Physics Analysis'}
            </h1>
            <p className="text-sm text-slate-400 mt-2 max-w-2xl leading-relaxed">
              {latestResult
                ? `Your mathematical setup recorded ${latestResult.playerTimeS.toFixed(2)} s against ${latestResult.rivalTimeS.toFixed(2)} s with ${latestResult.playerFuelLeftPct}% fuel remaining.`
                : `Comparing your current setup (${playerDesign.name}) directly against ${rivalDesign.name} using the exact race physics equations.`}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onBackToGarage}
              className="px-4 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Refine Design
            </button>
            <button
              onClick={onStartRace}
              className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-[0_0_14px_rgba(14,165,233,0.3)] cursor-pointer"
            >
              Race Again
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-[#08152e]/95 border border-sky-400/25 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-white mb-4">
              Head-to-Head Physics Comparison
            </h2>
            <div>
              <MetricCompareRow
                label="Predicted Lap Time"
                formula="∫ ds / v(s)"
                playerVal={pStats.estimatedLapTimeS}
                rivalVal={rStats.estimatedLapTimeS}
                unit="s"
                higherIsBetter={false}
              />
              <MetricCompareRow
                label="0–100 km/h Sprint"
                formula="a = F_net / m"
                playerVal={latestResult?.playerZeroTo100S ?? pStats.zeroTo100s}
                rivalVal={latestResult?.rivalZeroTo100S ?? rStats.zeroTo100s}
                unit="s"
                higherIsBetter={false}
              />
              <MetricCompareRow
                label="Top Speed"
                formula="P = ½ρCdAv³"
                playerVal={latestResult?.playerTopSpeedKmh ?? pStats.topSpeedKmh}
                rivalVal={latestResult?.rivalTopSpeedKmh ?? rStats.topSpeedKmh}
                unit="km/h"
              />
              <MetricCompareRow
                label="R60 Corner Limit"
                formula="√(μNR/m)"
                playerVal={pStats.cornerSpeedR60Kmh}
                rivalVal={rStats.cornerSpeedR60Kmh}
                unit="km/h"
              />
              <MetricCompareRow
                label="Power-to-Weight"
                formula="P / m"
                playerVal={pStats.powerToWeight}
                rivalVal={rStats.powerToWeight}
                unit="W/kg"
              />
              <MetricCompareRow
                label="100–0 Braking Distance"
                formula="v² / 2a_brake"
                playerVal={pStats.braking100To0m}
                rivalVal={rStats.braking100To0m}
                unit="m"
                higherIsBetter={false}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Mathematical Optimization Findings
            </h2>
            <div className="space-y-3">
              {insights.map((ins) => (
                <div
                  key={ins.id}
                  className="bg-[#08152e]/95 border border-sky-400/20 rounded-xl p-4"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-white">{ins.parameter}</span>
                    <span
                      className={`text-xs font-medium ${
                        ins.status === 'optimal'
                          ? 'text-emerald-400'
                          : ins.status === 'good'
                          ? 'text-sky-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {ins.status === 'optimal'
                        ? 'Optimal'
                        : ins.status === 'good'
                        ? 'Balanced'
                        : 'Needs tuning'}
                    </span>
                  </div>
                  <div className="text-xs font-mono-num text-slate-400 mb-1.5">
                    {ins.metric} · {ins.formula}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{ins.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Local Race History Table */}
        <div className="bg-[#08152e]/95 border border-sky-400/25 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-sky-400/20">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-sky-400" />
              <h2 className="font-display text-base font-semibold text-white">Local Race History</h2>
            </div>
            {history.length > 0 && (
              <button
                onClick={onClearHistory}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-400">
              Complete a race in the Race Arena to record your engineering telemetry and lap times.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800/80">
                  <tr>
                    <th className="px-6 py-3 font-medium">Matchup</th>
                    <th className="px-4 py-3 font-medium">Result</th>
                    <th className="px-4 py-3 font-medium text-right">Time</th>
                    <th className="px-4 py-3 font-medium text-right">Top Speed</th>
                    <th className="px-4 py-3 font-medium text-right">0–100</th>
                    <th className="px-6 py-3 font-medium text-right">Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-num">
                  {history.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-800/35">
                      <td className="px-6 py-3 font-sans text-slate-200">
                        {h.playerName} <span className="text-slate-500">vs</span> {h.rivalName}
                      </td>
                      <td className="px-4 py-3 font-sans">
                        <span className={h.won ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
                          {h.won ? 'Won' : 'Lost'} ({h.won ? '−' : '+'}
                          {h.marginS.toFixed(2)}s)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-200">{h.playerTimeS.toFixed(2)} s</td>
                      <td className="px-4 py-3 text-right text-slate-300">{h.playerTopSpeedKmh} km/h</td>
                      <td className="px-4 py-3 text-right text-slate-300">{h.playerZeroTo100S.toFixed(2)} s</td>
                      <td className="px-6 py-3 text-right text-slate-400">
                        ${(h.playerStats.budgetUsed / 1000).toFixed(1)}k
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
