import { useMemo } from 'react';
import { creerMagasin, lireListe, useMagasin } from '../services/stockage';
import { estimateExpiry, normaliserNom } from '../services/fraicheur';

export interface FrigoIngredient {
  id: string;
  name: string;
  addedAt: string; // ISO date string
  expiresAt?: string; // ISO date string
}

export const frigoStore = creerMagasin<FrigoIngredient[]>('@frigo_ingredients', [], lireListe);

let compteur = 0;

/** Ajoute des produits en ignorant les doublons (casse, accents et pluriel confondus). */
export function addIngredients(names: string[]): Promise<void> {
  return frigoStore.modifier((prev) => {
    const connus = new Set(prev.map((i) => normaliserNom(i.name)));
    const nouveaux: FrigoIngredient[] = [];
    for (const brut of names) {
      const name = brut.trim();
      const cle = normaliserNom(name);
      if (!cle || connus.has(cle)) continue;
      connus.add(cle);
      const expire = new Date();
      expire.setDate(expire.getDate() + estimateExpiry(name));
      nouveaux.push({
        id: `${Date.now()}-${compteur++}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        addedAt: new Date().toISOString(),
        expiresAt: expire.toISOString(),
      });
    }
    return nouveaux.length ? [...prev, ...nouveaux] : prev;
  });
}

export const addIngredient = (name: string) => addIngredients([name]);

export function removeIngredient(id: string): Promise<void> {
  return frigoStore.modifier((prev) => prev.filter((i) => i.id !== id));
}

export function updateExpiresAt(id: string, date: Date): Promise<void> {
  return frigoStore.modifier((prev) =>
    prev.map((i) => (i.id === id ? { ...i, expiresAt: date.toISOString() } : i))
  );
}

export function useFrigo() {
  const { valeur: ingredients, charge } = useMagasin(frigoStore);
  return useMemo(
    () => ({
      ingredients,
      loading: !charge,
      addIngredient,
      addIngredients,
      removeIngredient,
      updateExpiresAt,
    }),
    [ingredients, charge]
  );
}
