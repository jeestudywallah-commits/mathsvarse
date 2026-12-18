import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Calculator,
  Car,
  Compass,
  Gauge,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  User,
  Zap,
} from 'lucide-react';
import {
  CarDesign,
  ComputedCarStats,
  generateOptimizationInsights,
} from '../math/carPhysics';

type ChatModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
type ThinkingDepth = 'low' | 'medium' | 'high';
type RoleId = 'engineer' | 'tutor' | 'strategist' | 'assistant';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelLabel?: string;
  timestamp: number;
}

interface RolePreset {
  id: RoleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  systemInstruction: string;
  quickPrompts: string[];
}

const ROLE_PRESETS: RolePreset[] = [
  {
    id: 'engineer',
    label: 'Race Engineer',
    icon: Gauge,
    systemInstruction:
      'You are the Chief Race Engineer for MathVerse. Analyze car parameters (gear ratio, wheel radius, spoiler angle, aero drag Cd, tire grip, engine power, weight reduction) and give concrete, mathematically grounded setup recommendations for lap time, acceleration, and cornering grip.',
    quickPrompts: [
      'Analyze my current car build and find its biggest bottleneck.',
      'How should I tune gear ratio and spoiler angle for faster lap times?',
      'What is the trade-off between drag and downforce on my setup?',
    ],
  },
  {
    id: 'tutor',
    label: 'Math & Physics Tutor',
    icon: Calculator,
    systemInstruction:
      'You are a patient, crystal-clear Mathematics & Physics Tutor inside MathVerse. Explain vehicle dynamics, kinematics, torque, centripetal force, drag equations, and calculus concepts step by step with clean formulas and intuitive examples.',
    quickPrompts: [
      'Derive how wheel radius and gear ratio affect wheel torque and top speed.',
      'How do you calculate maximum cornering speed from tire grip μ and downforce?',
      'Explain how aerodynamic drag scales with velocity.',
    ],
  },
  {
    id: 'strategist',
    label: 'Drive Strategist',
    icon: Compass,
    systemInstruction:
      'You are a Racing & Open-World Driving Strategist for MathVerse. Help players master Race Arena tracks, braking points, nitro timing, City Drive supercar circuit overtakes, and Drive Garage drift combos and upgrades.',
    quickPrompts: [
      'Give me a strategy to win P1 on the City Drive supercar circuit.',
      'When is the best moment to use Nitro and Spacebar handbrake drift?',
      'Which upgrades should I prioritize first in Drive Garage?',
    ],
  },
  {
    id: 'assistant',
    label: 'General Assistant',
    icon: Bot,
    systemInstruction:
      'You are a helpful, concise AI assistant integrated into MathVerse. Answer questions clearly, stay accurate, and adapt to follow-up turns.',
    quickPrompts: [
      'Give me a quick 3-step plan to build the fastest car in MathVerse.',
      'Summarize the main physics stats of my active car.',
      'Suggest a balanced street-and-track car setup.',
    ],
  },
];

type ModeOption = {
  id: 'fast' | 'balanced' | 'deep';
  label: string;
  sublabel: string;
  model: ChatModelId;
  thinkingLevel?: ThinkingDepth;
};

const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'fast',
    label: 'Fast',
    sublabel: 'Flash Lite',
    model: 'gemini-3.5-flash-lite',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    sublabel: 'Hydrogen',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'medium',
  },
  {
    id: 'deep',
    label: 'Deep Reasoning',
    sublabel: 'Hydrogen High',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
  },
];

const CHAT_STORAGE_KEY = 'mathverse_gemini_chat_v1';

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m.id === 'string' &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string'
    );
  } catch {
    return [];
  }
}

export const GeminiChatView: React.FC<{
  design: CarDesign;
  stats: ComputedCarStats;
}> = ({ design, stats }) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [roleId, setRoleId] = useState<RoleId>('engineer');
  const [customInstruction, setCustomInstruction] = useState(ROLE_PRESETS[0].systemInstruction);
  const [showSystemEditor, setShowSystemEditor] = useState(false);
  const [modeId, setModeId] = useState<ModeOption['id']>('balanced');
  const [includeCarContext, setIncludeCarContext] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeRole = useMemo(
    () => ROLE_PRESETS.find((r) => r.id === roleId) ?? ROLE_PRESETS[0],
    [roleId]
  );
  const activeMode = useMemo(
    () => MODE_OPTIONS.find((m) => m.id === modeId) ?? MODE_OPTIONS[1],
    [modeId]
  );
  const insights = useMemo(() => generateOptimizationInsights(design, stats), [design, stats]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const handleRoleSwitch = (nextId: RoleId) => {
    setRoleId(nextId);
    const preset = ROLE_PRESETS.find((r) => r.id === nextId);
    if (preset) setCustomInstruction(preset.systemInstruction);
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg(null);
    if (!overrideText) setInput('');

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    const assistantId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      modelLabel: activeMode.label,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantMsg]);
    setIsStreaming(true);

    const contextBlock = includeCarContext
      ? `\n\n[Active MathVerse Vehicle Telemetry]\n- Model: ${design.name} (${design.bodyStyle ?? 'race'})\n- Engine Power: ${design.enginePower} kW | Peak Torque: ${stats.peakTorqueNm} Nm\n- Gear Ratio: ${design.gearRatio}:1 | Wheel Radius: ${design.wheelRadius} m\n- Wet Mass: ${stats.totalMass} kg | Aero Drag Cd: ${design.aeroDragCd} | Spoiler Angle: ${design.spoilerAngle}°\n- Tire Grip: ${design.tireGrip} μ\n- Computed Top Speed: ${stats.topSpeedKmh} km/h | 0-100 km/h: ${stats.zeroTo100s} s | R60 Corner: ${stats.cornerSpeedR60Kmh} km/h | Est Lap: ${stats.estimatedLapTimeS} s`
      : '';

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: activeMode.model,
          thinkingLevel: activeMode.thinkingLevel,
          systemInstruction: `${customInstruction}${contextBlock}`,
          stream: true,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (!response.ok) {
        let serverErr = `Request failed (${response.status})`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) serverErr = errJson.error;
        } catch {
          // Use status fallback
        }
        throw new Error(serverErr);
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            try {
              const evt = JSON.parse(jsonText) as {
                type: 'delta' | 'done' | 'error';
                text?: string;
                error?: string;
              };
              if (evt.type === 'delta' && evt.text) {
                accumulated += evt.text;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, text: accumulated } : m))
                );
              } else if (evt.type === 'error') {
                throw new Error(evt.error || 'Gemini stream returned an error.');
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                if (!jsonText.startsWith('{')) continue;
                throw parseErr;
              }
            }
          }
        }

        if (!accumulated.trim()) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: 'No response text was returned.' } : m
            )
          );
        }
      } else {
        const data = (await response.json()) as { text?: string; error?: string };
        if (data.error) throw new Error(data.error);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: data.text || '' } : m))
        );
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini service.';
        setErrorMsg(msg);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const clearChat = () => {
    stopGeneration();
    setMessages([]);
    setErrorMsg(null);
    localStorage.removeItem(CHAT_STORAGE_KEY);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 h-[calc(100vh-195px)] min-h-[480px]">
      {/* Left: Scrollable Multi-Turn Conversation Thread + Composer */}
      <div className="mv-glass rounded-2xl border border-sky-400/25 flex flex-col min-h-0 overflow-hidden">
        {/* Chat Toolbar */}
        <div className="px-4 py-3 border-b border-sky-400/20 flex flex-wrap items-center justify-between gap-2 bg-[#07142b]/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <div className="text-sm font-display font-bold text-white leading-tight">
                {activeRole.label}
              </div>
              <div className="text-[10px] text-sky-300/80 font-mono-num">
                {activeMode.label} · Multi-turn memory ({messages.length} msgs)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeId(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  modeId === opt.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#0b1b38] text-slate-300 hover:text-white border border-sky-400/20'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={clearChat}
              title="Clear conversation"
              className="p-1.5 rounded-lg bg-[#0b1b38] text-slate-300 hover:text-rose-300 border border-sky-400/20 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto mv-scroll p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center mb-3">
                <Bot className="w-6 h-6 text-sky-300" />
              </div>
              <h3 className="font-display text-lg font-bold text-white mb-1">
                Ask Your {activeRole.label}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mb-5">
                Start a multi-turn conversation about car tuning, lap physics, math formulas, or City Drive racing strategy.
              </p>
              <div className="grid grid-cols-1 gap-2 w-full max-w-lg">
                {activeRole.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-[#0b1c3a]/90 hover:bg-[#11274e] border border-sky-400/25 hover:border-sky-400/60 text-xs text-sky-100 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span>{prompt}</span>
                    <Zap className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                    msg.role === 'user'
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-[#0c1f3f] text-sky-300 border-sky-400/35'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <User className="w-3.5 h-3.5" />
                  ) : (
                    <Bot className="w-3.5 h-3.5" />
                  )}
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#078bdc] text-white rounded-tr-sm'
                      : 'bg-[#0a1933]/95 border border-sky-400/20 text-slate-100 rounded-tl-sm'
                  }`}
                >
                  {msg.text ? (
                    msg.text
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sky-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                      Thinking...
                    </span>
                  )}
                  {msg.role === 'model' && msg.modelLabel && msg.text && (
                    <div className="mt-1.5 text-[9px] font-mono-num text-sky-300/60">
                      {msg.modelLabel}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-lg bg-rose-950/90 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1">{errorMsg}</span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-sky-400/20 bg-[#07142b]/85 flex items-end gap-2"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={`Ask ${activeRole.label} anything... (Enter to send, Shift+Enter for new line)`}
            className="flex-1 resize-none rounded-xl bg-[#0b1b38] border border-sky-400/25 focus:border-sky-400 outline-none px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 max-h-28"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={stopGeneration}
              className="px-3.5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#078bdc] hover:bg-[#1aa0f0] disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          )}
        </form>
      </div>

      {/* Right Sidebar: Chatbot Role, System Instruction & Vehicle Context */}
      <div className="flex flex-col gap-3 min-h-0 overflow-y-auto mv-scroll">
        <div className="mv-glass rounded-2xl p-4 border border-sky-400/25 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Chatbot Persona
            </span>
            <button
              type="button"
              onClick={() => setShowSystemEditor((v) => !v)}
              className="flex items-center gap-1 text-[10px] text-sky-300 hover:text-white cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              {showSystemEditor ? 'Hide Prompt' : 'Edit Prompt'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ROLE_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const selected = roleId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleRoleSwitch(preset.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border cursor-pointer text-left ${
                    selected
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-[#0b1b38] text-slate-200 border-sky-400/15 hover:border-sky-400/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>

          {showSystemEditor && (
            <div className="space-y-1.5 pt-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                System Instruction
              </label>
              <textarea
                rows={4}
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                className="w-full rounded-lg bg-[#08152c] border border-sky-400/25 focus:border-sky-400 outline-none p-2 text-[11px] text-slate-200 leading-relaxed"
              />
            </div>
          )}
        </div>

        {/* Active Car Context Card */}
        <div className="mv-glass rounded-2xl p-4 border border-sky-400/25 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
              <Car className="w-3.5 h-3.5" /> Live Telemetry Context
            </div>
            <button
              type="button"
              onClick={() => setIncludeCarContext((v) => !v)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                includeCarContext ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {includeCarContext ? 'Attached' : 'Off'}
            </button>
          </div>
          <div className="text-xs font-semibold text-white">{design.name}</div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
            <div className="bg-[#08152c] rounded-lg px-2.5 py-1.5">
              <div className="text-[9px] text-slate-400">Top Speed</div>
              <div className="text-sky-300 font-bold">{stats.topSpeedKmh} km/h</div>
            </div>
            <div className="bg-[#08152c] rounded-lg px-2.5 py-1.5">
              <div className="text-[9px] text-slate-400">0–100 km/h</div>
              <div className="text-emerald-300 font-bold">{stats.zeroTo100s} s</div>
            </div>
            <div className="bg-[#08152c] rounded-lg px-2.5 py-1.5">
              <div className="text-[9px] text-slate-400">Est. Lap</div>
              <div className="text-white font-bold">{stats.estimatedLapTimeS} s</div>
            </div>
            <div className="bg-[#08152c] rounded-lg px-2.5 py-1.5">
              <div className="text-[9px] text-slate-400">Wet Mass</div>
              <div className="text-amber-300 font-bold">{stats.totalMass} kg</div>
            </div>
          </div>
        </div>

        {/* Formula Diagnostics Snapshot */}
        <div className="mv-glass rounded-2xl p-4 border border-sky-400/25 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
            Math Diagnostics
          </div>
          <div className="space-y-1.5">
            {insights.slice(0, 3).map((ins) => (
              <div key={ins.id} className="bg-[#08152c] rounded-lg px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{ins.parameter}</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      ins.status === 'optimal'
                        ? 'text-emerald-400'
                        : ins.status === 'good'
                          ? 'text-sky-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {ins.status === 'optimal' ? 'Optimal' : ins.status === 'good' ? 'Balanced' : 'Tune'}
                  </span>
                </div>
                <div className="font-mono-num text-[10px] text-slate-400">{ins.metric}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
