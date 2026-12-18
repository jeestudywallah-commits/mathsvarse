import React, { useMemo, useState } from 'react';
import { Calculator, BookOpen, Search } from 'lucide-react';
import { CBSE_CHAPTERS, CBSE_CLASSES, CbseClassId } from '../math/cbseCurriculum';
import {
  evaluateMathExpression,
  numericalDerivative,
  sampleFunctionSeries,
  simpsonIntegral,
} from '../math/mathEngine';

export const MathToolkitView: React.FC = () => {
  const [expr, setExpr] = useState('sqrt(144) + 5^2');
  const [plotExpr, setPlotExpr] = useState('x^2 - 4');
  const [evalX, setEvalX] = useState(2);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<CbseClassId | 'all'>('all');

  const calcResult = useMemo(() => evaluateMathExpression(expr, { x: evalX }), [expr, evalX]);
  const derivVal = useMemo(() => numericalDerivative(plotExpr, evalX), [plotExpr, evalX]);
  const integralVal = useMemo(() => simpsonIntegral(plotExpr, 0, evalX), [plotExpr, evalX]);

  const svgPoints = useMemo(() => {
    const pts = sampleFunctionSeries(plotExpr, -5, 5, 50);
    if (pts.length < 2) return '';
    let minY = Math.min(...pts.map((p) => p.y));
    let maxY = Math.max(...pts.map((p) => p.y));
    if (Math.abs(maxY - minY) < 0.5) {
      minY -= 2;
      maxY += 2;
    }
    return pts
      .map((p) => {
        const sx = 20 + ((p.x + 5) / 10) * 360;
        const sy = 135 - ((p.y - minY) / Math.max(0.01, maxY - minY)) * 115;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [plotExpr]);

  const filteredFormulas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CBSE_CHAPTERS.filter((ch) => {
      if (filterClass !== 'all' && ch.classId !== filterClass) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.formulaLabel.toLowerCase().includes(q) ||
        ch.realWorldApp.toLowerCase().includes(q)
      );
    });
  }, [search, filterClass]);

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Scientific Calculator & Calculus Solver */}
        <div className="lg:col-span-5 mv-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
            <Calculator className="w-4 h-4" /> Math Expression & Calculus Engine
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Evaluate Expression (supports sin, cos, sqrt, ^, pi)</span>
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#050d1f] border border-[#1d3f6e] font-mono-num text-sm text-white focus:outline-none focus:border-[#38bdf8]"
            />
          </label>

          <div className="p-3.5 rounded-xl bg-[#061126] border border-[#1d3f6e] flex items-center justify-between">
            <span className="text-xs text-slate-400">Result</span>
            <span className="font-mono-num text-xl font-bold text-emerald-300">
              {calcResult.ok ? Number(calcResult.value.toFixed(6)) : calcResult.error}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['sqrt(144) + 5^2', 'sin(pi/6) + cos(0)', '3*x^2 - 2*x + 1', 'log(1000) * 4'].map((preset) => (
              <button
                key={preset}
                onClick={() => setExpr(preset)}
                className="px-2.5 py-1 rounded-lg bg-[#081733] border border-[#1d3f6e] hover:border-[#38bdf8] text-[11px] font-mono-num text-sky-200 cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Function Plotter + Derivative / Integral */}
        <div className="lg:col-span-7 mv-glass rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#c084fc]">
              Function Plotter, Derivative & Definite Integral
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">x =</span>
              <input
                type="number"
                value={evalX}
                onChange={(e) => setEvalX(Number(e.target.value) || 0)}
                className="w-16 px-2 py-1 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs font-mono-num text-white"
              />
            </div>
          </div>

          <input
            type="text"
            value={plotExpr}
            onChange={(e) => setPlotExpr(e.target.value)}
            placeholder="f(x) e.g. x^2 - 4 or sin(x)*3"
            className="w-full px-3 py-1.5 rounded-xl bg-[#050d1f] border border-[#1d3f6e] font-mono-num text-xs text-white focus:outline-none focus:border-[#c084fc]"
          />

          <div className="rounded-xl bg-[#040b18] border border-[#1d3f6e] p-2">
            <svg viewBox="0 0 400 150" className="w-full h-36">
              <line x1="20" y1="75" x2="380" y2="75" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
              <line x1="200" y1="10" x2="200" y2="140" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
              {svgPoints && <polyline points={svgPoints} fill="none" stroke="#38bdf8" strokeWidth="2.5" />}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono-num">
            <div className="p-2.5 rounded-xl bg-[#061126] border border-[#1d3f6e]">
              <span className="text-slate-400">Derivative f'({evalX}): </span>
              <strong className="text-[#38bdf8]">{derivVal !== null ? derivVal.toFixed(3) : '—'}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#061126] border border-[#1d3f6e]">
              <span className="text-slate-400">Integral ∫₀^{evalX} f(x)dx: </span>
              <strong className="text-[#fb923c]">{integralVal !== null ? integralVal.toFixed(3) : '—'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Simple Searchable CBSE Formula Library */}
      <div className="mv-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <BookOpen className="w-4 h-4" /> CBSE Class 9–12 Formula Library
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chapter or formula..."
                className="pl-8 pr-3 py-1 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
              />
            </div>
            <button
              onClick={() => setFilterClass('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterClass === 'all' ? 'bg-[#38bdf8] text-slate-950' : 'bg-[#08152b] text-slate-300'
              }`}
            >
              All
            </button>
            {CBSE_CLASSES.map((c) => (
              <button
                key={c.id}
                onClick={() => setFilterClass(c.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  filterClass === c.id ? 'bg-[#38bdf8] text-slate-950' : 'bg-[#08152b] text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto mv-scroll pr-1">
          {filteredFormulas.map((ch) => (
            <div key={ch.id} className="p-3 rounded-xl bg-[#061126] border border-[#1d3f6e] space-y-1">
              <div className="text-[10px] font-bold uppercase text-[#38bdf8]">
                {ch.classId.toUpperCase()} · Ch. {ch.chapterNo}
              </div>
              <div className="text-xs font-bold text-white">{ch.title}</div>
              <div className="font-mono-num text-xs text-[#c084fc]">{ch.formulaLabel}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
