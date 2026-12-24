import { ingredient, type Lieu } from './catalogue';

/** Dates sans heure, au format AAAA-MM-JJ, dans le fuseau de l'appareil. */
export function jour(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function enDate(iso: string): Date {
  const [a = 1970, m = 1, j = 1] = iso.split('-').map(Number);
  return new Date(a, m - 1, j, 12);
}

export function ajouterJours(iso: string, n: number): string {
  const d = enDate(iso);
  d.setDate(d.getDate() + n);
  return jour(d);
}

export const ecart = (iso: string, depuis = jour()) =>
  Math.round((enDate(iso).getTime() - enDate(depuis).getTime()) / 86_400_000);

export interface Produit {
  id: string;
  /** Identifiant du catalogue, ou null pour un produit libre. */
  ref: string | null;
  nom: string;
  quantite: string;
  lieu: Lieu;
  ajout: string;
  /** null : pas de date suivie. */
  peremption: string | null;
}

export type Niveau = 'perime' | 'urgent' | 'bientot' | 'ok';

export const joursRestants = (p: Pick<Produit, 'peremption'>, aujourdhui = jour()) =>
  p.peremption ? ecart(p.peremption, aujourdhui) : Infinity;

export function niveau(restants: number): Niveau {
  if (restants < 0) return 'perime';
  if (restants <= 2) return 'urgent';
  if (restants <= 5) return 'bientot';
  return 'ok';
}

export function libelleReste(restants: number): string {
  if (restants === Infinity) return 'Sans date';
  if (restants < -1) return `Dépassé de ${-restants} jours`;
  if (restants === -1) return 'Dépassé depuis hier';
  if (restants === 0) return "Aujourd'hui";
  if (restants === 1) return 'Demain';
  if (restants <= 60) return `${restants} jours`;
  return `${Math.round(restants / 30)} mois`;
}

/** Date estimée à l'ajout ; celle de l'emballage reste la référence. */
export function estimerPeremption(ref: string | null, lieu: Lieu, depuis = jour()): string | null {
  const i = ingredient(ref);
  if (lieu === 'congelo') return ajouterJours(depuis, i?.lieu === 'congelo' ? i.jours : 90);
  if (!i) return lieu === 'frigo' ? ajouterJours(depuis, 5) : null;
  if (i.lieu === 'congelo') return ajouterJours(depuis, 1);
  return i.jours ? ajouterJours(depuis, i.jours) : null;
}

const FRAGILES = ['viande', 'poisson', 'crustace', 'mollusque'];

/** Un produit fragile dépassé ne sert jamais à une recette ; les autres ont 3 jours de tolérance. */
export function utilisable(p: Produit, aujourdhui = jour()): boolean {
  const restants = joursRestants(p, aujourdhui);
  if (restants >= 0) return true;
  const i = ingredient(p.ref);
  if (!i || i.id === 'restes' || i.contient?.some((c) => FRAGILES.includes(c))) return false;
  return restants >= -3;
}

export const parUrgence = (a: Produit, b: Produit) =>
  joursRestants(a) - joursRestants(b) || a.nom.localeCompare(b.nom, 'fr');
