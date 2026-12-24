import { useMemo } from 'react';
import { creerMagasin, useMagasin } from '../services/stockage';
import { useHistorique, type HistoriqueEntry } from './useHistorique';

const applyStore = creerMagasin<boolean>('@ratings_apply_to_suggestions', true, (raw) => raw === 'true', String);

const setApplyRatings = (value: boolean) => applyStore.modifier(() => value);

/** Déduit les goûts des notes. Un ingrédient à la fois aimé et évité n'apprend rien : on l'ignore. */
export function deduireGouts(historique: HistoriqueEntry[]) {
  const ingredients = (garder: (note: number) => boolean) =>
    new Set(
      historique
        .filter((e) => e.rating !== undefined && garder(e.rating))
        .flatMap((e) => e.recipe.ingredients)
    );
  const aimes = ingredients((n) => n >= 4);
  const evites = ingredients((n) => n <= 2);
  return {
    liked: [...aimes].filter((i) => !evites.has(i)),
    disliked: [...evites].filter((i) => !aimes.has(i)),
  };
}

export function useRatings() {
  const { historique, loading } = useHistorique();
  const { valeur: applyRatings, charge } = useMagasin(applyStore);

  return useMemo(() => {
    const { liked, disliked } = deduireGouts(historique);
    return {
      /** false tant que les notes et le réglage n'ont pas été lus. */
      ready: charge && !loading,
      likedIngredients: applyRatings ? liked : [],
      dislikedIngredients: applyRatings ? disliked : [],
      // Indépendants du réglage, pour l'affichage
      likedIngredientsRaw: liked,
      dislikedIngredientsRaw: disliked,
      applyRatings,
      setApplyRatings,
    };
  }, [historique, loading, applyRatings, charge]);
}
