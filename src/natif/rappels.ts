import { LocalNotifications } from '@capacitor/local-notifications';
import { ajouterJours, ecart, enDate, jour, type Produit } from '../domaine/fraicheur';
import { estNatif } from './stockage';

const JOURS = 7;

export interface Rappel { id: number; title: string; body: string; at: Date }

/** Un rappel par jour, seulement s'il y a quelque chose à finir ce jour-là ou le lendemain. */
export function preparerRappels(produits: Produit[], heure: number, maintenant = new Date()): Rappel[] {
  const rappels: Rappel[] = [];
  for (let i = 0; i < JOURS; i++) {
    const date = ajouterJours(jour(maintenant), i);
    const at = enDate(date);
    at.setHours(heure, 0, 0, 0);
    if (at <= maintenant) continue;
    const noms = produits
      .filter((p) => p.peremption && ecart(p.peremption, date) >= 0 && ecart(p.peremption, date) <= 1)
      .map((p) => p.nom.toLowerCase());
    if (!noms.length) continue;
    const suite = noms.length > 3 ? ` et ${noms.length - 3} autre${noms.length > 4 ? 's' : ''}` : '';
    rappels.push({
      id: 100 + i,
      title: noms.length === 1 ? 'Un produit à finir' : `${noms.length} produits à finir`,
      body: `${noms.slice(0, 3).join(', ')}${suite}. Une recette vous attend.`,
      at,
    });
  }
  return rappels;
}

export async function autoriserRappels(): Promise<boolean> {
  if (!estNatif) return false;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

export async function programmerRappels(produits: Produit[], actifs: boolean, heure: number): Promise<void> {
  if (!estNatif) return;
  await LocalNotifications.cancel({ notifications: Array.from({ length: JOURS }, (_, i) => ({ id: 100 + i })) });
  if (!actifs) return;
  const rappels = preparerRappels(produits, heure);
  if (rappels.length) {
    await LocalNotifications.schedule({ notifications: rappels.map(({ at, ...r }) => ({ ...r, schedule: { at } })) });
  }
}
