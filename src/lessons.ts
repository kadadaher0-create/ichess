// iChess - lecons : ouvertures, tactiques, finales, principes

import {
  Move,
  Position,
  applyMove,
  legalMoves,
  moveToSan,
  parseFen,
  START_FEN,
} from './chess/engine';

export interface LessonStep {
  san: string;
  text: string;
}

export interface Lesson {
  id: string;
  title: string;
  category: 'Ouvertures' | 'Tactiques' | 'Finales' | 'Principes';
  level: 'Debutant' | 'Intermediaire' | 'Avance';
  intro: string;
  startFen: string;
  steps: LessonStep[];
  points: string[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'italienne',
    title: "L'ouverture italienne",
    category: 'Ouvertures',
    level: 'Debutant',
    intro:
      "L'Italienne est l'une des ouvertures les plus anciennes et les plus claires : les deux camps developpent vite et visent le point f7 (ou f2).",
    startFen: START_FEN,
    steps: [
      { san: 'e4', text: 'e4 occupe le centre et ouvre la diagonale du fou f1 et de la dame d1.' },
      { san: 'e5', text: 'Les Noirs symetrisent : ils contestent la case e4 et ouvrent leur propre fou.' },
      { san: 'Nf3', text: 'Le cavalier se developpe en attaquant le pion e5. Regle d’or : developper en menacant.' },
      { san: 'Nc6', text: 'Les Noirs defendent e5 avec une piece, pas avec un pion.' },
      { san: 'Bc4', text: 'Le fou vise f7, la case la plus fragile du camp noir : seul le roi la defend.' },
      { san: 'Bc5', text: 'Les Noirs repondent de la meme facon. C’est le Giuoco Piano.' },
      { san: 'c3', text: 'c3 prepare d4 : les Blancs veulent un grand centre de pions.' },
      { san: 'Nf6', text: 'Les Noirs developpent et attaquent e4.' },
      { san: 'd4', text: 'La poussee centrale libere le jeu. Les Blancs prennent l’initiative.' },
      { san: 'exd4', text: 'Les Noirs echangeent pour alleger la pression.' },
      { san: 'cxd4', text: 'Reprise au centre : deux pions centraux, beaucoup d’espace.' },
      { san: 'Bb4', text: 'Le fou vient clouer le cavalier c3 sur le roi : une piece limitee.' },
      { san: 'Nc3', text: 'Les Blancs acceptent le clouage mais terminent leur developpement.' },
    ],
    points: [
      'Developpez les pieces avant de lancer une attaque.',
      'Visez f7 (ou f2) : la case defended only par le roi.',
      'Un grand centre de pions donne de l’espace et des lignes ouvertes.',
    ],
  },
  {
    id: 'sicilienne',
    title: 'La defense sicilienne',
    category: 'Ouvertures',
    level: 'Intermediaire',
    intro:
      "La Sicilienne est la reponse la plus combative a 1.e4 : les Noirs acceptent un desequilibre pour jouer pour la victoire.",
    startFen: START_FEN,
    steps: [
      { san: 'e4', text: 'Les Blancs prennent le centre.' },
      { san: 'c5', text: 'La Sicilienne : les Noirs attaquent d5 et preparent un jeu sur l’aile dame.' },
      { san: 'Nf3', text: 'Developpement naturel avant d5.' },
      { san: 'd6', text: 'd6 soutient la future poussee e5 ou e6.' },
      { san: 'd4', text: 'Les Blancs ouvrent le centre pour exploiter leur avance de developpement.' },
      { san: 'cxd4', text: 'Les Noirs echangent le pion c contre le pion d : colonne c semi-ouverte.' },
      { san: 'Nxd4', text: 'Le cavalier reprend au centre, mais il pourra etre chasse.' },
      { san: 'Nf6', text: 'Developpement et controle de d5/e4.' },
      { san: 'Nc3', text: 'Les Blancs terminent leur developpement.' },
      { san: 'a6', text: 'a6 prepare e5 et empeche les pieces blanches de venir en b5.' },
    ],
    points: [
      'Dans la Sicilienne, les Noirs jouent pour gagner, pas pour egaliser.',
      'La colonne c semi-ouverte est une ressource durable.',
      'Ne chassez pas trop vite le cavalier : chaque tempo compte.',
    ],
  },
  {
    id: 'gambit-dame',
    title: 'Le gambit dame',
    category: 'Ouvertures',
    level: 'Intermediaire',
    intro:
      "Le gambit dame n'est pas un vrai gambit : le pion c4 se recupere presque toujours. Les Blancs jouent pour un centre solide.",
    startFen: START_FEN,
    steps: [
      { san: 'd4', text: 'd4 : un centre solide, soutenu par la dame.' },
      { san: 'd5', text: 'Les Noirs bloquent le centre et ouvrent leur fou c8.' },
      { san: 'c4', text: 'Le gambit dame : les Blancs offrent le pion c pour detourner le pion d5.' },
      { san: 'e6', text: 'Le gambit dame refuse : les Noirs gardent le centre ferme.' },
      { san: 'Nc3', text: 'Le cavalier presse d5 et soutient e4.' },
      { san: 'Nf6', text: 'Developpement et controle de e4.' },
      { san: 'Bg5', text: 'Le fou cloue le cavalier f6 : pression sur d5.' },
      { san: 'Be7', text: 'Les Noirs acceptent le clouage pour se developper.' },
      { san: 'e3', text: 'e3 libere le fou f1 et consolide d4.' },
      { san: 'O-O', text: 'Les Noirs mettent leur roi a l’abri avant d’ouvrir le jeu.' },
    ],
    points: [
      'Le gambit dame vise le centre, pas un gain de materiel.',
      'Un clouage se renforce en ajoutant des attaquants sur la piece clouee.',
      'Roquez avant d’ouvrir les lignes.',
    ],
  },
  {
    id: 'principles',
    title: 'Les 3 principes de l’ouverture',
    category: 'Principes',
    level: 'Debutant',
    intro:
      'Trois reflexes suffisent pour sortir d’ouverture en bonne position : occuper le centre, developper, roquer.',
    startFen: START_FEN,
    steps: [
      { san: 'e4', text: '1. Occuper le centre : un pion central controle deux cases importantes.' },
      { san: 'e5', text: 'Les Noirs font de meme.' },
      { san: 'Nf3', text: '2. Developper en menacant : le cavalier attaque e5.' },
      { san: 'Nc6', text: 'Reponse naturelle, une piece sortie de plus pour les Noirs.' },
      { san: 'Bc4', text: 'Le fou sort et vise f7.' },
      { san: 'Nf6', text: 'Les Noirs developpent aussi.' },
      { san: 'd3', text: 'd3 soutient e4 et ouvre la diagonale du fou c1.' },
      { san: 'Bc5', text: 'Le fou noir prend la diagonale a7-g1.' },
      { san: 'O-O', text: '3. Roquer : le roi est en securite et la tour entre dans le jeu.' },
    ],
    points: [
      'Ne sortez pas la dame trop tot : elle devient une cible.',
      'Ne bougez pas deux fois la meme piece sans raison.',
      'Roquez en moins de 10 coups si possible.',
    ],
  },
  {
    id: 'fourchette',
    title: 'La fourchette du cavalier',
    category: 'Tactiques',
    level: 'Debutant',
    intro:
      'Une fourchette attaque deux cibles en meme temps : l’adversaire ne peut en sauver qu’une. Le cavalier est le roi de la specialite.',
    startFen: 'r3k2r/pp3ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1',
    steps: [
      { san: 'Nc7+', text: 'Le cavalier saute en c7 : il donne echec au roi e8 ET attaque la tour a8.' },
      { san: 'Kd7', text: 'Le roi doit parer l’echec : la tour est abandonnee.' },
      { san: 'Nxa8', text: 'Le cavalier empoche la tour. Une tour contre un cavalier : partie gagnee.' },
    ],
    points: [
      'Cherchez les cases ou un cavalier touche deux pieces adverses.',
      'Une fourchette avec echec est presque toujours gagnante.',
      'Les rois et les tours mal coordonnes sont des cibles ideales.',
    ],
  },
  {
    id: 'couloir',
    title: 'Le mat du couloir',
    category: 'Tactiques',
    level: 'Debutant',
    intro:
      'Un roi derriere ses propres pions est vulnerable sur la derniere rangee. C’est le mat le plus frequent en pratique.',
    startFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    steps: [
      { san: 'Rd8#', text: 'La tour arrive sur la 8e rangee : le roi g8 est enferme par ses pions f7, g7, h7.' },
    ],
    points: [
      'Creez une case de fuite (luft) en poussant un pion quand votre roi est en danger.',
      'Une tour sur la 7e ou 8e rangee est souvent decisive.',
      'Ne laissez jamais votre roi sans echappatoire.',
    ],
  },
  {
    id: 'clouage',
    title: 'Le clouage',
    category: 'Tactiques',
    level: 'Intermediaire',
    intro:
      'Une piece clouee ne peut pas bouger sans exposer une piece de plus grande valeur, souvent le roi. Un clouage absolu est une immobilisation totale.',
    startFen: '4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1',
    steps: [
      { san: 'Bxc6+', text: 'Le cavalier c6 etait cloue sur le roi e8 : il ne pouvait pas fuir. Le fou le capture avec echec.' },
    ],
    points: [
      'Cherchez les alignements roi - piece - attaquant.',
      'Attaquez une piece clouee avec un pion : elle ne peut pas s’echapper.',
      'Un clouage relatif (sans le roi) peut etre casse par un tempo ou une contre-attaque.',
    ],
  },
  {
    id: 'enfilade',
    title: 'L’enfilade (attaque a la decouverte)',
    category: 'Tactiques',
    level: 'Intermediaire',
    intro:
      'Dans une enfilade, la piece la plus precieuse est devant : elle doit bouger et laisse la seconde se faire prendre.',
    startFen: '4k3/8/8/4q3/8/8/8/4R1K1 w - - 0 1',
    steps: [
      { san: 'Rxe5+', text: 'La dame noire est sur la meme colonne que son roi : la tour la capture avec echec.' },
    ],
    points: [
      'Une enfilade exploite deux pieces alignees : la premiere tombe.',
      'Verifiez les colonnes, rangees et diagonales ou roi et dame sont alignes.',
      'Une piece surchargee tombe souvent dans une enfilade.',
    ],
  },
  {
    id: 'mat-berger',
    title: 'Le mat du berger (et sa defense)',
    category: 'Tactiques',
    level: 'Debutant',
    intro:
      'Le mat en 4 coups est une piege classique. Apprendre a le jouer, c’est surtout apprendre a ne pas le subir.',
    startFen: START_FEN,
    steps: [
      { san: 'e4', text: 'Les Blancs ouvrent le centre.' },
      { san: 'e5', text: 'Symetrie.' },
      { san: 'Bc4', text: 'Le fou vise f7.' },
      { san: 'Nc6', text: 'Developpement normal, mais f7 reste faible.' },
      { san: 'Qh5', text: 'La dame sort tot et vise f7 et e5 : double menace.' },
      { san: 'Nf6', text: 'Erreur classique : les Noirs developpent en oubliant f7.' },
      { san: 'Qxf7#', text: 'La dame prend f7, soutenue par le fou c4 : echec et mat.' },
    ],
    points: [
      'Defendez f7 tot : …g6 ou …Qe7 cassent la menace.',
      'Une dame sortie tot peut etre chassee avec des tempos.',
      'Ne jouez jamais …Nf6 si Qxf7 mate est possible.',
    ],
  },
  {
    id: 'finale-pion',
    title: 'Finale roi et pion',
    category: 'Finales',
    level: 'Intermediaire',
    intro:
      'En finale, le roi devient une piece active. Le pion ne doit avancer que soutenu par son roi.',
    startFen: '8/8/4k3/8/4P3/4K3/8/8 w - - 0 1',
    steps: [
      { san: 'Kf4', text: 'Le roi sort de l’ombre du pion et prend l’opposition face au roi noir.' },
      { san: 'Kf6', text: 'Les Noirs bloquent la route du roi blanc.' },
      { san: 'e5+', text: 'Le pion avance avec echec : il est soutenu par son roi.' },
      { san: 'Ke6', text: 'Les Noirs reculent et gardent l’opposition.' },
    ],
    points: [
      'Le roi passe devant le pion, le pion suit.',
      'L’opposition, c’est mettre les rois face a face avec un nombre impair de cases entre eux.',
      'Un pion sur la 7e rangee sans soutien est souvent inutile.',
    ],
  },
];

/** Joue une notation SAN sur une position. Retourne null si ilegal. */
export function parseSan(pos: Position, san: string): Move | null {
  const clean = san
    .replace(/[+#!?]/g, '')
    .replace(/0-0-0/g, 'O-O-O')
    .replace(/0-0/g, 'O-O')
    .trim();
  const all = legalMoves(pos);
  for (const m of all) {
    const s = moveToSan(pos, m, all).replace(/[+#!?]/g, '');
    if (s === clean) return m;
  }
  return null;
}

export function lessonPositions(lesson: Lesson): Position[] {
  const out: Position[] = [parseFen(lesson.startFen)];
  let pos = out[0];
  for (const step of lesson.steps) {
    const m = parseSan(pos, step.san);
    if (!m) break;
    pos = applyMove(pos, m);
    out.push(pos);
  }
  return out;
}
