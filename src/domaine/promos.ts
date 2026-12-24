import { trouverDansLibelle } from './catalogue';
import { ajouterJours, jour } from './fraicheur';

export interface Promo {
  id: string;
  source: 'aldi' | 'open-prices';
  enseigne: string;
  nom: string;
  marque: string | null;
  quantite: string | null;
  prix: number;
  prixAvant: number | null;
  etiquette: string | null;
  /** Offre officielle : dates de validité. */
  debut: string | null;
  fin: string | null;
  /** Prix relevé en magasin par un bénévole. */
  vuLe: string | null;
  ville: string | null;
  departement: string | null;
  lien: string;
}

export interface FichierPromos {
  majLe: string;
  sources: { id: string; nom: string; url: string; licence: string; total: number; majLe: string }[];
  promos: Promo[];
}

export interface PromoReliee extends Promo { ref: string | null; remise: number | null }

/** Enseignes et page officielle de leurs offres ou catalogues. */
export const ENSEIGNES: { nom: string; catalogue: string }[] = [
  { nom: 'Aldi', catalogue: 'https://www.aldi.fr/offres-et-bons-plans.html' },
  { nom: 'Auchan', catalogue: 'https://www.auchan.fr/catalogue' },
  { nom: 'Biocoop', catalogue: 'https://www.biocoop.fr/' },
  { nom: 'Carrefour', catalogue: 'https://www.carrefour.fr/promotions' },
  { nom: 'E.Leclerc', catalogue: 'https://www.e.leclerc/prospectus' },
  { nom: 'Franprix', catalogue: 'https://www.franprix.fr/' },
  { nom: 'Grand Frais', catalogue: 'https://www.grandfrais.com/' },
  { nom: 'Intermarché', catalogue: 'https://www.intermarche.com/' },
  { nom: 'Lidl', catalogue: 'https://www.lidl.fr/c/catalogues-en-ligne/s10017753' },
  { nom: 'Monoprix', catalogue: 'https://www.monoprix.fr/' },
  { nom: 'Netto', catalogue: 'https://www.netto.fr/' },
  { nom: 'Picard', catalogue: 'https://www.picard.fr/rayons/promotions' },
  { nom: 'U', catalogue: 'https://www.magasins-u.com/' },
];

/** Un prix relevé en magasin n'est plus affiché après ce délai. */
export const JOURS_RELEVE = 30;

export function promosValables(fichier: FichierPromos, aujourdhui = jour()): PromoReliee[] {
  const limite = ajouterJours(aujourdhui, -JOURS_RELEVE);
  return fichier.promos
    .filter((p) => (p.fin ? p.fin >= aujourdhui : !!p.vuLe && p.vuLe >= limite))
    .map((p) => ({
      ...p,
      ref: trouverDansLibelle(p.nom)?.id ?? null,
      remise: p.prixAvant ? Math.round((1 - p.prix / p.prixAvant) * 100) : null,
    }));
}

/** Les relevés sont locaux : ils ne comptent que dans le département choisi. Les offres d'enseigne sont nationales. */
export const presDeChezMoi = (p: Promo, departement: string) =>
  p.source === 'aldi' || !departement || p.departement === departement;
