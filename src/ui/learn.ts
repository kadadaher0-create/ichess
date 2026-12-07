// page Apprendre : lecons interactives sur les techniques

import { app } from '../app';
import { Move, Position, applyMove, parseFen, toFen } from '../chess/engine';
import { LESSONS, Lesson, parseSan } from '../lessons';
import { renderChessBoard } from './board';
import { h, clear } from './dom';

interface Built {
  positions: Position[];
  moves: Move[];
}

export function createLearnPage(): { el: HTMLElement; onShow: () => void } {
  const st = {
    index: 0,
    step: 0,
    built: null as Built | null,
  };

  const el = h('div', { class: 'page' });
  const head = h('div', {});
  head.append(
    h('h1', { text: 'Apprendre les techniques' }),
    h('p', { class: 'muted small', text: 'Ouvertures, tactiques et finales expliquees coup par coup. Demontez chaque mecanisme, puis entrainez-vous contre l’IA.' }),
  );

  const listHost = h('div', { style: { marginBottom: '18px' } });
  const content = h('div', {});
  el.append(head, listHost, content);

  function build(lesson: Lesson): Built {
    let pos = parseFen(lesson.startFen);
    const positions = [pos];
    const moves: Move[] = [];
    for (const step of lesson.steps) {
      const m = parseSan(pos, step.san);
      if (!m) break;
      moves.push(m);
      pos = applyMove(pos, m);
      positions.push(pos);
    }
    return { positions, moves };
  }

  function select(i: number) {
    st.index = i;
    st.step = 0;
    st.built = build(LESSONS[i]);
    render();
  }

  function renderList() {
    clear(listHost);
    const grid = h('div', { class: 'lesson-grid' });
    LESSONS.forEach((lesson, i) => {
      const card = h('button', {
        class: `lesson-card${i === st.index ? ' active' : ''}`,
        onclick: () => select(i),
      });
      card.append(h('div', { class: 'cat', text: `${lesson.category} · ${lesson.level}` }));
      card.append(h('div', { class: 'ttl', text: lesson.title }));
      card.append(h('div', { class: 'dsc', text: lesson.intro.slice(0, 80) + (lesson.intro.length > 80 ? '…' : '') }));
      grid.append(card);
    });
    listHost.append(grid);
  }

  function render() {
    renderList();
    clear(content);
    const lesson = LESSONS[st.index];
    const built = st.built ?? build(lesson);
    st.built = built;
    const step = Math.min(st.step, built.positions.length - 1);

    const grid = h('div', { class: 'grid-2' });
    const left = h('div', { class: 'board-area' });
    const boardHost = h('div', { class: 'board' });
    const startPos = built.positions[step];
    const lastMove = step > 0 ? built.moves[step - 1] : null;
    renderChessBoard(boardHost, {
      board: startPos.board,
      lastMove,
      onSquare: () => {},
    });

    const controls = h('div', { class: 'row' });
    const prev = h('button', { class: 'btn', text: '◀ Precedent' });
    const next = h('button', { class: 'btn primary', text: 'Suivant ▶' });
    const resetBtn = h('button', {
      class: 'btn ghost',
      text: '↺ Debut',
      onclick: () => {
        st.step = 0;
        render();
      },
    });
    prev.disabled = step === 0;
    next.disabled = step >= built.positions.length - 1;
    prev.onclick = () => {
      st.step = Math.max(0, step - 1);
      render();
    };
    next.onclick = () => {
      st.step = Math.min(built.positions.length - 1, step + 1);
      render();
    };
    controls.append(prev, next, resetBtn, h('span', { class: 'pill', text: `Coup ${step} / ${built.moves.length}` }));

    const trainBtn = h('button', {
      class: 'btn',
      onclick: () => {
        app.pendingFen = toFen(startPos);
        app.pendingLabel = `Entrainement : ${lesson.title}`;
        app.navigate('play');
      },
    }, '🎯 Jouer cette position contre l’IA');
    left.append(boardHost, controls, h('div', { class: 'row' }, trainBtn));

    const right = h('div', {});
    const info = h('div', { class: 'card' });
    info.append(h('span', { class: 'pill gold', text: `${lesson.category} · ${lesson.level}` }));
    info.append(h('h2', { style: { marginTop: '10px' }, text: lesson.title }));
    const text = h('div', { class: 'lesson-text' });
    if (step === 0) {
      text.textContent = lesson.intro;
    } else {
      const s = lesson.steps[step - 1];
      const moveLabel = h('div', { class: 'pill', style: { marginBottom: '8px' }, text: s.san });
      text.append(moveLabel, s.text);
    }
    info.append(text);

    const progress = h('div', { class: 'progress', style: { marginTop: '10px' } });
    const fill = h('div', {});
    fill.style.width = `${(step / Math.max(1, built.moves.length)) * 100}%`;
    progress.append(fill);
    info.append(progress);

    const points = h('div', { class: 'card' });
    points.append(h('h3', { text: 'A retenir' }));
    const ul = h('ul', { class: 'keypoints' });
    for (const p of lesson.points) ul.append(h('li', { text: p }));
    points.append(ul);

    const glossary = h('div', { class: 'card' });
    glossary.append(h('h3', { text: 'Valeurs des pieces' }));
    const table = h('table', { class: 'simple' });
    const values: [string, string][] = [
      ['Pion', '1 point'],
      ['Cavalier', '3 points'],
      ['Fou', '3 points'],
      ['Tour', '5 points'],
      ['Dame', '9 points'],
      ['Roi', 'inestimable'],
    ];
    for (const [n, v] of values) {
      const tr = h('tr', {}, h('td', { text: n }), h('td', { class: 'num', text: v }));
      table.append(tr);
    }
    glossary.append(table);

    right.append(info, points, glossary);
    grid.append(left, right);
    content.append(grid);
  }

  function onShow() {
    render();
  }

  select(0);
  return { el, onShow };
}
