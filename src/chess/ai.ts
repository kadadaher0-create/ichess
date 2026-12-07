// iChess - IA : negamax + alpha-beta + quiescence + tables positionnelles

import {
  Board,
  Color,
  Move,
  PieceType,
  Position,
  applyMove,
  getStatus,
  inCheck,
  legalMoves,
  PIECE_VALUE,
} from './engine';

const PST_PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const PST_ROOK = [
  0, 0, 0, 0, 0, 0, 0, 0,
  10, 15, 15, 15, 15, 15, 15, 10,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];

const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const PST_KING = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const PSTS: Record<PieceType, number[]> = {
  p: PST_PAWN,
  n: PST_KNIGHT,
  b: PST_BISHOP,
  r: PST_ROOK,
  q: PST_QUEEN,
  k: PST_KING,
};

const MAT: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 950,
  k: 0,
};

function pst(p: PieceType, sq: number, c: Color): number {
  const table = PSTS[p];
  const idx = c === 'w' ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
  return table[idx];
}

/** Evaluation statique, du point de vue des blancs (centipions). */
export function evaluate(pos: Position): number {
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  for (let i = 0; i < 64; i++) {
    const p = pos.board[i];
    if (!p) continue;
    const sign = p.c === 'w' ? 1 : -1;
    score += sign * (MAT[p.t] + pst(p.t, i, p.c));
    if (p.t === 'b') p.c === 'w' ? whiteBishops++ : blackBishops++;
  }
  // paire de fous
  if (whiteBishops >= 2) score += 25;
  if (blackBishops >= 2) score -= 25;
  return score;
}

const MATE = 100000;

interface SearchCtx {
  deadline: number;
  nodes: number;
  aborted: boolean;
}

function timeUp(ctx: SearchCtx): boolean {
  if (ctx.aborted) return true;
  if ((ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
  }
  return ctx.aborted;
}

function moveScore(m: Move): number {
  let s = 0;
  if (m.captured) s += 1000 + MAT[m.captured.t] - MAT[m.piece] / 10;
  if (m.promo) s += 800 + MAT[m.promo];
  if (m.castle) s += 60;
  return s;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => moveScore(b) - moveScore(a));
}

function qsearch(pos: Position, alpha: number, beta: number, depth: number, ctx: SearchCtx): number {
  ctx.nodes++;
  const stand = evaluate(pos) * (pos.turn === 'w' ? 1 : -1);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (depth <= -6) return alpha;
  const moves = legalMoves(pos).filter((m) => m.captured || m.promo);
  orderMoves(moves);
  for (const m of moves) {
    if (timeUp(ctx)) return alpha;
    const score = -qsearch(applyMove(pos, m), -beta, -alpha, depth - 1, ctx);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(
  pos: Position,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  ctx: SearchCtx,
): number {
  ctx.nodes++;
  if (timeUp(ctx)) return evaluate(pos) * (pos.turn === 'w' ? 1 : -1);

  const moves = legalMoves(pos);
  if (moves.length === 0) {
    return inCheck(pos) ? -MATE + ply : 0;
  }
  if (depth <= 0) return qsearch(pos, alpha, beta, 0, ctx);

  orderMoves(moves);
  let best = -Infinity;
  for (const m of moves) {
    const score = -negamax(applyMove(pos, m), depth - 1, -beta, -alpha, ply + 1, ctx);
    if (ctx.aborted) break;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? alpha : best;
}

export interface SearchResult {
  move: Move | null;
  score: number;
  depth: number;
  nodes: number;
  ms: number;
}

export interface SearchOptions {
  depth?: number;
  timeMs?: number;
  /** bruit aleatoire en centipions pour rendre les bas niveaux moins previsibles */
  jitter?: number;
}

/** Meilleur coup pour le camp au trait. */
export function search(pos: Position, opts: SearchOptions = {}): SearchResult {
  const start = performance.now();
  const maxDepth = opts.depth ?? 3;
  const ctx: SearchCtx = {
    deadline: start + (opts.timeMs ?? 1500),
    nodes: 0,
    aborted: false,
  };
  const rootMoves = orderMoves(legalMoves(pos));
  if (rootMoves.length === 0) {
    return { move: null, score: 0, depth: 0, nodes: 0, ms: 0 };
  }
  let best: Move = rootMoves[0];
  let bestScore = -Infinity;
  let reached = 0;

  for (let d = 1; d <= maxDepth; d++) {
    let localBest: Move | null = null;
    let localScore = -Infinity;
    let alpha = -Infinity;
    const jitter = opts.jitter ?? 0;
    for (const m of rootMoves) {
      const noise = jitter ? (Math.random() * 2 - 1) * jitter : 0;
      const score =
        -negamax(applyMove(pos, m), d - 1, -Infinity, -alpha, 1, ctx) + noise;
      if (ctx.aborted) break;
      if (score > localScore) {
        localScore = score;
        localBest = m;
      }
      if (score > alpha) alpha = score;
    }
    if (ctx.aborted) break;
    if (localBest) {
      best = localBest;
      bestScore = localScore;
      reached = d;
      // place le meilleur coup en tete pour l'iteration suivante
      rootMoves.splice(rootMoves.indexOf(localBest), 1);
      rootMoves.unshift(localBest);
    }
    if (Math.abs(bestScore) > MATE - 100) break;
  }

  return {
    move: best,
    score: bestScore,
    depth: reached,
    nodes: ctx.nodes,
    ms: Math.round(performance.now() - start),
  };
}

/** Evaluation de la position (centipions, point de vue blanc) avec recherche courte. */
export function evaluateDeep(pos: Position, depth = 2, timeMs = 120): number {
  const res = search(pos, { depth, timeMs });
  const sign = pos.turn === 'w' ? 1 : -1;
  if (!res.move) {
    const st = getStatus(pos);
    if (st.status === 'checkmate') return sign * -(MATE - 10);
    return 0;
  }
  return Math.round(res.score * sign);
}

export interface Level {
  level: number;
  name: string;
  elo: number;
  depth: number;
  timeMs: number;
  jitter: number;
}

export const LEVELS: Level[] = [
  { level: 1, name: 'Debutant', elo: 600, depth: 1, timeMs: 120, jitter: 180 },
  { level: 2, name: 'Apprenti', elo: 800, depth: 1, timeMs: 200, jitter: 90 },
  { level: 3, name: 'Amateur', elo: 1000, depth: 2, timeMs: 300, jitter: 45 },
  { level: 4, name: 'Confirme', elo: 1200, depth: 2, timeMs: 400, jitter: 20 },
  { level: 5, name: 'Avance', elo: 1400, depth: 3, timeMs: 600, jitter: 10 },
  { level: 6, name: 'Expert', elo: 1600, depth: 3, timeMs: 900, jitter: 0 },
  { level: 7, name: 'Maitre', elo: 1850, depth: 4, timeMs: 1400, jitter: 0 },
  { level: 8, name: 'Grand Maitre', elo: 2100, depth: 4, timeMs: 2400, jitter: 0 },
];

export function bestMoveForLevel(pos: Position, level: number): SearchResult {
  const cfg = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))];
  return search(pos, { depth: cfg.depth, timeMs: cfg.timeMs, jitter: cfg.jitter });
}

/** Indice pedagogique : meilleur coup + raison lisible. */
export function explainMove(pos: Position, move: Move, score: number): string {
  const board = pos.board;
  const notes: string[] = [];
  const target = board[move.to];
  if (move.castle) notes.push('Le roque met le roi a l’abri et active la tour.');
  if (move.promo) notes.push('Le pion est promu : transformez-le en dame.');
  if (move.captured) {
    notes.push(`Capture de ${move.captured.t.toUpperCase()} : gain materiel direct.`);
  }
  if (pos.board[move.from]?.t !== 'p' && !move.castle && !move.captured) {
    const center = [27, 28, 35, 36];
    if (center.includes(move.to)) notes.push('Ce coup controle le centre, la cle de l’ouverture.');
  }
  if (score > 250) notes.push('La position devient tres favorable.');
  else if (score < -250) notes.push('La position est difficile : cherchez a simplifier ou a defendre.');
  const check = applyMove(pos, move);
  if (inCheck(check)) notes.push('Le coup donne echec et gagne un temps.');
  if (notes.length === 0) notes.push('Coup solide qui ameliore la coordination des pieces.');
  return notes.join(' ');
}

export function classifyLoss(lossCp: number): { label: string; tone: string } {
  if (lossCp >= 300) return { label: 'Gaffe', tone: 'blunder' };
  if (lossCp >= 150) return { label: 'Erreur', tone: 'mistake' };
  if (lossCp >= 60) return { label: 'Imprecision', tone: 'inaccuracy' };
  if (lossCp <= 10) return { label: 'Excellent', tone: 'best' };
  return { label: 'Bon coup', tone: 'good' };
}

export function evalToWhite(pos: Position, whiteToMove: boolean): number {
  return evaluate(pos) * (whiteToMove ? 1 : 1);
}

export const sideScore = (pos: Position): number =>
  evaluate(pos) * (pos.turn === 'w' ? 1 : -1);
