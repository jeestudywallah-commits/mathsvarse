import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';

const BOOT_STEPS = [
  'Loading Maths Verse...',
  'Building 3D Roads & City...',
  'Setting Up Your Car...',
  'Ready to Play!',
];

export const LoadingScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [pct, setPct] = useState(14);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1100;
    const id = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const nextPct = Math.min(100, Math.round(14 + (elapsed / duration) * 86));
      setPct(nextPct);
      setStepIdx(Math.min(BOOT_STEPS.length - 1, Math.floor((nextPct / 100) * BOOT_STEPS.length)));
      if (nextPct >= 100) {
        window.clearInterval(id);
        window.setTimeout(onComplete, 180);
      }
    }, 55);
    return () => window.clearInterval(id);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#061228] via-[#071836] to-[#050e20] flex flex-col items-center justify-center px-6 text-white select-none">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center gap-3">
          <img
            src="/assets/aistudio/7d08d891-88ef-45f7-913c-af376a2e1b2a_108c071f.png"
            alt="MATHS VERSE Logo — Race Learn Explore"
            className="w-44 h-44 sm:w-48 sm:h-48 rounded-2xl object-cover border-2 border-[#38bdf8]/75 shadow-[0_0_48px_rgba(56,189,248,0.48)]"
          />
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-white">
              MATHS <span className="text-[#fb923c]">VERSE</span>
            </h1>
            <p className="text-xs font-bold tracking-[2px] uppercase text-[#7dd3fc] mt-1">
              Race · Learn · Explore
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b1f40] border border-[#38bdf8]/45 p-5 space-y-3 shadow-[0_14px_36px_rgba(2,8,23,0.75)]">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-white font-semibold">{BOOT_STEPS[stepIdx]}</span>
            <span className="font-mono-num font-bold text-[#7dd3fc]">{pct}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#050e20] rounded-full overflow-hidden border border-[#244e82]">
            <div
              className="h-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#fb923c] transition-all duration-75"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onComplete}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 text-xs sm:text-sm font-extrabold shadow-[0_0_20px_rgba(56,189,248,0.4)] cursor-pointer"
          >
            Start Playing <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
