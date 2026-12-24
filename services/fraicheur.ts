// ─── Fraîcheur et péremption ──────────────────────────────────────────────────
// Règles uniques, utilisées par l'accueil, le frigo, le score et les notifications.

export interface Perissable {
  name: string;
  addedAt: string;
  expiresAt?: string;
}

export type Freshness = 'fresh' | 'warn' | 'danger';

const JOUR = 24 * 60 * 60 * 1000;

/** Numéro de jour du calendrier local, insensible à l'heure et au changement d'heure. */
function jourLocal(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR);
}

export function daysOld(iso: string, now = new Date()): number {
  return Math.max(0, jourLocal(now) - jourLocal(new Date(iso)));
}

/** 0 = expire aujourd'hui, négatif = déjà expiré. */
export function daysUntilExpiry(iso: string, now = new Date()): number {
  return jourLocal(new Date(iso)) - jourLocal(now);
}

export function getFreshness(item: Perissable, now = new Date()): Freshness {
  if (item.expiresAt) {
    const d = daysUntilExpiry(item.expiresAt, now);
    if (d < 0) return 'danger';
    return d <= 3 ? 'warn' : 'fresh';
  }
  const d = daysOld(item.addedAt, now);
  if (d >= 10) return 'danger';
  return d >= 5 ? 'warn' : 'fresh';
}

/** Libellé court : « 3j », « auj. », « expiré ». */
export function urgencyLabel(item: Perissable, now = new Date()): string {
  if (!item.expiresAt) return `ajouté il y a ${daysOld(item.addedAt, now)}j`;
  const d = daysUntilExpiry(item.expiresAt, now);
  if (d < 0) return 'expiré';
  if (d === 0) return "aujourd'hui";
  return d === 1 ? 'demain' : `dans ${d}j`;
}

/** Produits à utiliser en priorité, du plus urgent au moins urgent. */
export function getUrgent<T extends Perissable>(items: T[], now = new Date()): T[] {
  const rang = (i: T) =>
    i.expiresAt ? daysUntilExpiry(i.expiresAt, now) : 7 - daysOld(i.addedAt, now);
  return items.filter((i) => getFreshness(i, now) !== 'fresh').sort((a, b) => rang(a) - rang(b));
}

// ─── Estimation de la durée de conservation ───────────────────────────────────

// L'ordre compte : la première règle qui correspond gagne.
const EXPIRY_RULES: { keywords: string[]; days: number }[] = [
  { keywords: ['conserve', 'en boîte', 'boîte de', 'sauce tomate', 'concentré', 'miel', 'confiture', 'huile', 'vinaigre', 'mayonnaise', 'ketchup', 'moutarde', 'surgelé', 'sel', 'poivre', 'épice', 'sucre', 'café', 'thé', 'chocolat', 'lait de coco'], days: 365 },
  { keywords: ['riz', 'pâtes', 'spaghetti', 'farine', 'semoule', 'quinoa', 'lentille', 'pois chiche', 'haricot sec', 'avoine', 'céréale', 'biscuit', 'fécule'], days: 180 },
  { keywords: ['pomme de terre', 'patate', 'oignon', 'ail', 'échalote', 'courge', 'potiron'], days: 21 },
  { keywords: ['œuf', 'oeuf'], days: 21 },
  { keywords: ['poulet', 'volaille', 'viande', 'steak', 'bœuf', 'boeuf', 'porc', 'agneau', 'veau', 'canard', 'dinde', 'saucisse', 'saumon', 'thon', 'crevette', 'poisson', 'merlan', 'cabillaud', 'jambon', 'lardon'], days: 3 },
  { keywords: ['beurre', 'parmesan', 'gruyère', 'emmental', 'comté'], days: 21 },
  { keywords: ['lait', 'yaourt', 'fromage', 'crème', 'brie', 'camembert', 'ricotta', 'cottage', 'kéfir', 'mozzarella', 'feta'], days: 7 },
  { keywords: ['pain', 'baguette', 'brioche'], days: 3 },
  { keywords: ['carotte', 'chou', 'céleri', 'navet', 'betterave', 'poireau', 'pomme', 'poire', 'citron', 'orange', 'clémentine', 'kiwi'], days: 10 },
  { keywords: ['courgette', 'tomate', 'brocoli', 'salade', 'laitue', 'épinard', 'haricot', 'poivron', 'aubergine', 'concombre', 'radis', 'artichaut', 'asperge', 'champignon', 'avocat'], days: 5 },
  { keywords: ['banane', 'fraise', 'framboise', 'cerise', 'abricot', 'pêche', 'prune', 'raisin', 'mangue', 'ananas', 'melon', 'pastèque', 'fruit'], days: 4 },
];

const LETTRE = 'a-zà-öø-ÿœ';

/** Mots entiers (pluriel accepté) : « ail » ne doit pas reconnaître « volaille ». */
function contientMot(texte: string, mot: string): boolean {
  const pluriel = mot.split(' ').map((m) => `${m}[sx]?`).join(' ');
  return new RegExp(`(^|[^${LETTRE}])${pluriel}($|[^${LETTRE}])`).test(texte);
}

export function estimateExpiry(ingredientName: string): number {
  const nom = ingredientName.toLowerCase();
  return EXPIRY_RULES.find((r) => r.keywords.some((k) => contientMot(nom, k)))?.days ?? 7;
}

// ─── Comparaison de noms d'ingrédients ────────────────────────────────────────

/** Minuscules, sans accents, au singulier : « Œufs » et « œuf » deviennent identiques. */
export function normaliserNom(nom: string): string {
  return nom
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m))
    .join(' ');
}
