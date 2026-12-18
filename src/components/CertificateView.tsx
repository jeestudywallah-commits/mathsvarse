import React, { useState } from 'react';
import { Award, Download } from 'lucide-react';
import {
  CBSE_CHAPTERS,
  CBSE_CLASSES,
  GAME_WORLDS,
  getChaptersByClass,
} from '../math/cbseCurriculum';

interface CertificateViewProps {
  studentName: string;
  completedChapterIds: string[];
  credits: number;
  xp: number;
}

export const CertificateView: React.FC<CertificateViewProps> = ({
  studentName: initialName,
  completedChapterIds,
  credits,
  xp,
}) => {
  const [recipient, setRecipient] = useState(initialName || 'MathVerse Explorer');

  const totalPct = Math.round((completedChapterIds.length / CBSE_CHAPTERS.length) * 100);

  const handleDownloadCertificate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background & Double Gold/Blue Border
    ctx.fillStyle = '#050c1d';
    ctx.fillRect(0, 0, 1200, 800);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 28, 1144, 744);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, 1112, 712);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('MATHS VERSE · CBSE REAL-WORLD MATHEMATICS', 600, 130);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('CERTIFICATE OF MASTERY', 600, 210);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '24px sans-serif';
    ctx.fillText('Presented proudly to', 600, 290);

    ctx.fillStyle = '#f97316';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(recipient.trim() || 'MathVerse Explorer', 600, 365);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px sans-serif';
    ctx.fillText(
      `For completing ${completedChapterIds.length} of ${CBSE_CHAPTERS.length} interactive 3D CBSE Class 9–12 chapters`,
      600,
      445
    );
    ctx.fillText(
      `across Smart City, Automotive, Engineering, Business & Space Worlds.`,
      600,
      485
    );

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(
      `Mastery: ${totalPct}%   ·   XP: ${xp.toLocaleString()}   ·   Credits: $${credits.toLocaleString()}`,
      600,
      575
    );

    ctx.fillStyle = '#64748b';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Issued on ${new Date().toLocaleDateString()} · MATHS VERSE Simulation Engine`, 600, 680);

    const link = document.createElement('a');
    link.download = `maths-verse-certificate.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Progress Across Classes 9-12 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {CBSE_CLASSES.map((cls) => {
          const all = getChaptersByClass(cls.id);
          const done = all.filter((c) => completedChapterIds.includes(c.id)).length;
          const pct = Math.round((done / all.length) * 100);
          return (
            <div key={cls.id} className="mv-glass rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-white">{cls.label}</span>
                <span className="font-mono-num text-[#38bdf8]">
                  {done}/{all.length}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">{cls.tagline}</div>
              <div className="w-full h-2 rounded-full bg-[#050d1f] overflow-hidden border border-[#1d3f6e]">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Progress Across 5 Real Worlds */}
      <div className="mv-glass rounded-2xl p-5 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[#c084fc]">
          5 Interactive Worlds Mastery
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {GAME_WORLDS.map((w) => {
            const worldChs = CBSE_CHAPTERS.filter((c) => c.world === w.id);
            const done = worldChs.filter((c) => completedChapterIds.includes(c.id)).length;
            return (
              <div key={w.id} className="p-3 rounded-xl bg-[#061126] border border-[#1d3f6e] space-y-1">
                <div className="text-xs font-bold text-white">{w.name}</div>
                <div className="font-mono-num text-sm font-bold" style={{ color: w.accentHex }}>
                  {done} / {worldChs.length}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Downloadable Certificate Preview */}
      <div className="rounded-2xl bg-[#061024] border-2 border-[#38bdf8]/50 p-6 sm:p-8 text-center space-y-4">
        <img
          src="/assets/aistudio/7d08d891-88ef-45f7-913c-af376a2e1b2a_108c071f.png"
          alt="MATHS VERSE Seal"
          className="w-20 h-20 rounded-xl mx-auto object-cover border border-[#38bdf8]/60"
        />
        <div className="text-xs font-extrabold uppercase tracking-[2px] text-[#38bdf8]">
          Official CBSE Completion Certificate
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          {recipient || 'MathVerse Explorer'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300">
          Completed {completedChapterIds.length} of {CBSE_CHAPTERS.length} CBSE Mathematics 3D Chapters ({totalPct}%) · {xp.toLocaleString()} XP
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Enter student name"
            className="px-3.5 py-2 rounded-xl bg-[#050c1d] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
          />
          <button
            onClick={handleDownloadCertificate}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#f97316] text-white text-xs font-bold cursor-pointer shadow-[0_0_20px_rgba(56,189,248,0.35)]"
          >
            <Download className="w-4 h-4" /> Download Certificate (PNG)
          </button>
        </div>
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <Award className="w-3.5 h-3.5 text-[#f97316]" /> Instant offline verification badge included
        </div>
      </div>
    </div>
  );
};
