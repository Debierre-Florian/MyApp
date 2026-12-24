import { useMemo } from 'react';
import { presDeChezMoi, promosValables, type PromoReliee } from './domaine/promos';
import { interditsDuFoyer, toutProposer, type Proposition } from './domaine/recettes';
import { useEtat } from './etat';
import { usePromos } from './services';

export function usePropositions(): Proposition[] {
  const { produits, foyer } = useEtat();
  return useMemo(() => toutProposer(produits, interditsDuFoyer(foyer)), [produits, foyer]);
}

/** Promos encore valables, dans les enseignes et le département choisis. */
export function useMesPromos() {
  const { reglages } = useEtat();
  const etat = usePromos();
  const toutes = useMemo<PromoReliee[]>(() => (etat.fichier ? promosValables(etat.fichier) : []), [etat.fichier]);
  const miennes = useMemo(() => toutes.filter((p) =>
    (!reglages.enseignes.length || reglages.enseignes.includes(p.enseigne)) &&
    presDeChezMoi(p, reglages.departement),
  ), [toutes, reglages.enseignes, reglages.departement]);
  return { ...etat, toutes, miennes };
}

export const euros = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
