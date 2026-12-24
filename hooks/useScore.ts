import { useMemo } from 'react';
import { useFrigo, type FrigoIngredient } from './useFrigo';
import { getFreshness } from '../services/fraicheur';

// ─── Score anti-gaspi ─────────────────────────────────────────────────────────
// Base 100 : -5 par produit « à vérifier », -2 par produit « à utiliser ».

export interface ScoreBreakdown {
  score: number;
  red: number;
  orange: number;
  green: number;
  weekNumber: number;
  savedKg: number;
  savedEuros: number;
}

export function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function computeScore(ingredients: FrigoIngredient[], now = new Date()): ScoreBreakdown {
  const compte = { fresh: 0, warn: 0, danger: 0 };
  for (const ing of ingredients) compte[getFreshness(ing, now)] += 1;

  return {
    score: Math.max(0, 100 - compte.danger * 5 - compte.warn * 2),
    red: compte.danger,
    orange: compte.warn,
    green: compte.fresh,
    weekNumber: isoWeek(now),
    // Estimations grossières affichées sur l'accueil
    savedKg: compte.fresh * 0.2,
    savedEuros: compte.fresh * 1.5,
  };
}

export function useScore(): ScoreBreakdown {
  const { ingredients } = useFrigo();
  return useMemo(() => computeScore(ingredients), [ingredients]);
}
