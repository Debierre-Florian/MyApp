import { test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { gererRequete, decrirePreferences } from './ia.mjs';

const env = { ANTHROPIC_API_KEY: 'cle-test', CODE_ACCES: 'code été très long' };
const post = (corps, code = env.CODE_ACCES) =>
  new Request('http://x/api/ia', {
    method: 'POST',
    headers: { 'x-code-acces': encodeURIComponent(code) },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  });

// Vrai SDK, faux réseau : on vérifie aussi ce qui part réellement vers Anthropic.
function fauxClient(sortie, { stop_reason = 'end_turn', status = 200 } = {}) {
  const envois = [];
  const client = new Anthropic({
    apiKey: 'x',
    maxRetries: 0,
    fetch: async (url, init) => {
      envois.push({ url: String(url), corps: JSON.parse(init.body), entetes: new Headers(init.headers) });
      return Response.json(
        status === 200
          ? { id: 'm', type: 'message', role: 'assistant', model: 'm', stop_reason, content: [{ type: 'text', text: JSON.stringify(sortie) }], usage: { input_tokens: 1, output_tokens: 1 } }
          : { type: 'error', error: { type: 'x', message: 'secret interne' } },
        { status }
      );
    },
  });
  return { client, envois };
}

const recette = (n) => ({ name: `R${n}`, time: '10 min', difficulty: 'Facile', emoji: '🍳', description: 'd', ingredients: ['œuf'], steps: ['Battre.', 'Cuire.'] });

test('refuse sans clé, sans code serveur et avec un mauvais code', async () => {
  const lire = async (r) => [r.status, (await r.json()).code];
  assert.deepEqual(await lire(await gererRequete(post({}), { env: {} })), [503, 'non_configure']);
  assert.deepEqual(await lire(await gererRequete(post({}), { env: { ANTHROPIC_API_KEY: 'x' } })), [500, 'code_absent']);
  assert.deepEqual(await lire(await gererRequete(post({}, 'faux'), { env })), [401, 'code_requis']);
  assert.equal((await gererRequete(new Request('http://x'), { env })).status, 405);
});

test('refuse les demandes invalides sans appeler Claude', async () => {
  const { client, envois } = fauxClient({});
  for (const corps of ['{', {}, { action: 'autre' }, { action: 'analyse' }, { action: 'analyse', ingredientText: '  ' }, { action: 'ticket' }, { action: 'ticket', image: 'pas du base64 !' }, { action: 'analyse', ingredientText: 'a'.repeat(3001) }])
    assert.equal((await gererRequete(post(corps), { env, client })).status, 400);
  assert.equal((await gererRequete(post('a'.repeat(4_000_001)), { env, client })).status, 413);
  assert.equal(envois.length, 0);
});

test('analyse : numérote les étapes, limite à 3 recettes, transmet allergies et image', async () => {
  const { client, envois } = fauxClient({ detectedIngredients: ['œuf'], recipes: [1, 2, 3, 4].map(recette) });
  const r = await gererRequete(post({ action: 'analyse', image: 'AAAA', preferences: { diet: 'Végétarien', allergies: ['Noix'] } }), { env, client });
  const corps = await r.json();
  assert.equal(r.status, 200);
  assert.equal(corps.recipes.length, 3);
  assert.deepEqual(corps.recipes[0].steps[1], { step: 2, instruction: 'Cuire.' });
  const envoi = envois[0].corps;
  assert.equal(envoi.model, 'claude-opus-5-6');
  assert.equal(envoi.fallbacks, 'default');
  assert.equal(envoi.output_config.format.type, 'json_schema');
  assert.equal(envoi.messages[0].content[0].source.data, 'AAAA');
  assert.match(envoi.messages[0].content[1].text, /Noix[\s\S]*Végétarien/);
  assert.match(envois[0].entetes.get('anthropic-beta'), /server-side-fallback-2026-07-01/);
});

test('ticket : renvoie les produits', async () => {
  const { client } = fauxClient({ products: ['lait'] });
  const r = await gererRequete(post({ action: 'ticket', image: 'AAAA' }), { env, client });
  assert.deepEqual(await r.json(), { products: ['lait'] });
});

test("traduit les erreurs de l'IA sans fuite de détails", async () => {
  for (const [status, attendu] of [[401, 'cle_invalide'], [429, 'trop_de_demandes'], [400, 'demande_refusee'], [500, 'ia_erreur']]) {
    const { client } = fauxClient({}, { status });
    const texte = await (await gererRequete(post({ action: 'ticket', image: 'AAAA' }), { env, client })).text();
    assert.equal(JSON.parse(texte).code, attendu);
    assert.ok(!texte.includes('secret interne'));
  }
  const { client } = fauxClient({ products: [] }, { stop_reason: 'refusal' });
  assert.equal((await gererRequete(post({ action: 'ticket', image: 'AAAA' }), { env, client })).status, 502);
});

test('préférences vides : rien à ajouter', () => {
  assert.equal(decrirePreferences(undefined), '');
});
