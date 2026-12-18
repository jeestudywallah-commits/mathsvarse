import React from 'react';
import { MAX_ENGINE_RPM } from '../math/carPhysics';
import { MinimapData } from '../three/trackBuilder';

interface CockpitOverlayProps {
  speedKmh: number;
  rpm: number;
  gear: number;
  fuelPct: number;
  steerInput: number; // -1..1
  minimap: MinimapData;
  playerXY: [number, number];
  accentHex: string;
}

/**
 * First-person GT cockpit framing matching the shared Corvette interior reference:
 * flat-bottom carbon steering wheel with red center stripe + shift LEDs,
 * digital speed/gear instrument cluster, and infotainment track map screen.
 */
export const CockpitOverlay: React.FC<CockpitOverlayProps> = ({
  speedKmh,
  rpm,
  gear,
  fuelPct,
  steerInput,
  minimap,
  playerXY,
  accentHex,
}) => {
  const wheelAngleDeg = steerInput * 36;
  const rpmRatio = Math.min(1, Math.max(0, rpm / MAX_ENGINE_RPM));
  const poly = minimap.pathPoints.map(([x, y]) => `${x},${y}`).join(' ');

  // 7 Shift LEDs across top of the steering wheel rim
  const shiftLeds = [0.55, 0.65, 0.74, 0.81, 0.87, 0.92, 0.96].map((thresh, idx) => {
    const lit = rpmRatio >= thresh;
    const color =
      idx < 3 ? (lit ? '#22c55e' : '#1e293b') : idx < 5 ? (lit ? '#f59e0b' : '#1e293b') : lit ? '#ef4444' : '#1e293b';
    return { color, lit };
  });

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
      {/* Subtle windshield top visor strip & left/right A-pillar vignette */}
      <div
        className="absolute inset-x-0 top-14 h-6"
        style={{ background: 'linear-gradient(to bottom, rgba(8,10,14,0.85), transparent)' }}
      />
      <div
        className="hidden md:block absolute left-0 top-14 bottom-0 w-10"
        style={{
          background: 'linear-gradient(to right, rgba(10,12,16,0.92), transparent)',
          transform: 'skewX(-12deg)',
          transformOrigin: 'top left',
        }}
      />
      <div
        className="hidden md:block absolute right-0 top-14 bottom-0 w-10"
        style={{
          background: 'linear-gradient(to left, rgba(10,12,16,0.92), transparent)',
          transform: 'skewX(12deg)',
          transformOrigin: 'top right',
        }}
      />

      {/* Lower dashboard cowl + instrument cluster + steering wheel */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[min(780px,98vw)] flex flex-col items-center">
        <div className="relative w-full h-[185px] sm:h-[215px]">
          {/* Dashboard hood arch */}
          <div
            className="absolute inset-x-0 bottom-0 h-[120px] sm:h-[138px] rounded-t-[100%] border-t-2"
            style={{
              background: 'linear-gradient(to bottom, #141820 0%, #0b0d12 100%)',
              borderColor: accentHex,
              boxShadow: '0 -12px 32px rgba(0,0,0,0.65)',
            }}
          />

          {/* Center Digital Instrument Cluster (sits cleanly above wheel rim) */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[148px] sm:bottom-[178px] w-[196px] sm:w-[224px] rounded-xl bg-[#070a0f]/95 border border-slate-700/90 px-3 py-2 flex flex-col items-center shadow-xl z-10">
            {/* RPM arc bar */}
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-1">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.round(rpmRatio * 100)}%`,
                  background:
                    rpmRatio > 0.88 ? '#ef4444' : rpmRatio > 0.72 ? '#f59e0b' : '#38bdf8',
                }}
              />
            </div>
            <div className="w-full flex items-baseline justify-between px-1">
              <div className="text-[10px] font-mono-num text-slate-400">{Math.round(rpm)}</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-white leading-none tabular-nums">
                {speedKmh}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[9px] text-slate-400">G</span>
                <span className="font-display text-lg font-bold text-amber-400 leading-none">{gear}</span>
              </div>
            </div>
            <div className="w-full flex justify-between text-[9px] font-mono-num text-slate-400 mt-0.5 px-1">
              <span>km/h</span>
              <span>FUEL {fuelPct}%</span>
            </div>
          </div>

          {/* Right Infotainment Mini Track Map Screen (Corvette dash style) */}
          <div className="hidden sm:flex flex-col absolute right-[8%] bottom-[40px] w-[124px] h-[78px] rounded-lg bg-[#05070a]/95 border border-slate-700/90 p-1.5 -rotate-2 shadow-lg">
            <div className="text-[8px] font-mono-num text-slate-400 truncate px-0.5">{minimap.name}</div>
            <svg viewBox="0 0 100 100" className="w-full flex-1">
              <polygon points={poly} fill="none" stroke="#94a3b8" strokeWidth="5" strokeLinejoin="round" />
              <circle cx={playerXY[0]} cy={playerXY[1]} r="6" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
            </svg>
          </div>

          {/* Carbon Flat-Bottom Steering Wheel (rotates live with steerInput!) */}
          <svg
            viewBox="0 0 320 260"
            className="absolute left-1/2 -bottom-[38px] sm:-bottom-[32px] w-[250px] sm:w-[290px] h-[205px] sm:h-[235px] transition-transform duration-75 ease-out drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
            style={{
              transform: `translateX(-50%) rotate(${wheelAngleDeg}deg)`,
              transformOrigin: '50% 52%',
            }}
          >
            {/* Outer rim */}
            <circle
              cx="160"
              cy="132"
              r="108"
              fill="none"
              stroke="#1f242e"
              strokeWidth="24"
            />
            <circle
              cx="160"
              cy="132"
              r="108"
              fill="none"
              stroke="#0f1218"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            {/* Top red motorsport center stripe */}
            <rect x="152" y="12" width="16" height="24" rx="2" fill="#dc2626" />

            {/* Integrated shift LEDs along top rim */}
            {shiftLeds.map((led, i) => (
              <circle
                key={i}
                cx={124 + i * 12}
                cy={29 - Math.sin((i / 6) * Math.PI) * 5}
                r="3.2"
                fill={led.color}
              />
            ))}

            {/* Left & Right Spokes */}
            <path d="M58 122 L126 128 L126 154 L66 156 Z" fill="#181c24" stroke="#334155" strokeWidth="2" />
            <path d="M262 122 L194 128 L194 154 L254 156 Z" fill="#181c24" stroke="#334155" strokeWidth="2" />
            {/* Bottom Spoke */}
            <path d="M138 164 L182 164 L176 232 L144 232 Z" fill="#181c24" stroke="#334155" strokeWidth="2" />

            {/* Center Airbag Hub */}
            <polygon
              points="126,108 194,108 202,148 160,174 118,148"
              fill="#11151d"
              stroke="#334155"
              strokeWidth="2.5"
            />
            {/* Clean racing emblem badge */}
            <polygon points="160,126 174,142 160,152 146,142" fill={accentHex} opacity="0.9" />
            <polygon points="160,130 169,142 160,148 151,142" fill="#f8fafc" opacity="0.9" />
          </svg>
        </div>
      </div>
    </div>
  );
};
