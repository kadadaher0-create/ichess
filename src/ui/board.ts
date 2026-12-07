// Rendu des echiquiers (standard 8x8 et 4 joueurs 14x14)

import { Board, Move, Piece } from '../chess/engine';
import {
  FBoard,
  FOUR_N,
  FourMove,
  FourPos,
  SEAT_COLORS,
  colOf,
  idx,
  rowOf,
} from '../chess/four';
import { h } from './dom';

export const GLYPHS: Record<string, string> = {
  p: '♟',
  n: '♞',
  b: '♝',
  r: '♜',
  q: '♛',
  k: '♚',
};

export function pieceSpan(p: Piece, ghost = false): HTMLElement {
  return h('span', {
    class: `piece ${p.c}${ghost ? ' ghost' : ''}`,
    text: GLYPHS[p.t],
  });
}

export interface BoardOptions {
  board: Board;
  flipped?: boolean;
  selected?: number | null;
  targets?: Move[];
  lastMove?: { from: number; to: number } | null;
  checkSquare?: number | null;
  hint?: { from: number; to: number } | null;
  animate?: boolean;
  onSquare?: (sq: number) => void;
}

export function renderChessBoard(host: HTMLElement, o: BoardOptions) {
  host.className = 'board';
  host.innerHTML = '';
  const flipped = !!o.flipped;
  const targetSet = new Map<number, boolean>();
  for (const m of o.targets ?? []) targetSet.set(m.to, !!(m.captured || m.isEp));

  const grid: HTMLElement[] = new Array(64);
  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const r = flipped ? 7 - dr : dr;
      const c = flipped ? 7 - dc : dc;
      const sq = r * 8 + c;
      const isLight = (r + c) % 2 === 0;
      const cls = ['sq', isLight ? 'light' : 'dark'];
      if (o.selected === sq) cls.push('selected');
      if (o.lastMove && (o.lastMove.from === sq || o.lastMove.to === sq)) cls.push('last');
      if (targetSet.has(sq)) cls.push('target');
      if (targetSet.get(sq)) cls.push('capture');
      if (o.checkSquare === sq) cls.push('check');
      if (o.hint && o.hint.from === sq) cls.push('hint-from');
      if (o.hint && o.hint.to === sq) cls.push('hint-to');

      const cell = h('div', {
        class: cls.join(' '),
        dataset: { sq: String(sq) },
        onclick: o.onSquare ? () => o.onSquare!(sq) : undefined,
      });
      if (dr === 7) {
        cell.append(h('span', { class: 'coord file', text: 'abcdefgh'[c] }));
      }
      if (dc === 0) {
        cell.append(h('span', { class: 'coord rank', text: String(8 - r) }));
      }
      const p = o.board[sq];
      if (p) cell.append(pieceSpan(p));
      grid[dr * 8 + dc] = cell;
    }
  }
  for (const cell of grid) host.append(cell);
}

export interface FourBoardOptions {
  pos: FourPos;
  viewer: number;
  selected?: number | null;
  targets?: FourMove[];
  lastMove?: { from: number; to: number } | null;
  onSquare?: (sq: number) => void;
}

function rotate(r: number, c: number, times: number): [number, number] {
  for (let i = 0; i < times; i++) {
    const nr = c;
    const nc = FOUR_N - 1 - r;
    r = nr;
    c = nc;
  }
  return [r, c];
}

const VIEW_TURNS = [2, 1, 0, 3]; // Nord=2, Est=1, Sud=0, Ouest=3

export function renderFourBoard(host: HTMLElement, o: FourBoardOptions) {
  host.className = 'board four';
  host.innerHTML = '';
  const turns = VIEW_TURNS[o.viewer] ?? 0;
  const cells: HTMLElement[] = new Array(FOUR_N * FOUR_N);
  const targetSet = new Map<number, boolean>();
  for (const m of o.targets ?? []) targetSet.set(m.to, !!m.captured);

  // cases vides / invalides en premier
  for (let dr = 0; dr < FOUR_N; dr++) {
    for (let dc = 0; dc < FOUR_N; dc++) {
      // retrouver la case source affichee en (dr, dc)
      const [sr, sc] = rotateInverse(dr, dc, turns);
      const valid = (sr >= 3 && sr <= 10) || (sc >= 3 && sc <= 10);
      const isLight = (sr + sc) % 2 === 0;
      const cell = h('div', {
        class: `sq ${valid ? (isLight ? 'light' : 'dark') : 'void'}`,
        onclick: valid && o.onSquare ? () => o.onSquare!(idx(sr, sc)) : undefined,
      });
      cells[dr * FOUR_N + dc] = cell;
    }
  }

  for (let sq = 0; sq < FOUR_N * FOUR_N; sq++) {
    const r = rowOf(sq);
    const c = colOf(sq);
    if (!((r >= 3 && r <= 10) || (c >= 3 && c <= 10))) continue;
    const [dr, dc] = rotate(r, c, turns);
    const cell = cells[dr * FOUR_N + dc];
    if (!cell) continue;
    if (o.selected === sq) cell.classList.add('selected');
    if (o.lastMove && (o.lastMove.from === sq || o.lastMove.to === sq)) cell.classList.add('last');
    if (targetSet.has(sq)) {
      cell.classList.add('target');
      if (targetSet.get(sq)) cell.classList.add('capture');
    }
    const p = o.pos.board[sq];
    if (p) {
      const span = h('span', { class: `piece ${p.o === 2 || p.o === 0 ? '' : ''}`, text: GLYPHS[p.t] });
      span.style.color = SEAT_COLORS[p.o];
      span.style.textShadow = '0 1px 2px rgba(0,0,0,.65)';
      cell.append(span);
    }
  }

  for (const cell of cells) host.append(cell);
}

function rotateInverse(dr: number, dc: number, times: number): [number, number] {
  // rotate() applique times rotations horaires ; on cherche la source
  const inv = (4 - (times % 4)) % 4;
  return rotate(dr, dc, inv);
}

/** Met en evidence une piece du dernier coup (pour l'animation douce). */
export function flashSquare(host: HTMLElement, sq: number) {
  const cell = host.querySelector(`[data-sq="${sq}"]`);
  if (!cell) return;
  cell.classList.add('last');
  setTimeout(() => cell.classList.remove('last'), 700);
}
