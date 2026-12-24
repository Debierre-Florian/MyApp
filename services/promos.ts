// ─── Types ────────────────────────────────────────────────────────────────────

export interface Promo {
  id: string;
  productName: string;
  enseigne: 'Leclerc' | 'Carrefour' | 'Lidl' | 'Intermarché';
  prixNormal: number;
  prixPromo: number;
  reduction: number; // pourcentage
  validUntil: string; // ISO date string
}

const dansJours = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

// ─── Exemples fictifs ────────────────────────────────────────────────────────────────

export async function getPromos(): Promise<Promo[]> {
  return [
    {
      id: 'promo_1',
      productName: 'Carottes',
      enseigne: 'Lidl',
      prixNormal: 1.49,
      prixPromo: 0.89,
      reduction: 40,
      validUntil: dansJours(3),
    },
    {
      id: 'promo_2',
      productName: 'Poulet fermier',
      enseigne: 'Leclerc',
      prixNormal: 8.90,
      prixPromo: 5.99,
      reduction: 33,
      validUntil: dansJours(6),
    },
    {
      id: 'promo_3',
      productName: 'Yaourt nature',
      enseigne: 'Carrefour',
      prixNormal: 2.30,
      prixPromo: 1.49,
      reduction: 35,
      validUntil: dansJours(9),
    },
    {
      id: 'promo_4',
      productName: 'Tomates cerises',
      enseigne: 'Intermarché',
      prixNormal: 3.20,
      prixPromo: 1.99,
      reduction: 38,
      validUntil: dansJours(4),
    },
    {
      id: 'promo_5',
      productName: 'Saumon fumé',
      enseigne: 'Leclerc',
      prixNormal: 6.50,
      prixPromo: 4.29,
      reduction: 34,
      validUntil: dansJours(7),
    },
    {
      id: 'promo_6',
      productName: 'Courgettes',
      enseigne: 'Lidl',
      prixNormal: 1.80,
      prixPromo: 0.99,
      reduction: 45,
      validUntil: dansJours(10),
    },
    {
      id: 'promo_7',
      productName: 'Fromage râpé',
      enseigne: 'Carrefour',
      prixNormal: 3.10,
      prixPromo: 1.99,
      reduction: 36,
      validUntil: dansJours(5),
    },
    {
      id: 'promo_8',
      productName: 'Lait entier bio',
      enseigne: 'Intermarché',
      prixNormal: 1.95,
      prixPromo: 1.29,
      reduction: 34,
      validUntil: dansJours(8),
    },
    {
      id: 'promo_9',
      productName: 'Champignons de Paris',
      enseigne: 'Leclerc',
      prixNormal: 2.40,
      prixPromo: 1.49,
      reduction: 38,
      validUntil: dansJours(3),
    },
    {
      id: 'promo_10',
      productName: 'Beurre doux',
      enseigne: 'Lidl',
      prixNormal: 2.90,
      prixPromo: 1.79,
      reduction: 38,
      validUntil: dansJours(6),
    },
  ];
}
