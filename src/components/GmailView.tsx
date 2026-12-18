import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Car,
  Inbox,
  Mail,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { CarDesign, ComputedCarStats, RaceResultSummary } from '../math/carPhysics';
import {
  getGmailMessage,
  GmailApiError,
  GmailMessageDetail,
  GmailMessageSummary,
  listGmailMessages,
  sendGmailMessage,
  trashGmailMessage,
} from '../lib/gmail';

interface GmailViewProps {
  accessToken: string | null;
  userEmail: string | null;
  onSignIn: () => Promise<void>;
  onTokenExpired: () => void;
  playerDesign: CarDesign;
  playerStats: ComputedCarStats;
  latestResult: RaceResultSummary | null;
}

const LABEL_FILTERS: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'INBOX', label: 'Inbox', icon: Inbox },
  { id: 'SENT', label: 'Sent', icon: Send },
  { id: 'STARRED', label: 'Starred', icon: Star },
  { id: 'ALL', label: 'All Mail', icon: Mail },
];

type PendingConfirm =
  | { type: 'send'; to: string; subject: string; body: string; threadId?: string }
  | { type: 'trash'; message: GmailMessageSummary };

function formatShortDate(raw: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 12);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatSenderName(from: string): string {
  const match = from.match(/^"?([^"<]+)"?\s*<.+>$/);
  return match ? match[1].trim() : from;
}

function GoogleSignInButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] font-medium text-sm border border-[#747775]/40 shadow-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="w-5 h-5 shrink-0"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{loading ? 'Connecting…' : 'Sign in with Google'}</span>
    </button>
  );
}

export const GmailView: React.FC<GmailViewProps> = ({
  accessToken,
  userEmail,
  onSignIn,
  onTokenExpired,
  playerDesign,
  playerStats,
  latestResult,
}) => {
  const [labelId, setLabelId] = useState<string>('INBOX');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<GmailMessageDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeThreadId, setComposeThreadId] = useState<string | undefined>(undefined);
  const [mutating, setMutating] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!accessToken) return;
    setLoadingList(true);
    setError(null);
    try {
      const items = await listGmailMessages(accessToken, {
        maxResults: 20,
        labelId,
        query: activeQuery,
      });
      setMessages(items);
      if (items.length === 0) {
        setSelectedId(null);
        setDetail(null);
      } else if (!items.some((m) => m.id === selectedId)) {
        setSelectedId(items[0].id);
      }
    } catch (err) {
      if (err instanceof GmailApiError && err.status === 401) {
        onTokenExpired();
        setError('Your Gmail session expired. Please sign in again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load Gmail messages.');
      }
    } finally {
      setLoadingList(false);
    }
  }, [accessToken, labelId, activeQuery, selectedId, onTokenExpired]);

  useEffect(() => {
    if (!accessToken) {
      setMessages([]);
      setDetail(null);
      setSelectedId(null);
      return;
    }
    void fetchMessages();
  }, [accessToken, labelId, activeQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!accessToken || !selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    getGmailMessage(accessToken, selectedId)
      .then((msg) => {
        if (!cancelled) setDetail(msg);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof GmailApiError && err.status === 401) {
          onTokenExpired();
        } else {
          setError(err instanceof Error ? err.message : 'Failed to load message.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedId, onTokenExpired]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      await onSignIn();
    } catch {
      setError('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setConnecting(false);
    }
  };

  const openCompose = (opts?: { to?: string; subject?: string; body?: string; threadId?: string }) => {
    setComposeTo(opts?.to ?? '');
    setComposeSubject(opts?.subject ?? '');
    setComposeBody(opts?.body ?? '');
    setComposeThreadId(opts?.threadId);
    setComposeOpen(true);
    setStatusMsg(null);
    setError(null);
  };

  const insertCarSpecs = () => {
    const snippet = [
      `MathVerse Vehicle Build: ${playerDesign.name}`,
      `- Engine Power: ${playerDesign.enginePower} kW`,
      `- Gear Ratio: ${playerDesign.gearRatio}:1`,
      `- Wheel Radius: ${playerDesign.wheelRadius} m`,
      `- Spoiler Angle: ${playerDesign.spoilerAngle}°`,
      `- Aero Drag (Cd): ${playerDesign.aeroDragCd}`,
      `- Tire Grip (μ): ${playerDesign.tireGrip}`,
      `- Top Speed: ${playerStats.topSpeedKmh} km/h`,
      `- 0–100 km/h: ${playerStats.zeroTo100s} s`,
      `- Predicted Lap: ${playerStats.estimatedLapTimeS.toFixed(2)} s`,
    ].join('\n');
    setComposeBody((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const insertRaceReport = () => {
    if (!latestResult) return;
    const snippet = [
      `MathVerse Race Report (${latestResult.won ? 'Victory' : 'Finished'})`,
      `- Driver: ${latestResult.playerName}`,
      `- Player Time: ${latestResult.playerTimeS.toFixed(2)} s`,
      `- Rival Time: ${latestResult.rivalTimeS.toFixed(2)} s`,
      `- Top Speed: ${latestResult.playerTopSpeedKmh} km/h`,
    ].join('\n');
    setComposeBody((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim()) {
      setError('Please enter a recipient email address.');
      return;
    }
    setPendingConfirm({
      type: 'send',
      to: composeTo.trim(),
      subject: composeSubject.trim() || '(No subject)',
      body: composeBody,
      threadId: composeThreadId,
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || !accessToken) return;
    setMutating(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (pendingConfirm.type === 'send') {
        await sendGmailMessage(accessToken, {
          to: pendingConfirm.to,
          subject: pendingConfirm.subject,
          body: pendingConfirm.body,
          threadId: pendingConfirm.threadId,
        });
        setComposeOpen(false);
        setStatusMsg(`Email sent to ${pendingConfirm.to}.`);
        setPendingConfirm(null);
        void fetchMessages();
      } else {
        await trashGmailMessage(accessToken, pendingConfirm.message.id);
        setMessages((prev) => prev.filter((m) => m.id !== pendingConfirm.message.id));
        if (selectedId === pendingConfirm.message.id) {
          setSelectedId(null);
          setDetail(null);
        }
        setStatusMsg(`Moved "${pendingConfirm.message.subject}" to Trash.`);
        setPendingConfirm(null);
      }
    } catch (err) {
      if (err instanceof GmailApiError && err.status === 401) {
        onTokenExpired();
      }
      setError(err instanceof Error ? err.message : 'Action failed.');
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  if (!accessToken) {
    return (
      <div className="mv-glass rounded-2xl border border-[#1d6fa8] p-8 sm:p-10 max-w-xl mx-auto text-center space-y-5 mt-6">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-sky-500/25 to-blue-600/25 border border-sky-400/50 flex items-center justify-center">
          <Mail className="w-7 h-7 text-sky-300" />
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-white">Connect Your Gmail</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Sign in with Google to view your inbox, search messages, send emails, and share your MathVerse car builds or race reports directly through Gmail.
          </p>
        </div>
        {error && (
          <div className="flex items-center gap-2 text-xs text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3.5 py-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
        <div className="pt-1">
          <GoogleSignInButton onClick={() => void handleConnect()} loading={connecting} />
        </div>
        <p className="text-[11px] text-slate-400">
          Your Gmail data is only accessed with your permission and never stored outside your session.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="mv-glass rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => openCompose()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold shadow-[0_0_16px_rgba(14,165,233,0.35)] cursor-pointer"
        >
          <PenSquare className="w-4 h-4" />
          Compose
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(searchInput);
          }}
          className="flex-1 min-w-[200px] flex items-center gap-2 bg-[#07152b] border border-[#1d6fa8]/60 rounded-lg px-3 py-1.5"
        >
          <Search className="w-4 h-4 text-sky-300 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Gmail messages..."
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveQuery('');
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={() => void fetchMessages()}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0c2034] hover:bg-[#12304d] border border-[#1b3d5b] text-xs text-sky-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          Refresh
        </button>

        {userEmail && (
          <span className="text-[11px] font-mono-num text-slate-300 hidden xl:inline truncate max-w-[220px]">
            {userEmail}
          </span>
        )}
      </div>

      {/* Label Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {LABEL_FILTERS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setLabelId(id)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
              labelId === id
                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                : 'bg-[#091a2d] border-[#183653] text-slate-300 hover:text-white hover:border-sky-500/50'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between gap-2 text-xs text-emerald-200 bg-emerald-950/60 border border-emerald-500/40 rounded-lg px-4 py-2">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-emerald-300 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 text-xs text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-lg px-4 py-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchMessages()}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[460px]">
        {/* Message List */}
        <div className="lg:col-span-5 mv-glass rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-sky-400/20 flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              {LABEL_FILTERS.find((l) => l.id === labelId)?.label ?? 'Messages'}
            </span>
            <span className="font-mono-num text-slate-400">{messages.length} loaded</span>
          </div>

          <div className="flex-1 overflow-y-auto mv-scroll divide-y divide-sky-400/10 max-h-[520px]">
            {loadingList ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="space-y-1.5 animate-pulse">
                    <div className="h-3 bg-sky-900/50 rounded w-1/3" />
                    <div className="h-3.5 bg-sky-900/40 rounded w-4/5" />
                    <div className="h-2.5 bg-sky-900/30 rounded w-full" />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <Mail className="w-8 h-8 mx-auto text-slate-500" />
                <p>No messages found in this view.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isSelected = msg.id === selectedId;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedId(msg.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/20 border-l-2 border-sky-400'
                        : 'hover:bg-[#103456]/45 border-l-2 border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`truncate ${
                          msg.isUnread ? 'font-bold text-white' : 'font-medium text-slate-300'
                        }`}
                      >
                        {formatSenderName(msg.from)}
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                        {formatShortDate(msg.date)}
                      </span>
                    </div>
                    <div
                      className={`text-xs truncate mt-0.5 ${
                        msg.isUnread ? 'font-semibold text-sky-200' : 'text-slate-200'
                      }`}
                    >
                      {msg.subject}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{msg.snippet}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Reader / Detail Pane */}
        <div className="lg:col-span-7 mv-glass rounded-2xl p-5 flex flex-col max-h-[565px]">
          {loadingDetail ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-5 bg-sky-900/50 rounded w-2/3" />
              <div className="h-3 bg-sky-900/40 rounded w-1/2" />
              <div className="h-px bg-sky-400/20 my-4" />
              <div className="h-3 bg-sky-900/30 rounded w-full" />
              <div className="h-3 bg-sky-900/30 rounded w-5/6" />
              <div className="h-3 bg-sky-900/30 rounded w-4/6" />
            </div>
          ) : !detail ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2 py-12">
              <Inbox className="w-9 h-9 text-slate-600" />
              <p>Select a message to read its contents.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-sky-400/20">
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-lg font-bold text-white break-words">
                    {detail.subject}
                  </h3>
                  <div className="text-xs text-slate-300">
                    <span className="text-slate-400">From:</span> {detail.from}
                  </div>
                  {detail.to && (
                    <div className="text-xs text-slate-400">
                      <span>To:</span> {detail.to}
                    </div>
                  )}
                  <div className="text-[11px] font-mono-num text-slate-400">{detail.date}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openCompose({
                        to: detail.from,
                        subject: detail.subject.startsWith('Re:') ? detail.subject : `Re: ${detail.subject}`,
                        body: `\n\n--- On ${detail.date}, ${detail.from} wrote ---\n${detail.bodyText.slice(0, 600)}`,
                        threadId: detail.threadId,
                      })
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-medium cursor-pointer"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ type: 'trash', message: detail })}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-xs font-medium cursor-pointer"
                    title="Move to Trash"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Trash
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto mv-scroll pt-4 text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                {detail.bodyText}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleRequestSend}
            className="w-full max-w-xl bg-[#091a2d] border border-[#1d6fa8] rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-sky-400/20 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <PenSquare className="w-4 h-4 text-sky-300" />
                New Message
              </h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <input
                type="email"
                required
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                placeholder="To (recipient@example.com)"
                className="w-full px-3 py-2 rounded-lg bg-[#050e20] border border-[#1b3d5b] focus:border-sky-400 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                placeholder="Subject"
                className="w-full px-3 py-2 rounded-lg bg-[#050e20] border border-[#1b3d5b] focus:border-sky-400 text-xs text-white focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={insertCarSpecs}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[11px] font-medium cursor-pointer"
                >
                  <Car className="w-3 h-3" />
                  Insert Car Specs
                </button>
                {latestResult && (
                  <button
                    type="button"
                    onClick={insertRaceReport}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-medium cursor-pointer"
                  >
                    <Trophy className="w-3 h-3" />
                    Insert Race Report
                  </button>
                )}
              </div>
              <textarea
                rows={8}
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                placeholder="Write your message..."
                className="w-full px-3 py-2 rounded-lg bg-[#050e20] border border-[#1b3d5b] focus:border-sky-400 text-xs text-white focus:outline-none resize-none"
              />
            </div>
            <div className="px-5 py-3 border-t border-sky-400/20 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#0c2034] hover:bg-[#13304d] text-xs text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Review & Send
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Explicit Confirmation Modal for Send / Trash */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md bg-[#091a2d] border border-[#1d6fa8] rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">
              {pendingConfirm.type === 'send' ? 'Send this email?' : 'Move email to Trash?'}
            </h3>
            {pendingConfirm.type === 'send' ? (
              <div className="text-xs text-slate-300 space-y-1.5">
                <p>
                  <span className="text-slate-400">To:</span>{' '}
                  <strong className="text-white">{pendingConfirm.to}</strong>
                </p>
                <p>
                  <span className="text-slate-400">Subject:</span>{' '}
                  <strong className="text-white">{pendingConfirm.subject}</strong>
                </p>
                <p className="pt-1 text-slate-400 line-clamp-3 whitespace-pre-wrap">
                  {pendingConfirm.body || '(Empty message body)'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                Move <strong className="text-white">"{pendingConfirm.message.subject}"</strong> from{' '}
                <strong className="text-white">{formatSenderName(pendingConfirm.message.from)}</strong> to your Gmail Trash?
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-lg bg-[#0c2034] hover:bg-[#13304d] text-xs text-slate-200 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                  pendingConfirm.type === 'send'
                    ? 'bg-[#078bdc] hover:bg-[#1aa0f0]'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {mutating
                  ? 'Working…'
                  : pendingConfirm.type === 'send'
                  ? 'Confirm Send'
                  : 'Confirm Move to Trash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
