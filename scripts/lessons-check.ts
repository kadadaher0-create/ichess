// Verification des lecons : chaque sequence doit etre legale et complete.

import { applyMove, legalMoves, moveToSan, parseFen } from '../src/chess/engine';
import { LESSONS, parseSan } from '../src/lessons';

let failed = false;
for (const lesson of LESSONS) {
  let pos = parseFen(lesson.startFen);
  let ok = true;
  const played: string[] = [];
  for (const step of lesson.steps) {
    const all = legalMoves(pos);
    const m = parseSan(pos, step.san);
    if (!m) {
      failed = true;
      ok = false;
      console.log(
        `FAIL ${lesson.id}: coup illegal "${step.san}" — legaux: ${all
          .slice(0, 40)
          .map((x) => moveToSan(pos, x, all))
          .join(' ')}`,
      );
      break;
    }
    played.push(moveToSan(pos, m, all));
    pos = applyMove(pos, m);
  }
  if (ok) console.log(`OK   ${lesson.id} (${lesson.steps.length}) : ${played.join(' ')}`);
}
process.exit(failed ? 1 : 0);
