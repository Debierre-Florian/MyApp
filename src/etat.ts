import { useSyncExternalStore } from 'react';
import { ingredient, trouverIngredient, type Lieu } from './domaine/catalogue';
import { ajouterJours, estimerPeremption, jour, type Produit } from './domaine/fraicheur';
import type { Personne } from './domaine/recettes';
import { ecrire, lire } from './natif/stockage';

export interface Article { id: string; ref: string | null; nom: string; quantite: string; fait: boolean }
export interface Sortie { date: string; nom: string; type: 'mange' | 'jete' }

export interface Etat {
  version: 1;
  demarre: boolean;
  produits: Produit[];
  courses: Article[];
  foyer: Personne[];
  favoris: string[];
  cuisinees: { id: string; date: string }[];
  journal: Sortie[];
  reglages: { portions: number; enseignes: string[]; departement: string; rappels: boolean; heure: number };
}

export const ETAT_INITIAL: Etat = {
  version: 1,
  demarre: false,
  produits: [],
  courses: [],
  foyer: [],
  favoris: [],
  cuisinees: [],
  journal: [],
  reglages: { portions: 2, enseignes: [], departement: '', rappels: false, heure: 18 },
};

const CLE = 'larder';
const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Vérifie une sauvegarde avant de l'utiliser : un fichier abîmé ne doit pas bloquer l'app. */
export function relire(brut: unknown): Etat {
  if (!estObjet(brut) || brut.version !== 1) throw new Error('Ce fichier n\'est pas une sauvegarde Larder.');
  const liste = <T>(v: unknown, garde: (x: Record<string, unknown>) => boolean) =>
    (Array.isArray(v) ? v.filter((x) => estObjet(x) && garde(x)) : []) as T[];
  const r = estObjet(brut.reglages) ? brut.reglages : {};
  const texte = (v: unknown) => typeof v === 'string';
  const textes = (v: unknown) => (Array.isArray(v) ? v.filter(texte) : []) as string[];
  const refConnue = <T extends { ref: string | null }>(x: T): T => ({ ...x, ref: ingredient(x.ref) ? x.ref : null });
  const nombre = (v: unknown, min: number, max: number, defaut: number) =>
    typeof v === 'number' && v >= min && v <= max ? Math.round(v) : defaut;
  return {
    version: 1,
    demarre: brut.demarre === true,
    produits: liste<Produit>(brut.produits, (p) =>
      texte(p.id) && texte(p.nom) && texte(p.quantite) && ['frigo', 'placard', 'congelo'].includes(p.lieu as string) &&
      (p.peremption === null || DATE.test(String(p.peremption)))).map(refConnue),
    courses: liste<Article>(brut.courses, (a) => texte(a.id) && texte(a.nom) && texte(a.quantite)).map(refConnue),
    foyer: liste<Personne>(brut.foyer, (p) => texte(p.id) && texte(p.nom)).map((p) => ({
      ...p,
      regimes: textes(p.regimes).filter((x) => ['vegetarien', 'vegan', 'pescetarien', 'sans-porc'].includes(x)) as Personne['regimes'],
      allergies: textes(p.allergies),
      exclus: textes(p.exclus),
      present: p.present !== false,
    })),
    favoris: textes(brut.favoris),
    cuisinees: liste(brut.cuisinees, (c) => texte(c.id) && DATE.test(String(c.date))),
    journal: liste(brut.journal, (s) => texte(s.nom) && DATE.test(String(s.date)) && (s.type === 'mange' || s.type === 'jete')),
    reglages: {
      portions: nombre(r.portions, 1, 12, 2),
      enseignes: textes(r.enseignes),
      departement: /^(\d{2,3}|2[AB])$/.test(String(r.departement)) ? String(r.departement) : '',
      rappels: r.rappels === true,
      heure: nombre(r.heure, 6, 22, 18),
    },
  };
}

// ─── Magasin ──────────────────────────────────────────────────────────────────

let etat = ETAT_INITIAL;
let enregistrement = Promise.resolve();
const abonnes = new Set<() => void>();
let surErreur: (message: string) => void = () => {};
export const signalerErreurs = (f: typeof surErreur) => { surErreur = f; };

function poser(suivant: Etat, enregistrer = true) {
  if (suivant === etat) return;
  etat = suivant;
  abonnes.forEach((f) => f());
  if (!enregistrer) return;
  const contenu = JSON.stringify(suivant);
  enregistrement = enregistrement.then(() => ecrire(CLE, contenu)).catch(() =>
    surErreur("Enregistrement impossible : l'espace de stockage est plein ou bloqué."));
}

export async function charger(): Promise<void> {
  const brut = await lire(CLE);
  if (brut) {
    try {
      poser(relire(JSON.parse(brut)), false);
    } catch {
      await ecrire(`${CLE}-illisible`, brut).catch(() => {}); // on garde une copie avant de repartir de zéro
    }
  }
  if (typeof window !== 'undefined') {
    // Deux onglets ouverts : chacun reprend ce que l'autre vient d'enregistrer.
    window.addEventListener('storage', (e) => {
      if (e.key !== CLE || !e.newValue) return;
      try { poser(relire(JSON.parse(e.newValue)), false); } catch { /* ignoré */ }
    });
  }
}

export const lireEtat = () => etat;
export const sauvegardeTerminee = () => enregistrement;
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const useEtat = () => useSyncExternalStore(abonner, lireEtat);
const changer = (f: (e: Etat) => Partial<Etat>) => poser({ ...etat, ...f(etat) });

const nouvelId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ─── Frigo ────────────────────────────────────────────────────────────────────

export interface Saisie { nom: string; ref?: string | null; quantite?: string; lieu?: Lieu; peremption?: string | null }

export function creerProduit(s: Saisie): Produit {
  const i = s.ref === undefined ? trouverIngredient(s.nom) : ingredient(s.ref);
  const lieu = s.lieu ?? i?.lieu ?? 'frigo';
  const ref = i?.id ?? null;
  return {
    id: nouvelId(),
    ref,
    nom: majuscule(s.nom.trim()).slice(0, 60),
    quantite: (s.quantite ?? '').trim().slice(0, 30),
    lieu,
    ajout: jour(),
    peremption: s.peremption === undefined ? estimerPeremption(ref, lieu) : s.peremption,
  };
}

export function ajouterProduits(saisies: Saisie[]): Produit[] {
  const crees = saisies.filter((s) => s.nom.trim()).map(creerProduit);
  changer((e) => ({ demarre: true, produits: [...e.produits, ...crees] }));
  return crees;
}

export const modifierProduit = (id: string, champs: Partial<Produit>) =>
  changer((e) => ({ produits: e.produits.map((p) => (p.id === id ? { ...p, ...champs } : p)) }));

/** Retire des produits et note s'ils ont été mangés ou jetés. Renvoie de quoi annuler. */
export function sortir(ids: string[], type: Sortie['type'] | null): () => void {
  const avant = etat;
  const retires = avant.produits.filter((p) => ids.includes(p.id));
  const sorties = type ? retires.map((p) => ({ date: jour(), nom: p.nom, type })) : [];
  const limite = ajouterJours(jour(), -400);
  changer((e) => ({
    produits: e.produits.filter((p) => !ids.includes(p.id)),
    journal: [...e.journal.filter((s) => s.date >= limite), ...sorties],
  }));
  return () => changer((e) => ({
    produits: [...e.produits, ...retires],
    journal: e.journal.filter((s) => !sorties.includes(s)),
  }));
}

export function congeler(id: string) {
  const p = etat.produits.find((x) => x.id === id);
  if (p) modifierProduit(id, { lieu: 'congelo', peremption: estimerPeremption(p.ref, 'congelo') });
}

// ─── Courses ──────────────────────────────────────────────────────────────────

export function ajouterCourses(articles: { nom: string; ref?: string | null; quantite?: string }[]): number {
  const presents = new Set(etat.courses.filter((a) => !a.fait).map((a) => a.ref ?? a.nom.toLowerCase()));
  const nouveaux: Article[] = [];
  for (const a of articles) {
    const nom = a.nom.trim();
    const ref = a.ref === undefined ? trouverIngredient(nom)?.id ?? null : a.ref;
    const cle = ref ?? nom.toLowerCase();
    if (!nom || presents.has(cle)) continue;
    presents.add(cle);
    nouveaux.push({ id: nouvelId(), ref, nom: majuscule(nom).slice(0, 60), quantite: a.quantite ?? '', fait: false });
  }
  if (nouveaux.length) changer((e) => ({ courses: [...e.courses, ...nouveaux] }));
  return nouveaux.length;
}

export const cocher = (id: string) =>
  changer((e) => ({ courses: e.courses.map((a) => (a.id === id ? { ...a, fait: !a.fait } : a)) }));
export const retirerCourse = (id: string) => changer((e) => ({ courses: e.courses.filter((a) => a.id !== id) }));

/** Retour de courses : les articles cochés sont rangés à leur place. */
export function rangerCourses(): number {
  const faits = etat.courses.filter((a) => a.fait);
  const crees = faits.map((a) => creerProduit({ nom: a.nom, ref: a.ref, quantite: a.quantite }));
  changer((e) => ({ demarre: true, produits: [...e.produits, ...crees], courses: e.courses.filter((a) => !a.fait) }));
  return crees.length;
}

// ─── Reste ────────────────────────────────────────────────────────────────────

export const basculerFavori = (id: string) =>
  changer((e) => ({ favoris: e.favoris.includes(id) ? e.favoris.filter((f) => f !== id) : [...e.favoris, id] }));

export function noterCuisinee(id: string, produits: string[]): () => void {
  const annuler = sortir(produits, 'mange');
  const trace = { id, date: jour() };
  changer((e) => ({ cuisinees: [...e.cuisinees.slice(-199), trace] }));
  return () => { annuler(); changer((e) => ({ cuisinees: e.cuisinees.filter((c) => c !== trace) })); };
}

export const reglerFoyer = (foyer: Personne[]) => changer(() => ({ foyer }));
export const nouvellePersonne = (nom: string): Personne =>
  ({ id: nouvelId(), nom, regimes: [], allergies: [], exclus: [], present: true });
export const regler = (r: Partial<Etat['reglages']>) => changer((e) => ({ reglages: { ...e.reglages, ...r } }));
export const demarrer = () => changer(() => ({ demarre: true }));
export const importer = (texte: string) => poser(relire(JSON.parse(texte)));
export const toutEffacer = () => poser({ ...ETAT_INITIAL, demarre: true });
