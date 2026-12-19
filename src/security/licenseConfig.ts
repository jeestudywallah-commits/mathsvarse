/**
 * Modular license & copy-protection configuration for MathVerse.
 *
 * Flip LICENSE_PROTECTION_ENABLED to false to disable the authorization gate.
 * Flip LICENSE_ANTI_COPY_ENABLED to false to disable right-click / copy / shortcut deterrents.
 *
 * IMPORTANT: Never put a plaintext security key in this file.
 * - Full-stack/server deployments: set LICENSE_SECURITY_KEY in environment / Secrets.
 * - Static-only deployments (e.g. Netlify): set VITE_LICENSE_KEY_HASH to the SHA-256 hex
 *   digest of "<salt>:<your-key>" (default salt below) so the raw key is not shipped in source.
 */

export const LICENSE_PROTECTION_ENABLED = true;
export const LICENSE_ANTI_COPY_ENABLED = true;

/** Default public salt used only for the optional static-build SHA-256 hash fallback. */
export const STATIC_KEY_HASH_SALT = 'mathverse-license-v1';

/**
 * Hosts recognized as authorized original installations.
 * Entries starting with "." match subdomains (e.g. ".run.app" matches "foo.run.app").
 * Entries without a leading dot require an exact hostname match.
 * Add extra deployments via LICENSE_ALLOWED_HOSTS (server) or VITE_LICENSE_ALLOWED_HOSTS (client).
 */
export const DEFAULT_ALLOWED_HOSTS: readonly string[] = [
  'localhost',
  '127.0.0.1',
  '.run.app',
  'mathsverse1.netlify.app',
];

export interface ShortcutEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface TargetElementLike {
  tagName?: string;
  isContentEditable?: boolean;
  closest?: (selector: string) => unknown;
}

/** Normalize a raw host header or hostname string (strips port, brackets, whitespace, trailing dot). */
export function normalizeHostname(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  let value = raw.split(',')[0].trim().toLowerCase();
  if (!value) return '';

  // Strip protocol if accidentally provided
  value = value.replace(/^https?:\/\//, '');
  // Strip path/query/hash
  value = value.split('/')[0].split('?')[0].split('#')[0];

  if (value.startsWith('[')) {
    const closeIdx = value.indexOf(']');
    if (closeIdx > 1) {
      return value.slice(1, closeIdx);
    }
  }

  // Strip port (IPv4 or hostname)
  const colonIdx = value.lastIndexOf(':');
  if (colonIdx > 0 && value.indexOf(':') === colonIdx) {
    value = value.slice(0, colonIdx);
  }

  return value.replace(/\.+$/, '');
}

/** Parse comma-separated allowed host entries into normalized patterns. */
export function parseAllowedHosts(
  extraCsv: string | null | undefined,
  defaults: readonly string[] = DEFAULT_ALLOWED_HOSTS
): string[] {
  const combined = new Set<string>();
  for (const item of defaults) {
    const cleaned = normalizeHostPattern(item);
    if (cleaned) combined.add(cleaned);
  }
  if (extraCsv && typeof extraCsv === 'string') {
    for (const part of extraCsv.split(',')) {
      const cleaned = normalizeHostPattern(part);
      if (cleaned) combined.add(cleaned);
    }
  }
  return Array.from(combined);
}

function normalizeHostPattern(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('*.')) {
    const base = normalizeHostname(trimmed.slice(2));
    return base ? `.${base}` : '';
  }
  if (trimmed.startsWith('.')) {
    const base = normalizeHostname(trimmed.slice(1));
    return base ? `.${base}` : '';
  }
  return normalizeHostname(trimmed);
}

/**
 * Checks whether `hostname` matches the allowed host list.
 * Subdomain patterns (".example.com") strictly require a dot boundary so
 * "example.com.evil.com" or "notexample.com" are rejected.
 */
export function isHostAuthorized(
  hostname: string | null | undefined,
  allowedPatterns: readonly string[] = DEFAULT_ALLOWED_HOSTS
): boolean {
  const host = normalizeHostname(hostname);
  if (!host) return false;

  for (const rawPattern of allowedPatterns) {
    const pattern = normalizeHostPattern(rawPattern);
    if (!pattern) continue;

    if (pattern.startsWith('.')) {
      const bare = pattern.slice(1);
      if (host === bare || host.endsWith(pattern)) {
        return true;
      }
    } else if (host === pattern) {
      return true;
    }
  }

  return false;
}

/**
 * Query parameter helper used to preview/test the lock screen on an authorized host.
 * Intentionally only ever forces the gate INTO the locked state (never bypasses it).
 */
export function isForcedLockPreview(search: string | null | undefined): boolean {
  if (!search || typeof search !== 'string') return false;
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const val = (params.get('verify_lock') || params.get('license') || '').toLowerCase();
    return val === '1' || val === 'true' || val === 'lock' || val === 'locked';
  } catch {
    return false;
  }
}

/**
 * Deterministic short install fingerprint (FNV-1a 32-bit hex) displayed on the
 * lock screen and license badge. Not a secret—used to identify the current instance.
 */
export function computeInstallId(origin: string, extra = ''): string {
  const input = `${normalizeHostname(origin) || 'unknown'}|${extra.slice(0, 80)}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `MV-${hex.slice(0, 4)}-${hex.slice(4)}`;
}

/** Constant-time string comparison for fixed-length hex digests in browser JS. */
export function constantTimeHexEqual(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (left.length === 0 || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

/** Compute salted SHA-256 hex digest in browser/Node environments with Web Crypto. */
export async function hashClientKeyHex(
  key: string,
  salt: string = STATIC_KEY_HASH_SALT
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Secure hashing is unavailable in this browser.');
  }
  const data = new TextEncoder().encode(`${salt}:${key.trim()}`);
  const digest = await subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Returns true when an event target is a legitimate editable control or opt-in copy zone. */
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as TargetElementLike;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (typeof el.closest === 'function') {
    try {
      if (
        el.closest(
          'input, textarea, select, [contenteditable="true"], [data-allow-copy], [data-allow-select]'
        )
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Returns true if the keyboard shortcut should be deterred on protected views.
 * Never blocks shortcuts inside editable fields, and never blocks standard gameplay keys.
 */
export function isBlockedCopyShortcut(
  event: ShortcutEventLike,
  target?: unknown
): boolean {
  if (isEditableTarget(target)) return false;

  const key = (event.key || '').toLowerCase();
  const primaryMod = Boolean(event.ctrlKey || event.metaKey);

  // F12 DevTools
  if (key === 'f12') return true;

  // DevTools shortcuts: Ctrl/Cmd + Shift + I / J / C
  if (primaryMod && event.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
    return true;
  }

  // Safari DevTools: Cmd + Option + I / J / U / C
  if (event.metaKey && event.altKey && (key === 'i' || key === 'j' || key === 'u' || key === 'c')) {
    return true;
  }

  // Common copy/source/save/print shortcuts (without Shift/Alt so game combos stay safe)
  if (primaryMod && !event.shiftKey && !event.altKey) {
    if (key === 'c' || key === 'x' || key === 'u' || key === 's' || key === 'p') {
      return true;
    }
  }

  return false;
}

/** Build a non-secret static unlock receipt string tied to hostname + digest prefix. */
export function getStaticUnlockStorageKey(hostname: string): string {
  return `mathverse.license.static.${normalizeHostname(hostname) || 'default'}`;
}
