import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export const estNatif = Capacitor.isNativePlatform();

// Dans l'app, iOS peut vider localStorage : on utilise le stockage du système.
export async function lire(cle: string): Promise<string | null> {
  if (estNatif) return (await Preferences.get({ key: cle })).value;
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

export async function ecrire(cle: string, valeur: string): Promise<void> {
  if (estNatif) await Preferences.set({ key: cle, value: valeur });
  else localStorage.setItem(cle, valeur);
}
