import donnees from '../../donnees/ingredients.json';

export type Lieu = 'frigo' | 'placard' | 'congelo';

export interface Ingredient {
  id: string;
  nom: string;
  emoji: string;
  rayon: string;
  /** Où on le range d'habitude. */
  lieu: Lieu;
  /** Conservation habituelle en jours, à cet endroit. */
  jours: number;
  unite: string;
  synonymes?: string[];
  /** Allergènes et familles (viande, porc, poisson, lait…). */
  contient?: string[];
  /** Sel, huile… : considérés comme toujours disponibles. */
  toujoursLa?: boolean;
}

export const INGREDIENTS = donnees as Ingredient[];
const parId = new Map(INGREDIENTS.map((i) => [i.id, i]));

export const RAYONS: Record<string, string> = {
  legumes: 'Fruits et légumes',
  boucherie: 'Viandes et charcuterie',
  poisson: 'Poissonnerie',
  cremerie: 'Crèmerie et frais',
  boulangerie: 'Boulangerie',
  epicerie: 'Épicerie',
  surgeles: 'Surgelés',
  boissons: 'Boissons',
  autre: 'Autre',
};

export const LIEUX: Record<Lieu, string> = { frigo: 'Frigo', placard: 'Placard', congelo: 'Congélateur' };

export const ingredient = (id: string | null | undefined) => (id ? parId.get(id) : undefined);

export function ingredientSur(id: string): Ingredient {
  const trouve = parId.get(id);
  if (!trouve) throw new Error(`Ingrédient inconnu : ${id}`);
  return trouve;
}

/** « Œufs BIO » → « oeuf bio » : sans accents, sans majuscules, au singulier. */
export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((mot) => (mot.length > 3 ? mot.replace(/(?<=[^s])s$|(?<=eau)x$/, '') : mot))
    .join(' ');
}

interface Terme { mots: string[]; id: string }

const TERMES: Terme[] = INGREDIENTS.flatMap((i) =>
  [...new Set([i.nom, ...(i.synonymes ?? [])].map(normaliser))].map((t) => ({ mots: t.split(' '), id: i.id })),
).sort((a, b) => b.mots.length - a.mots.length);

function position(mots: string[], cherche: string[]): number {
  for (let i = 0; i <= mots.length - cherche.length; i++) {
    if (cherche.every((m, k) => mots[i + k] === m)) return i;
  }
  return -1;
}

/** Relie un nom libre au catalogue. Le terme le plus précis gagne, puis celui qui vient en premier. */
export function trouverIngredient(texte: string): Ingredient | undefined {
  const mots = normaliser(texte).split(' ');
  let meilleur: { id: string; taille: number; pos: number } | undefined;
  for (const t of TERMES) {
    if (meilleur && t.mots.length < meilleur.taille) break;
    const pos = position(mots, t.mots);
    if (pos >= 0 && (!meilleur || pos < meilleur.pos)) meilleur = { id: t.id, taille: t.mots.length, pos };
  }
  return meilleur && parId.get(meilleur.id);
}

// « Sauce burger », « chips saveur poulet » : le mot reconnu n'est pas le produit vendu.
const PREPARATIONS = new Set(
  ('sauce chips mousse soupe veloute tarte tartelette gateau biscuit croquette pizza boisson sirop preparation melange ' +
    'plat saveur gout arome bonbon confiserie cassolette terrine rillette pate mini roule cracker poudre mix infusion the ' +
    'capsule fondue special speciale cola jus pur nectar cafe biere vin bavarois liqueur vodka cocktail bouquet bougie mochi nougat praline dessert panna').split(' '),
);

/** Comme trouverIngredient, mais prudent : pour les libellés commerciaux des promos. */
export function trouverDansLibelle(libelle: string): Ingredient | undefined {
  const texte = normaliser(libelle);
  if (/\b(pain|petit pain) aux? /.test(texte)) return undefined; // pains au chocolat, au lait…
  // Ce qui suit « sans », « au »… décrit le produit : « jambon sans nitrite », « yaourt aux fruits ».
  const mots = texte.split(/ (?:sans|aux?|avec|saveur|gout|facon) /)[0]!.split(' ').filter((m) => !/^\d/.test(m));
  const trouve = trouverIngredient(mots.slice(0, 6).join(' '));
  if (!trouve) return undefined;
  const debute = TERMES.some((t) => t.id === trouve.id && position(mots, t.mots) === 0);
  return !debute && mots.some((m) => PREPARATIONS.has(m)) ? undefined : trouve;
}

/** Propositions pendant la saisie. */
export function suggerer(texte: string, max = 6): Ingredient[] {
  const q = normaliser(texte);
  if (!q) return [];
  const notes = INGREDIENTS.filter((i) => !i.toujoursLa).flatMap((i) => {
    const noms = [i.nom, ...(i.synonymes ?? [])].map(normaliser);
    const note = noms[0]!.startsWith(q) ? 0 : noms.some((n) => n.startsWith(q)) ? 1 : noms.some((n) => n.includes(` ${q}`)) ? 2 : 9;
    return note < 9 ? [{ i, note }] : [];
  });
  return notes.sort((a, b) => a.note - b.note || a.i.nom.localeCompare(b.i.nom, 'fr')).slice(0, max).map((n) => n.i);
}
