// page 4 joueurs : echiquier en croix, 4 armees, IA ou hotseat

import {
  SEAT_COLORS,
  SEAT_NAMES,
  Seat,
  FourPos,
  FourMove,
  initFour,
  legalFourMoves,
  chooseFourMove,
  playFour,
  fourMaterial,
  startFourTurn,
  POINT_TARGET,
  colOf,
  rowOf,
} from '../chess/four';
import { app } from '../app';
import { applyElo, loadProfile, saveGame, SavedGame, uid } from '../state';
import { renderFourBoard } from './board';
import { h, clear, toast } from './dom';

const FILES = 'abcdefghijklmn';

export function fourSquareName(sq: number): string {
  return FILES[colOf(sq)] + (14 - rowOf(sq));
}

type Mode = 'solo' | 'mixed' | 'local';

interface LogEntry {
  seat: Seat;
  text: string;
}

export function createFourPage(): { el: HTMLElement; onShow: () => void } {
  const st = {
    pos: initFour(),
    seat: 2 as Seat,
    mode: 'solo' as Mode,
    skill: 2,
    selected: null as number | null,
    log: [] as LogEntry[],
    lastMove: null as null | { from: number; to: number },
    thinking: false,
    finished: false,
    saved: false,
    gameId: uid(),
    startedAt: Date.now(),
    banner: null as null | { title: string; sub: string },
  };

  const el = h('div', { class: 'page' });
  const head = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
  head.append(
    h('div', {},
      h('h1', { text: 'Échecs à 4 joueurs' }),
      h('p', { class: 'muted small', text: 'Quatre armees sur un echiquier en croix. Le dernier roi debout gagne.' })),
  );
  head.append(h('button', { class: 'btn primary', onclick: () => reset() }, '+ Nouvelle partie'));

  const grid = h('div', { class: 'grid-2' });
  const boardArea = h('div', { class: 'board-area' });
  const boardHost = h('div', { class: 'board four' });
  const actions = h('div', { class: 'row' });
  const bannerHost = h('div', {});
  boardArea.append(boardHost, actions, bannerHost);

  const side = h('div', {});
  const setupHost = h('div', {});
  const seatsHost = h('div', {});
  const logHost = h('div', {});
  side.append(setupHost, seatsHost, logHost);

  grid.append(boardArea, side);
  el.append(head, grid);

  const humanSeats = (): boolean[] => {
    const seats = [false, false, false, false];
    if (st.mode === 'local') return [true, true, true, true];
    seats[st.seat] = true;
    if (st.mode === 'mixed') seats[(st.seat + 2) % 4] = true;
    return seats;
  };

  const isBot = (seat: number) => !humanSeats()[seat];

  function reset() {
    st.pos = initFour();
    st.selected = null;
    st.log = [];
    st.lastMove = null;
    st.thinking = false;
    st.finished = false;
    st.saved = false;
    st.gameId = uid();
    st.startedAt = Date.now();
    st.banner = null;
    update();
    maybeBot();
  }

  function commit(m: FourMove) {
    const mover = st.pos.turn;
    const next = playFour(st.pos, m);
    const captureText = m.captured ? `x${m.captured.t.toUpperCase()}` : '';
    st.log.push({
      seat: mover,
      text: `${m.piece.toUpperCase()}${fourSquareName(m.from)}-${fourSquareName(m.to)}${captureText}`,
    });
    st.pos = next.pos;
    st.lastMove = { from: m.from, to: m.to };
    st.selected = null;
    for (const note of next.notes) {
      st.log.push({ seat: ((mover + 1) % 4) as Seat, text: note });
      toast(note);
    }
    if (st.pos.winner !== null) {
      finish();
    }
    update();
    if (!st.finished) maybeBot();
  }

  function maybeBot() {
    if (st.finished) return;
    if (!isBot(st.pos.turn)) return;
    st.thinking = true;
    update();
    window.setTimeout(() => {
      if (st.finished) {
        st.thinking = false;
        return;
      }
      const seat = st.pos.turn;
      const m = chooseFourMove(st.pos, seat, st.skill);
      st.thinking = false;
      if (m) commit(m);
      else update();
    }, 420);
  }

  function clickSquare(sq: number) {
    if (st.finished || st.thinking) return;
    if (isBot(st.pos.turn)) return;
    const moves = legalFourMoves(st.pos, st.pos.turn);
    if (st.selected !== null) {
      const cands = moves.filter((m) => m.from === st.selected && m.to === sq);
      if (cands.length) {
        const allowed = moves.filter((m) => m.from === st.selected && m.to === sq && !m.promo);
        commit(allowed[0] ?? cands[0]);
        return;
      }
    }
    const p = st.pos.board[sq];
    if (p && p.o === st.pos.turn) st.selected = st.selected === sq ? null : sq;
    else st.selected = null;
    update();
  }

  function finish() {
    st.finished = true;
    st.thinking = false;
    const winner = st.pos.winner;
    const youWin = winner === st.seat;
    const result = youWin ? 'win' : 'loss';
    const profile = loadProfile();
    applyElo(profile, result, profile.rating, 'Partie a 4', 'four', false);
    app.refresh();

    if (!st.saved) {
      const game: SavedGame = {
        id: st.gameId,
        date: new Date().toISOString(),
        mode: 'four',
        variant: 'four',
        opponent: st.mode === 'local' ? '4 joueurs locaux' : '3 IA',
        result,
        startFen: '',
        moves: [],
        sans: [],
        durationSec: Math.round((Date.now() - st.startedAt) / 1000),
        detail: winner !== null ? `${SEAT_NAMES[winner]} gagne` : 'Partie terminee',
      };
      saveGame(game);
      st.saved = true;
    }

    const eliminated = !st.pos.alive[st.seat];
    st.banner = {
      title: winner === null ? 'Partie terminee' : `${SEAT_NAMES[winner]} gagne !`,
      sub: youWin
        ? 'Bravo, vous etes le dernier roi debout.'
        : eliminated
          ? 'Vous avez ete elimine.'
          : 'Partie enregistree dans l’historique.',
    };
  }

  function buildSetup() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Configuration' }));

    const modeSeg = h('div', { class: 'seg', style: { marginBottom: '12px' } });
    const modes: [Mode, string][] = [
      ['solo', 'Solo vs 3 IA'],
      ['mixed', '1 ami + 2 IA'],
      ['local', '4 joueurs'],
    ];
    for (const [val, label] of modes) {
      const btn = h('button', { class: st.mode === val ? 'active' : '', text: label });
      btn.onclick = () => {
        st.mode = val;
        reset();
      };
      modeSeg.append(btn);
    }
    card.append(modeSeg);

    const seatSel = h('select', {});
    SEAT_NAMES.forEach((name, i) => {
      const opt = h('option', { value: String(i), text: `${name} (${['haut', 'droite', 'bas', 'gauche'][i]})` });
      if (i === st.seat) opt.selected = true;
      seatSel.append(opt);
    });
    seatSel.onchange = () => {
      st.seat = Number(seatSel.value) as Seat;
      reset();
    };
    card.append(h('label', { class: 'field' }, 'Votre camp', seatSel));

    const skillSel = h('select', {});
    ['Facile', 'Normal', 'Difficile'].forEach((label, i) => {
      const opt = h('option', { value: String(i + 1), text: label });
      if (i + 1 === st.skill) opt.selected = true;
      skillSel.append(opt);
    });
    skillSel.onchange = () => (st.skill = Number(skillSel.value));
    card.append(h('label', { class: 'field', style: { marginTop: '10px' } }, 'Niveau des IA', skillSel));

    card.append(
      h('div', { class: 'notice small', style: { marginTop: '12px' } },
        `Regles : ordre Nord → Est → Sud → Ouest. Les pions vont vers le centre et sont promus sur la rangee de fond du joueur oppose. Un joueur sans coup legal est elimine. Le premier a ${POINT_TARGET} points de materiel capture (pion 1, cavalier/fou 3, tour 5, dame 9) gagne.`),
    );
    return card;
  }

  function buildSeats() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Joueurs' }));
    const list = h('div', { class: 'seat-list' });
    for (let i = 0; i < 4; i++) {
      const seat = i as Seat;
      const alive = st.pos.alive[i];
      const row = h('div', {
        class: `seat-row${st.pos.turn === seat && !st.finished ? ' turn' : ''}${alive ? '' : ' out'}`,
      });
      const sw = h('div', { class: 'swatch' });
      sw.style.background = SEAT_COLORS[i];
      row.append(sw);
      const who = i === st.seat ? 'Vous' : isBot(seat) ? `IA ${st.skill === 1 ? 'facile' : st.skill === 2 ? 'normale' : 'forte'}` : 'Ami';
      row.append(h('span', { class: 'name', text: `${SEAT_NAMES[i]} — ${who}` }));
      if (!alive) row.append(h('span', { class: 'pill red', text: 'elimine' }));
      else if (st.pos.turn === seat && !st.finished) row.append(h('span', { class: 'pill gold', text: st.thinking ? '…' : 'a lui' }));
      row.append(
        h('span', {
          class: 'tiny muted',
          text: `${st.pos.captured[i]}/${POINT_TARGET} pts`,
        }),
      );
      list.append(row);
    }
    card.append(list);
    card.append(
      h('div', { class: 'tiny muted', style: { marginTop: '10px' } },
        `Materiel restant — Nord ${fourMaterial(st.pos.board, 0)} · Est ${fourMaterial(st.pos.board, 1)} · Sud ${fourMaterial(st.pos.board, 2)} · Ouest ${fourMaterial(st.pos.board, 3)}`),
    );
    return card;
  }

  function buildLog() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Journal' }));
    const box = h('div', { class: 'moves' });
    if (!st.log.length) {
      box.classList.add('empty');
      box.textContent = 'La partie commence…';
    }
    for (const entry of st.log) {
      const row = h('div', { class: 'mv-row', style: { gridTemplateColumns: '58px 1fr' } });
      row.append(h('span', { class: 'num', style: { color: SEAT_COLORS[entry.seat] }, text: SEAT_NAMES[entry.seat] }));
      row.append(h('span', { class: 'san', text: entry.text }));
      box.append(row);
    }
    window.setTimeout(() => (box.scrollTop = box.scrollHeight), 0);
    card.append(box);
    return card;
  }

  function buildActions() {
    clear(actions);
    const flipBtn = h('button', {
      class: 'btn ghost',
      onclick: () => {
        st.seat = ((st.seat + 1) % 4) as Seat;
        update();
      },
    }, '↻ Changer de point de vue');
    actions.append(flipBtn);
    if (st.pos.alive.some((a) => !a)) {
      actions.append(h('span', { class: 'pill red', text: 'Eliminations en cours' }));
    }
    actions.append(h('span', { class: 'pill', text: `Trait : ${SEAT_NAMES[st.pos.turn]}` }));
  }

  function buildBanner() {
    if (!st.banner) return h('div', {});
    const card = h('div', { class: 'card' });
    card.append(h('div', { style: { fontWeight: '800', fontSize: '20px' }, text: st.banner.title }));
    card.append(h('div', { class: 'small muted', text: st.banner.sub }));
    const row = h('div', { class: 'row', style: { marginTop: '12px' } });
    row.append(h('button', { class: 'btn primary', onclick: () => reset() }, 'Rejouer'));
    row.append(h('button', { class: 'btn', onclick: () => app.navigate('review') }, 'Voir l’historique'));
    card.append(row);
    return card;
  }

  function update() {
    const all = st.selected === null ? [] : legalFourMoves(st.pos, st.pos.turn).filter((m) => m.from === st.selected);
    renderFourBoard(boardHost, {
      pos: st.pos,
      viewer: st.seat,
      selected: st.selected,
      targets: all,
      lastMove: st.lastMove,
      onSquare: clickSquare,
    });
    clear(setupHost);
    setupHost.append(buildSetup());
    clear(seatsHost);
    seatsHost.append(buildSeats());
    clear(logHost);
    logHost.append(buildLog());
    clear(bannerHost);
    bannerHost.append(buildBanner());
    buildActions();
  }

  function onShow() {
    /* rien de particulier */
  }

  reset();

  return { el, onShow };
}
