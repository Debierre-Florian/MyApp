// Collecte quotidienne des promos, sans IA. Lancée par GitHub (.github/workflows/promos.yml).
//   node scripts/promos.mjs [fichier de sortie]
//
// Règles : on ne lit que des sources qui l'acceptent (licence ouverte, ou robots.txt et mentions
// légales sans interdiction), on s'identifie, on ne contourne aucun blocage. Lidl et Picard interdisent
// la réutilisation, Carrefour, Intermarché, U et Netto bloquent les robots : l'app renvoie à leur site.

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const AGENT = 'Larder/2.0 (application anti-gaspillage ; collecte quotidienne)';
const JOURS_RELEVE = 30;
const PAGES_MAX = 6;

const jourParis = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(date);

async function telecharger(url) {
  const reponse = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(40_000) });
  if (!reponse.ok) throw new Error(`${reponse.status} sur ${new URL(url).host}`);
  return reponse.text();
}

/** « 2 BAVETTES D'ALOYAU*** » → « 2 bavettes d'aloyau » */
export function nettoyer(nom) {
  const net = nom.replace(/[*®™]+/g, '').replace(/\\'/g, "'").replace(/\s+/g, ' ').trim();
  if (net !== net.toUpperCase()) return net;
  const bas = net.toLowerCase();
  return bas.replace(/\p{L}/u, (l) => l.toUpperCase()).replace(/\b(aop|aoc|igp|bio|xxl)\b/g, (s) => s.toUpperCase());
}

// ─── Aldi : offres officielles de la semaine ─────────────────────────────────

const HORS_SUJET = /hygi[eè]ne|entretien|animalerie|maison|mode|jardin|bricolage|bi[eè]res|vins|spiritueux/i;

export function lireAldi(html) {
  const brut = html.split('id="__NEXT_DATA__" type="application/json">')[1]?.split('</script>')[0];
  if (!brut) throw new Error('Page Aldi : données introuvables');
  let donnees = JSON.parse(brut).props.pageProps.apiData;
  if (typeof donnees === 'string') donnees = JSON.parse(donnees);

  const produits = new Map();
  (function parcourir(noeud) {
    if (!noeud || typeof noeud !== 'object') return;
    if (noeud.algoliaDataMap) for (const p of Object.values(noeud.algoliaDataMap)) produits.set(p.objectID, p);
    for (const v of Object.values(noeud)) parcourir(v);
  })(donnees);

  const promos = [];
  for (const p of produits.values()) {
    const rayon = p.hierarchicalCategories?.lvl0?.[0];
    const prix = (p.promotionPrices ?? [])[0] ?? p.currentPrice;
    const etiquette = prix?.priceTagLabels?.promoText1;
    const avant = prix?.strikePrice?.strikePriceValue;
    if (!rayon || HORS_SUJET.test(rayon) || !etiquette || !avant || !(prix.priceValue < avant)) continue;
    const versJour = (local, secondes) => local ?? (secondes ? jourParis(new Date(secondes * 1000)) : null);
    const fin = versJour(prix.validUntilLocalDate, prix.validUntil);
    if (!fin) continue;
    // « -50 % sur le 2e » : le prix affiché par Aldi est celui du deuxième article seulement.
    const deuxieme = /2\s*[eè]me/i.test(etiquette);
    const euros = prix.priceValue.toFixed(2).replace('.', ',');
    const offert = /(\d)\s*\+\s*(\d)\s*offert/i.exec(etiquette);
    promos.push({
      id: `aldi-${p.objectID}`,
      source: 'aldi',
      enseigne: 'Aldi',
      nom: nettoyer(p.name),
      marque: p.brandName ? nettoyer(p.brandName) : null,
      quantite: p.salesUnit?.toLowerCase() ?? null,
      prix: deuxieme ? avant : prix.priceValue,
      prixAvant: deuxieme ? null : avant,
      etiquette: deuxieme ? `Le 2e à ${euros} €` : offert ? `${offert[1]} achetés, ${offert[2]} offert` : null,
      debut: versJour(prix.validFromLocalDate, prix.validFrom),
      fin,
      vuLe: null,
      ville: null,
      departement: null,
      lien: p.productSlug ? `https://www.aldi.fr/fiches-produits/${p.productSlug}.html` : 'https://www.aldi.fr/offres-et-bons-plans.html',
    });
  }
  return promos;
}

// ─── Open Prices : prix relevés en magasin, base ouverte (ODbL) ──────────────

const ENSEIGNES = [
  [/leclerc/i, 'E.Leclerc'],
  [/carrefour/i, 'Carrefour'],
  [/intermarch/i, 'Intermarché'],
  [/^(super|hyper|march[eé])\s*u\b|^u\s+express/i, 'U'],
  [/auchan/i, 'Auchan'],
  [/^lidl/i, 'Lidl'],
  [/^aldi/i, 'Aldi'],
  [/monop/i, 'Monoprix'],
  [/franprix/i, 'Franprix'],
  [/casino|spar\b/i, 'Casino'],
  [/biocoop/i, 'Biocoop'],
  [/naturalia/i, 'Naturalia'],
  [/picard/i, 'Picard'],
  [/grand frais/i, 'Grand Frais'],
  [/netto/i, 'Netto'],
  [/\bmatch\b/i, 'Match'],
  [/^cora/i, 'Cora'],
];
const ETIQUETTES = {
  LOYALTY_PROGRAM: 'Avec la carte de fidélité',
  QUANTITY: "Par lot, voir l'étiquette",
  EXPIRES_SOON: 'Date courte',
  SEASONAL: 'Offre de saison',
};

export const enseigneDe = (lieu) => {
  const nom = lieu?.osm_brand || lieu?.osm_name || '';
  return ENSEIGNES.find(([motif]) => motif.test(nom))?.[1] ?? null;
};

export function departementDe(codePostal) {
  if (!/^\d{5}$/.test(codePostal ?? '')) return null;
  if (/^9[78]/.test(codePostal)) return codePostal.slice(0, 3);
  if (codePostal.startsWith('20')) return Number(codePostal) < 20200 ? '2A' : '2B';
  return codePostal.slice(0, 2);
}

/** Ne garde aucune information sur le contributeur. */
export function lireOpenPrices(items) {
  const vus = new Set();
  return items.flatMap((i) => {
    const enseigne = enseigneDe(i.location);
    const nom = i.product?.product_name?.trim();
    // source « off » : base alimentaire (les cosmétiques et autres ont leur propre base).
    if (!enseigne || !nom || i.product.source !== 'off' || i.discount_type === 'SECOND_HAND' || i.product.categories_tags?.includes('en:alcoholic-beverages') || i.duplicate_of) return [];
    if (!(i.price > 0) || i.price_per) return [];
    const cle = `${i.product_code}|${i.location_osm_id}`;
    if (vus.has(cle)) return [];
    vus.add(cle);
    const avant = i.price_without_discount;
    const p = i.product;
    return [{
      id: `op-${i.id}`,
      source: 'open-prices',
      enseigne,
      nom: nettoyer(nom),
      marque: p.brands?.split(',')[0].trim() || null,
      quantite: p.product_quantity ? `${p.product_quantity} ${p.product_quantity_unit ?? 'g'}` : null,
      prix: i.price,
      prixAvant: avant > i.price && avant < i.price * 6 ? avant : null,
      etiquette: ETIQUETTES[i.discount_type] ?? null,
      debut: null,
      fin: null,
      vuLe: i.date,
      ville: i.location.osm_address_city ?? null,
      departement: departementDe(i.location.osm_address_postcode),
      lien: `https://prices.openfoodfacts.org/prices/${i.id}`,
    }];
  });
}

async function collecterOpenPrices() {
  const depuis = jourParis(new Date(Date.now() - JOURS_RELEVE * 86_400_000));
  const items = [];
  for (let page = 1; page <= PAGES_MAX; page++) {
    const url = new URL('https://prices.openfoodfacts.org/api/v1/prices');
    url.search = new URLSearchParams({
      price_is_discounted: 'true', order_by: '-date', size: '100', page: String(page),
      currency: 'EUR', location__osm_address_country_code: 'FR', date__gte: depuis,
    }).toString();
    const lot = JSON.parse(await telecharger(url)).items;
    if (!Array.isArray(lot)) throw new Error('Open Prices : réponse inattendue');
    items.push(...lot);
    if (lot.length < 100) break;
  }
  return lireOpenPrices(items.filter((i) => i.date >= depuis));
}

// ─── Assemblage ──────────────────────────────────────────────────────────────

const SOURCES = [
  {
    id: 'aldi', nom: 'Offres officielles Aldi', url: 'https://www.aldi.fr/offres-et-bons-plans.html',
    licence: 'Prix affichés par Aldi, à vérifier en magasin',
    collecter: async () => lireAldi(await telecharger('https://www.aldi.fr/offres-et-bons-plans.html')),
  },
  {
    id: 'open-prices', nom: 'Open Prices, par Open Food Facts', url: 'https://prices.openfoodfacts.org/',
    licence: 'Base ouverte, licence ODbL 1.0', collecter: collecterOpenPrices,
  },
];

/** Si une source tombe en panne, ses promos encore valables de la veille sont conservées. */
export async function assembler(sources, ancien, maintenant = new Date()) {
  const aujourdhui = jourParis(maintenant);
  const limite = jourParis(new Date(maintenant.getTime() - JOURS_RELEVE * 86_400_000));
  const erreurs = [];
  const resultats = await Promise.all(sources.map(async ({ collecter, ...source }) => {
    let promos;
    let majLe = maintenant.toISOString();
    try {
      promos = await collecter();
      if (!promos.length) throw new Error('aucune promo lue, la page a peut-être changé');
    } catch (e) {
      erreurs.push(`${source.nom} : ${e.message}`);
      promos = (ancien?.promos ?? []).filter((p) => p.source === source.id);
      majLe = ancien?.sources?.find((s) => s.id === source.id)?.majLe ?? majLe;
    }
    promos = promos.filter((p) => (p.fin ? p.fin >= aujourdhui : p.vuLe >= limite));
    return { source: { ...source, total: promos.length, majLe }, promos };
  }));
  return {
    fichier: { majLe: maintenant.toISOString(), sources: resultats.map((r) => r.source), promos: resultats.flatMap((r) => r.promos) },
    erreurs,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sortie = process.argv[2] ?? 'public/promos.json';
  const ancien = await readFile(sortie, 'utf8').then(JSON.parse).catch(() => null);
  const { fichier, erreurs } = await assembler(SOURCES, ancien);
  for (const s of fichier.sources) console.log(`${s.nom} : ${s.total} promos`);
  for (const e of erreurs) console.error(`::warning::${e}`);
  if (!fichier.promos.length) throw new Error('Aucune promo collectée : fichier inchangé');
  await writeFile(sortie, `${JSON.stringify(fichier, null, 1)}\n`);
  // Une panne partielle doit rester visible, sans bloquer la publication.
  if (erreurs.length === SOURCES.length) process.exitCode = 1;
}
