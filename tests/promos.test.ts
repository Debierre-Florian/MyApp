import { describe, expect, it, vi } from 'vitest';
import livre from '../public/promos.json';
import { presDeChezMoi, promosValables, type FichierPromos, type Promo } from '../src/domaine/promos';
import { assembler, departementDe, enseigneDe, lireAldi, lireOpenPrices, nettoyer } from '../scripts/promos.mjs';

const produitAldi = (id: string, champs: object, prix: object) => ({
  objectID: id, name: "2 BAVETTES D'ALOYAU***", salesUnit: '240G', productSlug: `x-${id}`, hierarchicalCategories: { lvl0: ['Viandes et poissons'] },
  currentPrice: { priceValue: 6.29, strikePrice: { strikePriceValue: 6.99 }, priceTagLabels: { promoText1: '-0.7€' }, validFromLocalDate: '2026-12-22', validUntilLocalDate: '2026-12-28', ...prix },
  ...champs,
});
const pageAldi = (...produits: { objectID: string }[]) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { apiData: JSON.stringify([[0, { res: { algoliaDataMap: Object.fromEntries(produits.map((p) => [p.objectID, p])) } }]]) } } })}</script>`;

describe('Aldi', () => {
  it('lit une offre', () => {
    expect(lireAldi(pageAldi(produitAldi('1', {}, {})))).toEqual([expect.objectContaining({
      id: 'aldi-1', nom: "2 Bavettes d'aloyau", prix: 6.29, prixAvant: 6.99, debut: '2026-12-22', fin: '2026-12-28', lien: 'https://www.aldi.fr/fiches-produits/x-1.html',
    })]);
  });
  it('affiche le vrai prix quand la remise ne porte que sur le deuxième', () => {
    const [p] = lireAldi(pageAldi(produitAldi('2', {}, { priceValue: 2, strikePrice: { strikePriceValue: 4 }, priceTagLabels: { promoText1: '-50% SUR LE 2ÈME' } })));
    expect(p).toMatchObject({ prix: 4, prixAvant: null, etiquette: 'Le 2e à 2,00 €' });
  });
  it('écarte le non-alimentaire, l\'alcool et les simples nouveautés', () => {
    expect(lireAldi(pageAldi(
      produitAldi('3', { hierarchicalCategories: { lvl0: ['Entretien et nettoyage'] } }, {}),
      produitAldi('4', { hierarchicalCategories: { lvl0: ['Bières, vins et spiritueux'] } }, {}),
      produitAldi('5', {}, { strikePrice: undefined, priceTagLabels: { promoText1: 'XXL' } }),
    ))).toEqual([]);
  });
  it('signale une page qui a changé', () => { expect(() => lireAldi('<html></html>')).toThrow('introuvables'); });
});

describe('Open Prices', () => {
  const releve = (champs = {}) => ({
    id: 7, price: 1.3, price_without_discount: 1.97, discount_type: null, date: '2026-12-14', product_code: '1', location_osm_id: 2, owner: 'quelqu-un',
    product: { source: 'off', product_name: 'Yaourt vanille', brands: 'U, Bio', product_quantity: 500, product_quantity_unit: 'g' },
    location: { osm_brand: 'E.Leclerc', osm_address_city: 'Orvault', osm_address_postcode: '44700' }, ...champs,
  });
  it('garde l\'utile et jamais le contributeur', () => {
    const [p] = lireOpenPrices([releve(), releve({ id: 8 })]);
    expect(p).toMatchObject({ enseigne: 'E.Leclerc', prix: 1.3, prixAvant: 1.97, marque: 'U', departement: '44', vuLe: '2026-12-14' });
    expect(JSON.stringify(p)).not.toContain('quelqu-un');
    expect(lireOpenPrices([releve(), releve({ id: 8 })])).toHaveLength(1);
  });
  it('écarte les données douteuses', () => {
    expect(lireOpenPrices([
      releve({ location: { osm_name: 'Castorama' } }), releve({ product: { source: 'off', product_name: null } }), releve({ product: { source: 'obf', product_name: 'Savon' } }),
      releve({ product: { source: 'off', product_name: 'Rhum', categories_tags: ['en:alcoholic-beverages'] } }), releve({ price: 0 }),
    ])).toEqual([]);
    expect(lireOpenPrices([releve({ price_without_discount: 99 })])[0]!.prixAvant).toBeNull();
  });
  it('reconnaît enseignes et départements', () => {
    expect(['Super U', 'U Express', 'Carrefour City', 'Centre Commercial E. Leclerc', 'Universal Shop'].map((n) => enseigneDe({ osm_name: n }))).toEqual(['U', 'U', 'Carrefour', 'E.Leclerc', null]);
    expect(['75011', '20000', '20200', '97112', '1234', null].map(departementDe)).toEqual(['75', '2A', '2B', '971', null, null]);
    expect(nettoyer('ROCAMADOUR AOP')).toBe('Rocamadour AOP');
  });
});

describe('assemblage', () => {
  const maintenant = new Date('2026-12-24T05:00:00Z');
  const offre = (x: Partial<Promo>): Promo => ({ id: 'a', source: 'aldi', enseigne: 'Aldi', nom: 'Poulet', marque: null, quantite: null, prix: 3, prixAvant: 4, etiquette: null, debut: null, fin: '2026-12-28', vuLe: null, ville: null, departement: null, lien: 'x', ...x });
  it('conserve la veille si une source tombe en panne', async () => {
    const ancien = { majLe: '2026-12-23', sources: [{ id: 'aldi', majLe: '2026-12-23' }], promos: [offre({}), offre({ id: 'b', fin: '2026-12-23' })] };
    const { fichier, erreurs } = await assembler([{ id: 'aldi', nom: 'Aldi', collecter: vi.fn().mockRejectedValue(new Error('403')) }], ancien, maintenant);
    expect(fichier.promos.map((p: Promo) => p.id)).toEqual(['a']);
    expect(fichier.sources[0]).toMatchObject({ majLe: '2026-12-23', total: 1 });
    expect(erreurs).toEqual(['Aldi : 403']);
  });
  it('ne montre que les promos valables, reliées au catalogue', () => {
    const f = { majLe: '', sources: [], promos: [offre({}), offre({ id: 'b', fin: '2026-12-20' }), offre({ id: 'c', source: 'open-prices', fin: null, vuLe: '2026-12-10', departement: '69' }), offre({ id: 'd', fin: null, vuLe: '2026-10-10' })] };
    const v = promosValables(f, '2026-12-24');
    expect(v.map((p) => p.id)).toEqual(['a', 'c']);
    expect(v[0]).toMatchObject({ ref: 'poulet', remise: 25 });
    expect(v.map((p) => presDeChezMoi(p, '75'))).toEqual([true, false]);
  });
});

it('le fichier livré avec l\'app est exploitable', () => {
  const f = livre as FichierPromos;
  expect(f.promos.length).toBeGreaterThan(20);
  for (const p of f.promos) {
    expect(p.lien).toMatch(/^https:\/\/(www\.aldi\.fr|prices\.openfoodfacts\.org)\//);
    expect(p.prix).toBeGreaterThan(0);
    expect(!!p.fin || !!p.vuLe).toBe(true);
  }
});
