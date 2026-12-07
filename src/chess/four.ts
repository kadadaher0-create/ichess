// iChess - moteur "echecs a 4 joueurs" (echiquier en croix 14x14, 160 cases)
//
// Regles iChess 4 joueurs (libre pour tous) :
// - 4 armees : Nord (0), Est (1), Sud (2), Ouest (3). Ordre de jeu Nord -> Est -> Sud -> Ouest.
// - Chaque armee a 16 pieces : 8 pieces sur sa rangée de fond, 8 pions devant.
// - Les pions avancent vers le centre puis vers le camp adverse et sont promus
//   sur la rangée de fond du joueur oppose.
// - Un joueur qui n'a plus de coup legal est elimine s'il est en echec, sinon il passe.
// - Le dernier joueur en vie gagne.

import { PieceType } from './engine';

export const FOUR_N = 14;
export const FOUR_SQUARES = FOUR_N * FOUR_N;

export type Seat = 0 | 1 | 2 | 3;

export interface FPiece {
  t: PieceType;
  o: Seat;
}

export type FBoard = (FPiece | null)[];

export interface FourPos {
  board: FBoard;
  turn: Seat;
  alive: boolean[];
  ply: number;
  eliminatedOrder: Seat[];
  winner: Seat | null;
  captured: number[]; // materiel capture par chaque joueur
}

export interface FourMove {
  from: number;
  to: number;
  piece: PieceType;
  promo?: PieceType;
  captured?: FPiece | null;
}

export const POINT_TARGET = 30;

export const SEAT_NAMES = ['Nord', 'Est', 'Sud', 'Ouest'];
export const SEAT_KEYS = ['n', 'e', 's', 'w'];
export const SEAT_COLORS = ['#e2574c', '#4d8df6', '#f2c14e', '#43b581'];

export const rowOf = (sq: number) => Math.floor(sq / FOUR_N);
export const colOf = (sq: number) => sq % FOUR_N;
export const idx = (r: number, c: number) => r * FOUR_N + c;

export function isValid(r: number, c: number): boolean {
  if (r < 0 || r >= FOUR_N || c < 0 || c >= FOUR_N) return false;
  return (r >= 3 && r <= 10) || (c >= 3 && c <= 10);
}

const KNIGHT_D: [number, number][] = [
  [1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1],
];
const KING_D: [number, number][] = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];
const BISHOP_D: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_D: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** direction avant (dr, dc) de chaque camp */
export const FWD: [number, number][] = [
  [1, 0], // Nord descend
  [0, -1], // Est va vers la gauche
  [-1, 0], // Sud monte
  [0, 1], // Ouest va vers la droite
];

function pawnStart(seat: Seat, r: number, c: number): boolean {
  if (seat === 0) return r === 1;
  if (seat === 2) return r === 12;
  if (seat === 1) return c === 12;
  return c === 1;
}

function promoRow(seat: Seat, r: number, c: number): boolean {
  if (seat === 0) return r === 13;
  if (seat === 2) return r === 0;
  if (seat === 1) return c === 0;
  return c === 13;
}

/** les deux directions de capture des pions d'un camp */
function pawnCaps(seat: Seat): [number, number][] {
  const [fr, fc] = FWD[seat];
  if (fr !== 0) return [[fr, -1], [fr, 1]];
  return [[-1, fc], [1, fc]];
}

export function initFour(): FourPos {
  const board: FBoard = new Array(FOUR_SQUARES).fill(null);
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  // Nord
  for (let i = 0; i < 8; i++) {
    board[idx(0, 3 + i)] = { t: back[i], o: 0 };
    board[idx(1, 3 + i)] = { t: 'p', o: 0 };
  }
  // Sud
  for (let i = 0; i < 8; i++) {
    board[idx(13, 3 + i)] = { t: back[7 - i], o: 2 };
    board[idx(12, 3 + i)] = { t: 'p', o: 2 };
  }
  // Ouest
  for (let i = 0; i < 8; i++) {
    board[idx(3 + i, 0)] = { t: back[i], o: 3 };
    board[idx(3 + i, 1)] = { t: 'p', o: 3 };
  }
  // Est
  for (let i = 0; i < 8; i++) {
    board[idx(3 + i, 13)] = { t: back[7 - i], o: 1 };
    board[idx(3 + i, 12)] = { t: 'p', o: 1 };
  }

  return {
    board,
    turn: 0,
    alive: [true, true, true, true],
    ply: 0,
    eliminatedOrder: [],
    winner: null,
    captured: [0, 0, 0, 0],
  };
}

export function cloneFour(pos: FourPos): FourPos {
  return {
    board: pos.board.slice(),
    turn: pos.turn,
    alive: pos.alive.slice(),
    ply: pos.ply,
    eliminatedOrder: pos.eliminatedOrder.slice(),
    winner: pos.winner,
    captured: pos.captured.slice(),
  };
}

export function isAttackedFour(board: FBoard, sq: number, by: Seat): boolean {
  const r = rowOf(sq);
  const c = colOf(sq);

  // pions : un pion attaque selon ses diagonales ; chercher depuis la case
  for (const [dr, dc] of pawnCaps(by)) {
    const pr = r - dr;
    const pc = c - dc;
    if (!isValid(pr, pc)) continue;
    const p = board[idx(pr, pc)];
    if (p && p.o === by && p.t === 'p') return true;
  }
  for (const [dr, dc] of KNIGHT_D) {
    if (!isValid(r + dr, c + dc)) continue;
    const p = board[idx(r + dr, c + dc)];
    if (p && p.o === by && p.t === 'n') return true;
  }
  for (const [dr, dc] of KING_D) {
    if (!isValid(r + dr, c + dc)) continue;
    const p = board[idx(r + dr, c + dc)];
    if (p && p.o === by && p.t === 'k') return true;
  }
  for (const [dr, dc] of BISHOP_D) {
    let rr = r + dr;
    let cc = c + dc;
    while (isValid(rr, cc)) {
      const p = board[idx(rr, cc)];
      if (p) {
        if (p.o === by && (p.t === 'b' || p.t === 'q')) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  for (const [dr, dc] of ROOK_D) {
    let rr = r + dr;
    let cc = c + dc;
    while (isValid(rr, cc)) {
      const p = board[idx(rr, cc)];
      if (p) {
        if (p.o === by && (p.t === 'r' || p.t === 'q')) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  return false;
}

export function findKingFour(board: FBoard, seat: Seat): number {
  for (let i = 0; i < FOUR_SQUARES; i++) {
    const p = board[i];
    if (p && p.o === seat && p.t === 'k') return i;
  }
  return -1;
}

/** Le roi de `seat` est-il attaque par un autre joueur ? */
export function inCheckFour(pos: FourPos, seat: Seat): boolean {
  const k = findKingFour(pos.board, seat);
  if (k < 0) return false;
  for (let s = 0; s < 4; s++) {
    if (s === seat || !pos.alive[s]) continue;
    if (isAttackedFour(pos.board, k, s as Seat)) return true;
  }
  return false;
}

function pushPromotions(out: FourMove[], base: FourMove, seat: Seat, r: number, c: number) {
  if (promoRow(seat, r, c)) {
    for (const promo of ['q', 'r', 'b', 'n'] as PieceType[]) {
      out.push({ ...base, promo });
    }
  } else {
    out.push(base);
  }
}

export function generateFourMoves(pos: FourPos, seat: Seat = pos.turn): FourMove[] {
  const out: FourMove[] = [];
  const board = pos.board;
  for (let i = 0; i < FOUR_SQUARES; i++) {
    const p = board[i];
    if (!p || p.o !== seat) continue;
    const r = rowOf(i);
    const c = colOf(i);

    if (p.t === 'p') {
      const [fr, fc] = FWD[seat];
      const oneR = r + fr;
      const oneC = c + fc;
      if (isValid(oneR, oneC) && !board[idx(oneR, oneC)]) {
        pushPromotions(out, { from: i, to: idx(oneR, oneC), piece: 'p' }, seat, oneR, oneC);
        const twoR = r + fr * 2;
        const twoC = c + fc * 2;
        if (pawnStart(seat, r, c) && isValid(twoR, twoC) && !board[idx(twoR, twoC)]) {
          out.push({ from: i, to: idx(twoR, twoC), piece: 'p' });
        }
      }
      for (const [dr, dc] of pawnCaps(seat)) {
        const tr = r + dr;
        const tc = c + dc;
        if (!isValid(tr, tc)) continue;
        const target = board[idx(tr, tc)];
        if (target && target.o !== seat) {
          pushPromotions(
            out,
            { from: i, to: idx(tr, tc), piece: 'p', captured: target },
            seat,
            tr,
            tc,
          );
        }
      }
      continue;
    }

    if (p.t === 'n') {
      for (const [dr, dc] of KNIGHT_D) {
        const tr = r + dr;
        const tc = c + dc;
        if (!isValid(tr, tc)) continue;
        const target = board[idx(tr, tc)];
        if (target && target.o === seat) continue;
        out.push({ from: i, to: idx(tr, tc), piece: 'n', captured: target });
      }
      continue;
    }

    if (p.t === 'k') {
      for (const [dr, dc] of KING_D) {
        const tr = r + dr;
        const tc = c + dc;
        if (!isValid(tr, tc)) continue;
        const target = board[idx(tr, tc)];
        if (target && target.o === seat) continue;
        out.push({ from: i, to: idx(tr, tc), piece: 'k', captured: target });
      }
      continue;
    }

    const dirs =
      p.t === 'b' ? BISHOP_D : p.t === 'r' ? ROOK_D : [...BISHOP_D, ...ROOK_D];
    for (const [dr, dc] of dirs) {
      let rr = r + dr;
      let cc = c + dc;
      while (isValid(rr, cc)) {
        const to = idx(rr, cc);
        const target = board[to];
        if (!target) {
          out.push({ from: i, to, piece: p.t });
        } else {
          if (target.o !== seat) out.push({ from: i, to, piece: p.t, captured: target });
          break;
        }
        rr += dr;
        cc += dc;
      }
    }
  }
  return out;
}

const PVAL: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function applyFourMove(pos: FourPos, m: FourMove): FourPos {
  const n = cloneFour(pos);
  const p = n.board[m.from]!;
  n.board[m.from] = null;
  n.board[m.to] = m.promo ? { t: m.promo, o: p.o } : { ...p };
  if (m.captured) n.captured[p.o] += PVAL[m.captured.t];
  n.ply++;
  return n;
}

export function legalFourMoves(pos: FourPos, seat: Seat = pos.turn): FourMove[] {
  const out: FourMove[] = [];
  for (const m of generateFourMoves(pos, seat)) {
    const next = applyFourMove(pos, m);
    const k = findKingFour(next.board, seat);
    if (k < 0) continue;
    let attacked = false;
    for (let s = 0; s < 4; s++) {
      if (s === seat || !pos.alive[s]) continue;
      if (isAttackedFour(next.board, k, s as Seat)) {
        attacked = true;
        break;
      }
    }
    if (!attacked) out.push(m);
  }
  return out;
}

export interface TurnResolution {
  pos: FourPos;
  notes: string[];
}

/** Elimine les joueurs sans roi ou mats, fait passer les joueurs bloques. */
export function startFourTurn(pos: FourPos): TurnResolution {
  let cur = cloneFour(pos);
  const notes: string[] = [];
  if (cur.winner !== null) return { pos: cur, notes };

  let guard = 0;
  while (guard++ < 12) {
    const seat = cur.turn;
    if (!cur.alive[seat]) {
      cur.turn = ((seat + 1) % 4) as Seat;
      continue;
    }
    if (findKingFour(cur.board, seat) < 0) {
      cur.alive[seat] = false;
      cur.eliminatedOrder.push(seat);
      notes.push(`${SEAT_NAMES[seat]} est elimine (roi capture).`);
      cur.turn = ((seat + 1) % 4) as Seat;
      continue;
    }
    const moves = legalFourMoves(cur, seat);
    if (moves.length === 0) {
      const checked = inCheckFour(cur, seat);
      cur.alive[seat] = false;
      cur.eliminatedOrder.push(seat);
      notes.push(
        `${SEAT_NAMES[seat]} est elimine (${checked ? 'echec et mat' : 'aucun coup possible'}).`,
      );
      cur.turn = ((seat + 1) % 4) as Seat;
      continue;
    }
    break;
  }

  const alive = cur.alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);

  // victoire aux points : premier joueur a capturer POINT_TARGET points de materiel
  let pointsWinner = -1;
  for (const i of alive) {
    if (cur.captured[i] >= POINT_TARGET) {
      if (pointsWinner < 0 || cur.captured[i] > cur.captured[pointsWinner]) pointsWinner = i;
    }
  }

  if (pointsWinner >= 0) {
    cur.winner = pointsWinner as Seat;
    notes.push(
      `${SEAT_NAMES[cur.winner]} atteint ${POINT_TARGET} points de materiel et remporte la partie !`,
    );
  } else if (alive.length <= 1) {
    cur.winner = (alive[0] ?? -1) as Seat;
    if (cur.winner >= 0) notes.push(`${SEAT_NAMES[cur.winner]} remporte la partie !`);
  }
  return { pos: cur, notes };
}

/** Joue un coup et prepare le tour suivant. */
export function playFour(pos: FourPos, m: FourMove): TurnResolution {
  const after = applyFourMove(pos, m);
  after.turn = ((pos.turn + 1) % 4) as Seat;
  return startFourTurn(after);
}

export function fourStatusText(pos: FourPos, seat: Seat): string {
  if (pos.winner !== null) return `${SEAT_NAMES[pos.winner]} a gagne !`;
  if (!pos.alive[seat]) return `${SEAT_NAMES[seat]} : elimine`;
  return inCheckFour(pos, seat) ? `${SEAT_NAMES[seat]} : echec !` : 'A vous de jouer';
}

/** Materiel restant d'un joueur sur l'echiquier. */
export function fourMaterial(board: FBoard, seat: Seat): number {
  let v = 0;
  for (const p of board) if (p && p.o === seat) v += p.t === 'k' ? 0 : PVAL[p.t];
  return v;
}

function evalForSeat(pos: FourPos, seat: Seat): number {
  const mine = fourMaterial(pos.board, seat);
  let strongest = 0;
  for (let s = 0; s < 4; s++) {
    if (s === seat || !pos.alive[s]) continue;
    strongest = Math.max(strongest, fourMaterial(pos.board, s as Seat));
  }
  let score = mine * 10 - strongest * 8;
  if (!pos.alive[seat]) score -= 10000;
  if (!inCheckFour(pos, seat)) score += 6;
  // avancer les pions vers la promotion
  const [fr] = FWD[seat];
  for (let i = 0; i < FOUR_SQUARES; i++) {
    const p = pos.board[i];
    if (!p || p.o !== seat) continue;
    if (p.t === 'p') {
      const progress = rowOf(i) * fr + colOf(i) * FWD[seat][1];
      score += progress * 0.6;
    }
  }
  return score;
}

const FOUR_PVAL: Record<PieceType, number> = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 };

/** Choix de coup pour un bot (1 niveau de reflexion + riposte estimee). */
export function chooseFourMove(pos: FourPos, seat: Seat, skill = 2): FourMove | null {
  const moves = legalFourMoves(pos, seat);
  if (moves.length === 0) return null;
  let best: FourMove | null = null;
  let bestScore = -Infinity;
  for (const m of moves) {
    const next = applyFourMove(pos, m);
    let score = evalForSeat(next, seat);
    if (m.captured) score += FOUR_PVAL[m.captured.t] * 0.5;
    // penalite si le roi est expose apres le coup
    if (inCheckFour(next, seat)) score -= 400;
    // ambition : echecs et mats sur les adversaires
    if (skill >= 2) {
      for (let s = 0; s < 4; s++) {
        if (s === seat || !pos.alive[s]) continue;
        if (inCheckFour(next, s as Seat)) {
          score += 90;
          if (legalFourMoves(next, s as Seat).length === 0) score += 8000;
        }
      }
    }
    if (skill >= 3) {
      // estimation de la meilleure riposte adverse
      let worst = 0;
      for (let s = 0; s < 4; s++) {
        if (s === seat || !pos.alive[s]) continue;
        const replies = legalFourMoves(next, s as Seat);
        for (const r of replies.slice(0, 40)) {
          if (r.captured && r.captured.o === seat) {
            worst = Math.max(worst, FOUR_PVAL[r.captured.t]);
          }
        }
      }
      score -= worst * 0.6;
    }
    score += Math.random() * (6 - skill) * 12;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
