// iChess - relais de jeu (salles, sieges, coups, chat) reutilisable.
// Utilise par server/index.mjs (developpement, port 8787) et par
// server/serve.mjs (production : front + relais sur le meme port).

import { WebSocketServer } from 'ws';

const MAX_CHAT = 80;

export function createRelay(options = {}) {
  const log = options.log ?? ((...args) => console.log(...args));
  /** @type {Map<string, any>} */
  const rooms = new Map();

  function publicRoom(room) {
    return {
      id: room.id,
      variant: room.variant,
      seats: room.seats,
      moves: room.moves,
      hostSeat: room.hostSeat,
      chat: room.chat.slice(-30),
    };
  }

  function send(ws, payload) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcast(room, payload) {
    for (const ws of room.sockets) send(ws, payload);
  }

  function cleanText(value, max) {
    return String(value ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .trim()
      .slice(0, max);
  }

  function leave(ws) {
    const id = ws.room;
    if (!id) return;
    const room = rooms.get(id);
    ws.room = null;
    if (!room) return;
    room.sockets.delete(ws);
    if (typeof ws.seat === 'number' && room.seats[ws.seat] !== null) {
      // libere le siege seulement s'il n'est pas deja repris
      room.seats[ws.seat] = null;
    }
    ws.seat = -1;
    broadcast(room, { t: 'state', room: publicRoom(room) });
    if (room.sockets.size === 0) {
      room.emptySince = Date.now();
    }
  }

  function handle(ws, msg) {
    switch (msg.t) {
      case 'join': {
        const id = cleanText(msg.room, 12).toUpperCase();
        const name = cleanText(msg.name, 18) || 'Joueur';
        const variant = msg.variant === 'four' ? 'four' : 'chess';
        if (!id) return send(ws, { t: 'error', message: 'Code de salle manquant.' });

        let room = rooms.get(id);
        if (!room) {
          room = {
            id,
            variant,
            seats: new Array(variant === 'four' ? 4 : 2).fill(null),
            moves: [],
            chat: [],
            hostSeat: 0,
            sockets: new Set(),
            createdAt: Date.now(),
          };
          rooms.set(id, room);
        }
        if (room.variant !== variant) {
          return send(ws, {
            t: 'error',
            message: `La salle ${id} est une partie ${room.variant === 'four' ? 'a 4 joueurs' : 'classique'}.`,
          });
        }
        if (ws.room) leave(ws);
        const seat = room.seats.indexOf(null);
        if (seat < 0) {
          return send(ws, { t: 'error', message: 'Salle complete.' });
        }
        room.seats[seat] = name;
        ws.room = id;
        ws.seat = seat;
        ws.name = name;
        room.sockets.add(ws);
        room.emptySince = null;
        send(ws, { t: 'welcome', seat, room: publicRoom(room) });
        broadcast(room, { t: 'state', room: publicRoom(room) });
        log(`[${id}] ${name} rejoint le siege ${seat} (${room.seats.filter(Boolean).length}/${room.seats.length})`);
        break;
      }

      case 'move': {
        const room = rooms.get(ws.room);
        if (!room) return send(ws, { t: 'error', message: 'Vous n’etes pas dans une salle.' });
        const mv = msg.move || {};
        const max = room.variant === 'four' ? 195 : 63;
        const from = Number(mv.from);
        const to = Number(mv.to);
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from > max || to > max) {
          return send(ws, { t: 'error', message: 'Coup invalide.' });
        }
        if (mv.promo && !['q', 'r', 'b', 'n'].includes(mv.promo)) {
          return send(ws, { t: 'error', message: 'Promotion invalide.' });
        }
        if (room.variant === 'chess') {
          const expected = room.moves.length % 2;
          if (ws.seat !== expected) {
            return send(ws, { t: 'error', message: 'Ce n’est pas votre tour.' });
          }
        }
        room.moves.push({ from, to, promo: mv.promo });
        broadcast(room, { t: 'move', move: { from, to, promo: mv.promo }, seat: ws.seat, room: publicRoom(room) });
        break;
      }

      case 'chat': {
        const room = rooms.get(ws.room);
        if (!room) return;
        const text = cleanText(msg.text, 200);
        if (!text) return;
        const entry = { name: ws.name || 'Joueur', text, at: Date.now() };
        room.chat.push(entry);
        if (room.chat.length > MAX_CHAT) room.chat.shift();
        broadcast(room, { t: 'chat', name: entry.name, text: entry.text, at: entry.at });
        break;
      }

      case 'reset': {
        const room = rooms.get(ws.room);
        if (!room || typeof ws.seat !== 'number' || ws.seat < 0) return;
        room.moves = [];
        broadcast(room, { t: 'reset' });
        broadcast(room, { t: 'state', room: publicRoom(room) });
        log(`[${room.id}] partie reinitialisee par ${ws.name}`);
        break;
      }

      case 'leave': {
        leave(ws);
        break;
      }

      default:
        break;
    }
  }

  /** Repond a /health (utilise par les deux serveurs). Renvoie true si la requete est traitee. */
  function handleHttp(req, res) {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return true;
    }
    return false;
  }

  /** Branche le WebSocket sur un serveur HTTP existant. */
  function attach(server) {
    const wss = new WebSocketServer({ server });

    wss.on('connection', (ws) => {
      ws.isAlive = true;
      ws.room = null;
      ws.seat = -1;
      ws.name = '';
      ws.on('pong', () => (ws.isAlive = true));
      ws.on('message', (data) => {
        let msg;
        try {
          msg = JSON.parse(String(data));
        } catch {
          return;
        }
        if (msg && typeof msg.t === 'string') handle(ws, msg);
      });
      ws.on('close', () => leave(ws));
      ws.on('error', () => leave(ws));
    });

    // nettoyage : salles vides abandonnees et sockets mortes
    const timer = setInterval(() => {
      const now = Date.now();
      for (const [id, room] of rooms) {
        if (room.sockets.size === 0 && room.emptySince && now - room.emptySince > 30 * 60 * 1000) {
          rooms.delete(id);
          log(`[${id}] salle supprimee (inactive)`);
        }
      }
      for (const ws of wss.clients) {
        if (!ws.isAlive) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }, 30000);
    timer.unref?.();

    return wss;
  }

  return {
    attach,
    handleHttp,
    roomCount: () => rooms.size,
  };
}
