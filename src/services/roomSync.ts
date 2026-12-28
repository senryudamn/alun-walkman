import type { SyncRoomState } from '../types/music';

export type SyncTransportMode = 'disconnected' | 'websocket' | 'local-tab';

interface SyncListener {
  onState: (state: SyncRoomState) => void;
  onModeChange: (mode: SyncTransportMode) => void;
}

export class RoomSyncClient {
  private ws: WebSocket | null = null;
  private channel: BroadcastChannel | null = null;
  private roomCode: string | null = null;
  private clientId = Math.random().toString(36).slice(2, 10);
  private mode: SyncTransportMode = 'disconnected';
  private listeners: SyncListener;
  private peers = new Set<string>();
  private lastKnownState: SyncRoomState | null = null;

  constructor(listeners: SyncListener) {
    this.listeners = listeners;
  }

  get currentMode(): SyncTransportMode {
    return this.mode;
  }

  private setMode(next: SyncTransportMode) {
    if (this.mode !== next) {
      this.mode = next;
      this.listeners.onModeChange(next);
    }
  }

  join(code: string, initialState: Omit<SyncRoomState, 'code' | 'listeners'>) {
    this.leave();
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean) return;
    this.roomCode = clean;

    const fullState: SyncRoomState = {
      ...initialState,
      code: clean,
      listeners: 1,
    };
    this.lastKnownState = fullState;

    // 1. Immediate BroadcastChannel bridge so two browser tabs sync with zero server setup.
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(`alun-room-${clean}`);
      this.channel = ch;
      this.peers.clear();
      this.peers.add(this.clientId);

      ch.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as {
          from?: string;
          type?: string;
          state?: SyncRoomState;
        };
        if (!msg || msg.from === this.clientId) return;
        if (msg.type === 'hello' && msg.from) {
          this.peers.add(msg.from);
          if (this.lastKnownState) {
            const nextState = { ...this.lastKnownState, listeners: this.peers.size };
            this.lastKnownState = nextState;
            ch.postMessage({ from: this.clientId, type: 'sync', state: nextState });
            this.listeners.onState(nextState);
          }
        } else if (msg.type === 'bye' && msg.from) {
          this.peers.delete(msg.from);
          if (this.lastKnownState) {
            const nextState = { ...this.lastKnownState, listeners: Math.max(1, this.peers.size) };
            this.lastKnownState = nextState;
            this.listeners.onState(nextState);
          }
        } else if (msg.type === 'sync' && msg.state) {
          if (msg.from) this.peers.add(msg.from);
          this.lastKnownState = { ...msg.state, listeners: Math.max(this.peers.size, msg.state.listeners) };
          this.listeners.onState(this.lastKnownState);
        }
      };

      this.setMode('local-tab');
      this.listeners.onState(fullState);
      ch.postMessage({ from: this.clientId, type: 'hello' });
    }

    // 2. Also attempt WebSocket connection to Node or Rust sync server on ws://.../sync.
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/sync`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.setMode('websocket');
        ws.send(JSON.stringify({ type: 'join', code: clean, state: initialState }));
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as { type?: string; state?: SyncRoomState };
          if (parsed.type === 'room_state' && parsed.state) {
            this.lastKnownState = parsed.state;
            this.listeners.onState(parsed.state);
          }
        } catch {
          // Ignore invalid packet
        }
      };

      ws.onerror = () => {
        if (this.channel) {
          this.setMode('local-tab');
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
        if (this.roomCode && this.channel) {
          this.setMode('local-tab');
        } else if (!this.roomCode) {
          this.setMode('disconnected');
        }
      };
    } catch {
      // BroadcastChannel remains active
    }
  }

  publish(partial: Omit<SyncRoomState, 'code' | 'listeners'>) {
    if (!this.roomCode) return;
    const next: SyncRoomState = {
      ...partial,
      code: this.roomCode,
      listeners: this.lastKnownState?.listeners ?? Math.max(1, this.peers.size),
    };
    this.lastKnownState = next;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'sync', state: partial }));
    }
    if (this.channel) {
      this.channel.postMessage({ from: this.clientId, type: 'sync', state: next });
    }
    this.listeners.onState(next);
  }

  leave() {
    if (this.channel) {
      this.channel.postMessage({ from: this.clientId, type: 'bye' });
      this.channel.close();
      this.channel = null;
    }
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'leave' }));
      }
      this.ws.close();
      this.ws = null;
    }
    this.peers.clear();
    this.roomCode = null;
    this.lastKnownState = null;
    this.setMode('disconnected');
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
