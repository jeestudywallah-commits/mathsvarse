import React from 'react';
import { Award, CheckCircle2, ChevronRight, Compass, Medal, Sparkles, Target, Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  CAREER_MISSIONS,
  computeLevelFromXp,
  ProgressionSnapshot,
} from '../math/progression';
import { ShellScreenId } from './ModuleViews';

interface MissionDashboardViewProps {
  snapshot: ProgressionSnapshot;
  onNavigate: (screen: ShellScreenId) => void;
}

export const MissionDashboardView: React.FC<MissionDashboardViewProps> = ({
  snapshot,
  onNavigate,
}) => {
  const { progress } = snapshot;
  const lvl = computeLevelFromXp(progress.xp);

  return (
    <div className="space-y-6">
      {/* Progress & Rewards Banner */}
      <section className="mv-glass rounded-2xl p-6 border border-[#38bdf8]/35 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-7 space-y-2">
          <div className="text-[10px] font-extrabold tracking-[1.6px] uppercase text-[#38bdf8]">
            Career Progression & Rewards Dashboard
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Level {lvl.level} · {progress.driverName}
          </h2>
          <p className="text-xs text-slate-300">
            Complete Career Missions, explore Open-World biomes, and solve Mathematics Challenges to unlock parts, credits, and achievements.
          </p>
          <div className="pt-2 space-y-1.5 max-w-md">
            <div className="flex justify-between text-xs font-mono-num">
              <span className="text-slate-300">Level Progress</span>
              <span className="text-[#38bdf8] font-bold">{lvl.intoLevel} / {lvl.nextLevelReq} XP</span>
            </div>
            <div className="h-2.5 bg-[#050d1f] rounded-full overflow-hidden border border-[#1d3b66]">
              <div
                className="h-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#f97316]"
                style={{ width: `${lvl.pct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-5 grid grid-cols-2 gap-3 text-xs">
          <div className="bg-[#061227] border border-[#38bdf8]/30 rounded-xl p-3.5">
            <div className="text-slate-400">Credits Balance</div>
            <div className="font-display text-xl font-bold text-emerald-300 font-mono-num mt-0.5">
              ${progress.credits.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#061227] border border-[#a855f7]/30 rounded-xl p-3.5">
            <div className="text-slate-400">Total XP</div>
            <div className="font-display text-xl font-bold text-[#c084fc] font-mono-num mt-0.5">
              {progress.xp.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#061227] border border-[#f97316]/30 rounded-xl p-3.5">
            <div className="text-slate-400">Missions Done</div>
            <div className="font-display text-xl font-bold text-[#fb923c] font-mono-num mt-0.5">
              {progress.completedMissionIds.length} / {CAREER_MISSIONS.length}
            </div>
          </div>
          <div className="bg-[#061227] border border-[#38bdf8]/30 rounded-xl p-3.5">
            <div className="text-slate-400">Achievements</div>
            <div className="font-display text-xl font-bold text-[#38bdf8] font-mono-num mt-0.5">
              {progress.unlockedAchievementIds.length} / {ACHIEVEMENTS.length}
            </div>
          </div>
        </div>
      </section>

      {/* Career Missions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-[#f97316]" />
            Career Mode Missions
          </h3>
          <span className="text-xs text-slate-400">Auto-rewards claimed on completion</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CAREER_MISSIONS.map((m) => {
            const status = m.check(snapshot);
            const pct = Math.min(100, Math.round((status.current / Math.max(1, status.target)) * 100));
            return (
              <div
                key={m.id}
                className={`mv-glass rounded-xl p-4 flex flex-col justify-between gap-3 border ${
                  status.completed ? 'border-emerald-400/50' : 'border-[#1d3f6e]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-[#38bdf8]">{m.category}</span>
                    {status.completed ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    ) : (
                      <span className="text-[#f97316] font-mono-num">
                        +${m.rewardCredits.toLocaleString()} · +{m.rewardXp} XP
                      </span>
                    )}
                  </div>
                  <div className="font-display text-base font-bold text-white">{m.title}</div>
                  <p className="text-xs text-slate-300">{m.description}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-mono-num text-slate-300">
                    <span>Progress</span>
                    <span>
                      {status.current} / {status.target}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#050d1f] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${status.completed ? 'bg-emerald-400' : 'bg-[#38bdf8]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {!status.completed && (
                    <button
                      onClick={() => onNavigate(m.targetScreen)}
                      className="w-full mt-1 py-1.5 rounded-lg bg-[#0d2444] hover:bg-[#143766] border border-[#38bdf8]/35 text-xs font-semibold text-[#7dd3fc] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      Launch Objective <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievement Centre */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Medal className="w-5 h-5 text-[#a855f7]" />
            Achievement Centre
          </h3>
          <span className="text-xs text-slate-400">
            {progress.unlockedAchievementIds.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievementIds.includes(ach.id);
            const ringColor =
              ach.badgeColor === 'orange'
                ? 'text-[#f97316]'
                : ach.badgeColor === 'purple'
                ? 'text-[#a855f7]'
                : 'text-[#38bdf8]';
            return (
              <div
                key={ach.id}
                className={`rounded-xl p-4 border space-y-2 ${
                  unlocked
                    ? 'bg-[#0c1f3d] border-[#a855f7]/60'
                    : 'bg-[#071225]/80 border-[#172e52] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between">
                  {unlocked ? (
                    <Trophy className={`w-5 h-5 ${ringColor}`} />
                  ) : (
                    <Award className="w-5 h-5 text-slate-500" />
                  )}
                  <span className="font-mono-num text-[11px] font-semibold text-[#38bdf8]">
                    +{ach.rewardXp} XP
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-white">{ach.title}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Unlocked Parts & Biomes Summary */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="mv-glass rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="w-4 h-4 text-[#a855f7]" />
            Unlocked Engineering Parts ({progress.unlockedPartIds.length})
          </div>
          {progress.unlockedPartIds.length === 0 ? (
            <p className="text-xs text-slate-400">
              Solve Math Challenges to unlock Quad Exhausts, Laser Headlights, Carbon-Ceramic Brakes & more.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {progress.unlockedPartIds.map((p) => (
                <span
                  key={p}
                  className="px-2.5 py-1 rounded-md bg-[#122647] border border-[#a855f7]/50 text-xs font-mono-num text-[#e9d5ff]"
                >
                  {p}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mv-glass rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Compass className="w-4 h-4 text-[#38bdf8]" />
            Explored World Biomes ({progress.visitedBiomes.length} / 8)
          </div>
          <div className="flex flex-wrap gap-2">
            {progress.visitedBiomes.map((b) => (
              <span
                key={b}
                className="px-2.5 py-1 rounded-md bg-[#0d2240] border border-[#38bdf8]/40 text-xs capitalize text-[#bae6fd]"
              >
                {b}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
