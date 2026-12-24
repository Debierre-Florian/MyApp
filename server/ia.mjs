// @ts-check
// Serveur IA : seul endroit où vit la clé Anthropic. L'app envoie ses données ici,
// jamais à Anthropic directement. Les consignes sont fixées côté serveur, donc
// ce point d'accès ne peut pas servir à autre chose qu'aux recettes.
import { createHash, timingSafeEqual } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

const MODELE_PAR_DEFAUT = 'claude-opus-5-6';
const MAX_CORPS = 4_000_000; // Vercel refuse au-delà de 4,5 Mo
const LONGUEUR_MIN_CODE = 12;

// ─── Formats ──────────────────────────────────────────────────────────────────

const AnalyseSchema = z.object({
  detectedIngredients: z.array(z.string()),
  recipes: z.array(
    z.object({
      name: z.string(),
      time: z.string().describe('Durée totale, par exemple "25 min"'),
      difficulty: z.enum(['Très facile', 'Facile', 'Moyen', 'Difficile']),
      emoji: z.string(),
      description: z.string().describe('Une phrase appétissante'),
      ingredients: z.array(z.string()).describe('Noms simples, sans quantité'),
      steps: z.array(z.string()).describe('Étapes dans l’ordre, avec les quantités utiles'),
    })
  ),
});

const TicketSchema = z.object({ products: z.array(z.string()) });

const texte = (/** @type {number} */ max) => z.string().trim().max(max);
const liste = z.array(texte(80)).max(200).default([]);
const image = z.string().min(1).regex(/^[A-Za-z0-9+/]+={0,2}$/);

const RequeteSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('analyse'),
    image: image.optional(),
    ingredientText: texte(3000).optional(),
    preferences: z
      .object({
        diet: texte(40).default('Omnivore'),
        allergies: liste,
        favoris: liste,
        evites: liste,
        aimesParNotes: liste,
        evitesParNotes: liste,
      })
      .optional(),
  }),
  z.object({ action: z.literal('ticket'), image }),
]);

/** @typedef {z.infer<typeof RequeteSchema>} Requete */
/** @typedef {Extract<Requete, {action: 'analyse'}>['preferences']} Preferences */

// ─── Consignes ────────────────────────────────────────────────────────────────

const CONSIGNES_ANALYSE = `Tu es un assistant culinaire français qui aide à ne rien gaspiller.
À partir des ingrédients disponibles, propose exactement 3 recettes variées, réalisables par un particulier.

- detectedIngredients : les aliments disponibles, en minuscules, au singulier ou au pluriel naturel, sans marque ni quantité, sans doublon. Sur une photo, ne liste que ce que tu vois vraiment. Si aucun aliment n'est identifiable, renvoie deux listes vides.
- Utilise en priorité les ingrédients disponibles et limite les achats. Quand un ingrédient d'une recette est disponible, écris-le exactement comme dans detectedIngredients.
- Une allergie est une interdiction absolue : aucun ingrédient, dérivé ou trace probable, même si l'aliment est disponible. Le régime alimentaire s'impose à toutes les recettes.
- Donne les températures et temps de cuisson, surtout pour la viande, le poisson et les œufs.`;

const CONSIGNES_TICKET = `Tu lis des tickets de caisse français.
Liste uniquement les produits alimentaires, en minuscules, en toutes lettres (développe les abréviations), sans marque, prix ni quantité, sans doublon.
Si l'image n'est pas un ticket lisible, renvoie une liste vide.`;

/** @param {Preferences} p */
export function decrirePreferences(p) {
  if (!p) return '';
  const lignes = [];
  if (p.allergies.length) lignes.push(`Allergies (interdiction absolue) : ${p.allergies.join(', ')}`);
  if (p.diet !== 'Omnivore') lignes.push(`Régime obligatoire : ${p.diet}`);
  if (p.evites.length) lignes.push(`N'aime pas, à exclure : ${p.evites.join(', ')}`);
  if (p.favoris.length) lignes.push(`Aime, à privilégier si possible : ${p.favoris.join(', ')}`);
  if (p.aimesParNotes.length) lignes.push(`Présents dans des recettes bien notées : ${p.aimesParNotes.slice(0, 20).join(', ')}`);
  if (p.evitesParNotes.length) lignes.push(`Présents dans des recettes mal notées, à limiter : ${p.evitesParNotes.slice(0, 20).join(', ')}`);
  return lignes.length ? `\n\nPréférences :\n${lignes.join('\n')}` : '';
}

// ─── Réponses ─────────────────────────────────────────────────────────────────

class ErreurIA extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** @param {unknown} corps @param {number} [status] */
const json = (corps, status = 200) =>
  Response.json(corps, { status, headers: { 'Cache-Control': 'no-store' } });

/** @param {string} a @param {string} b */
function memeCode(a, b) {
  const h = (/** @type {string} */ s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

/** @param {unknown} e */
function traduireErreur(e) {
  if (e instanceof ErreurIA) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    return new ErreurIA(502, 'cle_invalide', 'La clé Anthropic du serveur est refusée.');
  if (e instanceof Anthropic.RateLimitError)
    return new ErreurIA(429, 'trop_de_demandes', "L'IA est très demandée. Réessayez dans une minute.");
  if (e instanceof Anthropic.BadRequestError)
    return new ErreurIA(502, 'demande_refusee', "L'IA a refusé la demande. Vérifiez le crédit du compte Anthropic ou essayez une autre photo.");
  if (e instanceof Anthropic.APIConnectionError)
    return new ErreurIA(504, 'ia_injoignable', "L'IA ne répond pas. Réessayez dans un instant.");
  return new ErreurIA(502, 'ia_erreur', "L'IA a rencontré un problème. Réessayez.");
}

// ─── Appel à Claude ───────────────────────────────────────────────────────────

/**
 * @template {z.ZodType} S
 * @param {Anthropic} client @param {string} model @param {string} system @param {S} schema
 * @param {Anthropic.Beta.BetaContentBlockParam[]} content
 * @returns {Promise<z.infer<S>>}
 */
async function demander(client, model, system, schema, content) {
  const reponse = await client.beta.messages.parse({
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format: betaZodOutputFormat(schema) },
    // Si le modèle décline à tort, Anthropic relance la demande sur un autre modèle.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  if (reponse.stop_reason !== 'end_turn' || !reponse.parsed_output)
    throw new ErreurIA(502, 'reponse_inutilisable', "L'IA n'a pas donné de réponse exploitable. Réessayez.");
  return /** @type {z.infer<S>} */ (reponse.parsed_output);
}

/** @param {string} data @returns {Anthropic.Beta.BetaContentBlockParam} */
const blocImage = (data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } });

/** @param {Requete} req @param {Anthropic} client @param {string} model */
async function traiter(req, client, model) {
  if (req.action === 'ticket') {
    return demander(client, model, CONSIGNES_TICKET, TicketSchema, [
      blocImage(req.image),
      { type: 'text', text: 'Voici mon ticket de caisse.' },
    ]);
  }

  if (!req.image && !req.ingredientText)
    throw new ErreurIA(400, 'demande_invalide', "Envoyez une photo ou une liste d'ingrédients.");

  const source = req.image
    ? 'Voici la photo de mon frigo.'
    : `Voici mes ingrédients disponibles : ${req.ingredientText}`;
  /** @type {Anthropic.Beta.BetaContentBlockParam[]} */
  const content = [{ type: 'text', text: source + decrirePreferences(req.preferences) }];
  if (req.image) content.unshift(blocImage(req.image));

  const resultat = await demander(client, model, CONSIGNES_ANALYSE, AnalyseSchema, content);
  return {
    detectedIngredients: resultat.detectedIngredients,
    recipes: resultat.recipes.slice(0, 3).map((r) => ({
      ...r,
      steps: r.steps.map((instruction, i) => ({ step: i + 1, instruction })),
    })),
  };
}

// ─── Point d'entrée ───────────────────────────────────────────────────────────

/**
 * @param {Request} request
 * @param {{ env?: Record<string, string | undefined>, client?: Anthropic }} [options]
 * @returns {Promise<Response>}
 */
export async function gererRequete(request, { env = process.env, client } = {}) {
  try {
    if (request.method !== 'POST') throw new ErreurIA(405, 'methode', 'Méthode non autorisée.');

    const cle = env.ANTHROPIC_API_KEY;
    const code = env.CODE_ACCES ?? '';
    if (!cle) throw new ErreurIA(503, 'non_configure', "L'IA n'est pas encore configurée sur le serveur.");
    // Sans code, n'importe qui pourrait dépenser le crédit Anthropic : on refuse de démarrer.
    if (code.length < LONGUEUR_MIN_CODE)
      throw new ErreurIA(500, 'code_absent', `CODE_ACCES doit être défini sur le serveur (${LONGUEUR_MIN_CODE} caractères minimum).`);
    if (!memeCode(request.headers.get('x-code-acces') ?? '', encodeURIComponent(code)))
      throw new ErreurIA(401, 'code_requis', "Code d'accès manquant ou incorrect.");

    const corps = await request.text();
    if (corps.length > MAX_CORPS) throw new ErreurIA(413, 'trop_lourd', 'La photo est trop lourde.');
    let brut;
    try {
      brut = JSON.parse(corps);
    } catch {
      throw new ErreurIA(400, 'demande_invalide', 'Demande illisible.');
    }
    const req = RequeteSchema.safeParse(brut);
    if (!req.success) throw new ErreurIA(400, 'demande_invalide', 'Demande invalide.');

    const resultat = await traiter(
      req.data,
      client ?? new Anthropic({ apiKey: cle, timeout: 80_000, maxRetries: 1 }),
      env.CLAUDE_MODEL || MODELE_PAR_DEFAUT
    );
    return json(resultat);
  } catch (e) {
    const err = traduireErreur(e);
    if (err !== e) console.error('[ia]', e instanceof Error ? `${e.name}: ${e.message}` : e);
    return json({ code: err.code, message: err.message }, err.status);
  }
}
