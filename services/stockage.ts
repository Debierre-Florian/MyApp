import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Valeur persistée et partagée : tous les écrans lisent la même copie en mémoire,
 * donc une modification faite sur l'un est visible partout et rien n'est écrasé.
 */
export interface Magasin<T> {
  get: () => T;
  estCharge: () => boolean;
  charger: () => Promise<void>;
  modifier: (fn: (prev: T) => T) => Promise<void>;
  abonner: (cb: () => void) => () => void;
}

export function creerMagasin<T>(
  cle: string,
  defaut: T,
  lire: (raw: string) => T,
  ecrire: (valeur: T) => string = (v) => JSON.stringify(v)
): Magasin<T> {
  let valeur = defaut;
  let charge = false;
  let chargement: Promise<void> | null = null;
  let ecritures: Promise<void> = Promise.resolve();
  const abonnes = new Set<() => void>();
  const notifier = () => abonnes.forEach((cb) => cb());

  const charger = () => {
    chargement ??= AsyncStorage.getItem(cle)
      .then((raw) => {
        if (raw !== null) valeur = lire(raw);
      })
      .catch((e) => console.warn(`Lecture de ${cle} impossible`, e))
      .then(() => {
        charge = true;
        notifier();
      });
    return chargement;
  };

  return {
    get: () => valeur,
    estCharge: () => charge,
    charger,
    abonner: (cb) => {
      abonnes.add(cb);
      return () => abonnes.delete(cb);
    },
    modifier: async (fn) => {
      // Ne jamais écrire avant d'avoir lu : on effacerait les données existantes.
      await charger();
      const suivante = fn(valeur);
      if (suivante === valeur) return;
      valeur = suivante;
      notifier();
      const texte = ecrire(suivante);
      ecritures = ecritures
        .then(() => AsyncStorage.setItem(cle, texte))
        .catch((e) => console.warn(`Écriture de ${cle} impossible`, e));
      await ecritures;
    },
  };
}

export function useMagasin<T>(magasin: Magasin<T>): { valeur: T; charge: boolean } {
  const valeur = useSyncExternalStore(magasin.abonner, magasin.get, magasin.get);
  const charge = useSyncExternalStore(magasin.abonner, magasin.estCharge, magasin.estCharge);
  useEffect(() => {
    magasin.charger();
  }, [magasin]);
  return { valeur, charge };
}

/** Lecture tolérante d'une liste JSON : une valeur corrompue ne bloque pas l'app. */
export function lireListe<T>(raw: string): T[] {
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}
