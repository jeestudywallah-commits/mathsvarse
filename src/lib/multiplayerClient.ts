export interface MpPlayerInfo {
  id: string;
  name: string;
  carName: string;
  paintHex: string;
  ready: boolean;
  progressPct: number;
  speedKmh: number;
}

export interface MpChatMessage {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

export interface MpRoomInfo {
  id: string;
  name: string;
  trackId: string;
  status: 'waiting' | 'countdown' | 'racing';
  countdown: number;
  players: MpPlayerInfo[];
  chat: MpChatMessage[];
}

export interface LobbySnapshot {
  connected: boolean;
  clientId: string | null;
  rooms: MpRoomInfo[];
  error: string | null;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listener: (snapshot: LobbySnapshot) => void;
  private state: LobbySnapshot = {
    connected: false,
    clientId: null,
    rooms: [],
    error: null,
  };
  private closedByCaller = false;
  private reconnectTimer: number | null = null;

  constructor(listener: (snapshot: LobbySnapshot) => void) {
    this.listener = listener;
  }

  connect(): void {
    this.closedByCaller = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.state = { ...this.state, connected: true, error: null };
        this.listener(this.state);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            type?: string;
            clientId?: string;
            rooms?: MpRoomInfo[];
          };
          if (msg.type === 'welcome') {
            this.state = {
              connected: true,
              clientId: msg.clientId ?? null,
              rooms: Array.isArray(msg.rooms) ? msg.rooms : [],
              error: null,
            };
            this.listener(this.state);
          } else if (msg.type === 'lobby:state') {
            this.state = {
              ...this.state,
              rooms: Array.isArray(msg.rooms) ? msg.rooms : [],
            };
            this.listener(this.state);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        this.state = { ...this.state, error: 'WebSocket connection issue.' };
        this.listener(this.state);
      };

      ws.onclose = () => {
        this.state = { ...this.state, connected: false };
        this.listener(this.state);
        if (!this.closedByCaller) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
        }
      };
    } catch {
      this.state = { ...this.state, connected: false, error: 'Unable to open WebSocket.' };
      this.listener(this.state);
    }
  }

  send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect(): void {
    this.closedByCaller = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
