// iChess - etat persistant : profil Elo, historique des parties, analyses

export type Result = 'win' | 'draw' | 'loss';

export interface EloEntry {
  date: string;
  rating: number;
  delta: number;
  opponent: string;
  result: Result;
  mode: string;
}

export interface Profile {
  name: string;
  rating: number;
  peak: number;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  history: EloEntry[];
}

export interface SavedMove {
  from: number;
  to: number;
  promo?: 'q' | 'r' | 'b' | 'n';
}

export interface MoveNote {
  ply: number;
  san: string;
  loss: number;
  label: string;
  tone: string;
  best?: string;
  evalAfter: number;
}

export interface Analysis {
  evals: number[]; // evaluation apres chaque demi-coup (PDV blancs, centipions)
  notes: MoveNote[];
  accuracy: { w: number; b: number };
}

export interface SavedGame {
  id: string;
  date: string;
  mode: 'ai' | 'local' | 'online' | 'four';
  variant: 'chess' | 'four';
  opponent: string;
  result: Result;
  startFen: string;
  moves: SavedMove[];
  sans: string[];
  ratingBefore?: number;
  ratingAfter?: number;
  level?: number;
  playerColor?: 'w' | 'b';
  durationSec?: number;
  analysis?: Analysis;
  detail?: string;
}

const PROFILE_KEY = 'ichess.profile.v1';
const GAMES_KEY = 'ichess.games.v1';
const NAME_KEY = 'ichess.name.v1';

const DEFAULT_PROFILE: Profile = {
  name: 'Joueur',
  rating: 1200,
  peak: 1200,
  games: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  history: [],
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage indisponible : onContinue sans persister */
  }
}

export function loadProfile(): Profile {
  const p = read<Profile>(PROFILE_KEY, DEFAULT_PROFILE);
  if (!Array.isArray(p.history)) p.history = [];
  return p;
}

export function saveProfile(p: Profile) {
  write(PROFILE_KEY, p);
}

export function loadGames(): SavedGame[] {
  try {
    const raw = localStorage.getItem(GAMES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveGame(game: SavedGame) {
  const games = loadGames();
  games.unshift(game);
  write(GAMES_KEY, games.slice(0, 80));
}

export function updateGame(game: SavedGame) {
  const games = loadGames();
  const i = games.findIndex((g) => g.id === game.id);
  if (i >= 0) games[i] = game;
  else games.unshift(game);
  write(GAMES_KEY, games.slice(0, 80));
}

export function deleteGame(id: string) {
  write(GAMES_KEY, loadGames().filter((g) => g.id !== id));
}

export function clearAllData() {
  try {
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(GAMES_KEY);
  } catch {
    /* ignore */
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export interface EloUpdate {
  delta: number;
  rating: number;
  expected: number;
}

export function applyElo(
  profile: Profile,
  result: Result,
  opponentRating: number,
  opponentName: string,
  mode: string,
  rated = true,
): EloUpdate {
  const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
  const expected = 1 / (1 + Math.pow(10, (opponentRating - profile.rating) / 400));
  const k = profile.games < 30 ? 40 : 20;
  const delta = rated ? Math.round(k * (score - expected)) : 0;

  if (rated) profile.rating = Math.max(100, profile.rating + delta);
  profile.games += 1;
  if (result === 'win') profile.wins += 1;
  else if (result === 'draw') profile.draws += 1;
  else profile.losses += 1;
  profile.peak = Math.max(profile.peak, profile.rating);
  profile.history.push({
    date: new Date().toISOString(),
    rating: profile.rating,
    delta,
    opponent: opponentName,
    result,
    mode,
  });
  if (profile.history.length > 200) profile.history = profile.history.slice(-200);
  saveProfile(profile);
  return { delta, rating: profile.rating, expected };
}

export function titleFor(rating: number): string {
  if (rating < 900) return 'Novice';
  if (rating < 1100) return 'Debutant';
  if (rating < 1300) return 'Amateur';
  if (rating < 1500) return 'Confirme';
  if (rating < 1700) return 'Avance';
  if (rating < 1900) return 'Expert';
  if (rating < 2100) return 'Maitre';
  return 'Grand Maitre';
}

export function resultLabel(r: Result): string {
  return r === 'win' ? 'Victoire' : r === 'draw' ? 'Nulle' : 'Defaite';
}

export function resultLetter(r: Result): string {
  return r === 'win' ? 'V' : r === 'draw' ? 'N' : 'D';
}

export function lastRatingHistory(): EloEntry[] {
  return loadProfile().history.slice(-40);
}
