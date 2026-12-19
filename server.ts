import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import {
  LICENSE_PROTECTION_ENABLED,
  computeInstallId,
  isHostAuthorized,
  normalizeHostname,
  parseAllowedHosts,
} from './src/security/licenseConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
const ALLOWED_THINKING = new Set(['low', 'medium', 'high']);

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface MpPlayerState {
  id: string;
  name: string;
  carName: string;
  paintHex: string;
  ready: boolean;
  progressPct: number;
  speedKmh: number;
}

interface MpRoomChat {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

interface MpRoom {
  id: string;
  name: string;
  trackId: string;
  status: 'waiting' | 'countdown' | 'racing';
  countdown: number;
  players: Map<string, MpPlayerState>;
  chat: MpRoomChat[];
}

function sanitizeLabel(raw: unknown, fallback: string, maxLen = 28): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function serializeRooms(rooms: Map<string, MpRoom>) {
  return Array.from(rooms.values()).map((r) => ({
    id: r.id,
    name: r.name,
    trackId: r.trackId,
    status: r.status,
    countdown: r.countdown,
    players: Array.from(r.players.values()),
    chat: r.chat.slice(-25),
  }));
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractApiError(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; message?: string; error?: { code?: number; message?: string } };
    const status = typeof anyErr.status === 'number' ? anyErr.status : anyErr.error?.code || 500;
    const message = anyErr.error?.message || anyErr.message || 'Gemini API request failed.';
    return { status: status >= 400 && status < 600 ? status : 500, message };
  }
  return { status: 500, message: String(err || 'Gemini API request failed.') };
}

const LICENSE_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const LICENSE_RATE_WINDOW_MS = 15 * 60 * 1000;
const LICENSE_RATE_MAX_FAILS = 10;

interface LicenseTokenPayload {
  host: string;
  installId: string;
  exp: number;
  nonce: string;
}

interface StoredClaimedKey {
  salt: Buffer;
  hash: Buffer;
}

const sessionSigningSecret =
  process.env.LICENSE_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
let claimedKeyRecord: StoredClaimedKey | null = null;
const failedVerifyAttempts = new Map<string, { count: number; resetAt: number }>();

function getRequestHost(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-host'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.headers.host || '';
  return normalizeHostname(String(raw));
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket.remoteAddress || 'unknown';
  return String(raw).split(',')[0].trim().slice(0, 64) || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = failedVerifyAttempts.get(ip);
  if (!entry || now >= entry.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= LICENSE_RATE_MAX_FAILS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedVerifyAttempts.get(ip);
  if (!entry || now >= entry.resetAt) {
    failedVerifyAttempts.set(ip, { count: 1, resetAt: now + LICENSE_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (failedVerifyAttempts.size > 500) {
    for (const [key, val] of failedVerifyAttempts.entries()) {
      if (now >= val.resetAt) failedVerifyAttempts.delete(key);
    }
  }
}

function clearFailedAttempts(ip: string): void {
  failedVerifyAttempts.delete(ip);
}

function hashScrypt(value: string, salt: Buffer): Buffer {
  return crypto.scryptSync(value, salt, 32);
}

function getEnvSecurityKey(): string {
  return process.env.LICENSE_SECURITY_KEY?.trim() || '';
}

function verifySubmittedKey(submittedKey: string): 'ok' | 'invalid' | 'needs_setup' {
  const envKey = getEnvSecurityKey();
  if (envKey) {
    // Derive fixed-length SHA-256 digests before timingSafeEqual so lengths never leak.
    const expected = crypto.createHash('sha256').update(envKey).digest();
    const actual = crypto.createHash('sha256').update(submittedKey).digest();
    return crypto.timingSafeEqual(expected, actual) ? 'ok' : 'invalid';
  }
  if (claimedKeyRecord) {
    const candidate = hashScrypt(submittedKey, claimedKeyRecord.salt);
    return crypto.timingSafeEqual(candidate, claimedKeyRecord.hash) ? 'ok' : 'invalid';
  }
  return 'needs_setup';
}

function signLicenseToken(payload: LicenseTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', sessionSigningSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyLicenseToken(
  authHeader: string | undefined,
  expectedHost: string
): LicenseTokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx >= token.length - 1) return null;

  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', sessionSigningSecret)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as LicenseTokenPayload;
    if (
      !parsed ||
      typeof parsed.host !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    if (normalizeHostname(parsed.host) !== expectedHost) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const allowedHosts = parseAllowedHosts(process.env.LICENSE_ALLOWED_HOSTS);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(getAiClient()) });
  });

  app.get('/api/license/status', (req, res) => {
    const host = getRequestHost(req);
    const installId = computeInstallId(host, String(req.headers['user-agent'] || ''));
    const hostAuthorized = isHostAuthorized(host, allowedHosts);
    const tokenPayload = verifyLicenseToken(req.headers.authorization, host);
    const unlocked = Boolean(tokenPayload);
    const hasEnvKey = Boolean(getEnvSecurityKey());
    const needsSetup = !hasEnvKey && !claimedKeyRecord;
    const canClaim = needsSetup && hostAuthorized;

    res.json({
      enabled: LICENSE_PROTECTION_ENABLED,
      mode: 'server',
      authorized: !LICENSE_PROTECTION_ENABLED || hostAuthorized || unlocked,
      hostAuthorized,
      unlocked,
      needsSetup,
      canClaim,
      hasEnvKey,
      host,
      installId,
      allowedHostCount: allowedHosts.length,
    });
  });

  app.post('/api/license/verify', (req, res) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many invalid attempts. Wait ${rate.retryAfterSec} seconds and try again.`,
      });
      return;
    }

    const rawKey = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (!rawKey || rawKey.length > 256) {
      res.status(400).json({ error: 'Enter a valid security key.' });
      return;
    }

    const result = verifySubmittedKey(rawKey);
    if (result === 'needs_setup') {
      res.status(409).json({
        error: 'No security key is configured yet. Set LICENSE_SECURITY_KEY on the server or claim it from an authorized host.',
        needsSetup: true,
      });
      return;
    }

    if (result !== 'ok') {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Invalid security key. Access remains locked.' });
      return;
    }

    clearFailedAttempts(ip);
    const host = getRequestHost(req);
    const installId = computeInstallId(host, String(req.headers['user-agent'] || ''));
    const exp = Date.now() + LICENSE_TOKEN_TTL_MS;
    const token = signLicenseToken({
      host,
      installId,
      exp,
      nonce: crypto.randomUUID().slice(0, 12),
    });

    res.json({
      unlocked: true,
      token,
      expiresAt: exp,
      host,
      installId,
    });
  });

  app.post('/api/license/claim', (req, res) => {
    const host = getRequestHost(req);
    if (!isHostAuthorized(host, allowedHosts)) {
      res.status(403).json({
        error: 'A security key can only be created from an authorized host or via LICENSE_SECURITY_KEY.',
      });
      return;
    }

    if (getEnvSecurityKey() || claimedKeyRecord) {
      res.status(409).json({
        error: 'A security key is already configured for this server.',
      });
      return;
    }

    const rawKey = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (rawKey.length < 8 || rawKey.length > 128) {
      res.status(400).json({
        error: 'Choose a security key between 8 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16);
    const hash = hashScrypt(rawKey, salt);
    claimedKeyRecord = { salt, hash };

    const installId = computeInstallId(host, String(req.headers['user-agent'] || ''));
    const exp = Date.now() + LICENSE_TOKEN_TTL_MS;
    const token = signLicenseToken({
      host,
      installId,
      exp,
      nonce: crypto.randomUUID().slice(0, 12),
    });

    res.json({
      unlocked: true,
      claimed: true,
      token,
      expiresAt: exp,
      host,
      installId,
    });
  });

  app.post('/api/license/lock', (_req, res) => {
    res.json({ ok: true, unlocked: false });
  });

  app.post('/api/chat', async (req, res) => {
    if (LICENSE_PROTECTION_ENABLED) {
      const host = getRequestHost(req);
      const hostAuthorized = isHostAuthorized(host, allowedHosts);
      const validToken = verifyLicenseToken(req.headers.authorization, host);
      if (!hostAuthorized && !validToken) {
        res.status(403).json({
          error: 'This installation is not authorized. Enter a valid security key to unlock access.',
        });
        return;
      }
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Check the Secrets panel in Settings.',
      });
      return;
    }

    const body = req.body as {
      messages?: ChatMessageInput[];
      model?: string;
      thinkingLevel?: string;
      systemInstruction?: string;
      stream?: boolean;
    };

    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages = rawMessages
      .filter(
        (m): m is ChatMessageInput =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-30);

    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Provide at least one user message.' });
      return;
    }

    const model =
      typeof body?.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : 'gemini-4-hydrogen';

    const thinkingLevel =
      model === 'gemini-4-hydrogen' &&
      typeof body?.thinkingLevel === 'string' &&
      ALLOWED_THINKING.has(body.thinkingLevel)
        ? (body.thinkingLevel as 'low' | 'medium' | 'high')
        : undefined;

    const systemInstruction =
      typeof body?.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim().slice(0, 4000)
        : 'You are the MathVerse AI Race Engineer and Mathematics Tutor. Be concise, accurate, and practical.';

    const input =
      messages.length === 1
        ? messages[0].text
        : messages.map((m) => ({
            type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: m.text }],
          }));

    const wantStream = body?.stream !== false;

    if (wantStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      try {
        const stream = await ai.interactions.create({
          model,
          input,
          system_instruction: systemInstruction,
          ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
          stream: true,
          store: false,
        });

        for await (const event of stream) {
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
          }
        }
        res.write(`data: ${JSON.stringify({ type: 'done', model })}\n\n`);
        res.end();
      } catch (err) {
        const { message } = extractApiError(err);
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        res.end();
      }
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
        store: false,
      });
      res.json({
        text: interaction.output_text ?? '',
        model,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  const rooms = new Map<string, MpRoom>([
    [
      'alpine-gp-open',
      {
        id: 'alpine-gp-open',
        name: 'Alpine Grand Prix Open',
        trackId: 'gp',
        status: 'waiting',
        countdown: 0,
        players: new Map(),
        chat: [
          {
            id: 'sys-1',
            sender: 'Race Control',
            text: 'Welcome to MathVerse Multiplayer! Join a room or create a new grid.',
            ts: Date.now(),
          },
        ],
      },
    ],
  ]);

  const clientMeta = new Map<WebSocket, { clientId: string; roomId: string | null }>();

  const broadcastLobby = () => {
    const payload = JSON.stringify({ type: 'lobby:state', rooms: serializeRooms(rooms) });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  const leaveCurrentRoom = (ws: WebSocket) => {
    const meta = clientMeta.get(ws);
    if (!meta || !meta.roomId) return;
    const room = rooms.get(meta.roomId);
    if (room) {
      room.players.delete(meta.clientId);
      if (room.players.size === 0 && room.id !== 'alpine-gp-open') {
        rooms.delete(room.id);
      }
    }
    meta.roomId = null;
  };

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID().slice(0, 8);
    clientMeta.set(ws, { clientId, roomId: null });

    ws.send(JSON.stringify({ type: 'welcome', clientId, rooms: serializeRooms(rooms) }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        const meta = clientMeta.get(ws);
        if (!meta) return;

        if (msg.type === 'room:create') {
          if (rooms.size >= 24) return;
          leaveCurrentRoom(ws);
          const roomId = `room-${crypto.randomUUID().slice(0, 6)}`;
          const roomName = sanitizeLabel(msg.roomName, 'Custom Engineering Grid', 32);
          const trackId = sanitizeLabel(msg.trackId, 'gp', 12);
          const room: MpRoom = {
            id: roomId,
            name: roomName,
            trackId,
            status: 'waiting',
            countdown: 0,
            players: new Map(),
            chat: [{ id: crypto.randomUUID().slice(0, 6), sender: 'Race Control', text: `Grid "${roomName}" opened.`, ts: Date.now() }],
          };
          room.players.set(meta.clientId, {
            id: meta.clientId,
            name: sanitizeLabel(msg.playerName, `Driver-${meta.clientId.slice(0, 4)}`, 20),
            carName: sanitizeLabel(msg.carName, 'GT3 Prototype', 24),
            paintHex: typeof msg.paintHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.paintHex) ? msg.paintHex : '#38bdf8',
            ready: true,
            progressPct: 0,
            speedKmh: 0,
          });
          rooms.set(roomId, room);
          meta.roomId = roomId;
          broadcastLobby();
        } else if (msg.type === 'room:join') {
          const targetId = typeof msg.roomId === 'string' ? msg.roomId : '';
          const room = rooms.get(targetId);
          if (!room || room.players.size >= 12) return;
          leaveCurrentRoom(ws);
          room.players.set(meta.clientId, {
            id: meta.clientId,
            name: sanitizeLabel(msg.playerName, `Driver-${meta.clientId.slice(0, 4)}`, 20),
            carName: sanitizeLabel(msg.carName, 'GT3 Prototype', 24),
            paintHex: typeof msg.paintHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.paintHex) ? msg.paintHex : '#38bdf8',
            ready: false,
            progressPct: 0,
            speedKmh: 0,
          });
          meta.roomId = targetId;
          broadcastLobby();
        } else if (msg.type === 'room:leave') {
          leaveCurrentRoom(ws);
          broadcastLobby();
        } else if (msg.type === 'player:ready' && meta.roomId) {
          const room = rooms.get(meta.roomId);
          const player = room?.players.get(meta.clientId);
          if (player) {
            player.ready = Boolean(msg.ready);
            broadcastLobby();
          }
        } else if (msg.type === 'room:start' && meta.roomId) {
          const room = rooms.get(meta.roomId);
          if (room && room.status === 'waiting') {
            room.status = 'racing';
            room.countdown = 0;
            room.chat.push({
              id: crypto.randomUUID().slice(0, 6),
              sender: 'Race Control',
              text: 'Lights out! Synchronized telemetry live.',
              ts: Date.now(),
            });
            broadcastLobby();
          }
        } else if (msg.type === 'player:telemetry' && meta.roomId) {
          const room = rooms.get(meta.roomId);
          const player = room?.players.get(meta.clientId);
          if (player) {
            const p = Number(msg.progressPct);
            const s = Number(msg.speedKmh);
            if (Number.isFinite(p)) player.progressPct = Math.max(0, Math.min(100, p));
            if (Number.isFinite(s)) player.speedKmh = Math.max(0, Math.min(480, Math.round(s)));
            broadcastLobby();
          }
        } else if (msg.type === 'room:chat' && meta.roomId) {
          const room = rooms.get(meta.roomId);
          const player = room?.players.get(meta.clientId);
          const text = sanitizeLabel(msg.text, '', 160);
          if (room && player && text) {
            room.chat.push({
              id: crypto.randomUUID().slice(0, 6),
              sender: player.name,
              text,
              ts: Date.now(),
            });
            if (room.chat.length > 35) room.chat.shift();
            broadcastLobby();
          }
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      clientMeta.delete(ws);
      broadcastLobby();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

