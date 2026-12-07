// iChess - analyse de partie pour la revision (moteur IA, par tranches)

import { classifyLoss, search } from './chess/ai';
import {
  Move,
  Position,
  applyMove,
  legalMoves,
  moveToSan,
  parseFen,
} from './chess/engine';
import { Analysis, MoveNote, SavedGame } from './state';

export interface Replay {
  positions: Position[];
  sans: string[];
  moves: (Move | null)[];
}

/** Rejoue une partie enregistree. */
export function replayGame(game: SavedGame): Replay {
  const positions: Position[] = [parseFen(game.startFen)];
  const sans: string[] = [];
  const moves: (Move | null)[] = [];
  let pos = positions[0];
  for (const sm of game.moves) {
    const all = legalMoves(pos);
    const m =
      all.find(
        (x) => x.from === sm.from && x.to === sm.to && (!sm.promo || x.promo === sm.promo),
      ) ?? null;
    if (!m) {
      moves.push(null);
      sans.push('—');
      break;
    }
    sans.push(moveToSan(pos, m, all));
    moves.push(m);
    pos = applyMove(pos, m);
    positions.push(pos);
  }
  return { positions, sans, moves };
}

const yieldToUI = () => new Promise<void>((r) => setTimeout(r, 0));

/** Analyse chaque position : evaluation, perte en centipions, meilleur coup. */
export async function analyseGame(
  game: SavedGame,
  onProgress?: (done: number, total: number) => void,
): Promise<Analysis> {
  const { positions } = replayGame(game);
  const total = positions.length;
  const evals: number[] = [];
  const bestSans: string[] = [];
  const notes: MoveNote[] = [];
  let lossSum = { w: 0, b: 0 };
  let count = { w: 0, b: 0 };

  for (let i = 0; i < total; i++) {
    const pos = positions[i];
    const all = legalMoves(pos);
    const res = search(pos, { depth: 2, timeMs: 80 });
    let whitePov = 0;
    if (res.move) {
      whitePov = Math.round(res.score * (pos.turn === 'w' ? 1 : -1));
    } else {
      // position terminale
      whitePov = 0;
    }
    evals.push(whitePov);
    bestSans.push(res.move ? moveToSan(pos, res.move, all) : '');

    if (i > 0) {
      const mover = positions[i - 1].turn;
      const sign = mover === 'w' ? 1 : -1;
      const before = evals[i - 1] * sign;
      const after = whitePov * sign;
      const loss = Math.max(0, Math.round(before - after));
      const cls = classifyLoss(loss);
      notes.push({
        ply: i - 1,
        san: game.sans[i - 1] ?? '—',
        loss,
        label: cls.label,
        tone: cls.tone,
        best: loss >= 60 ? bestSans[i - 1] : undefined,
        evalAfter: whitePov,
      });
      lossSum[mover] += loss;
      count[mover] += 1;
    }

    onProgress?.(i + 1, total);
    if (i % 3 === 0) await yieldToUI();
  }

  const accuracyFor = (c: 'w' | 'b') => {
    const avg = lossSum[c] / Math.max(1, count[c]);
    return Math.max(10, Math.min(100, Math.round(100 * Math.exp(-avg / 320))));
  };

  return {
    evals,
    notes,
    accuracy: { w: accuracyFor('w'), b: accuracyFor('b') },
  };
}

export function formatEval(cp: number): string {
  if (Math.abs(cp) > 80000) return cp > 0 ? '+M' : '-M';
  const v = cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

export function evalVerdict(cp: number): string {
  const abs = Math.abs(cp);
  if (abs < 40) return 'Position equilibree';
  const side = cp > 0 ? 'les Blancs' : 'les Noirs';
  if (abs < 120) return `Leger avantage pour ${side}`;
  if (abs < 300) return `Avantage net pour ${side}`;
  if (abs < 700) return `${side} dominent`;
  return `${side} gagnent`;
}
