import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calculator, CheckCircle2, Clock, Sparkles, Timer, XCircle, Zap } from 'lucide-react';
import {
  gradeMathAnswer,
  MATH_BRANCHES,
  MATH_CHALLENGES,
  MathBranchId,
  MathChallenge,
} from '../math/mathChallenges';

interface MathChallengeViewProps {
  solvedIds: string[];
  unlockedPartIds: string[];
  timedBestScore: number;
  onSolveChallenge: (challenge: MathChallenge) => void;
  onFinishTimedSprint: (score: number) => void;
  onOpenWorkshop: () => void;
}

export const MathChallengeView: React.FC<MathChallengeViewProps> = ({
  solvedIds,
  unlockedPartIds,
  timedBestScore,
  onSolveChallenge,
  onFinishTimedSprint,
  onOpenWorkshop,
}) => {
  const [branch, setBranch] = useState<MathBranchId | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(MATH_CHALLENGES[0].id);
  const [customInput, setCustomInput] = useState<string>('');
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);

  // Timed Driving Math Sprint State
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintTimeLeft, setSprintTimeLeft] = useState(60);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintIdx, setSprintIdx] = useState(0);

  const visibleChallenges = useMemo(
    () => (branch === 'all' ? MATH_CHALLENGES : MATH_CHALLENGES.filter((c) => c.branch === branch)),
    [branch]
  );

  const activeChallenge = useMemo(
    () => visibleChallenges.find((c) => c.id === selectedId) ?? visibleChallenges[0] ?? MATH_CHALLENGES[0],
    [visibleChallenges, selectedId]
  );

  useEffect(() => {
    if (!sprintActive) return;
    const id = window.setInterval(() => {
      setSprintTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setSprintActive(false);
          onFinishTimedSprint(sprintScore);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprintActive, sprintScore, onFinishTimedSprint]);

  const handleSubmit = (raw: string | number) => {
    const res = gradeMathAnswer(activeChallenge, raw);
    if (res.correct) {
      const alreadySolved = solvedIds.includes(activeChallenge.id);
      setFeedback({
        correct: true,
        text: alreadySolved
          ? `Verified! ${activeChallenge.explanation}`
          : `Correct (+$${activeChallenge.rewardCredits.toLocaleString()} & +${activeChallenge.rewardXp} XP)! ${activeChallenge.explanation}`,
      });
      onSolveChallenge(activeChallenge);
      if (sprintActive) {
        setSprintScore((s) => s + 1);
        const nextIdx = (sprintIdx + 1) % MATH_CHALLENGES.length;
        setSprintIdx(nextIdx);
        setSelectedId(MATH_CHALLENGES[nextIdx].id);
        setCustomInput('');
      }
    } else {
      setFeedback({
        correct: false,
        text:
          res.numericInput === null
            ? 'Enter a valid numeric answer or choose an option below.'
            : `Not quite (${res.numericInput} ${activeChallenge.unit}). Check the formula hint and try again!`,
      });
    }
  };

  const startTimedSprint = () => {
    setBranch('all');
    setSprintScore(0);
    setSprintTimeLeft(60);
    setSprintIdx(0);
    setSelectedId(MATH_CHALLENGES[0].id);
    setFeedback(null);
    setCustomInput('');
    setSprintActive(true);
  };

  return (
    <div className="space-y-5">
      {/* Top Banner + Timed Sprint Trigger */}
      <div className="mv-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#38bdf8]/30">
        <div>
          <div className="text-[10px] font-extrabold tracking-[1.6px] uppercase text-[#a855f7]">
            Applied Engineering Mathematics · 10 Disciplines
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
            Solve Real Automotive Math to Unlock Parts & Credits
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Solved {solvedIds.length}/{MATH_CHALLENGES.length} challenges · Unlocked {unlockedPartIds.length} workshop upgrades · Best Sprint: {timedBestScore} pts
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {sprintActive ? (
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-[#f97316]/20 border border-[#f97316] text-white font-mono-num text-sm font-bold">
              <Timer className="w-4 h-4 text-[#f97316]" />
              <span>{sprintTimeLeft}s</span>
              <span className="text-slate-400">·</span>
              <span className="text-emerald-300">{sprintScore} Solved</span>
              <button
                onClick={() => {
                  setSprintActive(false);
                  onFinishTimedSprint(sprintScore);
                }}
                className="ml-2 px-2 py-0.5 rounded bg-slate-800 text-[11px] font-sans cursor-pointer"
              >
                End
              </button>
            </div>
          ) : (
            <button
              onClick={startTimedSprint}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#f97316] to-[#ea580c] hover:from-[#fb923c] hover:to-[#f97316] text-white text-xs font-bold shadow-[0_0_20px_rgba(249,115,22,0.35)] cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              Start 60s Timed Math Challenge
            </button>
          )}
        </div>
      </div>

      {/* 10 Math Branches Selector Grid */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setBranch('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
            branch === 'all'
              ? 'bg-[#38bdf8] text-slate-950 border-[#7dd3fc]'
              : 'bg-[#08162d] text-slate-300 border-[#1e3a5f] hover:border-[#38bdf8]'
          }`}
        >
          All 10 Branches ({MATH_CHALLENGES.length})
        </button>
        {MATH_BRANCHES.map((b) => {
          const active = branch === b.id;
          const borderAccent =
            b.accent === 'purple'
              ? 'border-[#a855f7]/60'
              : b.accent === 'orange'
              ? 'border-[#f97316]/60'
              : 'border-[#38bdf8]/60';
          return (
            <button
              key={b.id}
              onClick={() => {
                setBranch(b.id);
                const first = MATH_CHALLENGES.find((c) => c.branch === b.id);
                if (first) setSelectedId(first.id);
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                active
                  ? 'bg-[#a855f7] text-white border-[#c084fc]'
                  : `bg-[#08162d] text-slate-300 ${borderAccent} hover:text-white`
              }`}
            >
              {b.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List of Challenges */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[540px] overflow-y-auto mv-scroll pr-1">
          {visibleChallenges.map((ch) => {
            const solved = solvedIds.includes(ch.id);
            const selected = activeChallenge.id === ch.id;
            return (
              <button
                key={ch.id}
                onClick={() => {
                  setSelectedId(ch.id);
                  setFeedback(null);
                  setCustomInput('');
                }}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#0f2547] border-[#38bdf8] shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                    : 'bg-[#08152b] border-[#183358] hover:border-[#38bdf8]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                    {MATH_BRANCHES.find((b) => b.id === ch.branch)?.name} · {ch.difficulty}
                  </span>
                  {solved ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Solved
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] text-[#f97316] font-semibold">
                      +${ch.rewardCredits}
                    </span>
                  )}
                </div>
                <div className="font-display text-sm font-bold text-white mt-1">{ch.title}</div>
                {ch.unlockPartLabel && (
                  <div className="text-[11px] text-[#c084fc] mt-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Unlocks: {ch.unlockPartLabel}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Interactive Problem Solver */}
        <div className="lg:col-span-7 mv-glass rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a855f7]">
                <Calculator className="w-4 h-4" />
                {MATH_BRANCHES.find((b) => b.id === activeChallenge.branch)?.name}
              </div>
              <h3 className="font-display text-2xl font-bold text-white mt-1">
                {activeChallenge.title}
              </h3>
            </div>
            <div className="text-right font-mono-num text-xs">
              <div className="text-emerald-300 font-bold">+${activeChallenge.rewardCredits.toLocaleString()} Credits</div>
              <div className="text-[#38bdf8]">+{activeChallenge.rewardXp} XP</div>
            </div>
          </div>

          <p className="text-sm text-slate-100 leading-relaxed bg-[#050d1f] border border-[#1a365d] rounded-xl p-4">
            {activeChallenge.prompt}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-[#061227] border border-[#38bdf8]/25 rounded-xl p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#38bdf8] font-bold">Formula Hint</div>
              <div className="font-mono-num text-sky-100 mt-1">{activeChallenge.formulaHint}</div>
            </div>
            <div className="bg-[#061227] border border-[#a855f7]/25 rounded-xl p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#c084fc] font-bold">Vehicle Impact</div>
              <div className="text-slate-300 mt-1">{activeChallenge.contextInGame}</div>
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-xl p-3.5 border flex items-start gap-3 text-xs leading-relaxed ${
                feedback.correct
                  ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-100'
                  : 'bg-rose-950/60 border-rose-400/60 text-rose-100'
              }`}
            >
              {feedback.correct ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-2 flex-1">
                <div>{feedback.text}</div>
                {feedback.correct && activeChallenge.unlockPartLabel && (
                  <button
                    onClick={onOpenWorkshop}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#a855f7] hover:bg-[#c084fc] text-white font-semibold cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Equip {activeChallenge.unlockPartLabel} in Workshop
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Multiple Choice Grid */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">Select Computed Solution</div>
            <div className="grid grid-cols-2 gap-2.5">
              {activeChallenge.choices.map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => handleSubmit(opt.value)}
                  className="px-4 py-3 rounded-xl bg-[#0a1a36] hover:bg-[#132d59] border border-[#24497a] hover:border-[#38bdf8] text-left font-mono-num text-sm font-semibold text-white transition-all cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Numeric Calculator Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(customInput);
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={`Or enter exact numeric answer (${activeChallenge.unit})`}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#050d1f] border border-[#1f3e6b] text-sm font-mono-num text-white focus:outline-none focus:border-[#38bdf8]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 font-bold text-xs cursor-pointer"
            >
              Verify
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
