// Verification du generateur de coups via perft (valeurs de reference connues)
import { applyMove, parseFen, generatePseudoMoves, findKing, isAttacked, START_FEN, legalMoves } from '../src/chess/engine';

function perft(fen: string, depth: number): number {
  const pos = parseFen(fen);
  const rec = (p: typeof pos, d: number): number => {
    if (d === 0) return 1;
    const moves = legalMoves(p);
    if (d === 1) return moves.length;
    let n = 0;
    for (const m of moves) n += rec(applyMove(p, m), d - 1);
    return n;
  };
  return rec(pos, depth);
}

const cases: [string, string, number[]][] = [
  ['depart', START_FEN, [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['finale', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
];

let failed = false;
for (const [name, fen, expected] of cases) {
  for (let d = 1; d <= expected.length; d++) {
    const got = perft(fen, d);
    const ok = got === expected[d - 1];
    if (!ok) failed = true;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} perft(${d}) = ${got} (attendu ${expected[d - 1]})`);
  }
}
process.exit(failed ? 1 : 0);
