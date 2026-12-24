import { daysOld, daysUntilExpiry, estimateExpiry, getFreshness, getUrgent, normaliserNom, urgencyLabel } from '../services/fraicheur';
import { computeScore, isoWeek } from '../hooks/useScore';

const now = new Date(2026, 5, 10, 22, 0);
const jour = (n: number, h = 8) => new Date(2026, 5, 10 + n, h).toISOString();
const item = (name: string, expire?: number, ajout = 0) => ({
  id: name, name, addedAt: jour(ajout), ...(expire !== undefined && { expiresAt: jour(expire) }),
});

test("compte en jours du calendrier, quelle que soit l'heure", () => {
  expect(daysUntilExpiry(jour(0), now)).toBe(0);
  expect(daysUntilExpiry(jour(1, 0), now)).toBe(1);
  expect(daysUntilExpiry(jour(-1, 23), now)).toBe(-1);
  expect(daysOld(jour(-1, 23), now)).toBe(1);
});

test('fraîcheur avec et sans date', () => {
  expect([-1, 0, 3, 4].map((d) => getFreshness(item('x', d), now))).toEqual(['danger', 'warn', 'warn', 'fresh']);
  expect([0, -5, -10].map((a) => getFreshness(item('x', undefined, a), now))).toEqual(['fresh', 'warn', 'danger']);
});

test('urgents triés, sans les produits frais', () => {
  const l = [item('riz', 100), item('lait', 2), item('poulet', -1), item('salade', 0)];
  expect(getUrgent(l, now).map((i) => i.name)).toEqual(['poulet', 'salade', 'lait']);
  expect(l.map((i) => urgencyLabel(i, now))).toEqual(['dans 100j', 'dans 2j', 'expiré', "aujourd'hui"]);
});

test('durées de conservation : mots entiers et cas pièges', () => {
  expect(estimateExpiry('Volaille')).toBe(3); // contenait « ail »
  expect(estimateExpiry('pommes de terre')).toBe(21); // et non « pomme »
  expect(estimateExpiry('Œufs')).toBe(21);
  expect(estimateExpiry('oeufs bio')).toBe(21);
  expect(estimateExpiry('thon en boîte')).toBe(365);
  expect(estimateExpiry('yaourts nature')).toBe(7);
  expect(estimateExpiry('poireaux')).toBe(10);
  expect(estimateExpiry('objet inconnu')).toBe(7);
});

test('noms équivalents', () => {
  expect(normaliserNom(' Œufs ')).toBe(normaliserNom('oeuf'));
  expect(normaliserNom('Pâtes')).toBe(normaliserNom('pate'));
  expect(normaliserNom('riz')).not.toBe(normaliserNom('ris'));
});

test('score borné et semaine ISO', () => {
  expect(computeScore([item('a', -1), item('b', 1), item('c', 20)], now)).toMatchObject({ score: 93, red: 1, orange: 1, green: 1 });
  expect(computeScore(Array.from({ length: 30 }, (_, i) => item(`${i}`, -1)), now).score).toBe(0);
  expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
});
