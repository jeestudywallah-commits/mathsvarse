export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  labelIds: string[];
  isUnread: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

export interface GmailLabel {
  id: string;
  name: string;
  type?: string;
}

export class GmailApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GmailApiError';
    this.status = status;
  }
}

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function gmailFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GMAIL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let message = `Gmail request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        message = data.error.message;
      }
    } catch {
      // Keep default status message
    }
    throw new GmailApiError(res.status, message);
  }

  return res.json() as Promise<T>;
}

function getHeader(
  headers: { name?: string; value?: string }[] | undefined,
  name: string
): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return match?.value ?? '';
}

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

function extractPlainText(payload: GmailPayloadPart | undefined): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractPlainText(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return '';
}

export async function listGmailLabels(accessToken: string): Promise<GmailLabel[]> {
  const data = await gmailFetch<{ labels?: GmailLabel[] }>(accessToken, '/labels');
  return data.labels ?? [];
}

export async function listGmailMessages(
  accessToken: string,
  options: { maxResults?: number; query?: string; labelId?: string } = {}
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options.maxResults ?? 20));
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }
  if (options.labelId && options.labelId !== 'ALL') {
    params.set('labelIds', options.labelId);
  }

  const list = await gmailFetch<{ messages?: { id: string; threadId: string }[] }>(
    accessToken,
    `/messages?${params.toString()}`
  );

  const refs = list.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map(async (ref) => {
      const msg = await gmailFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: { name?: string; value?: string }[] };
      }>(
        accessToken,
        `/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`
      );
      const headers = msg.payload?.headers;
      const labelIds = msg.labelIds ?? [];
      return {
        id: msg.id,
        threadId: msg.threadId,
        subject: getHeader(headers, 'Subject') || '(No subject)',
        from: getHeader(headers, 'From') || 'Unknown sender',
        to: getHeader(headers, 'To'),
        date: getHeader(headers, 'Date'),
        snippet: msg.snippet ?? '',
        labelIds,
        isUnread: labelIds.includes('UNREAD'),
      } satisfies GmailMessageSummary;
    })
  );

  return details;
}

export async function getGmailMessage(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const msg = await gmailFetch<{
    id: string;
    threadId: string;
    snippet?: string;
    labelIds?: string[];
    payload?: GmailPayloadPart & { headers?: { name?: string; value?: string }[] };
  }>(accessToken, `/messages/${encodeURIComponent(messageId)}?format=full`);

  const headers = msg.payload?.headers;
  const labelIds = msg.labelIds ?? [];
  const extracted = extractPlainText(msg.payload);

  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: getHeader(headers, 'Subject') || '(No subject)',
    from: getHeader(headers, 'From') || 'Unknown sender',
    to: getHeader(headers, 'To'),
    date: getHeader(headers, 'Date'),
    snippet: msg.snippet ?? '',
    labelIds,
    isUnread: labelIds.includes('UNREAD'),
    bodyText: extracted || msg.snippet || '(No message content)',
  };
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string; threadId?: string }
): Promise<{ id: string; threadId: string }> {
  const safeTo = params.to.replace(/[\r\n]/g, '').trim();
  const safeSubject = params.subject.replace(/[\r\n]/g, '').trim();
  if (!safeTo) {
    throw new Error('Recipient email address is required.');
  }

  const lines = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject || '(No subject)'}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ];
  const raw = encodeBase64Url(lines.join('\r\n'));

  const payload: { raw: string; threadId?: string } = { raw };
  if (params.threadId) {
    payload.threadId = params.threadId;
  }

  return gmailFetch<{ id: string; threadId: string }>(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/trash`, {
    method: 'POST',
  });
}
