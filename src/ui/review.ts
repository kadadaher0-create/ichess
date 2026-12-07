// page Reviser : rejouer ses parties, graphique d'evaluation, gaffes, entrainement

import { app } from '../app';
import { inCheck, findKing, parseFen, toFen } from '../chess/engine';
import { analyseGame, formatEval, replayGame } from '../review';
import { Analysis, SavedGame, deleteGame, loadGames, resultLetter, updateGame } from '../state';
import { renderChessBoard } from './board';
import { h, clear, dateLabel, toast } from './dom';
import { lineChart } from './chart';

export function createReviewPage(): { el: HTMLElement; onShow: () => void } {
  const st = {
    games: loadGames(),
    selectedId: null as string | null,
    ply: 0,
    analysis: null as Analysis | null,
    analysing: false,
    progress: 0,
    replay: null as ReturnType<typeof replayGame> | null,
    game: null as SavedGame | null,
  };

  const el = h('div', { class: 'page' });
  const head = h('div', {});
  head.append(
    h('h1', { text: 'Réviser mes parties' }),
    h('p', { class: 'muted small', text: 'Rejouez chaque coup, visualisez l’evaluation et faites analyser vos gaffes par l’IA.' }),
  );
  const body = h('div', {});
  el.append(head, body);

  function refreshGames() {
    st.games = loadGames();
  }

  function openGame(id: string) {
    refreshGames();
    const game = st.games.find((g) => g.id === id) ?? null;
    st.game = game;
    st.selectedId = id;
    st.ply = 0;
    st.analysis = game?.analysis ?? null;
    st.replay = game && game.variant === 'chess' ? replayGame(game) : null;
    st.progress = 0;
    render();
  }

  async function runAnalysis() {
    if (!st.game || st.game.variant !== 'chess' || st.analysing) return;
    st.analysing = true;
    st.progress = 0;
    render();
    try {
      const result = await analyseGame(st.game, (done, total) => {
        st.progress = Math.round((done / total) * 100);
        const bar = el.querySelector('.progress > div') as HTMLElement | null;
        if (bar) bar.style.width = `${st.progress}%`;
        const label = el.querySelector('.progress-label') as HTMLElement | null;
        if (label) label.textContent = `${st.progress}%`;
      });
      st.analysis = result;
      st.game.analysis = result;
      updateGame(st.game);
      toast('Analyse terminee.');
    } catch {
      toast('L’analyse a echoue.');
    }
    st.analysing = false;
    render();
  }

  function renderGameList(): HTMLElement {
    const card = h('div', { class: 'card' });
    const header = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    header.append(h('h3', { text: `Mes parties (${st.games.length})` }));
    card.append(header);

    if (!st.games.length) {
      card.append(
        h('div', { class: 'notice small' },
          'Aucune partie enregistree. Jouez contre l’IA ou a deux, elles apparaitront ici automatiquement.'),
      );
      return card;
    }

    const list = h('div', { class: 'game-list', style: { marginTop: '10px' } });
    for (const g of st.games.slice(0, 30)) {
      const item = h('div', {
        class: 'game-item',
        style: g.id === st.selectedId ? { borderColor: 'var(--gold)' } : {},
        onclick: () => openGame(g.id),
      });
      item.append(h('div', { class: `res ${g.result}`, text: resultLetter(g.result) }));
      const info = h('div', { style: { flex: '1', minWidth: '0' } });
      info.append(
        h('div', { style: { fontWeight: '700', fontSize: '13.5px' }, text: g.opponent }),
      );
      const meta = g.variant === 'four'
        ? '4 joueurs'
        : `${g.moves.length} coups · ${g.mode === 'ai' ? 'IA' : g.mode === 'online' ? 'En ligne' : 'Local'}`;
      info.append(h('div', { class: 'tiny muted', text: `${dateLabel(g.date)} · ${meta}` }));
      item.append(info);
      if (g.variant === 'chess' && g.analysis) {
        item.append(h('span', { class: 'pill green tiny', text: 'analyse' }));
      }
      const del = h('button', {
        class: 'btn small ghost',
        text: '✕',
        onclick: (e: Event) => {
          e.stopPropagation();
          deleteGame(g.id);
          if (st.selectedId === g.id) {
            st.selectedId = null;
            st.game = null;
            st.replay = null;
            st.analysis = null;
          }
          refreshGames();
          render();
        },
      });
      item.append(del);
      list.append(item);
    }
    card.append(list);
    return card;
  }

  function buildDetail() {
    const game = st.game;
    const wrap = h('div', {});
    if (!game) {
      wrap.append(
        h('div', { class: 'card' },
          h('h2', { text: 'Selectionnez une partie' }),
          h('p', { class: 'small muted', text: 'Choisissez une partie dans la liste pour la rejouer coup par coup.' })),
      );
      return wrap;
    }

    const grid = h('div', { class: 'grid-2' });
    const left = h('div', { class: 'board-area' });

    if (game.variant === 'four') {
      left.append(
        h('div', { class: 'card' },
          h('h2', { text: 'Partie a 4 joueurs' }),
          h('p', { class: 'small muted', text: game.detail || '' }),
          h('div', { class: 'notice small', text: 'La revision avec graphique est disponible pour les parties d’echecs classiques. Les parties a 4 sont conservees dans l’historique.' }),
        ),
      );
      grid.append(left, h('div', {}, buildMeta(game)));
      wrap.append(grid);
      return wrap;
    }

    const replay = st.replay;
    if (!replay) {
      wrap.append(h('div', { class: 'card', text: 'Partie illisible.' }));
      return wrap;
    }
    const pos = replay.positions[Math.min(st.ply, replay.positions.length - 1)];
    const boardHost = h('div', { class: 'board' });
    renderChessBoard(boardHost, {
      board: pos.board,
      selected: null,
      lastMove: st.ply > 0 ? replay.moves[st.ply - 1] : null,
      checkSquare: inCheck(pos) ? findKing(pos.board, pos.turn) : null,
      onSquare: () => {},
    });

    const controls = h('div', { class: 'review-controls' });
    const setPly = (p: number) => {
      st.ply = Math.max(0, Math.min(replay.positions.length - 1, p));
      render();
    };
    controls.append(
      h('button', { class: 'btn', onclick: () => setPly(0) }, '⏮'),
      h('button', { class: 'btn', onclick: () => setPly(st.ply - 1) }, '◀'),
      h('button', { class: 'btn', onclick: () => setPly(st.ply + 1) }, '▶'),
      h('button', { class: 'btn', onclick: () => setPly(replay.positions.length - 1) }, '⏭'),
      h('span', { class: 'pill', text: `Coup ${st.ply} / ${replay.positions.length - 1}` }),
    );
    const slider = h('input', { type: 'range', min: '0', max: String(replay.positions.length - 1), value: String(st.ply), style: { width: '100%' } });
    slider.oninput = () => setPly(Number(slider.value));

    const trainBtn = h('button', {
      class: 'btn',
      onclick: () => {
        app.pendingFen = toFen(pos);
        app.pendingLabel = 'Position de la partie chargee : jouez contre l’IA pour vous entrainer.';
        app.navigate('play');
      },
    }, '🎯 S’entrainer ici contre l’IA');

    const flipNote = h('div', { class: 'row', style: { marginTop: '10px' } }, trainBtn);

    left.append(boardHost, controls, slider, flipNote);
    left.append(buildGraph(game));
    grid.append(left, h('div', {}, buildMeta(game), buildAnalysisPanel(game)));
    wrap.append(grid);
    return wrap;
  }

  function buildGraph(game: SavedGame) {
    const card = h('div', { class: 'card' });
    card.append(h('h3', { text: 'Evaluation' }));
    if (!st.analysis) {
      card.append(
        h('div', { class: 'notice small' },
          'Lancez l’analyse IA pour obtenir le graphique d’evaluation et la liste de vos gaffes.'),
      );
      return card;
    }
    const clamp = (v: number) => Math.max(-1500, Math.min(1500, v));
    const wrap = h('div', { class: 'graph-wrap' });
    wrap.append(lineChart(st.analysis.evals.map(clamp), { baseline: true, height: 160 }));
    card.append(wrap);
    const labels = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    labels.append(h('span', { class: 'tiny muted', text: 'Debut' }));
    labels.append(h('span', { class: 'tiny muted', text: 'Position finale' }));
    card.append(labels);
    return card;
  }

  function buildMeta(game: SavedGame) {
    const card = h('div', { class: 'card' });
    const title = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    title.append(
      h('div', {},
        h('h2', { text: game.result === 'win' ? 'Victoire' : game.result === 'draw' ? 'Nulle' : 'Defaite' }),
        h('div', { class: 'small muted', text: `${game.opponent} · ${dateLabel(game.date)}` })),
    );
    const badge = h('div', { class: `res ${game.result}`, text: resultLetter(game.result) });
    badge.style.width = '44px';
    badge.style.height = '44px';
    title.append(badge);
    card.append(title);

    const stats = h('div', { class: 'stats', style: { marginTop: '12px' } });
    const mk = (v: string, l: string, cls = '') => {
      const s = h('div', { class: `stat ${cls}` });
      s.append(h('div', { class: 'v', text: v }), h('div', { class: 'l', text: l }));
      return s;
    };
    stats.append(
      mk(String(game.moves.length), 'Coups'),
      mk(game.detail || '—', 'Fin de partie'),
      mk(game.mode === 'ai' ? 'IA' : game.mode === 'online' ? 'Ligne' : 'Local', 'Mode'),
    );
    card.append(stats);
    if (st.analysis) {
      const acc = h('div', { class: 'stats', style: { marginTop: '10px' } });
      const a = h('div', { class: 'stat green' });
      a.append(h('div', { class: 'v', text: `${st.analysis.accuracy.w}%` }), h('div', { class: 'l', text: 'Precision Blancs' }));
      const b = h('div', { class: 'stat' });
      b.append(h('div', { class: 'v', text: `${st.analysis.accuracy.b}%` }), h('div', { class: 'l', text: 'Precision Noirs' }));
      const info = h('div', { class: 'stat' });
      const blunders = st.analysis.notes.filter((n) => n.tone === 'blunder').length;
      info.append(h('div', { class: 'v', text: String(blunders) }), h('div', { class: 'l', text: 'Gaffes' }));
      acc.append(a, b, info);
      card.append(acc);
    }
    return card;
  }

  function buildAnalysisPanel(game: SavedGame) {
    const card = h('div', { class: 'card' });
    const header = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
    header.append(h('h3', { text: 'Analyse IA' }));
    card.append(header);

    if (!st.analysis) {
      const btn = h('button', { class: 'btn primary', onclick: () => void runAnalysis(), disabled: st.analysing }, st.analysing ? 'Analyse…' : '🧠 Analyser la partie');
      card.append(btn);
      if (st.analysing) {
        const bar = h('div', { class: 'progress', style: { marginTop: '10px' } });
        const fill = h('div', {});
        fill.style.width = `${st.progress}%`;
        const label = h('span', { class: 'progress-label tiny muted', text: `${st.progress}%` });
        bar.append(fill);
        card.append(bar, label);
      } else {
        card.append(
          h('p', { class: 'tiny muted', style: { marginTop: '8px' } },
            'Le moteur evalue chaque position et signale les gaffes, erreurs et imprecisions.'),
        );
      }
      return card;
    }

    const list = h('div', { class: 'moves', style: { maxHeight: '300px' } });
    if (!st.analysis.notes.length) {
      list.classList.add('empty');
      list.textContent = 'Aucun coup a analyser.';
    }
    for (const note of st.analysis.notes) {
      const row = h('div', { style: { padding: '5px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer' }, onclick: () => {
        st.ply = note.ply + 1;
        render();
      } });
      const line = h('div', { class: 'row', style: { justifyContent: 'space-between' } });
      const moveNo = Math.floor(note.ply / 2) + 1;
      line.append(
        h('span', { style: { fontWeight: '700', fontSize: '13px' } },
          `${moveNo}${note.ply % 2 === 0 ? '.' : '…'} ${note.san}`),
      );
      const tone = note.tone === 'blunder' ? 'red' : note.tone === 'mistake' ? 'red' : note.tone === 'inaccuracy' ? 'gold' : 'green';
      line.append(h('span', { class: `pill ${tone}`, text: note.label }));
      row.append(line);
      const detail = note.best
        ? `Meilleur : ${note.best} · eval ${formatEval(note.evalAfter)}`
        : `eval ${formatEval(note.evalAfter)}`;
      row.append(h('div', { class: 'tiny muted', text: detail }));
      list.append(row);
    }
    card.append(list);
    card.append(
      h('button', { class: 'btn small', style: { marginTop: '10px' }, onclick: () => void runAnalysis() }, 'Re-analyser'),
    );
    return card;
  }

  function render() {
    clear(body);
    const grid = h('div', { class: 'grid-2' });
    const left = h('div', {}, buildDetail());
    const right = h('div', {}, renderGameList());
    grid.append(left, right);
    body.append(grid);
  }

  function onShow() {
    refreshGames();
    if (app.reviewId) {
      const id = app.reviewId;
      app.reviewId = null;
      openGame(id);
    } else {
      render();
    }
  }

  render();
  return { el, onShow };
}
