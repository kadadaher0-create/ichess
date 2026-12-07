// page Jouer : contre l'IA ou a deux sur le meme ecran

import { LEVELS, bestMoveForLevel, evaluate, explainMove, search } from '../chess/ai';
import {
  Color,
  GameStatus,
  Move,
  START_FEN,
  Position,
  applyMove,
  findKing,
  getStatus,
  inCheck,
  initialPosition,
  legalMoves,
  moveToSan,
  parseFen,
  positionKey,
  toFen,
} from '../chess/engine';
import { app } from '../app';
import {
  Result,
  SavedGame,
  applyElo,
  loadProfile,
  resultLabel,
  saveGame,
  titleFor,
  uid,
} from '../state';
import { renderChessBoard } from './board';
import { askPromotion, clear, h, toast } from './dom';
import { GLYPHS } from './board';
import { evalVerdict } from '../review';

interface Rec {
  move: Move;
  san: string;
  before: Position;
}

type Mode = 'ai' | 'local';

export function createPlayPage(): { el: HTMLElement; onShow: () => void } {
  const st = {
    mode: 'ai' as Mode,
    level: 3,
    playerColor: 'w' as Color,
    pos: initialPosition(),
    recs: [] as Rec[],
    keys: [] as string[],
    startedAt: Date.now(),
    thinking: false,
    finished: false,
    saved: false,
    selected: null as number | null,
    flipped: false,
    hint: null as null | { from: number; to: number; text: string },
    banner: null as null | { title: string; sub: string; tone: string; delta?: number },
    startFen: START_FEN,
    gameId: uid(),
    label: '',
  };

  const el = h('div', { class: 'page' });
  const head = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
  head.append(
    h('div', {}, h('h1', { text: 'Jouer' }), h('p', { class: 'muted small', text: 'Hors ligne, contre l’IA ou a deux sur cet ecran. Indices et analyse en direct.' })),
  );
  const newTop = h('button', { class: 'btn primary', onclick: () => newGame() }, '+ Nouvelle partie');
  head.append(newTop);

  const grid = h('div', { class: 'grid-2' });
  const boardArea = h('div', { class: 'board-area' });
  const topBarHost = h('div', {});
  const boardHost = h('div', { class: 'board' });
  const bottomBarHost = h('div', {});
  const actions = h('div', { class: 'row' });
  const bannerHost = h('div', {});
  boardArea.append(topBarHost, boardHost, bottomBarHost, actions, bannerHost);

  const side = h('div', {});
  const setupHost = h('div', {});
  const statusHost = h('div', {});
  const coachHost = h('div', {});
  side.append(setupHost, statusHost, coachHost);

  grid.append(boardArea, side);
  el.append(head, grid);

  // ---------- logique ----------
  const isAiTurn = () => st.mode === 'ai' && st.pos.turn !== st.playerColor;

  function reset(startFen?: string) {
    st.pos = startFen ? parseFen(startFen) : initialPosition();
    st.startFen = toFen(st.pos);
    st.recs = [];
    st.keys = [positionKey(st.pos)];
    st.startedAt = Date.now();
    st.thinking = false;
    st.finished = false;
    st.saved = false;
    st.selected = null;
    st.hint = null;
    st.banner = null;
    st.gameId = uid();
    st.flipped = st.mode === 'ai' ? st.playerColor === 'b' : false;
    st.label = '';
    update();
    if (isAiTurn()) scheduleAi();
  }

  function newGame(startFen?: string) {
    reset(startFen);
  }

  function conclude(winner: Color | null, reason: string, resigned = false) {
    if (st.finished) return;
    st.finished = true;
    st.thinking = false;

    let result: Result;
    let title: string;
    if (st.mode === 'ai') {
      const playerWon = winner === st.playerColor;
      result = winner === null ? 'draw' : playerWon ? 'win' : 'loss';
      title = winner === null ? 'Partie nulle' : playerWon ? 'Victoire !' : 'Defaite';
    } else {
      result = winner === null ? 'draw' : winner === 'w' ? 'win' : 'loss';
      title = winner === null
        ? 'Partie nulle'
        : winner === 'w'
          ? 'Les Blancs gagnent'
          : 'Les Noirs gagnent';
    }

    let delta = 0;
    const playerName = st.mode === 'ai' ? `${LEVELS[st.level - 1].name} (${LEVELS[st.level - 1].elo})` : 'Partie locale';
    const profile = loadProfile();
    const before = profile.rating;
    if (st.mode === 'ai') {
      const up = applyElo(
        profile,
        result,
        LEVELS[st.level - 1].elo,
        `IA ${LEVELS[st.level - 1].name}`,
        'ai',
      );
      delta = up.delta;
    } else {
      applyElo(profile, result, profile.rating, 'Partie locale', 'local', false);
    }
    app.refresh();

    const game: SavedGame = {
      id: st.gameId,
      date: new Date().toISOString(),
      mode: st.mode === 'ai' ? 'ai' : 'local',
      variant: 'chess',
      opponent: playerName,
      result,
      startFen: st.startFen,
      moves: st.recs.map((r) => ({ from: r.move.from, to: r.move.to, promo: r.move.promo as any })),
      sans: st.recs.map((r) => r.san),
      ratingBefore: before,
      ratingAfter: loadProfile().rating,
      level: st.level,
      playerColor: st.mode === 'ai' ? st.playerColor : 'w',
      durationSec: Math.round((Date.now() - st.startedAt) / 1000),
      detail: reason,
    };
    saveGame(game);
    st.saved = true;

    st.banner = {
      title,
      sub: reason + (resigned ? ' (abandon)' : ''),
      tone: result === 'win' ? 'green' : result === 'loss' ? 'red' : 'gold',
      delta,
    };
    update();
  }

  function scheduleAi() {
    if (st.finished) return;
    st.thinking = true;
    update();
    window.setTimeout(() => {
      if (st.finished) {
        st.thinking = false;
        return;
      }
      const res = bestMoveForLevel(st.pos, st.level);
      st.thinking = false;
      if (res.move) commit(res.move);
      else update();
    }, 260);
  }

  function commit(m: Move) {
    const before = st.pos;
    const all = legalMoves(before);
    const san = moveToSan(before, m, all);
    st.pos = applyMove(before, m);
    st.recs.push({ move: m, san, before });
    st.keys.push(positionKey(st.pos));
    st.selected = null;
    st.hint = null;
    const status = getStatus(st.pos, st.keys);
    update();
    if (status.status !== 'playing') {
      conclude(status.winner, status.reason);
      return;
    }
    if (isAiTurn()) scheduleAi();
  }

  async function clickSquare(sq: number) {
    if (st.finished || st.thinking) return;
    if (st.mode === 'ai' && st.pos.turn !== st.playerColor) return;
    const all = legalMoves(st.pos);

    if (st.selected !== null) {
      const cands = all.filter((m) => m.from === st.selected && m.to === sq);
      if (cands.length) {
        let m = cands[0];
        if (cands.length > 1) {
          const promo = await askPromotion(st.pos.turn);
          m = cands.find((c) => c.promo === promo) ?? cands[0];
        }
        commit(m);
        return;
      }
    }
    const p = st.pos.board[sq];
    if (p && p.c === st.pos.turn) {
      st.selected = st.selected === sq ? null : sq;
    } else {
      st.selected = null;
    }
    update();
  }

  function undo() {
    if (!st.recs.length) return;
    if (st.finished) {
      toast('Partie terminee : lancez une nouvelle partie.');
      return;
    }
    const pop = () => {
      const r = st.recs.pop()!;
      st.pos = r.before;
      st.keys.pop();
    };
    pop();
    if (st.mode === 'ai' && st.recs.length && st.pos.turn !== st.playerColor) pop();
    st.thinking = false;
    st.selected = null;
    st.hint = null;
    update();
    if (isAiTurn()) scheduleAi();
  }

  function askHint() {
    if (st.finished || st.thinking) return;
    if (st.mode === 'ai' && st.pos.turn !== st.playerColor) return;
    st.thinking = true;
    update();
    window.setTimeout(() => {
      const res = search(st.pos, { depth: 3, timeMs: 900 });
      st.thinking = false;
      if (res.move) {
        const all = legalMoves(st.pos);
        const san = moveToSan(st.pos, res.move, all);
        st.hint = {
          from: res.move.from,
          to: res.move.to,
          text: `Coup suggere : ${san}. ${explainMove(st.pos, res.move, res.score * (st.pos.turn === 'w' ? 1 : -1))}`,
        };
      } else {
        toast('Aucun coup disponible.');
      }
      update();
    }, 40);
  }

  // ---------- rendu ----------
  function playerBar(name: string, sub: string, active: boolean, avatar: string) {
    const bar = h('div', { class: `player-bar${active ? ' turn' : ''}` });
    bar.append(h('div', { class: 'avatar', text: avatar }));
    const info = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '1px' } });
    info.append(h('span', { style: { fontWeight: '700' }, text: name }));
    info.append(h('span', { class: 'tiny muted', text: sub }));
    bar.append(info, h('div', { class: 'spacer' }));
    if (active) bar.append(h('span', { class: 'pill gold', text: st.thinking ? 'reflechit…' : 'a son tour' }));
    return bar;
  }

  function buildSetup() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Nouvelle partie' }));

    const modeSeg = h('div', { class: 'seg', style: { marginBottom: '12px' } });
    const aiBtn = h('button', { class: st.mode === 'ai' ? 'active' : '', text: '🤖 Contre l’IA' });
    const localBtn = h('button', { class: st.mode === 'local' ? 'active' : '', text: '👥 2 joueurs' });
    aiBtn.onclick = () => {
      st.mode = 'ai';
      reset();
    };
    localBtn.onclick = () => {
      st.mode = 'local';
      reset();
    };
    modeSeg.append(aiBtn, localBtn);
    card.append(modeSeg);

    if (st.mode === 'ai') {
      const levelSel = h('select', {});
      LEVELS.forEach((lvl) => {
        const opt = h('option', { value: String(lvl.level), text: `Niveau ${lvl.level} — ${lvl.name} (~${lvl.elo} Elo)` });
        if (lvl.level === st.level) opt.selected = true;
        levelSel.append(opt);
      });
      levelSel.onchange = () => {
        st.level = Number(levelSel.value);
        reset();
      };
      card.append(h('label', { class: 'field' }, 'Niveau de l’IA', levelSel));

      const colorSeg = h('div', { class: 'seg', style: { marginTop: '2px' } });
      const opts: [Color | 'random', string][] = [
        ['w', '♔ Blancs'],
        ['b', '♚ Noirs'],
        ['random', '🎲 Aleatoire'],
      ];
      for (const [val, label] of opts) {
        const active =
          (val === 'random' && st.label === 'random') ||
          (val !== 'random' && st.label !== 'random' && st.playerColor === val);
        const btn = h('button', { class: active ? 'active' : '', text: label });
        btn.onclick = () => {
          if (val === 'random') {
            st.label = 'random';
            st.playerColor = Math.random() < 0.5 ? 'w' : 'b';
          } else {
            st.label = '';
            st.playerColor = val;
          }
          reset();
        };
        colorSeg.append(btn);
      }
      card.append(h('label', { class: 'field' }, 'Votre camp', colorSeg));
    } else {
      card.append(
        h('div', { class: 'notice small', text: 'Les deux joueurs jouent sur cet ecran. Les coups sont enregistres et revisables.' }),
      );
    }

    const startBtn = h('button', { class: 'btn primary', style: { width: '100%', marginTop: '12px' }, onclick: () => reset() }, 'Commencer');
    card.append(startBtn);
    return card;
  }

  function buildStatus() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Partie' }));
    const status = getStatus(st.pos, st.keys);
    const turnLabel = st.pos.turn === 'w' ? 'aux Blancs' : 'aux Noirs';
    let text = '';
    if (st.finished) text = st.banner?.title ?? 'Terminee';
    else text = status.reason === 'Echec' ? `Echec ! Les ${turnLabel === 'aux Blancs' ? 'Blancs' : 'Noirs'} doivent parer.` : `Trait ${turnLabel}.`;
    card.append(h('div', { class: 'pill ' + (st.finished ? 'gold' : 'green'), text }));
    card.append(h('div', { style: { marginTop: '12px' } }, buildMoves()));
    const captured = buildCaptured();
    if (captured) card.append(h('div', { class: 'row tight', style: { marginTop: '8px' } }, captured));
    return card;
  }

  function buildMoves() {
    const box = h('div', { class: 'moves' });
    if (!st.recs.length) {
      box.classList.add('empty');
      box.textContent = 'Aucun coup joue pour l’instant.';
      return box;
    }
    const last = st.recs.length - 1;
    for (let i = 0; i < st.recs.length; i += 2) {
      const row = h('div', { class: 'mv-row' });
      row.append(h('span', { class: 'num', text: `${i / 2 + 1}.` }));
      row.append(h('span', { class: 'san' + (i === last ? ' current' : ''), text: st.recs[i].san }));
      row.append(
        h('span', {
          class: 'san' + (i + 1 === last ? ' current' : ''),
          text: st.recs[i + 1]?.san ?? '',
        }),
      );
      box.append(row);
    }
    window.setTimeout(() => (box.scrollTop = box.scrollHeight), 0);
    return box;
  }

  function buildCaptured() {
    const byWhite: string[] = [];
    const byBlack: string[] = [];
    for (const r of st.recs) {
      const cap = r.move.captured;
      if (!cap) continue;
      if (cap.c === 'b') byWhite.push(GLYPHS[cap.t]);
      else byBlack.push(GLYPHS[cap.t]);
    }
    if (!byWhite.length && !byBlack.length) return null;
    const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '16px' } });
    if (byWhite.length) {
      wrap.append(h('div', { style: { color: '#fffdf7' }, text: byWhite.join(' ') }));
    }
    if (byBlack.length) {
      wrap.append(h('div', { style: { color: '#202730' }, text: byBlack.join(' ') }));
    }
    return wrap;
  }

  function buildCoach() {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Coach IA' }));
    const cp = evaluate(st.pos);
    const pct = Math.round((1 / (1 + Math.exp(-cp / 320))) * 100);
    const bar = h('div', { class: 'progress' });
    const fill = h('div', {});
    fill.style.width = `${pct}%`;
    fill.style.background = 'linear-gradient(90deg,#f0f0eb,#d8d2c2)';
    bar.append(fill);
    card.append(
      h('div', { class: 'row', style: { justifyContent: 'space-between', fontSize: '12px' } },
        h('span', { class: 'muted', text: 'Noirs' }),
        h('span', { class: 'muted', text: 'Blancs' })),
      bar,
      h('p', { class: 'small', style: { margin: '10px 0 0' }, text: evalVerdict(cp) }),
    );
    if (st.hint) {
      card.append(h('div', { class: 'notice warn small', style: { marginTop: '10px' }, text: st.hint.text }));
    } else {
      card.append(
        h('p', { class: 'tiny muted', style: { marginBottom: '0' } },
          'Utilisez « Indice » pour recevoir une suggestion expliquee par le moteur.'),
      );
    }
    return card;
  }

  function buildBanner() {
    if (!st.banner) return h('div', {});
    const b = st.banner;
    const card = h('div', { class: 'card', style: { borderColor: b.tone === 'green' ? 'rgba(79,191,139,.5)' : b.tone === 'red' ? 'rgba(226,88,77,.5)' : 'rgba(224,179,76,.5)' } });
    const row = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    row.append(
      h('div', {},
        h('div', { style: { fontWeight: '800', fontSize: '19px' }, text: b.title }),
        h('div', { class: 'small muted', text: b.sub })),
    );
    if (b.delta !== undefined && b.delta !== 0) {
      row.append(
        h('div', {
          class: b.delta > 0 ? 'delta-up' : 'delta-down',
          style: { fontSize: '18px' },
          text: `${b.delta > 0 ? '+' : ''}${b.delta} Elo`,
        }),
      );
    }
    card.append(row);
    const btns = h('div', { class: 'row', style: { marginTop: '12px' } });
    btns.append(h('button', { class: 'btn primary', onclick: () => reset() }, 'Rejouer'));
    btns.append(
      h('button', {
        class: 'btn',
        onclick: () => {
          app.reviewId = st.gameId;
          app.navigate('review');
        },
      }, 'Analyser la partie'),
    );
    card.append(btns);
    return card;
  }

  function buildActions() {
    clear(actions);
    const hintBtn = h('button', { class: 'btn', onclick: askHint, disabled: st.finished }, '💡 Indice');
    const undoBtn = h('button', { class: 'btn', onclick: undo, disabled: st.finished || !st.recs.length }, '↶ Annuler');
    const flipBtn = h('button', {
      class: 'btn ghost',
      onclick: () => {
        st.flipped = !st.flipped;
        update();
      },
    }, '⇅ Retourner');
    const resignBtn = h('button', { class: 'btn danger', disabled: st.finished }, '⚑ Abandonner');
    resignBtn.onclick = () => {
      if (st.finished) return;
      const loser = st.mode === 'ai' ? st.playerColor : st.pos.turn;
      conclude(loser === 'w' ? 'b' : 'w', 'Abandon', true);
    };
    actions.append(hintBtn, undoBtn, flipBtn, resignBtn);
  }

  function update() {
    // barres joueurs
    clear(topBarHost);
    clear(bottomBarHost);
    const aiName = `${LEVELS[st.level - 1].name} (~${LEVELS[st.level - 1].elo})`;
    const whiteName = st.mode === 'ai'
      ? st.playerColor === 'w' ? 'Vous' : aiName
      : 'Blancs';
    const blackName = st.mode === 'ai'
      ? st.playerColor === 'b' ? 'Vous' : aiName
      : 'Noirs';

    const topIsWhite = st.flipped;
    const top = topIsWhite
      ? { name: whiteName, sub: 'Blancs', color: 'w' as Color }
      : { name: blackName, sub: 'Noirs', color: 'b' as Color };
    const bottom = topIsWhite
      ? { name: blackName, sub: 'Noirs', color: 'b' as Color }
      : { name: whiteName, sub: 'Blancs', color: 'w' as Color };

    topBarHost.append(
      playerBar(top.name, `${top.sub}${st.mode === 'ai' && top.name !== 'Vous' ? ' · IA' : ''}`, !st.finished && st.pos.turn === top.color, top.color === 'w' ? '♔' : '♚'),
    );
    bottomBarHost.append(
      playerBar(bottom.name, `${bottom.sub}${st.mode === 'ai' && bottom.name !== 'Vous' ? ' · IA' : ''}`, !st.finished && st.pos.turn === bottom.color, bottom.color === 'w' ? '♔' : '♚'),
    );

    const all = legalMoves(st.pos);
    const targets = st.selected === null ? [] : all.filter((m) => m.from === st.selected);
    const statusNow = getStatus(st.pos, st.keys);
    const kingSq =
      statusNow.status === 'playing' && inCheck(st.pos)
        ? findKing(st.pos.board, st.pos.turn)
        : null;
    renderChessBoard(boardHost, {
      board: st.pos.board,
      flipped: st.flipped,
      selected: st.selected,
      targets,
      lastMove: st.recs.length ? st.recs[st.recs.length - 1].move : null,
      checkSquare: kingSq,
      hint: st.hint,
      onSquare: (sq) => void clickSquare(sq),
    });

    clear(setupHost);
    setupHost.append(buildSetup());
    clear(statusHost);
    statusHost.append(buildStatus());
    clear(coachHost);
    coachHost.append(buildCoach());
    clear(bannerHost);
    bannerHost.append(buildBanner());
    buildActions();
    newTop.classList.toggle('hidden', false);
  }

  function onShow() {
    if (app.pendingFen) {
      const fen = app.pendingFen;
      app.pendingFen = null;
      st.mode = 'ai';
      st.playerColor = 'w';
      st.label = '';
      reset(fen);
      toast(app.pendingLabel || 'Position de depart chargee.');
    }
  }

  reset();

  return { el, onShow };
}
