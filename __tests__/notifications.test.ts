import { preparerRappels } from '../services/notifications';

const le = (j: number, h = 12) => new Date(2026, 5, j, h);
const lait = { name: 'lait', addedAt: le(10).toISOString(), expiresAt: le(15).toISOString() };

test('rappelle à 18h, de 3 jours avant à 2 jours après la date', () => {
  const r = preparerRappels([lait], le(10));
  expect(r.map((x) => [x.date.getDate(), x.date.getHours()])).toEqual([12, 13, 14, 15, 16].map((j) => [j, 18]));
  expect(r[0].body).toBe('À utiliser vite : lait.');
});

test('rien de prévu dans le passé ni pour un frigo frais', () => {
  expect(preparerRappels([lait], le(12, 19))[0].date.getDate()).toBe(13);
  expect(preparerRappels([], le(10))).toEqual([]);
});

test('résume les longues listes', () => {
  const l = ['a', 'b', 'c', 'd', 'e'].map((name) => ({ ...lait, name }));
  expect(preparerRappels(l, le(14))[0].body).toBe('À utiliser vite : a, b, c et 2 autres.');
});
