import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  LICENSE_ANTI_COPY_ENABLED,
  LICENSE_PROTECTION_ENABLED,
  computeInstallId,
  constantTimeHexEqual,
  getStaticUnlockStorageKey,
  hashClientKeyHex,
  isForcedLockPreview,
  isHostAuthorized,
  normalizeHostname,
  parseAllowedHosts,
} from '../security/licenseConfig';
import { useAntiCopyDeterrents } from '../security/useAntiCopyDeterrents';

interface LicenseGateProps {
  children: React.ReactNode;
}

type GateMode = 'server' | 'static';

interface GateState {
  checking: boolean;
  mode: GateMode;
  host: string;
  installId: string;
  hostAuthorized: boolean;
  unlocked: boolean;
  needsSetup: boolean;
  canClaim: boolean;
  hasEnvKey: boolean;
  forcePreviewLocked: boolean;
  error: string | null;
}

interface StaticReceipt {
  host: string;
  digestPrefix: string;
  unlockedAt: number;
}

const STATIC_KEY_HASH = (import.meta.env.VITE_LICENSE_KEY_HASH || '').trim().toLowerCase();
const STATIC_ALLOWED_HOSTS = parseAllowedHosts(import.meta.env.VITE_LICENSE_ALLOWED_HOSTS);

function readStaticReceipt(host: string, expectedHash: string): boolean {
  if (!expectedHash) return false;
  try {
    const raw = window.localStorage.getItem(getStaticUnlockStorageKey(host));
    if (!raw) return false;
    const parsed = JSON.parse(raw) as StaticReceipt;
    return (
      parsed &&
      normalizeHostname(parsed.host) === normalizeHostname(host) &&
      typeof parsed.digestPrefix === 'string' &&
      constantTimeHexEqual(parsed.digestPrefix, expectedHash.slice(0, 16))
    );
  } catch {
    return false;
  }
}

function saveStaticReceipt(host: string, expectedHash: string): void {
  try {
    const receipt: StaticReceipt = {
      host: normalizeHostname(host),
      digestPrefix: expectedHash.slice(0, 16),
      unlockedAt: Date.now(),
    };
    window.localStorage.setItem(getStaticUnlockStorageKey(host), JSON.stringify(receipt));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

function clearStaticReceipt(host: string): void {
  try {
    window.localStorage.removeItem(getStaticUnlockStorageKey(host));
  } catch {
    // Ignore
  }
}

export function LicenseGate({ children }: LicenseGateProps) {
  const initialHost = useMemo(
    () => (typeof window !== 'undefined' ? normalizeHostname(window.location.hostname) : ''),
    []
  );
  const initialInstallId = useMemo(
    () =>
      typeof window !== 'undefined'
        ? computeInstallId(initialHost, navigator.userAgent)
        : 'MV-0000-0000',
    [initialHost]
  );
  const initialPreviewLock = useMemo(
    () => (typeof window !== 'undefined' ? isForcedLockPreview(window.location.search) : false),
    []
  );

  // Server-issued bearer token kept strictly in JS memory (not localStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [confirmKeyInput, setConfirmKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showBadgePanel, setShowBadgePanel] = useState(false);

  const [state, setState] = useState<GateState>({
    checking: LICENSE_PROTECTION_ENABLED,
    mode: 'server',
    host: initialHost,
    installId: initialInstallId,
    hostAuthorized: false,
    unlocked: false,
    needsSetup: false,
    canClaim: false,
    hasEnvKey: false,
    forcePreviewLocked: initialPreviewLock,
    error: null,
  });

  const { notice: copyNotice } = useAntiCopyDeterrents(
    LICENSE_PROTECTION_ENABLED && LICENSE_ANTI_COPY_ENABLED
  );

  const evaluateLicense = useCallback(
    async (tokenOverride?: string | null) => {
      if (!LICENSE_PROTECTION_ENABLED) {
        setState((prev) => ({
          ...prev,
          checking: false,
          hostAuthorized: true,
          unlocked: true,
          forcePreviewLocked: false,
          error: null,
        }));
        return;
      }

      const activeToken = tokenOverride ?? null;

      try {
        const res = await fetch('/api/license/status', {
          method: 'GET',
          headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : undefined,
          cache: 'no-store',
        });

        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as {
            host?: string;
            installId?: string;
            hostAuthorized?: boolean;
            unlocked?: boolean;
            needsSetup?: boolean;
            canClaim?: boolean;
            hasEnvKey?: boolean;
          };

          setState((prev) => ({
            ...prev,
            checking: false,
            mode: 'server',
            host: data.host || initialHost,
            installId: data.installId || initialInstallId,
            hostAuthorized: Boolean(data.hostAuthorized),
            unlocked: Boolean(data.unlocked),
            needsSetup: Boolean(data.needsSetup),
            canClaim: Boolean(data.canClaim),
            hasEnvKey: Boolean(data.hasEnvKey),
            error: null,
          }));
          return;
        }
      } catch {
        // Static hosting fallback (e.g. Netlify where server.ts is not running)
      }

      const clientHostAuthorized = isHostAuthorized(initialHost, STATIC_ALLOWED_HOSTS);
      const staticUnlocked = readStaticReceipt(initialHost, STATIC_KEY_HASH);

      setState((prev) => ({
        ...prev,
        checking: false,
        mode: 'static',
        host: initialHost,
        installId: initialInstallId,
        hostAuthorized: clientHostAuthorized,
        unlocked: staticUnlocked,
        needsSetup: !STATIC_KEY_HASH,
        canClaim: false,
        hasEnvKey: Boolean(STATIC_KEY_HASH),
        error: null,
      }));
    },
    [initialHost, initialInstallId]
  );

  useEffect(() => {
    void evaluateLicense(null);
  }, [evaluateLicense]);

  const isLocked =
    LICENSE_PROTECTION_ENABLED &&
    !state.checking &&
    (state.forcePreviewLocked ? !state.unlocked : !state.hostAuthorized && !state.unlocked);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setState((prev) => ({ ...prev, error: 'Please enter the security key.' }));
      return;
    }

    setSubmitting(true);
    setState((prev) => ({ ...prev, error: null }));

    try {
      if (state.mode === 'server') {
        const res = await fetch('/api/license/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: trimmed }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          unlocked?: boolean;
          token?: string;
          needsSetup?: boolean;
          error?: string;
        };

        if (!res.ok || !data.unlocked || !data.token) {
          setState((prev) => ({
            ...prev,
            needsSetup: Boolean(data.needsSetup) || prev.needsSetup,
            error: data.error || 'Invalid security key. Access remains locked.',
          }));
          return;
        }

        setSessionToken(data.token);
        setKeyInput('');
        setState((prev) => ({
          ...prev,
          unlocked: true,
          needsSetup: false,
          canClaim: false,
          error: null,
        }));
      } else {
        if (!STATIC_KEY_HASH) {
          setState((prev) => ({
            ...prev,
            error:
              'No static security key hash is configured. Set VITE_LICENSE_KEY_HASH before deploying a static build.',
          }));
          return;
        }
        const computed = await hashClientKeyHex(trimmed);
        if (!constantTimeHexEqual(computed, STATIC_KEY_HASH)) {
          setState((prev) => ({
            ...prev,
            error: 'Invalid security key. Access remains locked.',
          }));
          return;
        }
        saveStaticReceipt(state.host, STATIC_KEY_HASH);
        setKeyInput('');
        setState((prev) => ({
          ...prev,
          unlocked: true,
          error: null,
        }));
      }
    } catch {
      setState((prev) => ({
        ...prev,
        error: 'Unable to verify the security key right now. Please try again.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirstRunClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (trimmed.length < 8) {
      setState((prev) => ({
        ...prev,
        error: 'Choose a security key with at least 8 characters.',
      }));
      return;
    }
    if (trimmed !== confirmKeyInput.trim()) {
      setState((prev) => ({
        ...prev,
        error: 'The two security keys do not match.',
      }));
      return;
    }

    setSubmitting(true);
    setState((prev) => ({ ...prev, error: null }));

    try {
      const res = await fetch('/api/license/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        unlocked?: boolean;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.unlocked || !data.token) {
        setState((prev) => ({
          ...prev,
          error: data.error || 'Could not save the security key.',
        }));
        return;
      }

      setSessionToken(data.token);
      setKeyInput('');
      setConfirmKeyInput('');
      setState((prev) => ({
        ...prev,
        unlocked: true,
        needsSetup: false,
        canClaim: false,
        error: null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        error: 'Unable to reach the server to save the security key.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndLock = async () => {
    setShowBadgePanel(false);
    setSessionToken(null);
    clearStaticReceipt(state.host);
    setKeyInput('');
    setConfirmKeyInput('');

    if (state.mode === 'server') {
      try {
        await fetch('/api/license/lock', { method: 'POST' });
      } catch {
        // Ignore network errors while locking UI
      }
    }

    setState((prev) => ({
      ...prev,
      unlocked: false,
      forcePreviewLocked: true,
      error: null,
    }));
  };

  const handleReturnToAuthorizedCheck = () => {
    setState((prev) => ({
      ...prev,
      forcePreviewLocked: false,
      error: null,
    }));
  };

  if (state.checking) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#061024] text-slate-200">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-sky-400/25 border-t-sky-400" />
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-sky-300/80">
            Verifying installation license
          </p>
        </div>
      </div>
    );
  }

  if (isLocked) {
    const canClaimOnServer = state.mode === 'server' && state.canClaim;

    return (
      <div
        className="flex min-h-full w-full items-center justify-center bg-[#061024] px-4 py-8 text-slate-100"
        data-license-state="locked"
      >
        <div className="w-full max-w-md rounded-xl border border-sky-400/35 bg-[#0b1b38] p-6 shadow-2xl shadow-black/60 sm:p-7">
          <div className="mb-5 flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-300">
              {canClaimOnServer ? (
                <KeyRound className="h-5 w-5" />
              ) : (
                <ShieldAlert className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-300">
                MathVerse Copy Protection
              </p>
              <h1 className="font-display mt-0.5 text-xl font-bold tracking-tight text-white">
                {canClaimOnServer
                  ? 'Set Installation Security Key'
                  : 'Unauthorized Installation'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {canClaimOnServer
                  ? 'No security key has been set for this server yet. Create a key now to protect copied deployments.'
                  : 'This copy is running outside the authorized hosts. Enter the valid security key to unlock access.'}
              </p>
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg border border-slate-700/80 bg-[#061024]/90 p-3 font-mono text-[11px]">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Current Host
              </div>
              <div className="mt-0.5 truncate text-slate-100" title={state.host || 'unknown'}>
                {state.host || 'unknown'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Install ID
              </div>
              <div className="mt-0.5 truncate text-sky-300">{state.installId}</div>
            </div>
            <div className="col-span-2 mt-1 border-t border-slate-800 pt-2 text-[10px] text-slate-400">
              Verification mode:{' '}
              <span className="text-slate-200">
                {state.mode === 'server' ? 'Server-side check' : 'Static client hash check'}
              </span>
              {state.forcePreviewLocked && state.hostAuthorized ? (
                <span className="ml-2 text-amber-300">(Lock test preview)</span>
              ) : null}
            </div>
          </div>

          {state.error ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{state.error}</span>
            </div>
          ) : null}

          <form
            onSubmit={canClaimOnServer ? handleFirstRunClaim : handleUnlockSubmit}
            className="space-y-3.5"
          >
            <div>
              <label
                htmlFor="mv-license-key"
                className="mb-1.5 block text-xs font-medium text-slate-200"
              >
                {canClaimOnServer ? 'New Security Key (min 8 chars)' : 'Security Key'}
              </label>
              <div className="relative">
                <input
                  id="mv-license-key"
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  placeholder={
                    canClaimOnServer ? 'Create a strong key…' : 'Enter security key…'
                  }
                  className="w-full rounded-lg border border-slate-600/80 bg-[#061024] px-3 py-2.5 pr-10 font-mono text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/25"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Hide security key' : 'Show security key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-100"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {canClaimOnServer ? (
              <div>
                <label
                  htmlFor="mv-license-key-confirm"
                  className="mb-1.5 block text-xs font-medium text-slate-200"
                >
                  Confirm Security Key
                </label>
                <input
                  id="mv-license-key-confirm"
                  type={showKey ? 'text' : 'password'}
                  value={confirmKeyInput}
                  onChange={(e) => setConfirmKeyInput(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Re-enter security key…"
                  className="w-full rounded-lg border border-slate-600/80 bg-[#061024] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/25"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {submitting
                ? 'Verifying…'
                : canClaimOnServer
                  ? 'Save Key & Unlock'
                  : 'Unlock Application'}
            </button>
          </form>

          {state.forcePreviewLocked && state.hostAuthorized && !initialPreviewLock ? (
            <button
              type="button"
              onClick={handleReturnToAuthorizedCheck}
              className="mt-3 w-full rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Return to authorized host
            </button>
          ) : null}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
            Configure permanent keys via <span className="font-mono text-slate-300">LICENSE_SECURITY_KEY</span>{' '}
            and authorize new domains via{' '}
            <span className="font-mono text-slate-300">LICENSE_ALLOWED_HOSTS</span>.
          </p>
        </div>

        {copyNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 left-1/2 z-[120] -translate-x-1/2 rounded-md border border-sky-400/40 bg-[#0b1b38] px-3 py-1.5 text-xs font-medium text-sky-100 shadow-lg"
          >
            {copyNotice}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full" data-license-state="authorized">
      {children}

      {LICENSE_PROTECTION_ENABLED ? (
        <div className="pointer-events-none fixed bottom-2.5 right-3 z-[90] flex flex-col items-end gap-2">
          {showBadgePanel ? (
            <div className="pointer-events-auto w-72 rounded-lg border border-sky-400/40 bg-[#0a1832] p-3.5 text-xs text-slate-200 shadow-xl shadow-black/60">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>Licensed Installation</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBadgePanel(false)}
                  aria-label="Close license details"
                  className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded border border-slate-700/80 bg-[#061024] p-2.5 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Status</span>
                  <span className="text-emerald-300">
                    {state.unlocked ? 'Unlocked via key' : 'Authorized host'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Host</span>
                  <span className="max-w-[145px] truncate text-slate-100" title={state.host}>
                    {state.host || 'unknown'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Install ID</span>
                  <span className="text-sky-300">{state.installId}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Mode</span>
                  <span className="text-slate-200">
                    {state.mode === 'server' ? 'Server API' : 'Static fallback'}
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetAndLock()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
                >
                  <Lock className="h-3 w-3" />
                  Lock / Test Key
                </button>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setShowBadgePanel((prev) => !prev)}
            className="pointer-events-auto flex items-center gap-1.5 rounded border border-sky-400/30 bg-[#0a1832]/90 px-2 py-1 text-[10px] font-medium tracking-wide text-slate-200/90 shadow-md transition hover:border-sky-400/60 hover:text-white"
            title="View license and authorization details"
          >
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            <span>Licensed · MathVerse</span>
          </button>
        </div>
      ) : null}

      {copyNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-10 left-1/2 z-[120] -translate-x-1/2 rounded-md border border-sky-400/40 bg-[#0b1b38] px-3 py-1.5 text-xs font-medium text-sky-100 shadow-lg"
        >
          {copyNotice}
        </div>
      ) : null}
    </div>
  );
}
