import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Filter,
  MapPin,
  Sparkles,
  Target,
  X,
  XCircle,
} from 'lucide-react';
import { CBSE_CLASSES, CbseClassId, getChaptersByClass } from '../math/cbseCurriculum';
import {
  CITY_DISCOVERY_MISSIONS,
  CITY_MATH_LANDMARKS,
  CityMathLandmark,
  computeLandmarkSimulation,
  filterLandmarksByCbse,
  gradeLandmarkChallenge,
} from '../math/cityDiscovery';

interface LandmarkMathPanelProps {
  landmark: CityMathLandmark;
  isSolved: boolean;
  onClose: () => void;
  onSolveChallenge: (lm: CityMathLandmark) => void;
  onDriveHere: (lm: CityMathLandmark) => void;
}

export const LandmarkMathPanel: React.FC<LandmarkMathPanelProps> = ({
  landmark,
  isSolved,
  onClose,
  onSolveChallenge,
  onDriveHere,
}) => {
  const [simA, setSimA] = useState(landmark.simParamADefault);
  const [simB, setSimB] = useState(landmark.simParamBDefault);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);

  useEffect(() => {
    setSimA(landmark.simParamADefault);
    setSimB(landmark.simParamBDefault);
    setFeedback(null);
  }, [landmark.id]);

  const simOut = useMemo(
    () => computeLandmarkSimulation(landmark.simKind, simA, simB),
    [landmark.simKind, simA, simB]
  );

  const handleAnswer = (val: number) => {
    const ok = gradeLandmarkChallenge(landmark, val);
    if (ok) {
      onSolveChallenge(landmark);
      setFeedback({
        correct: true,
        message: isSolved
          ? `Correct! Badge "${landmark.badgeName}" already earned.`
          : `Great job! +${landmark.rewardXp} XP & Badge "${landmark.badgeName}" unlocked!`,
      });
    } else {
      setFeedback({
        correct: false,
        message: 'Not quite. Check the formula box above and try again.',
      });
    }
  };

  return (
    <aside
      aria-label="Landmark Mathematics Info Panel"
      className="absolute inset-x-2 bottom-2 sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-16 sm:w-[410px] max-h-[72vh] sm:max-h-none z-30 rounded-2xl bg-[#07152c] border border-[#38bdf8]/60 shadow-[0_18px_48px_rgba(2,8,23,0.9)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#0b2144] border-b border-[#1f487a] flex items-start justify-between gap-2 shrink-0">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#7dd3fc]">
            <span>{landmark.category}</span>
            <span>·</span>
            <span className="font-mono-num text-[#fde047]">
              ({landmark.x}, {landmark.z})
            </span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-white leading-tight mt-0.5">
            {landmark.name}
          </h3>
        </div>
        <button
          onClick={onClose}
          aria-label="Close math info panel"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#102c58] hover:bg-[#19407d] text-slate-100 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto mv-scroll p-4 space-y-4 text-xs">
        {/* Dimensions & CBSE Chapters */}
        <div className="p-3 rounded-xl bg-[#0b1f3e] border border-[#244e82] space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc]">
            Real 3D Model Size & Shapes
          </div>
          <p className="text-slate-100 font-medium">{landmark.dimensionSummary}</p>
          <div className="flex flex-wrap gap-1.5">
            {landmark.geometryShapes.map((shape) => (
              <span
                key={shape}
                className="px-2 py-0.5 rounded-md bg-[#123160] border border-[#38bdf8]/40 text-[11px] font-semibold text-white"
              >
                {shape}
              </span>
            ))}
          </div>
          <div className="pt-1 border-t border-[#1e4370] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#e9d5ff]">
              CBSE Chapters Used Here
            </div>
            <div className="flex flex-wrap gap-1.5">
              {landmark.cbseRefs.map((ref) => (
                <span
                  key={ref.chapterId}
                  className="px-2 py-0.5 rounded-md bg-[#2a174a] border border-[#a855f7]/50 text-[11px] font-semibold text-[#f3e8ff]"
                >
                  {ref.classId.replace('class', 'Class ')} · Ch. {ref.chapterNo}: {ref.chapterTitle}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Simple Concept + Formula */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-[#fb923c] uppercase tracking-wider">
            {landmark.conceptTitle}
          </div>
          <p className="text-slate-100 leading-relaxed">{landmark.simpleSummary}</p>
          <div className="p-2.5 rounded-xl bg-[#050e20] border border-[#38bdf8]/45 font-mono-num text-[#7dd3fc] font-bold">
            {landmark.formulaExpression}
          </div>
        </div>

        {/* Interactive Live Math Simulator */}
        <div className="p-3.5 rounded-xl bg-[#091c3a] border border-[#38bdf8]/50 space-y-3">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Interactive Math Tester
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-lg bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] text-slate-300">{simOut.primaryLabel}</div>
              <div className="font-mono-num text-base font-bold text-[#38bdf8]">{simOut.primaryValue}</div>
            </div>
            <div className="p-2 rounded-lg bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] text-slate-300">{simOut.secondaryLabel}</div>
              <div className="font-mono-num text-sm font-bold text-[#fde047]">{simOut.secondaryValue}</div>
            </div>
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-100 font-medium">{landmark.simParamALabel}</span>
              <span className="font-mono-num font-bold text-[#7dd3fc]">
                {simA} {landmark.simParamAUnit}
              </span>
            </div>
            <input
              type="range"
              className="mv-slider"
              min={landmark.simParamAMin}
              max={landmark.simParamAMax}
              step={landmark.simParamAStep}
              value={simA}
              onChange={(e) => setSimA(Number(e.target.value))}
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-100 font-medium">{landmark.simParamBLabel}</span>
              <span className="font-mono-num font-bold text-[#e9d5ff]">
                {simB} {landmark.simParamBUnit}
              </span>
            </div>
            <input
              type="range"
              className="mv-slider"
              min={landmark.simParamBMin}
              max={landmark.simParamBMax}
              step={landmark.simParamBStep}
              value={simB}
              onChange={(e) => setSimB(Number(e.target.value))}
            />
          </label>

          <div className="p-2 rounded-lg bg-[#050e20] font-mono-num text-[11px] text-emerald-200 leading-relaxed">
            {simOut.formulaSubstitution}
          </div>
        </div>

        {/* Step-by-Step Example & Real Uses */}
        <div className="grid grid-cols-1 gap-2.5">
          <div className="p-3 rounded-xl bg-[#091a34] border border-[#1d3f6e] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Step-by-Step Example
            </div>
            {landmark.stepByStepExample.map((step, i) => (
              <div key={i} className="text-slate-100">
                {i + 1}. {step}
              </div>
            ))}
          </div>
          <div className="p-3 rounded-xl bg-[#091a34] border border-[#1d3f6e] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#fb923c]">
              Real-World Use
            </div>
            {landmark.practicalUses.map((use, i) => (
              <div key={i} className="text-slate-100">
                • {use}
              </div>
            ))}
          </div>
        </div>

        {/* Quick Challenge for XP & Badge */}
        <div className="p-3.5 rounded-xl bg-[#0c2042] border border-[#a855f7]/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#e9d5ff] flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#fde047]" /> Quick Math Check (+{landmark.rewardXp} XP)
            </span>
            {isSolved && (
              <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Solved
              </span>
            )}
          </div>
          <p className="text-white font-semibold leading-snug">{landmark.challengePrompt}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {landmark.challengeChoices.map((opt) => (
              <button
                key={opt.label}
                onClick={() => handleAnswer(opt.value)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#07152e] hover:bg-[#133568] border border-[#38bdf8]/45 font-mono-num text-xs font-bold text-white cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>
          {feedback && (
            <div
              className={`p-2 rounded-lg border flex items-center gap-1.5 text-xs ${
                feedback.correct
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-100'
                  : 'bg-rose-950/80 border-rose-400 text-rose-100'
              }`}
            >
              {feedback.correct ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer Quick Drive */}
      <div className="px-4 py-2.5 bg-[#0a1d3d] border-t border-[#1f487a] flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={() => onDriveHere(landmark)}
          className="flex-1 min-h-[38px] rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#0284c7] hover:from-[#7dd3fc] hover:to-[#0ea5e9] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5" /> Drive Car Here
        </button>
      </div>
    </aside>
  );
};

interface CityDiscoveryDrawerProps {
  initialTab: 'collection' | 'missions' | 'filter';
  classFilter: CbseClassId | 'all';
  chapterFilter: string | 'all';
  discoveredIds: string[];
  solvedIds: string[];
  onChangeClassFilter: (cls: CbseClassId | 'all') => void;
  onChangeChapterFilter: (chId: string | 'all') => void;
  onInspectLandmark: (lm: CityMathLandmark) => void;
  onDriveToLandmark: (lm: CityMathLandmark) => void;
  onClose: () => void;
}

export const CityDiscoveryDrawer: React.FC<CityDiscoveryDrawerProps> = ({
  initialTab,
  classFilter,
  chapterFilter,
  discoveredIds,
  solvedIds,
  onChangeClassFilter,
  onChangeChapterFilter,
  onInspectLandmark,
  onDriveToLandmark,
  onClose,
}) => {
  const [tab, setTab] = useState<'collection' | 'missions' | 'filter'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const classChapters = useMemo(() => {
    if (classFilter === 'all') return [];
    return getChaptersByClass(classFilter);
  }, [classFilter]);

  const filteredLandmarks = useMemo(
    () => filterLandmarksByCbse(classFilter, chapterFilter),
    [classFilter, chapterFilter]
  );

  return (
    <div className="absolute inset-0 z-30 bg-[#040a18]/90 flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl rounded-2xl bg-[#07142b] border border-[#38bdf8]/55 shadow-[0_24px_60px_rgba(2,8,23,0.92)] flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header + Tabs */}
        <div className="px-4 sm:px-6 py-4 bg-[#0b1f40] border-b border-[#1d4678] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7dd3fc]">
              Drive, Discover & Learn
            </div>
            <h3 className="font-display text-lg sm:text-2xl font-bold text-white">
              City Math Collection & Missions
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'collection', label: `Places (${discoveredIds.length}/${CITY_MATH_LANDMARKS.length})`, icon: BookOpen },
                { id: 'missions', label: '7 Missions', icon: Target },
                { id: 'filter', label: 'Class 9–12 Filter', icon: Filter },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                    active
                      ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                      : 'bg-[#081733] text-slate-100 border-[#244c80] hover:border-[#38bdf8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
            <button
              onClick={onClose}
              aria-label="Close city math menu"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-[#0e264c] text-white hover:bg-[#19407d] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto mv-scroll p-4 sm:p-6 space-y-4">
          {tab === 'filter' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-[#7dd3fc] mb-2">Choose CBSE Class</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      onChangeClassFilter('all');
                      onChangeChapterFilter('all');
                    }}
                    className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      classFilter === 'all'
                        ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                        : 'bg-[#0a1d3d] text-white border-[#244c80]'
                    }`}
                  >
                    All Classes (9–12)
                  </button>
                  {CBSE_CLASSES.map((cls) => (
                    <button
                      key={cls.id}
                      onClick={() => {
                        onChangeClassFilter(cls.id);
                        onChangeChapterFilter('all');
                      }}
                      className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        classFilter === cls.id
                          ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                          : 'bg-[#0a1d3d] text-white border-[#244c80] hover:border-[#38bdf8]'
                      }`}
                    >
                      {cls.label}
                    </button>
                  ))}
                </div>
              </div>

              {classFilter !== 'all' && (
                <div>
                  <label className="block text-xs font-bold text-[#e9d5ff] mb-2">
                    Filter by Chapter
                  </label>
                  <select
                    value={chapterFilter}
                    onChange={(e) => onChangeChapterFilter(e.target.value)}
                    className="w-full sm:max-w-md px-3 py-2.5 rounded-xl bg-[#050e20] border border-[#38bdf8]/50 text-xs font-semibold text-white"
                  >
                    <option value="all">All Chapters in Selected Class</option>
                    {classChapters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        Ch. {ch.chapterNo}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 border-t border-[#1d3f6e]">
                <div className="text-xs text-slate-200 mb-3">
                  Showing <strong className="text-[#38bdf8]">{filteredLandmarks.length}</strong> matching city places:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredLandmarks.map((lm) => {
                    const found = discoveredIds.includes(lm.id);
                    return (
                      <div
                        key={lm.id}
                        className="p-3.5 rounded-xl bg-[#0a1c3a] border border-[#244c80] flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-[#7dd3fc]">{lm.category}</span>
                            {found && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          </div>
                          <div className="font-display text-sm font-bold text-white mt-0.5">{lm.name}</div>
                          <p className="text-xs text-slate-200 mt-1">{lm.conceptTitle}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onInspectLandmark(lm)}
                            className="flex-1 py-1.5 rounded-lg bg-[#113060] hover:bg-[#194588] text-white text-xs font-semibold cursor-pointer"
                          >
                            See Math
                          </button>
                          <button
                            onClick={() => onDriveToLandmark(lm)}
                            className="flex-1 py-1.5 rounded-lg bg-[#f97316] hover:bg-[#fb923c] text-white text-xs font-bold cursor-pointer"
                          >
                            Drive Here
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CITY_DISCOVERY_MISSIONS.map((m) => {
                const count = Math.min(m.targetCount, m.matcher(discoveredIds, solvedIds));
                const complete = count >= m.targetCount;
                const pct = Math.round((count / m.targetCount) * 100);
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      complete
                        ? 'bg-emerald-950/45 border-emerald-400/60'
                        : 'bg-[#0a1c3a] border-[#244c80]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#fde047]">
                          +{m.rewardXp} XP · Badge: {m.badgeName}
                        </div>
                        <div className="font-display text-base font-bold text-white mt-0.5">
                          {m.title}
                        </div>
                      </div>
                      {complete && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-200">{m.simpleGoal}</p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-mono-num">
                        <span className="text-slate-200">Progress</span>
                        <span className="text-[#7dd3fc] font-bold">
                          {count} / {m.targetCount}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#050e20] overflow-hidden border border-[#1d3f6e]">
                        <div
                          className="h-full bg-gradient-to-r from-[#38bdf8] to-emerald-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'collection' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLandmarks.map((lm) => {
                const discovered = discoveredIds.includes(lm.id);
                const solved = solvedIds.includes(lm.id);
                return (
                  <div
                    key={lm.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                      discovered
                        ? 'bg-[#0b2042] border-[#38bdf8]/60'
                        : 'bg-[#08152b] border-[#1d3f6e]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-[#7dd3fc] flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {lm.category}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            solved
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : discovered
                              ? 'bg-[#38bdf8]/20 text-[#bae6fd]'
                              : 'bg-[#10264a] text-slate-300'
                          }`}
                        >
                          {solved ? 'Solved' : discovered ? 'Found' : 'Not Visited'}
                        </span>
                      </div>
                      <div className="font-display text-sm font-bold text-white mt-1">{lm.name}</div>
                      <div className="text-[11px] font-mono-num text-[#e9d5ff] mt-1">{lm.formulaExpression}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onInspectLandmark(lm)}
                        className="flex-1 py-1.5 rounded-lg bg-[#102f5e] hover:bg-[#194588] text-white text-xs font-semibold cursor-pointer"
                      >
                        Open Info
                      </button>
                      <button
                        onClick={() => onDriveToLandmark(lm)}
                        className="flex-1 py-1.5 rounded-lg bg-[#f97316] hover:bg-[#fb923c] text-white text-xs font-bold cursor-pointer"
                      >
                        Drive There
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
