import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CBSE_CHAPTERS,
  CBSE_CLASSES,
  CbseChapterSpec,
  CbseClassId,
  DifficultyLevel,
  GAME_WORLDS,
  getChaptersByClass,
  gradeChapterMission,
  WorldId,
} from '../math/cbseCurriculum';
import {
  evaluateMissionAssessment,
  MissionAssessmentResult,
  sampleFunctionSeries,
} from '../math/mathEngine';
import { CbseWorldViewport } from './CbseWorldViewport';

interface CbseWorldsViewProps {
  completedChapterIds: string[];
  onCompleteChapter: (chapter: CbseChapterSpec, difficulty: DifficultyLevel, assessment: MissionAssessmentResult) => void;
  initialClassId?: CbseClassId;
}

export const CbseWorldsView: React.FC<CbseWorldsViewProps> = ({
  completedChapterIds,
  onCompleteChapter,
  initialClassId = 'class10',
}) => {
  const [selectedClass, setSelectedClass] = useState<CbseClassId>(initialClassId);
  const [selectedWorld, setSelectedWorld] = useState<WorldId | 'all'>('all');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  const [paramA, setParamA] = useState(4);
  const [paramB, setParamB] = useState(4);
  const [answerInput, setAnswerInput] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [missionStartMs, setMissionStartMs] = useState(Date.now());
  const [assessment, setAssessment] = useState<{
    correct: boolean;
    result: MissionAssessmentResult;
  } | null>(null);

  const classMeta = CBSE_CLASSES.find((c) => c.id === selectedClass) ?? CBSE_CLASSES[0];
  const classChapters = useMemo(() => getChaptersByClass(selectedClass), [selectedClass]);
  const visibleChapters = useMemo(
    () =>
      selectedWorld === 'all'
        ? classChapters
        : classChapters.filter((c) => c.world === selectedWorld),
    [classChapters, selectedWorld]
  );

  const activeChapter = useMemo(
    () => CBSE_CHAPTERS.find((c) => c.id === activeChapterId) ?? null,
    [activeChapterId]
  );

  const openChapter = (ch: CbseChapterSpec) => {
    setActiveChapterId(ch.id);
    setParamA(ch.sliderA.defaultValue);
    setParamB(ch.sliderB.defaultValue);
    setAnswerInput('');
    setAttempts(0);
    setMissionStartMs(Date.now());
    setAssessment(null);
  };

  useEffect(() => {
    if (!activeChapter) return;
    setAnswerInput('');
    setAttempts(0);
    setMissionStartMs(Date.now());
    setAssessment(null);
  }, [difficulty, activeChapter?.id]);

  // Live 2D plot points
  const plotSvgPath = useMemo(() => {
    if (!activeChapter) return '';
    const [xMin, xMax] = activeChapter.plotXRange;
    const pts = sampleFunctionSeries(activeChapter.plotExpr, xMin, xMax, 42, {
      a: paramA,
      b: paramB,
    });
    if (pts.length < 2) return '';
    let minY = Math.min(...pts.map((p) => p.y));
    let maxY = Math.max(...pts.map((p) => p.y));
    if (Math.abs(maxY - minY) < 0.5) {
      minY -= 2;
      maxY += 2;
    }
    return pts
      .map((p) => {
        const sx = 18 + ((p.x - xMin) / Math.max(0.01, xMax - xMin)) * 284;
        const sy = 94 - ((p.y - minY) / Math.max(0.01, maxY - minY)) * 78;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [activeChapter, paramA, paramB]);

  const handleSolve = (raw: string | number) => {
    if (!activeChapter) return;
    const mission = activeChapter.missions[difficulty];
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const ok = gradeChapterMission(mission, raw);
    const elapsedSec = Math.max(2, Math.round((Date.now() - missionStartMs) / 1000));
    const res = evaluateMissionAssessment({
      correct: ok,
      attempts: nextAttempts,
      elapsedSec,
      difficulty,
    });
    setAssessment({ correct: ok, result: res });
    if (ok) {
      onCompleteChapter(activeChapter, difficulty, res);
    }
  };

  if (activeChapter) {
    const worldMeta = GAME_WORLDS.find((w) => w.id === activeChapter.world) ?? GAME_WORLDS[0];
    const mission = activeChapter.missions[difficulty];
    const idx = visibleChapters.findIndex((c) => c.id === activeChapter.id);
    const nextChapter = idx >= 0 && idx + 1 < visibleChapters.length ? visibleChapters[idx + 1] : null;
    const isSolved = completedChapterIds.includes(activeChapter.id);

    return (
      <div className="h-full overflow-y-auto mv-scroll bg-[#050c1d] p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-4">
          {/* Simple Chapter Breadcrumb & Difficulty Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveChapterId(null)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#091830] hover:bg-[#112a52] border border-[#1d3f6e] text-xs font-semibold text-sky-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Chapters
              </button>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#38bdf8]">
                  {classMeta.label} · Ch. {activeChapter.chapterNo} · {worldMeta.name}
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                  <span>{activeChapter.title}</span>
                  {isSolved && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-[#08152b] p-1 rounded-xl border border-[#1d3f6e]">
              {(['beginner', 'intermediate', 'advanced'] as DifficultyLevel[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                    difficulty === d
                      ? 'bg-[#38bdf8] text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* 2-Pane Interactive Simulation & Mission Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Interactive 3D World + Live Variables + 2D Function Graph */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative h-[300px] sm:h-[340px] rounded-2xl overflow-hidden border border-[#1d6fa8] bg-[#050d1e] shadow-[0_14px_38px_rgba(2,8,23,0.75)]">
                <CbseWorldViewport
                  world={activeChapter.world}
                  visualKind={activeChapter.visualKind}
                  paramA={paramA}
                  paramB={paramB}
                  accentHex={worldMeta.accentHex}
                />
                <div className="absolute top-3 left-3 mv-hud rounded-xl px-3 py-2 pointer-events-none">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                    {worldMeta.name} 3D Simulation
                  </div>
                  <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                    {activeChapter.formulaLabel}
                  </div>
                </div>
                <div className="absolute bottom-3 right-3 mv-hud rounded-xl px-3 py-1.5 pointer-events-none">
                  <div className="text-[9px] uppercase text-slate-200">{activeChapter.liveMetricLabel}</div>
                  <div className="font-mono-num text-sm font-bold text-emerald-300">
                    {activeChapter.computeLiveMetric(paramA, paramB)}
                  </div>
                </div>
              </div>

              {/* Variable Manipulation + Live Plotter */}
              <div className="mv-glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-7 space-y-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{activeChapter.sliderA.label}</span>
                      <span className="font-mono-num text-[#38bdf8] font-bold">
                        {paramA} {activeChapter.sliderA.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      className="mv-slider"
                      min={activeChapter.sliderA.min}
                      max={activeChapter.sliderA.max}
                      step={activeChapter.sliderA.step}
                      value={paramA}
                      onChange={(e) => setParamA(Number(e.target.value))}
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{activeChapter.sliderB.label}</span>
                      <span className="font-mono-num text-[#c084fc] font-bold">
                        {paramB} {activeChapter.sliderB.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      className="mv-slider"
                      min={activeChapter.sliderB.min}
                      max={activeChapter.sliderB.max}
                      step={activeChapter.sliderB.step}
                      value={paramB}
                      onChange={(e) => setParamB(Number(e.target.value))}
                    />
                  </label>
                </div>

                {/* Inline Live Function Plotter */}
                <div className="sm:col-span-5 rounded-xl bg-[#040b18] border border-[#1d3f6e] p-2">
                  <div className="text-[10px] font-mono-num text-slate-400 truncate px-1">
                    y = {activeChapter.plotExpr}
                  </div>
                  <svg viewBox="0 0 320 110" className="w-full h-24">
                    <line x1="18" y1="55" x2="302" y2="55" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
                    <line x1="160" y1="10" x2="160" y2="100" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
                    {plotSvgPath && (
                      <polyline
                        points={plotSvgPath}
                        fill="none"
                        stroke={worldMeta.accentHex}
                        strokeWidth="2.5"
                      />
                    )}
                  </svg>
                </div>
              </div>
            </div>

            {/* Right: Practical Mission, Solver & Competency Assessment */}
            <div className="lg:col-span-5 mv-glass rounded-2xl p-5 space-y-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#f97316]">
                  Real-World Application
                </div>
                <p className="text-xs text-slate-300 mt-1">{activeChapter.realWorldApp}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061126] border border-[#1d3f6e] space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                  Practical Mission ({difficulty})
                </div>
                <p className="text-sm text-white font-medium leading-relaxed">{mission.prompt}</p>
              </div>

              {/* 4 Choices */}
              <div className="grid grid-cols-2 gap-2">
                {mission.choices.map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => handleSolve(opt.value)}
                    className="px-3 py-2.5 rounded-xl bg-[#081733] hover:bg-[#112c5e] border border-[#24497a] hover:border-[#38bdf8] font-mono-num text-xs font-bold text-white cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Exact Numeric Submit */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSolve(answerInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder={`Or enter answer ${mission.unit ? `(${mission.unit})` : ''}`}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#050d1f] border border-[#1d3f6e] text-xs font-mono-num text-white focus:outline-none focus:border-[#38bdf8]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#a855f7] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Check
                </button>
              </form>

              {/* Competency Assessment & Step-by-Step Explanation */}
              {assessment && (
                <div
                  className={`p-3.5 rounded-xl border space-y-2.5 ${
                    assessment.correct
                      ? 'bg-emerald-950/60 border-emerald-400/50'
                      : 'bg-rose-950/60 border-rose-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      {assessment.correct ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400" />
                      )}
                      <span>
                        {assessment.correct ? 'Mission Complete!' : 'Recheck & Retry'}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#050c1d] text-xs font-mono-num font-bold text-[#38bdf8]">
                      Grade {assessment.result.overallGrade}
                    </span>
                  </div>

                  <p className="text-xs text-slate-200">{assessment.result.feedbackSummary}</p>

                  {assessment.correct && (
                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono-num pt-1">
                      <div className="p-1.5 rounded bg-[#050e20]/80">
                        <div className="text-[9px] text-slate-400">Accuracy</div>
                        <div className="text-emerald-300 font-bold">{assessment.result.accuracyPct}%</div>
                      </div>
                      <div className="p-1.5 rounded bg-[#050e20]/80">
                        <div className="text-[9px] text-slate-400">Formula</div>
                        <div className="text-[#38bdf8] font-bold">{assessment.result.formulaScore}%</div>
                      </div>
                      <div className="p-1.5 rounded bg-[#050e20]/80">
                        <div className="text-[9px] text-slate-400">Execution</div>
                        <div className="text-[#c084fc] font-bold">{assessment.result.executionScore}%</div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/10 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                      Step-by-Step Solution
                    </div>
                    {mission.stepByStep.map((step, i) => (
                      <div key={i} className="text-xs text-slate-200">
                        {i + 1}. {step}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => openChapter(activeChapter)}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Mission
                </button>
                {nextChapter && (
                  <button
                    onClick={() => openChapter(nextChapter)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0d2240] hover:bg-[#163666] border border-[#38bdf8]/40 text-xs font-semibold text-[#7dd3fc] flex items-center gap-1 cursor-pointer"
                  >
                    Next: Ch. {nextChapter.chapterNo} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const solvedInClass = classChapters.filter((c) => completedChapterIds.includes(c.id)).length;

  return (
    <div className="h-full overflow-y-auto mv-scroll bg-[#050c1d] py-5 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Clean Class Selection Bar (9, 10, 11, 12) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {CBSE_CLASSES.map((cls) => {
              const active = cls.id === selectedClass;
              return (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClass(cls.id)}
                  className={`px-4 py-2 rounded-xl text-left border transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#38bdf8] text-slate-950 border-[#7dd3fc] shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                      : 'bg-[#08152b] border-[#1d3f6e] text-slate-200 hover:border-[#38bdf8]'
                  }`}
                >
                  <div className="text-xs font-extrabold">{cls.label}</div>
                  <div className={`text-[10px] ${active ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                    {cls.tagline} ({cls.expectedChapters} Ch.)
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono-num">
            <Award className="w-4 h-4 text-[#f97316]" />
            <span className="text-white font-bold">
              {solvedInClass} / {classChapters.length} Completed
            </span>
          </div>
        </div>

        {/* Simple 5-World Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedWorld('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 flex items-center gap-1.5 ${
              selectedWorld === 'all'
                ? 'bg-[#103456] border-[#38bdf8] text-white'
                : 'bg-[#08152b] border-[#1d3f6e] text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" /> All 5 Worlds
          </button>
          {GAME_WORLDS.map((w) => {
            const active = selectedWorld === w.id;
            return (
              <button
                key={w.id}
                onClick={() => setSelectedWorld(w.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#103456] text-white border-[#38bdf8]'
                    : 'bg-[#08152b] border-[#1d3f6e] text-slate-300 hover:text-white'
                }`}
              >
                {w.name}
              </button>
            );
          })}
        </div>

        {/* Clean Chapter Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleChapters.map((ch) => {
            const worldMeta = GAME_WORLDS.find((w) => w.id === ch.world) ?? GAME_WORLDS[0];
            const done = completedChapterIds.includes(ch.id);
            return (
              <button
                key={ch.id}
                onClick={() => openChapter(ch)}
                className={`p-4 rounded-xl bg-[#08152b] hover:bg-[#0d2142] border text-left space-y-2 transition-all cursor-pointer ${
                  done ? 'border-emerald-500/45' : 'border-[#1d3f6e] hover:border-[#38bdf8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#38bdf8]">
                    Ch. {ch.chapterNo} · {worldMeta.name}
                  </span>
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </div>
                <div className="font-display text-base font-bold text-white">{ch.title}</div>
                <p className="text-xs text-slate-400 line-clamp-2">{ch.realWorldApp}</p>
                <div className="text-[11px] font-mono-num text-[#c084fc] pt-1">{ch.formulaLabel}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
