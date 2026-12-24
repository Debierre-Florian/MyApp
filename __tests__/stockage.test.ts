import AsyncStorage from '@react-native-async-storage/async-storage';
import { creerMagasin, lireListe } from '../services/stockage';
import { addIngredients, frigoStore, removeIngredient, updateExpiresAt } from '../hooks/useFrigo';
import { addToHistorique, clearRatings, historiqueStore, rateRecipe } from '../hooks/useHistorique';
import { deduireGouts } from '../hooks/useRatings';
import type { Recipe } from '../services/api';

const recette = (name: string, ingredients: string[] = []): Recipe => ({
  name, time: '5 min', difficulty: 'Facile', emoji: '🍳', description: '', ingredients, steps: [],
});

test("une écriture lancée avant la lecture n'efface pas les données existantes", async () => {
  await AsyncStorage.setItem('k', '["ancien"]');
  const m = creerMagasin<string[]>('k', [], lireListe);
  await Promise.all([m.modifier((p) => [...p, 'a']), m.modifier((p) => [...p, 'b'])]);
  expect(JSON.parse((await AsyncStorage.getItem('k'))!)).toEqual(['ancien', 'a', 'b']);
});

test('des données corrompues ne bloquent pas', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await AsyncStorage.setItem('casse', '{oups');
  const m = creerMagasin<string[]>('casse', [], lireListe);
  await m.charger();
  expect(m.get()).toEqual([]);
  expect(m.estCharge()).toBe(true);
  warn.mockRestore();
});

test('frigo : doublons ignorés, date modifiable, suppression, persistance', async () => {
  await addIngredients(['Tomates', 'tomate', ' ', 'Œuf']);
  await addIngredients(['oeufs', 'lait']);
  expect(frigoStore.get().map((i) => i.name)).toEqual(['Tomates', 'Œuf', 'lait']);
  expect(new Set(frigoStore.get().map((i) => i.id)).size).toBe(3);
  const [tomates, oeuf] = frigoStore.get();
  await updateExpiresAt(oeuf.id, new Date(2030, 0, 1));
  await removeIngredient(tomates.id);
  const lus = JSON.parse((await AsyncStorage.getItem('@frigo_ingredients'))!);
  expect(lus.map((i: { name: string }) => i.name)).toEqual(['Œuf', 'lait']);
  expect(lus[0].expiresAt).toBe(new Date(2030, 0, 1).toISOString());
});

test('historique : la note survit à une nouvelle consultation', async () => {
  await addToHistorique(recette('A'));
  await rateRecipe('A', 5, 'miam');
  await addToHistorique(recette('B'));
  await addToHistorique(recette('A'));
  expect(historiqueStore.get().map((e) => [e.recipe.name, e.rating, e.comment])).toEqual([['A', 5, 'miam'], ['B', undefined, undefined]]);
  await clearRatings();
  expect(historiqueStore.get()[0].rating).toBeUndefined();
});

test('goûts : un ingrédient aimé et évité est ignoré', () => {
  const e = (rating: number, ...ing: string[]) => ({ recipe: recette('x', ing), viewedAt: '', rating });
  expect(deduireGouts([e(5, 'sel', 'basilic'), e(1, 'sel', 'foie'), e(3, 'riz')])).toEqual({ liked: ['basilic'], disliked: ['foie'] });
});
