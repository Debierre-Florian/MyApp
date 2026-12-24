import { useState } from 'react';
import { ingredient } from '../domaine/catalogue';
import { joursRestants, libelleReste, niveau, parUrgence, type Produit } from '../domaine/fraicheur';
import { FicheProduit } from './FicheProduit';

export function Pot({ produit, onClick }: { produit: Produit; onClick?: () => void }) {
  const restants = joursRestants(produit);
  const contenu = (
    <>
      <span className="pot-emoji" aria-hidden>{ingredient(produit.ref)?.emoji ?? '📦'}</span>
      <span className="pot-nom">{produit.nom}</span>
      <span className="pot-reste">{produit.lieu === 'congelo' && '❄ '}{libelleReste(restants)}</span>
    </>
  );
  const classe = `pot ${niveau(restants)}`;
  return onClick ? <button className={classe} onClick={onClick}>{contenu}</button> : <span className={classe}>{contenu}</span>;
}

const ETAGERES = [
  { cle: 'perime', nom: 'Date dépassée', aide: 'À vérifier' },
  { cle: 'urgent', nom: 'À finir', aide: 'Sous 2 jours' },
  { cle: 'bientot', nom: 'Bientôt', aide: '3 à 5 jours' },
  { cle: 'ok', nom: 'Tranquille', aide: 'Plus de 5 jours' },
] as const;

/** Le frigo en étagères : plus c'est haut, plus ça presse. */
export function Etageres({ produits, max, fige }: { produits: Produit[]; max?: number; fige?: boolean }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const tries = [...produits].sort(parUrgence);
  const choisi = tries.find((p) => p.id === ouvert);
  return (
    <div className="etageres">
      {ETAGERES.map((e) => {
        const siens = tries.filter((p) => niveau(joursRestants(p)) === e.cle);
        if (!siens.length) return null;
        const visibles = max ? siens.slice(0, max) : siens;
        return (
          <section key={e.cle} className={`etagere ${e.cle}`} aria-label={`${e.nom}, ${siens.length}`}>
            <header><h3>{e.nom}</h3><span>{e.aide}</span></header>
            <div className="etagere-pots">
              {visibles.map((p) => <Pot key={p.id} produit={p} onClick={fige ? undefined : () => setOuvert(p.id)} />)}
              {visibles.length < siens.length && <a className="pot reste" href="#/frigo">+ {siens.length - visibles.length} autres</a>}
            </div>
          </section>
        );
      })}
      {choisi && <FicheProduit produit={choisi} fermer={() => setOuvert(null)} />}
    </div>
  );
}
