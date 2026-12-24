import { analysePhoto, codeAccesStore } from '../services/api';
import { DEFAULT_PREFERENCES } from '../hooks/usePreferences';

const fauxFetch = jest.fn();
beforeEach(() => {
  fauxFetch.mockReset();
  globalThis.fetch = fauxFetch;
  process.env.EXPO_PUBLIC_API_URL = 'https://serveur.test/';
});
const repond = (status: number, corps: unknown) =>
  fauxFetch.mockResolvedValue({ ok: status < 400, status, json: async () => corps });

test('envoie le code, les allergies, mais jamais le prénom', async () => {
  await codeAccesStore.modifier(() => 'été 2026');
  repond(200, { detectedIngredients: ['riz'], recipes: [] });
  await analysePhoto({ ingredientText: ' riz ', preferences: { ...DEFAULT_PREFERENCES, firstName: 'Camille', allergies: ['Noix'] } });
  const [url, init] = fauxFetch.mock.calls[0];
  expect(url).toBe('https://serveur.test/api/ia');
  expect(init.headers['x-code-acces']).toBe(encodeURIComponent('été 2026'));
  expect(JSON.parse(init.body)).toMatchObject({ action: 'analyse', ingredientText: 'riz', preferences: { allergies: ['Noix'] } });
  expect(init.body).not.toContain('Camille');
});

test('serveur non configuré ou absent : démo signalée, avec les ingrédients saisis', async () => {
  repond(503, { code: 'non_configure' });
  expect(await analysePhoto({ ingredientText: 'riz, thon\npois' })).toMatchObject({ demo: true, detectedIngredients: ['riz', 'thon', 'pois'] });
  delete process.env.EXPO_PUBLIC_API_URL;
  fauxFetch.mockReset();
  expect((await analysePhoto({ ingredientText: 'riz' })).demo).toBe(true);
  expect(fauxFetch).not.toHaveBeenCalled();
});

test('erreurs claires', async () => {
  repond(401, { code: 'code_requis', message: 'Code incorrect' });
  await expect(analysePhoto({ ingredientText: 'riz' })).rejects.toMatchObject({ code: 'code_requis', message: 'Code incorrect' });
  fauxFetch.mockRejectedValue(new TypeError('network'));
  await expect(analysePhoto({ ingredientText: 'riz' })).rejects.toMatchObject({ code: 'reseau' });
  await expect(analysePhoto({})).rejects.toMatchObject({ code: 'demande_invalide' });
});
