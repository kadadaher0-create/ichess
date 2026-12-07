// page En ligne : parties a 2 ou a 4 via le relais WebSocket

import {
  FourPos,
  SEAT_NAMES,
  Seat,
  applyFourMove,
  initFour,
  legalFourMoves,
  playFour,
  startFourTurn,
} from '../chess/four';
import {
  Move,
  Position,
  applyMove,
  getStatus,
  initialPosition,
  legalMoves,
  toFen,
} from '../chess/engine';
import { app } from '../app';
import { OnlineClient, OnlineVariant, RoomState, defaultServerUrl, randomRoomCode } from '../online';
import { loadProfile, saveGame, SavedGame, uid } from '../state';
import { renderChessBoard, renderFourBoard } from './board';
import { h, clear, toast } from './dom';

interface MovePayload {
  from: number;
  to: number;
  promo?: 'q' | 'r' | 'b' | 'n';
}

export function createOnlinePage(): { el: HTMLElement; onShow: () => void } {
  const st = {
    variant: 'chess' as OnlineVariant,
    pos: initialPosition(),
    fourPos: initFour(),
    viewer: 2 as Seat,
    seat: -1,
    room: null as RoomState | null,
    selected: null as number | null,
    lastMove: null as null | { from: number; to: number },
    log: [] as string[],
    chat: [] as { name: string; text: string }[],
    status: 'Hors ligne',
    statusTone: '',
    error: '',
    gameSaved: false,
    gameId: uid(),
  };
  let client: OnlineClient | null = null;

  const el = h('div', { class: 'page' });
  const head = h('div', {});
  head.append(
    h('h1', { text: 'Jouer en ligne' }),
    h('p', { class: 'muted small', text: 'Creez une salle et partagez le code. Deux joueurs en classique, quatre en mode 4 joueurs.' }),
  );

  const grid = h('div', { class: 'grid-2' });
  const boardArea = h('div', { class: 'board-area' });
  const boardHost = h('div', { class: 'board' });
  const boardNote = h('div', {});
  boardArea.append(boardHost, boardNote);

  const side = h('div', {});
  const setupHost = h('div', {});
  const roomHost = h('div', {});
  const chatHost = h('div', {});
  side.append(setupHost, roomHost, chatHost);

  grid.append(boardArea, side);
  el.append(head, grid);

  // ---------- connexion ----------
  const nameInput = h('input', { type: 'text', value: localStorage.getItem('ichess.name.v1') || loadProfile().name, placeholder: 'Votre pseudo', maxlength: '18' });
  const storedServer = localStorage.getItem('ichess.server') || '';
  // une adresse ws:// locale memorisee casserait le jeu derriere le tunnel HTTPS
  const initialServer = location.protocol === 'https:' && storedServer.startsWith('ws://')
    ? defaultServerUrl()
    : storedServer || defaultServerUrl();
  const urlInput = h('input', { type: 'text', value: initialServer });
  const codeInput = h('input', { type: 'text', placeholder: 'CODE', maxlength: '8', style: { textTransform: 'uppercase' } });

  function rememberName() {
    const name = nameInput.value.trim().slice(0, 18) || 'Joueur';
    try {
      localStorage.setItem('ichess.name.v1', name);
      localStorage.setItem('ichess.server', urlInput.value.trim());
    } catch {
      /* ignore */
    }
    return name;
  }

  function start(roomId: string) {
    const name = rememberName();
    const url = urlInput.value.trim() || defaultServerUrl();
    st.gameSaved = false;
    st.gameId = uid();
    st.chat = [];
    st.log = [];
    st.selected = null;
    st.room = null;

    client?.disconnect();
    client = new OnlineClient({
      onOpen: () => {
        st.status = 'Connecte — en attente de la salle';
        st.statusTone = 'green';
        update();
      },
      onClose: () => {
        st.status = 'Deconnecte';
        st.statusTone = 'red';
        update();
      },
      onError: (m) => {
        st.error = m;
        update();
      },
      onRoom: (room, seat) => {
        st.room = room;
        st.seat = seat;
        st.variant = room.variant;
        st.status = 'En salle';
        st.statusTone = 'green';
        st.error = '';
        rebuildFromRoom();
        update();
      },
      onMove: (move, seat) => {
        // l'etat de la salle arrive avec le coup
        if (client?.room) st.room = client.room;
        rebuildFromRoom();
        update();
      },
      onChat: (name, text) => {
        st.chat.push({ name, text });
        if (st.chat.length > 60) st.chat.shift();
        update();
      },
      onReset: () => {
        rebuildFromRoom();
        st.gameSaved = false;
        st.gameId = uid();
        toast('La partie a ete reinitialisee.');
        update();
      },
      onLog: (line) => {
        st.log.push(line);
      },
    });
    client.connect(url, roomId, name, st.variant);
    st.status = 'Connexion…';
    update();
  }

  function rebuildFromRoom() {
    const room = st.room;
    if (!room) return;
    const moves = (room.moves ?? []) as MovePayload[];
    if (room.variant === 'chess') {
      let p: Position = initialPosition();
      for (const mv of moves) {
        const all = legalMoves(p);
        const m = all.find(
          (x) => x.from === mv.from && x.to === mv.to && (!mv.promo || x.promo === mv.promo),
        );
        if (!m) break;
        p = applyMove(p, m);
        st.lastMove = { from: m.from, to: m.to };
      }
      st.pos = p;
      const status = getStatus(p);
      if (status.status !== 'playing' && !st.gameSaved && moves.length > 1) {
        saveOnlineResult(status.winner, status.reason);
      }
    } else {
      let fp: FourPos = initFour();
      st.lastMove = null;
      for (const mv of moves) {
        const all = legalFourMoves(fp, fp.turn);
        const m = all.find(
          (x) => x.from === mv.from && x.to === mv.to && (!mv.promo || x.promo === mv.promo),
        );
        if (!m) break;
        const res = playFour(fp, m);
        fp = res.pos;
        st.lastMove = { from: m.from, to: m.to };
      }
      st.fourPos = startFourTurn(fp).pos;
    }
  }

  function saveOnlineResult(winner: 'w' | 'b' | null, reason: string) {
    if (st.gameSaved) return;
    st.gameSaved = true;
    const myColor = st.seat === 0 ? 'w' : 'b';
    const result = winner === null ? 'draw' : winner === myColor ? 'win' : 'loss';
    const game: SavedGame = {
      id: st.gameId,
      date: new Date().toISOString(),
      mode: 'online',
      variant: 'chess',
      opponent: (st.room?.seats ?? []).filter(Boolean).filter((n) => n !== (st.room?.seats[st.seat] ?? ''))[0] || 'Adversaire en ligne',
      result,
      startFen: initialPosition ? toFen(initialPosition()) : '',
      moves: (st.room?.moves ?? []) as any,
      sans: [],
      detail: reason,
    };
    saveGame(game);
  }

  // ---------- interactions ----------
  function myTurn(): boolean {
    if (st.seat < 0 || !st.room) return false;
    if (st.room.variant === 'chess') {
      return (st.seat === 0 && st.pos.turn === 'w') || (st.seat === 1 && st.pos.turn === 'b');
    }
    return st.fourPos.turn === st.seat && st.seat >= 0;
  }

  function clickChess(sq: number) {
    if (!myTurn() || getStatus(st.pos).status !== 'playing') return;
    const all = legalMoves(st.pos);
    if (st.selected !== null) {
      const cands = all.filter((m) => m.from === st.selected && m.to === sq);
      if (cands.length) {
        const m = cands[0];
        // promotion : envoyer la dame par defaut, le serveur relaie le coup complet
        client?.sendMove({ from: m.from, to: m.to, promo: m.promo });
        st.selected = null;
        update();
        return;
      }
    }
    const p = st.pos.board[sq];
    if (p && p.c === st.pos.turn) st.selected = st.selected === sq ? null : sq;
    else st.selected = null;
    update();
  }

  function clickFour(sq: number) {
    if (!myTurn()) return;
    const all = legalFourMoves(st.fourPos, st.fourPos.turn);
    if (st.selected !== null) {
      const cands = all.filter((m) => m.from === st.selected && m.to === sq);
      if (cands.length) {
        const m = cands.find((x) => !x.promo) ?? cands[0];
        client?.sendMove({ from: m.from, to: m.to, promo: m.promo });
        st.selected = null;
        update();
        return;
      }
    }
    const p = st.fourPos.board[sq];
    if (p && p.o === st.fourPos.turn) st.selected = st.selected === sq ? null : sq;
    else st.selected = null;
    update();
  }

  // ---------- rendu ----------
  function buildSetup() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Salle de jeu' }));

    const seg = h('div', { class: 'seg', style: { marginBottom: '12px' } });
    const chessBtn = h('button', { class: st.variant === 'chess' ? 'active' : '', text: '♟ Classique (2)' });
    const fourBtn = h('button', { class: st.variant === 'four' ? 'active' : '', text: '✦ 4 joueurs' });
    const onVariant = (v: OnlineVariant) => {
      st.variant = v;
      if (client?.connected) {
        toast('Changez de salle pour changer de variante.');
      }
      update();
    };
    chessBtn.onclick = () => onVariant('chess');
    fourBtn.onclick = () => onVariant('four');
    seg.append(chessBtn, fourBtn);
    card.append(seg);

    card.append(
      h('label', { class: 'field' }, 'Pseudo', nameInput),
      h('label', { class: 'field', style: { marginTop: '10px' } }, 'Serveur de jeu', urlInput),
      h('div', { class: 'tiny muted', style: { marginTop: '6px' } },
        'Lancez « npm run server » sur votre machine ; les deux joueurs doivent utiliser la meme adresse.'),
    );

    const createBtn = h('button', {
      class: 'btn primary',
      style: { width: '100%', marginTop: '12px' },
      onclick: () => {
        const code = randomRoomCode();
        codeInput.value = code;
        start(code);
      },
    }, '＋ Creer une salle');

    const joinRow = h('div', { class: 'row', style: { marginTop: '10px' } });
    joinRow.append(codeInput);
    joinRow.append(
      h('button', {
        class: 'btn',
        onclick: () => {
          const code = codeInput.value.trim().toUpperCase();
          if (!code) {
            toast('Entrez un code de salle.');
            return;
          }
          start(code);
        },
      }, 'Rejoindre'),
    );
    card.append(createBtn, joinRow);

    if (st.status) {
      card.append(
        h('div', { class: `pill ${st.statusTone}` , style: { marginTop: '12px' }, text: st.status }),
      );
    }
    if (st.error) {
      card.append(h('div', { class: 'notice err small', style: { marginTop: '10px' }, text: st.error }));
    }
    if (client?.connected) {
      card.append(
        h('button', {
          class: 'btn ghost small',
          style: { marginTop: '10px' },
          onclick: () => {
            client?.disconnect();
            st.status = 'Hors ligne';
            st.statusTone = '';
            update();
          },
        }, 'Se deconnecter'),
      );
    }
    return card;
  }

  function buildRoom() {
    const card = h('div', { class: 'card' });
    const room = st.room;
    if (!room) {
      card.append(h('h3', { text: 'En attente' }), h('p', { class: 'small muted', text: 'Aucune salle rejointe. Creez une salle ou entrez un code.' }));
      return card;
    }
    const header = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    header.append(h('h3', { text: 'Salle' }));
    const codePill = h('span', { class: 'pill gold', text: room.id });
    codePill.style.cursor = 'pointer';
    codePill.title = 'Copier le code';
    codePill.onclick = () => {
      navigator.clipboard?.writeText(room.id).then(
        () => toast('Code copie : ' + room.id),
        () => toast('Code : ' + room.id),
      );
    };
    header.append(codePill);
    card.append(header);

    const list = h('div', { class: 'seat-list', style: { marginTop: '8px' } });
    const total = room.variant === 'four' ? 4 : 2;
    for (let i = 0; i < total; i++) {
      const name = room.seats[i];
      const row = h('div', { class: `seat-row${i === st.seat ? ' turn' : ''}` });
      const sw = h('div', { class: 'swatch' });
      sw.style.background = room.variant === 'four'
        ? ['#e2574c', '#4d8df6', '#f2c14e', '#43b581'][i]
        : i === 0 ? '#f0ead8' : '#2a2f38';
      row.append(sw);
      const label = room.variant === 'four' ? SEAT_NAMES[i] : i === 0 ? 'Blancs' : 'Noirs';
      row.append(h('span', { class: 'name', text: `${label} — ${name ?? 'libre'}` }));
      if (i === st.seat) row.append(h('span', { class: 'pill gold', text: 'vous' }));
      list.append(row);
    }
    card.append(list);

    const turnLabel = (() => {
      if (!room) return '';
      if (room.variant === 'chess') return st.pos.turn === 'w' ? 'Aux Blancs' : 'Aux Noirs';
      return `A ${SEAT_NAMES[st.fourPos.turn]}`;
    })();
    card.append(
      h('div', { class: 'row', style: { marginTop: '12px' } },
        h('span', { class: 'pill', text: turnLabel }),
        myTurn() ? h('span', { class: 'pill green', text: 'A vous' }) : h('span', { class: 'pill', text: 'Attente' }),
      ),
    );
    card.append(
      h('button', {
        class: 'btn small',
        style: { marginTop: '10px' },
        onclick: () => client?.requestReset(),
      }, '↻ Reinitialiser la partie'),
    );
    return card;
  }

  function buildChat() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Discussion' }));
    const box = h('div', { class: 'chat' });
    if (!st.chat.length) box.append(h('div', { class: 'muted tiny', text: 'Aucun message.' }));
    for (const m of st.chat) {
      const line = h('div', {});
      line.append(h('span', { class: 'who', text: m.name + ' : ' }), m.text);
      box.append(line);
    }
    window.setTimeout(() => (box.scrollTop = box.scrollHeight), 0);
    card.append(box);
    const input = h('input', { type: 'text', placeholder: 'Message…', maxlength: '200' });
    const send = () => {
      const text = input.value.trim();
      if (!text) return;
      client?.sendChat(text);
      input.value = '';
    };
    input.onkeydown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') send();
    };
    const row = h('div', { class: 'row', style: { marginTop: '8px' } });
    row.append(input, h('button', { class: 'btn small', onclick: send }, 'Envoyer'));
    card.append(row);
    return card;
  }

  function update() {
    const room = st.room;
    if (room && room.variant === 'four') {
      const targets = st.selected === null ? [] : legalFourMoves(st.fourPos, st.fourPos.turn).filter((m) => m.from === st.selected);
      renderFourBoard(boardHost, {
        pos: st.fourPos,
        viewer: st.seat >= 0 ? (st.seat as Seat) : st.viewer,
        selected: st.selected,
        targets,
        lastMove: st.lastMove,
        onSquare: clickFour,
      });
    } else {
      const targets = st.selected === null ? [] : legalMoves(st.pos).filter((m) => m.from === st.selected);
      renderChessBoard(boardHost, {
        board: st.pos.board,
        flipped: st.seat === 1,
        selected: st.selected,
        targets,
        lastMove: st.lastMove,
        onSquare: clickChess,
      });
    }
    clear(boardNote);
    if (!room) {
      boardNote.append(
        h('div', { class: 'notice small' },
          'Le plateau s’active des que vous rejoignez une salle. En mode hors ligne, utilisez les pages Jouer et 4 joueurs.'),
      );
    }

    clear(setupHost);
    setupHost.append(buildSetup());
    clear(roomHost);
    roomHost.append(buildRoom());
    clear(chatHost);
    chatHost.append(buildChat());
  }

  function onShow() {
    /* rien : la connexion persiste */
  }

  update();

  return { el, onShow };
}
