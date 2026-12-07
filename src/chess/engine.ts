// iChess - moteur d'echecs standard (regles completes)

export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  t: PieceType;
  c: Color;
}

export type Board = (Piece | null)[];

export interface Position {
  board: Board;
  turn: Color;
  castling: { wk: boolean; wq: boolean; bk: boolean; bq: boolean };
  ep: number | null;
  halfmove: number;
  fullmove: number;
}

export interface Move {
  from: number;
  to: number;
  piece: PieceType;
  promo?: PieceType;
  castle?: 'k' | 'q';
  isEp?: boolean;
  double?: boolean;
  captured?: Piece | null;
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const KNIGHT_D: [number, number][] = [
  [1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1],
];
const KING_D: [number, number][] = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];
const BISHOP_D: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_D: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const pieceChar = (p: Piece): string =>
  p.c === 'w' ? p.t.toUpperCase() : p.t;

export function parseFen(fen: string): Position {
  const parts = fen.trim().split(/\s+/);
  const rows = parts[0].split('/');
  const board: Board = new Array(64).fill(null);
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        c += parseInt(ch, 10);
      } else {
        const c2: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        board[r * 8 + c] = { t: ch.toLowerCase() as PieceType, c: c2 };
        c++;
      }
    }
  }
  const turn = (parts[1] || 'w') as Color;
  const rights = parts[2] || '-';
  const board_ = {
    board,
    turn,
    castling: {
      wk: rights.includes('K'),
      wq: rights.includes('Q'),
      bk: rights.includes('k'),
      bq: rights.includes('q'),
    },
    ep: parts[3] && parts[3] !== '-' ? squareFromName(parts[3]) : null,
    halfmove: parts[4] ? parseInt(parts[4], 10) : 0,
    fullmove: parts[5] ? parseInt(parts[5], 10) : 1,
  } as Position;
  return board_;
}

export function squareName(sq: number): string {
  return 'abcdefgh'[sq % 8] + (8 - Math.floor(sq / 8));
}

export function squareFromName(name: string): number {
  const c = 'abcdefgh'.indexOf(name[0]);
  const r = 8 - parseInt(name[1], 10);
  return r * 8 + c;
}

export function initialPosition(): Position {
  return parseFen(START_FEN);
}

export function toFen(pos: Position): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let row = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r * 8 + c];
      if (!p) {
        empty++;
      } else {
        if (empty) {
          row += empty;
          empty = 0;
        }
        row += pieceChar(p);
      }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const castling =
    (pos.castling.wk ? 'K' : '') +
      (pos.castling.wq ? 'Q' : '') +
      (pos.castling.bk ? 'k' : '') +
      (pos.castling.bq ? 'q' : '') || '-';
  const ep = pos.ep === null ? '-' : squareName(pos.ep);
  return `${rows.join('/')} ${pos.turn} ${castling} ${ep} ${pos.halfmove} ${pos.fullmove}`;
}

export function clonePosition(pos: Position): Position {
  return {
    board: pos.board.slice(),
    turn: pos.turn,
    castling: { ...pos.castling },
    ep: pos.ep,
    halfmove: pos.halfmove,
    fullmove: pos.fullmove,
  };
}

const inBoard = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

/** La case `sq` est-elle attaquee par la couleur `by` ? */
export function isAttacked(board: Board, sq: number, by: Color): boolean {
  const r = Math.floor(sq / 8);
  const c = sq % 8;

  // pions
  const pd = by === 'w' ? 1 : -1; // un pion blanc attaque vers le haut => depuis r+1
  for (const dc of [-1, 1]) {
    const rr = r + pd;
    const cc = c + dc;
    if (inBoard(rr, cc)) {
      const p = board[rr * 8 + cc];
      if (p && p.c === by && p.t === 'p') return true;
    }
  }
  // cavaliers
  for (const [dr, dc] of KNIGHT_D) {
    if (!inBoard(r + dr, c + dc)) continue;
    const p = board[(r + dr) * 8 + c + dc];
    if (p && p.c === by && p.t === 'n') return true;
  }
  // roi
  for (const [dr, dc] of KING_D) {
    if (!inBoard(r + dr, c + dc)) continue;
    const p = board[(r + dr) * 8 + c + dc];
    if (p && p.c === by && p.t === 'k') return true;
  }
  // fous / dames
  for (const [dr, dc] of BISHOP_D) {
    let rr = r + dr;
    let cc = c + dc;
    while (inBoard(rr, cc)) {
      const p = board[rr * 8 + cc];
      if (p) {
        if (p.c === by && (p.t === 'b' || p.t === 'q')) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  // tours / dames
  for (const [dr, dc] of ROOK_D) {
    let rr = r + dr;
    let cc = c + dc;
    while (inBoard(rr, cc)) {
      const p = board[rr * 8 + cc];
      if (p) {
        if (p.c === by && (p.t === 'r' || p.t === 'q')) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  return false;
}

export function findKing(board: Board, c: Color): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.c === c && p.t === 'k') return i;
  }
  return -1;
}

export function inCheck(pos: Position, c: Color = pos.turn): boolean {
  const k = findKing(pos.board, c);
  if (k < 0) return false;
  return isAttacked(pos.board, k, c === 'w' ? 'b' : 'w');
}

function pushPawnMoves(pos: Position, from: number, out: Move[]) {
  const p = pos.board[from]!;
  const dir = p.c === 'w' ? -1 : 1;
  const r = Math.floor(from / 8);
  const c = from % 8;
  const startRow = p.c === 'w' ? 6 : 1;
  const promoRow = p.c === 'w' ? 0 : 7;

  const add = (to: number, extra: Partial<Move>) => {
    if (Math.floor(to / 8) === promoRow) {
      for (const promo of ['q', 'r', 'b', 'n'] as PieceType[]) {
        out.push({ from, to, piece: 'p', promo, ...extra });
      }
    } else {
      out.push({ from, to, piece: 'p', ...extra });
    }
  };

  const oneR = r + dir;
  if (inBoard(oneR, c) && !pos.board[oneR * 8 + c]) {
    add(oneR * 8 + c, {});
    const twoR = r + dir * 2;
    if (r === startRow && !pos.board[twoR * 8 + c]) {
      out.push({ from, to: twoR * 8 + c, piece: 'p', double: true });
    }
  }
  for (const dc of [-1, 1]) {
    const rr = r + dir;
    const cc = c + dc;
    if (!inBoard(rr, cc)) continue;
    const to = rr * 8 + cc;
    const target = pos.board[to];
    if (target && target.c !== p.c) {
      add(to, { captured: target });
    } else if (!target && pos.ep === to) {
      const capSq = r * 8 + cc;
      add(to, { isEp: true, captured: pos.board[capSq] ?? null });
    }
  }
}

function pushSliding(pos: Position, from: number, dirs: [number, number][], out: Move[]) {
  const p = pos.board[from]!;
  const r = Math.floor(from / 8);
  const c = from % 8;
  for (const [dr, dc] of dirs) {
    let rr = r + dr;
    let cc = c + dc;
    while (inBoard(rr, cc)) {
      const to = rr * 8 + cc;
      const t = pos.board[to];
      if (!t) {
        out.push({ from, to, piece: p.t });
      } else {
        if (t.c !== p.c) out.push({ from, to, piece: p.t, captured: t });
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
}

function pushStep(pos: Position, from: number, dirs: [number, number][], out: Move[]) {
  const p = pos.board[from]!;
  const r = Math.floor(from / 8);
  const c = from % 8;
  for (const [dr, dc] of dirs) {
    if (!inBoard(r + dr, c + dc)) continue;
    const to = (r + dr) * 8 + c + dc;
    const t = pos.board[to];
    if (!t || t.c !== p.c) out.push({ from, to, piece: p.t, captured: t });
  }
}

function pushCastling(pos: Position, out: Move[]) {
  const b = pos.board;
  if (pos.turn === 'w') {
    if (pos.castling.wk && !b[61] && !b[62] && b[60]?.t === 'k' && b[63]?.t === 'r') {
      if (!isAttacked(b, 60, 'b') && !isAttacked(b, 61, 'b') && !isAttacked(b, 62, 'b')) {
        out.push({ from: 60, to: 62, piece: 'k', castle: 'k' });
      }
    }
    if (pos.castling.wq && !b[59] && !b[58] && !b[57] && b[60]?.t === 'k' && b[56]?.t === 'r') {
      if (!isAttacked(b, 60, 'b') && !isAttacked(b, 59, 'b') && !isAttacked(b, 58, 'b')) {
        out.push({ from: 60, to: 58, piece: 'k', castle: 'q' });
      }
    }
  } else {
    if (pos.castling.bk && !b[5] && !b[6] && b[4]?.t === 'k' && b[7]?.t === 'r') {
      if (!isAttacked(b, 4, 'w') && !isAttacked(b, 5, 'w') && !isAttacked(b, 6, 'w')) {
        out.push({ from: 4, to: 6, piece: 'k', castle: 'k' });
      }
    }
    if (pos.castling.bq && !b[3] && !b[2] && !b[1] && b[4]?.t === 'k' && b[0]?.t === 'r') {
      if (!isAttacked(b, 4, 'w') && !isAttacked(b, 3, 'w') && !isAttacked(b, 2, 'w')) {
        out.push({ from: 4, to: 2, piece: 'k', castle: 'q' });
      }
    }
  }
}

export function generatePseudoMoves(pos: Position): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < 64; i++) {
    const p = pos.board[i];
    if (!p || p.c !== pos.turn) continue;
    switch (p.t) {
      case 'p':
        pushPawnMoves(pos, i, out);
        break;
      case 'n':
        pushStep(pos, i, KNIGHT_D, out);
        break;
      case 'b':
        pushSliding(pos, i, BISHOP_D, out);
        break;
      case 'r':
        pushSliding(pos, i, ROOK_D, out);
        break;
      case 'q':
        pushSliding(pos, i, [...BISHOP_D, ...ROOK_D], out);
        break;
      case 'k':
        pushStep(pos, i, KING_D, out);
        break;
    }
  }
  pushCastling(pos, out);
  return out;
}

export function applyMove(pos: Position, m: Move): Position {
  const n = clonePosition(pos);
  const b = n.board;
  const p = b[m.from]!;
  const moving: Piece = m.promo ? { t: m.promo, c: p.c } : { ...p };

  b[m.from] = null;
  if (m.isEp) {
    const capSq = (Math.floor(m.from / 8)) * 8 + (m.to % 8);
    b[capSq] = null;
  }
  b[m.to] = moving;

  if (m.castle) {
    if (m.castle === 'k') {
      const rookFrom = m.from + 3;
      const rookTo = m.from + 1;
      b[rookTo] = b[rookFrom];
      b[rookFrom] = null;
    } else {
      const rookFrom = m.from - 4;
      const rookTo = m.from - 1;
      b[rookTo] = b[rookFrom];
      b[rookFrom] = null;
    }
  }

  // droits de roque
  if (p.t === 'k') {
    if (p.c === 'w') {
      n.castling.wk = false;
      n.castling.wq = false;
    } else {
      n.castling.bk = false;
      n.castling.bq = false;
    }
  }
  if (p.t === 'r') {
    if (m.from === 63) n.castling.wk = false;
    if (m.from === 56) n.castling.wq = false;
    if (m.from === 7) n.castling.bk = false;
    if (m.from === 0) n.castling.bq = false;
  }
  if (m.to === 63) n.castling.wk = false;
  if (m.to === 56) n.castling.wq = false;
  if (m.to === 7) n.castling.bk = false;
  if (m.to === 0) n.castling.bq = false;

  n.ep = m.double ? (m.from + m.to) / 2 : null;
  n.halfmove = p.t === 'p' || m.captured ? 0 : pos.halfmove + 1;
  if (pos.turn === 'b') n.fullmove = pos.fullmove + 1;
  n.turn = pos.turn === 'w' ? 'b' : 'w';
  return n;
}

export function legalMoves(pos: Position): Move[] {
  const out: Move[] = [];
  for (const m of generatePseudoMoves(pos)) {
    const next = applyMove(pos, m);
    const k = findKing(next.board, pos.turn);
    if (k < 0) continue;
    if (!isAttacked(next.board, k, pos.turn === 'w' ? 'b' : 'w')) out.push(m);
  }
  return out;
}

export function movesFrom(pos: Position, from: number): Move[] {
  return legalMoves(pos).filter((m) => m.from === from);
}

export type Status = 'playing' | 'checkmate' | 'stalemate' | 'draw';

export function insufficientMaterial(board: Board): boolean {
  const pieces: Piece[] = [];
  for (const p of board) if (p && p.t !== 'k') pieces.push(p);
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].t === 'n' || pieces[0].t === 'b')) return true;
  if (pieces.length === 2 && pieces.every((p) => p.t === 'b')) {
    // fous sur la meme couleur de case
    const squares: number[] = [];
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (p && p.t === 'b') squares.push(i);
    }
    if (squares.length === 2) {
      const col = (s: number) => ((Math.floor(s / 8) + (s % 8)) % 2);
      return col(squares[0]) === col(squares[1]);
    }
  }
  return false;
}

export function positionKey(pos: Position): string {
  let s = '';
  for (let i = 0; i < 64; i++) s += pos.board[i] ? pieceChar(pos.board[i]!) : '.';
  s += pos.turn;
  s += (pos.castling.wk ? 'K' : '') + (pos.castling.wq ? 'Q' : '') +
    (pos.castling.bk ? 'k' : '') + (pos.castling.bq ? 'q' : '');
  s += pos.ep === null ? '-' : squareName(pos.ep);
  return s;
}

export interface GameStatus {
  status: Status;
  winner: Color | null;
  reason: string;
}

export function getStatus(pos: Position, repetitionKeys: string[] = []): GameStatus {
  const moves = legalMoves(pos);
  if (moves.length === 0) {
    if (inCheck(pos)) {
      return {
        status: 'checkmate',
        winner: pos.turn === 'w' ? 'b' : 'w',
        reason: 'Echec et mat',
      };
    }
    return { status: 'stalemate', winner: null, reason: 'Pat : match nul' };
  }
  if (pos.halfmove >= 100) return { status: 'draw', winner: null, reason: 'Regle des 50 coups' };
  if (insufficientMaterial(pos.board)) {
    return { status: 'draw', winner: null, reason: 'Materiel insuffisant' };
  }
  const key = positionKey(pos);
  const count = repetitionKeys.filter((k) => k === key).length;
  if (count >= 3) return { status: 'draw', winner: null, reason: 'Triple repetition' };
  return { status: 'playing', winner: null, reason: inCheck(pos) ? 'Echec' : '' };
}

const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function moveToSan(pos: Position, m: Move, all: Move[]): string {
  if (m.castle === 'k') return 'O-O';
  if (m.castle === 'q') return 'O-O-O';
  const p = pos.board[m.from]!;
  const target = pos.board[m.to];
  let san = '';
  if (p.t === 'p') {
    if (m.captured || m.isEp) san += squareName(m.from)[0] + 'x';
    san += squareName(m.to);
    if (m.promo) san += '=' + m.promo.toUpperCase();
  } else {
    san += p.t.toUpperCase();
    const rivals = all.filter(
      (o) =>
        o.to === m.to &&
        o.from !== m.from &&
        pos.board[o.from]?.t === p.t &&
        pos.board[o.from]?.c === p.c,
    );
    if (rivals.length > 0) {
      const sameFile = rivals.some((o) => o.from % 8 === m.from % 8);
      const sameRank = rivals.some((o) => Math.floor(o.from / 8) === Math.floor(m.from / 8));
      if (!sameFile) san += squareName(m.from)[0];
      else if (!sameRank) san += squareName(m.from)[1];
      else san += squareName(m.from);
    }
    if (target || m.isEp) san += 'x';
    san += squareName(m.to);
  }
  const next = applyMove(pos, m);
  const nextMoves = legalMoves(next);
  if (inCheck(next)) {
    san += nextMoves.length === 0 ? '#' : '+';
  }
  return san;
}

export function materialCount(board: Board, c: Color): number {
  let total = 0;
  for (const p of board) if (p && p.c === c) total += VALUE[p.t];
  return total;
}

export const PIECE_VALUE = VALUE;

/** Simplifie une position en cle courte pour l'historique d'evaluation. */
export function boardSignature(board: Board): string {
  let s = '';
  for (let i = 0; i < 64; i++) s += board[i] ? pieceChar(board[i]!) : '.';
  return s;
}
