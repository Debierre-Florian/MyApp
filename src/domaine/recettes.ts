import donnees from '../../donnees/recettes.json';
import { ingredient, ingredientSur, type Ingredient } from './catalogue';
import { jour, joursRestants, utilisable, type Produit } from './fraicheur';

export const TYPES = {
  plat: 'Plats',
  soupe: 'Soupes',
  salade: 'Salades',
  'petit-dejeuner': 'Petit-déjeuner',
  dessert: 'Desserts',
  apero: 'Apéro',
} as const;
export type TypeRecette = keyof typeof TYPES;
export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';

export interface LigneIngredient {
  /** Le premier est l'original, les suivants peuvent le remplacer. */
  options: string[];
  quantite: number | null;
  unite: string;
  facultatif: boolean;
}

export interface Recette {
  id: string;
  nom: string;
  type: TypeRecette;
  preparation: number;
  cuisson: number;
  portions: number;
  saison?: Saison;
  lignes: LigneIngredient[];
  etapes: string[];
}

const SYNTAXE = /^([a-z-]+(?:\/[a-z-]+)*)(?:\s+(\d+(?:\.\d+)?)(?:\s+([a-zé]+))?)?(\s+\?)?$/;

/** « creme/yaourt 20 cl ? » : options, quantité, unité, facultatif. */
export function lireLigne(texte: string): LigneIngredient {
  const m = SYNTAXE.exec(texte.trim());
  if (!m) throw new Error(`Ingrédient mal écrit : « ${texte} »`);
  const options = m[1]!.split('/');
  options.forEach(ingredientSur);
  return { options, quantite: m[2] ? Number(m[2]) : null, unite: m[3] ?? '', facultatif: !!m[4] };
}

export const RECETTES: Recette[] = donnees.map(({ ingredients, ...r }) => ({
  ...(r as Omit<Recette, 'lignes'>),
  lignes: ingredients.map(lireLigne),
}));

const parId = new Map(RECETTES.map((r) => [r.id, r]));
export const recette = (id: string | undefined) => (id ? parId.get(id) : undefined);
export const duree = (r: Recette) => r.preparation + r.cuisson;

export function saisonDe(date = new Date()): Saison {
  return (['hiver', 'printemps', 'ete', 'automne'] as const)[Math.floor(((date.getMonth() + 1) % 12) / 3)]!;
}

// ─── Foyer ────────────────────────────────────────────────────────────────────

export const REGIMES = {
  vegetarien: { nom: 'Végétarien', interdit: ['viande', 'poisson', 'crustace', 'mollusque'] },
  vegan: { nom: 'Végan', interdit: ['viande', 'poisson', 'crustace', 'mollusque', 'lait', 'oeuf', 'miel'] },
  pescetarien: { nom: 'Sans viande', interdit: ['viande'] },
  'sans-porc': { nom: 'Sans porc', interdit: ['porc'] },
} as const;
export type Regime = keyof typeof REGIMES;

export const ALLERGENES: Record<string, string> = {
  gluten: 'Gluten',
  lait: 'Lait',
  oeuf: 'Œufs',
  poisson: 'Poisson',
  crustace: 'Crustacés',
  mollusque: 'Mollusques',
  coque: 'Fruits à coque',
  arachide: 'Arachide',
  soja: 'Soja',
  sesame: 'Sésame',
  moutarde: 'Moutarde',
  celeri: 'Céleri',
};

export interface Personne {
  id: string;
  nom: string;
  regimes: Regime[];
  allergies: string[];
  /** Ingrédients que cette personne n'aime pas. */
  exclus: string[];
  /** Mange à la maison en ce moment. */
  present: boolean;
}

export interface Interdits { familles: Set<string>; ingredients: Set<string> }

export function interditsDuFoyer(foyer: Personne[]): Interdits {
  const presents = foyer.filter((p) => p.present);
  return {
    familles: new Set(presents.flatMap((p) => [...p.regimes.flatMap((r) => REGIMES[r].interdit as readonly string[]), ...p.allergies])),
    ingredients: new Set(presents.flatMap((p) => p.exclus)),
  };
}

const autorise = (i: Ingredient, non: Interdits) =>
  !non.ingredients.has(i.id) && !i.contient?.some((c) => non.familles.has(c));

// ─── Correspondance avec le frigo ─────────────────────────────────────────────

export interface LigneResolue extends LigneIngredient {
  choisi: Ingredient;
  /** Ingrédient d'origine, si `choisi` le remplace. */
  remplace?: Ingredient;
  dispo: boolean;
  produit?: Produit;
}

export interface Proposition {
  recette: Recette;
  lignes: LigneResolue[];
  manquants: LigneResolue[];
  /** Produits du frigo utilisés, les plus urgents d'abord. */
  utilises: Produit[];
  aSauver: Produit[];
  note: number;
}

/** null si la recette ne convient pas au foyer. */
export function proposer(r: Recette, produits: Produit[], non: Interdits, aujourdhui = jour()): Proposition | null {
  const stock = new Map<string, Produit>();
  for (const p of produits) {
    if (!p.ref || !utilisable(p, aujourdhui)) continue;
    const deja = stock.get(p.ref);
    if (!deja || joursRestants(p, aujourdhui) < joursRestants(deja, aujourdhui)) stock.set(p.ref, p);
  }

  const lignes: LigneResolue[] = [];
  const prises = new Set<string>();
  for (const l of r.lignes) {
    const possibles = l.options.map(ingredientSur).filter((i) => autorise(i, non));
    if (!possibles.length) {
      if (l.facultatif) continue;
      return null;
    }
    const choisi = possibles.find((i) => stock.has(i.id) && !prises.has(i.id)) ?? possibles[0]!;
    const produit = prises.has(choisi.id) ? undefined : stock.get(choisi.id);
    if (produit) prises.add(choisi.id);
    const original = ingredient(l.options[0]);
    lignes.push({
      ...l,
      choisi,
      remplace: original && original.id !== choisi.id ? original : undefined,
      dispo: !!choisi.toujoursLa || !!produit,
      produit,
    });
  }

  const utiles = lignes.filter((l) => !l.facultatif && !l.choisi.toujoursLa);
  const manquants = utiles.filter((l) => !l.dispo);
  const utilises = lignes.flatMap((l) => (l.produit ? [l.produit] : [])).sort((a, b) => joursRestants(a, aujourdhui) - joursRestants(b, aujourdhui));
  const aSauver = utilises.filter((p) => joursRestants(p, aujourdhui) <= 3);
  const couverture = utiles.length ? 1 - manquants.length / utiles.length : 0;
  const urgence = aSauver.reduce((s, p) => s + (4 - Math.max(0, joursRestants(p, aujourdhui))) * 5, 0);
  const saison = r.saison ? (r.saison === saisonDe(new Date(`${aujourdhui}T12:00`)) ? 4 : -12) : 0;
  // Le premier ingrédient écrit fait la recette : un velouté de courge sans courge n'est pas une bonne idée.
  const principal = utiles[0]?.dispo ? 0 : -30;
  return { recette: r, lignes, manquants, utilises, aSauver, note: couverture * 100 - manquants.length * 6 + urgence + saison + principal };
}

export function toutProposer(produits: Produit[], non: Interdits, aujourdhui = jour()): Proposition[] {
  return RECETTES.flatMap((r) => proposer(r, produits, non, aujourdhui) ?? []).sort(
    (a, b) => b.note - a.note || duree(a.recette) - duree(b.recette),
  );
}

// ─── Quantités ────────────────────────────────────────────────────────────────

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
const UNITES: Record<string, [string, string]> = {
  cs: ['c. à soupe', 'c. à soupe'],
  cc: ['c. à café', 'c. à café'],
  gousse: ['gousse', 'gousses'],
  tranche: ['tranche', 'tranches'],
  bouquet: ['bouquet', 'bouquets'],
  sachet: ['sachet', 'sachets'],
};

export function ecrireQuantite(l: Pick<LigneIngredient, 'quantite' | 'unite'>, facteur = 1): string {
  if (l.quantite === null) return '';
  let q = l.quantite * facteur;
  if (l.unite === 'g' && q >= 1000) return `${String(Math.round(q / 50) / 20).replace('.', ',')} kg`;
  if (l.unite === 'g') return `${q < 20 ? Math.round(q) : Math.round(q / 5) * 5} g`;
  if (l.unite === 'cl' && q >= 100) return `${String(Math.round(q / 5) / 20).replace('.', ',')} l`;
  if (l.unite === 'cl') return `${Math.max(1, Math.round(q))} cl`;
  q = Math.max(0.25, Math.round(q * 4) / 4);
  const entier = Math.floor(q);
  const nombre = `${entier || ''}${FRACTIONS[String(q - entier)] ?? ''}`;
  const u = UNITES[l.unite];
  return u ? `${nombre} ${u[q >= 2 ? 1 : 0]}` : nombre;
}
