import { ScanBarcode, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { ingredient, ingredientSur, LIEUX, trouverIngredient, type Lieu } from '../domaine/catalogue';
import { estimerPeremption } from '../domaine/fraicheur';
import { ajouterProduits, creerProduit } from '../etat';
import { ChampIngredient } from './ChampIngredient';
import { Fenetre, useUi } from './ui';

const Scan = lazy(() => import('./Scan').then((m) => ({ default: m.Scan })));
const COURANTS = ['oeuf', 'lait', 'yaourt', 'poulet', 'jambon', 'tomate', 'carotte', 'courgette', 'salade', 'pomme-de-terre', 'oignon', 'pates', 'riz', 'emmental', 'creme', 'pain'];

/** Ajout en série : on note tout, on corrige les dates, puis on range. */
export function Ajout({ fermer }: { fermer: () => void }) {
  const { prevenir } = useUi();
  const [lignes, setLignes] = useState<ReturnType<typeof creerProduit>[]>([]);
  const [scan, setScan] = useState(false);

  const ajouter = (choix: { nom: string; ref?: string | null; quantite?: string }[]) =>
    setLignes((l) => [...choix.map((c) => creerProduit({ ...c, ref: c.ref === undefined ? trouverIngredient(c.nom)?.id ?? null : c.ref })), ...l]);
  const modifier = (id: string, champs: Partial<(typeof lignes)[number]>) =>
    setLignes((l) => l.map((p) => (p.id === id ? { ...p, ...champs } : p)));

  const ranger = () => {
    ajouterProduits(lignes);
    prevenir({ texte: lignes.length > 1 ? `${lignes.length} produits rangés.` : `${lignes[0]!.nom} : c'est rangé.` });
    fermer();
  };

  return (
    <Fenetre
      titre="Ajouter des produits"
      fermer={fermer}
      pied={<button className="bouton principal large" disabled={!lignes.length} onClick={ranger}>
        {lignes.length > 1 ? `Ranger ${lignes.length} produits` : lignes.length ? 'Ranger ce produit' : 'Ajoutez au moins un produit'}
      </button>}
    >
      <ChampIngredient label="Que venez-vous de ranger ?" placeholder="Tomates, riz, yaourts…" autoFocus={!scan} choisir={ajouter} />
      <button className="bouton" aria-expanded={scan} onClick={() => setScan(!scan)}><ScanBarcode aria-hidden /> {scan ? 'Fermer le scan' : 'Scanner un code-barres'}</button>
      {scan && <Suspense fallback={<p>Chargement…</p>}><Scan trouve={(p) => ajouter([p])} /></Suspense>}

      {!lignes.length && !scan && (
        <div className="courants">
          <h3>Souvent dans les frigos</h3>
          <div className="puces">
            {COURANTS.map(ingredientSur).map((i) => (
              <button key={i.id} className="puce" onClick={() => ajouter([{ nom: i.nom, ref: i.id }])}><span aria-hidden>{i.emoji}</span> {i.nom}</button>
            ))}
          </div>
        </div>
      )}

      {lignes.length > 0 && (
        <>
          <ul className="ajout-liste">
            {lignes.map((p) => (
              <li key={p.id}>
                <span className="emoji" aria-hidden>{ingredient(p.ref)?.emoji ?? '📦'}</span>
                <strong>{p.nom}</strong>
                <button className="bouton-icone" aria-label={`Retirer ${p.nom}`} onClick={() => setLignes((l) => l.filter((x) => x.id !== p.id))}><X aria-hidden /></button>
                <label>Rangé dans
                  <select value={p.lieu} onChange={(e) => { const lieu = e.target.value as Lieu; modifier(p.id, { lieu, peremption: estimerPeremption(p.ref, lieu) }); }}>
                    {Object.entries(LIEUX).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                </label>
                <label>À finir avant le
                  <input type="date" value={p.peremption ?? ''} onChange={(e) => modifier(p.id, { peremption: e.target.value || null })} />
                </label>
              </li>
            ))}
          </ul>
          <p className="note">Ces dates sont des estimations. Celle imprimée sur l'emballage a toujours raison : corrigez-la ici.</p>
        </>
      )}
    </Fenetre>
  );
}
