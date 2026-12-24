import { useMemo } from 'react';
import { creerMagasin, lireListe, useMagasin } from '../services/stockage';
import type { Recipe } from '../services/api';

export interface HistoriqueEntry {
  recipe: Recipe;
  viewedAt: string; // ISO date string
  rating?: number; // 1 à 5 étoiles
  comment?: string;
}

const MAX_ENTREES = 50;

export const historiqueStore = creerMagasin<HistoriqueEntry[]>('@historique_consulted', [], lireListe);

/** Ajoute une recette en tête, sans doublon, en gardant sa note éventuelle. */
export function addToHistorique(recipe: Recipe): Promise<void> {
  return historiqueStore.modifier((prev) => {
    const ancienne = prev.find((e) => e.recipe.name === recipe.name);
    const autres = prev.filter((e) => e !== ancienne);
    return [{ ...ancienne, recipe, viewedAt: new Date().toISOString() }, ...autres].slice(0, MAX_ENTREES);
  });
}

export function clearHistorique(): Promise<void> {
  return historiqueStore.modifier(() => []);
}

export function rateRecipe(recipeName: string, rating: number, comment?: string): Promise<void> {
  return historiqueStore.modifier((prev) =>
    prev.map((e) => (e.recipe.name === recipeName ? { ...e, rating, comment } : e))
  );
}

export function clearRatings(): Promise<void> {
  return historiqueStore.modifier((prev) =>
    prev.map(({ recipe, viewedAt }) => ({ recipe, viewedAt }))
  );
}

export function useHistorique() {
  const { valeur: historique, charge } = useMagasin(historiqueStore);
  return useMemo(
    () => ({ historique, loading: !charge, addToHistorique, clearHistorique, rateRecipe, clearRatings }),
    [historique, charge]
  );
}
