// iChess - client de jeu en ligne (relais WebSocket)
//
// Le serveur (server/index.mjs) tient les salles : sieges, liste des coups,
// chat. Les coups sont rejoues cote client avec le moteur local qui reste
// l'autorite sur la legalite.

export type OnlineVariant = 'chess' | 'four';

export interface RoomState {
  id: string;
  variant: OnlineVariant;
  seats: (string | null)[];
  moves: any[];
  hostSeat: number;
  chat: { name: string; text: string; at: number }[];
}

export interface OnlineHandlers {
  onOpen?: () => void;
  onClose?: (reason: string) => void;
  onError?: (message: string) => void;
  onRoom?: (room: RoomState, seat: number) => void;
  onMove?: (move: any, seat: number) => void;
  onChat?: (name: string, text: string) => void;
  onReset?: () => void;
  onLog?: (line: string) => void;
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private url: string;
  private handlers: OnlineHandlers;
  seat = -1;
  room: RoomState | null = null;
  connected = false;
  name = '';
  roomId = '';
  variant: OnlineVariant = 'chess';

  constructor(handlers: OnlineHandlers) {
    this.handlers = handlers;
    this.url = '';
  }

  connect(url: string, roomId: string, name: string, variant: OnlineVariant) {
    this.disconnect();
    this.url = url;
    this.roomId = roomId;
    this.name = name;
    this.variant = variant;
    this.handlers.onLog?.(`Connexion a ${url}...`);

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.handlers.onError?.('Adresse du serveur invalide.');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.handlers.onOpen?.();
      this.send({ t: 'join', room: roomId, name, variant });
      this.handlers.onLog?.('Connecte au serveur.');
    };
    ws.onclose = () => {
      this.connected = false;
      this.seat = -1;
      this.handlers.onClose?.('Connexion fermee.');
    };
    ws.onerror = () => {
      this.handlers.onError?.(
        `Impossible de joindre le serveur (${url}). Lancez « npm run server » ou verifiez l'adresse.`,
      );
    };
    ws.onmessage = (ev) => {
      let msg: any;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      this.handle(msg);
    };
  }

  private handle(msg: any) {
    switch (msg.t) {
      case 'welcome': {
        this.seat = msg.seat;
        this.room = msg.room;
        this.handlers.onRoom?.(msg.room, msg.seat);
        this.handlers.onLog?.(`Vous etes le siege ${msg.seat + 1}.`);
        break;
      }
      case 'state': {
        this.room = msg.room;
        this.handlers.onRoom?.(msg.room, this.seat);
        break;
      }
      case 'move': {
        this.room = msg.room;
        this.handlers.onMove?.(msg.move, msg.seat);
        break;
      }
      case 'chat': {
        this.handlers.onChat?.(msg.name, msg.text);
        break;
      }
      case 'reset': {
        this.handlers.onReset?.();
        break;
      }
      case 'error': {
        this.handlers.onError?.(msg.message);
        break;
      }
    }
  }

  send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  sendMove(move: any) {
    this.send({ t: 'move', move });
  }

  sendChat(text: string) {
    this.send({ t: 'chat', text });
  }

  requestReset() {
    this.send({ t: 'reset' });
  }

  disconnect() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
    this.connected = false;
    this.seat = -1;
    this.room = null;
  }
}

export function defaultServerUrl(): string {
  const host = location.hostname || '127.0.0.1';
  if (location.protocol === 'https:') {
    // Derriere un tunnel HTTPS (cloudflared), le relais passe par le meme
    // domaine que le front via le proxy Vite /ws : une seule URL publique.
    return `wss://${location.host}/ws`;
  }
  if (location.port === '5173' || location.port === '') {
    // Wi-Fi / local : le relais ecoute directement sur le port 8787.
    return `ws://${host}:8787`;
  }
  return `ws://${location.host}/ws`;
}

export function randomRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
