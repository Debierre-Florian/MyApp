import { useEffect, useState } from 'react';
import { trouverDansLibelle } from './domaine/catalogue';
import type { FichierPromos } from './domaine/promos';
import { ecrire, lire } from './natif/stockage';

// Fichier réécrit chaque matin par .github/workflows/promos.yml, sur la branche « donnees ».
const URL_PROMOS = 'https://raw.githubusercontent.com/Debierre-Florian/MyApp/donnees/promos.json';
const CLE = 'larder-promos';

export interface EtatPromos { fichier: FichierPromos | null; statut: 'chargement' | 'pret' | 'hors-ligne' }

const valable = (f: unknown): f is FichierPromos =>
  typeof f === 'object' && f !== null && Array.isArray((f as FichierPromos).promos) && typeof (f as FichierPromos).majLe === 'string';

async function telecharger(url: string): Promise<FichierPromos> {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(String(r.status));
  const f: unknown = await r.json();
  if (!valable(f)) throw new Error('Fichier de promos illisible');
  return f;
}

let enCours: Promise<EtatPromos> | null = null;
let memoire: EtatPromos = { fichier: null, statut: 'chargement' };

/** Internet d'abord, puis la dernière version reçue, puis celle livrée avec l'app. */
async function chargerPromos(): Promise<EtatPromos> {
  try {
    const fichier = await telecharger(URL_PROMOS);
    void ecrire(CLE, JSON.stringify(fichier)).catch(() => {});
    return { fichier, statut: 'pret' };
  } catch {
    const garde = await lire(CLE).then((t) => (t ? (JSON.parse(t) as unknown) : null)).catch(() => null);
    const livre = await telecharger('promos.json').catch(() => null);
    const fichier = valable(garde) && (!livre || garde.majLe > livre.majLe) ? garde : livre;
    return { fichier, statut: 'hors-ligne' };
  }
}

export function usePromos(): EtatPromos & { recharger: () => void } {
  const [etat, setEtat] = useState(memoire);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let vivant = true;
    enCours ??= chargerPromos();
    void enCours.then((e) => { memoire = e; if (vivant) setEtat(e); });
    return () => { vivant = false; };
  }, [essai]);
  return { ...etat, recharger: () => { enCours = null; setEtat({ ...memoire, statut: 'chargement' }); setEssai((n) => n + 1); } };
}

export interface ProduitScanne { nom: string; ref: string | null; quantite: string }

/** Nom d'un produit d'après son code-barres (Open Food Facts, base ouverte). */
export async function chercherCodeBarres(code: string): Promise<ProduitScanne | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  const r = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${code}.json?lc=fr&fields=product_name_fr,product_name,generic_name_fr,quantity`,
    { signal: AbortSignal.timeout(12_000) },
  );
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(String(r.status));
  const { product } = (await r.json()) as { product?: Record<string, string | undefined> };
  const nom = (product?.product_name_fr || product?.product_name || product?.generic_name_fr || '').trim();
  if (!nom) return null;
  const ref = trouverDansLibelle(nom) ?? trouverDansLibelle(product?.generic_name_fr ?? '');
  return { nom, ref: ref?.id ?? null, quantite: product?.quantity ?? '' };
}
