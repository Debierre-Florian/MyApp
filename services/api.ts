import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { UserPreferences } from '../hooks/usePreferences';
import { creerMagasin } from './stockage';
import { RESULTAT_DEMO, TICKET_DEMO } from './demo';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RecipeStep {
  step: number;
  instruction: string;
}

export interface Recipe {
  name: string;
  time: string;
  difficulty: 'Très facile' | 'Facile' | 'Moyen' | 'Difficile';
  emoji: string;
  description: string;
  ingredients: string[];
  steps: RecipeStep[];
}

export interface AnalyseResult {
  detectedIngredients: string[];
  recipes: Recipe[];
  /** true quand l'IA n'est pas branchée : le résultat est un exemple fixe. */
  demo?: boolean;
}

export interface TicketResult {
  products: string[];
  demo?: boolean;
}

export interface RatingsHint {
  likedIngredients: string[];
  dislikedIngredients: string[];
}

export class ApiError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// ─── Configuration ────────────────────────────────────────────────────────────

const TAILLE_MAX_IMAGE = 1568; // au-delà, Claude réduit l'image : envoyer plus ne sert à rien
const DELAI_MAX = 185_000;

/** Adresse du serveur IA. Le site publié utilise le sien ; sinon EXPO_PUBLIC_API_URL. */
function urlServeur(): string | null {
  const url = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (url) return `${url}/api/ia`;
  return Platform.OS === 'web' && !__DEV__ ? '/api/ia' : null;
}

export const codeAccesStore = creerMagasin<string>('@code_acces_ia', '', (raw) => raw, String);

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Réduit la photo et la convertit en JPEG base64 (fonctionne aussi avec HEIC et sur le web). */
async function preparerImage(uri: string): Promise<string> {
  try {
    let image = await ImageManipulator.manipulate(uri).renderAsync();
    const { width, height } = image;
    if (Math.max(width, height) > TAILLE_MAX_IMAGE) {
      image = await ImageManipulator.manipulate(image)
        .resize(width >= height ? { width: TAILLE_MAX_IMAGE } : { height: TAILLE_MAX_IMAGE })
        .renderAsync();
    }
    const { base64 } = await image.saveAsync({ base64: true, compress: 0.75, format: SaveFormat.JPEG });
    if (!base64) throw new Error('base64 vide');
    return base64.slice(base64.indexOf(',') + 1);
  } catch {
    throw new ApiError("Cette photo n'a pas pu être lue. Essayez-en une autre.", 'image_illisible');
  }
}

/** Appelle le serveur. Retourne null si l'IA n'est pas branchée (mode démo). */
async function appeler<T>(corps: object): Promise<T | null> {
  const url = urlServeur();
  if (!url) return null;
  await codeAccesStore.charger();

  const controleur = new AbortController();
  const minuteur = setTimeout(() => controleur.abort(), DELAI_MAX);
  let reponse: Response;
  let data: { code?: string; message?: string } | null;
  try {
    reponse = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-code-acces': encodeURIComponent(codeAccesStore.get()),
      },
      body: JSON.stringify(corps),
      signal: controleur.signal,
    });
    data = await reponse.json().catch(() => null);
  } catch {
    throw controleur.signal.aborted
      ? new ApiError("L'IA met trop de temps à répondre. Réessayez.", 'delai')
      : new ApiError('Connexion impossible. Vérifiez votre accès à internet.', 'reseau');
  } finally {
    clearTimeout(minuteur);
  }

  if (data?.code === 'non_configure') return null;
  if (!reponse.ok || !data) {
    throw new ApiError(data?.message ?? 'Le serveur a rencontré un problème. Réessayez.', data?.code ?? 'serveur');
  }
  return data as T;
}

const pauseDemo = () => new Promise((resolve) => setTimeout(resolve, 800));

// ─── API publique ─────────────────────────────────────────────────────────────

/** Lit un ticket de caisse et retourne les produits alimentaires. */
export async function scanTicket(photoUri: string): Promise<TicketResult> {
  const resultat = urlServeur()
    ? await appeler<TicketResult>({ action: 'ticket', image: await preparerImage(photoUri) })
    : null;
  if (resultat) return resultat;
  await pauseDemo();
  return { products: TICKET_DEMO, demo: true };
}

/** Analyse un frigo (photo ou texte) et propose 3 recettes. */
export async function analysePhoto(params: {
  photoUri?: string;
  ingredientText?: string;
  preferences?: UserPreferences;
  ratings?: RatingsHint;
}): Promise<AnalyseResult> {
  const { photoUri, preferences, ratings } = params;
  const ingredientText = params.ingredientText?.trim();
  if (!photoUri && !ingredientText) {
    throw new ApiError("Fournis une photo ou un texte d'ingrédients.", 'demande_invalide');
  }

  const resultat = urlServeur()
    ? await appeler<AnalyseResult>({
        action: 'analyse',
        ...(photoUri ? { image: await preparerImage(photoUri) } : { ingredientText }),
        preferences: preferences && {
          diet: preferences.diet,
          allergies: preferences.allergies,
          favoris: preferences.favoriteIngredients.slice(0, 50),
          evites: preferences.dislikedIngredients.slice(0, 50),
          aimesParNotes: ratings?.likedIngredients.slice(0, 20) ?? [],
          evitesParNotes: ratings?.dislikedIngredients.slice(0, 20) ?? [],
        },
      })
    : null;

  if (resultat) return resultat;
  await pauseDemo();
  return {
    ...RESULTAT_DEMO,
    ...(ingredientText && {
      detectedIngredients: ingredientText.split(/[,;\n]+/).map((i) => i.trim()).filter(Boolean),
    }),
    demo: true,
  };
}
