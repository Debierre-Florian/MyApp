import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Etageres } from '../composants/Etageres';
import { Puce, useTitre, useUi } from '../composants/ui';
import { LIEUX, normaliser, type Lieu } from '../domaine/catalogue';
import { useEtat } from '../etat';

export function Frigo() {
  useTitre('Mon frigo');
  const { ouvrirAjout } = useUi();
  const { produits } = useEtat();
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [recherche, setRecherche] = useState('');
  const q = normaliser(recherche);
  const visibles = produits.filter((p) => (!lieu || p.lieu === lieu) && normaliser(p.nom).includes(q));

  return (
    <>
      <header className="titre avec-action">
        <h1>Mon frigo</h1>
        <button className="bouton principal mobile-seul" onClick={ouvrirAjout}><Plus aria-hidden /> Ajouter</button>
      </header>
      {produits.length === 0 ? (
        <div className="vide">
          <p>Rien pour l'instant. Tapez vos produits ou scannez leur code-barres, les dates se remplissent toutes seules.</p>
          <button className="bouton principal" onClick={ouvrirAjout}><Plus aria-hidden /> Ajouter des produits</button>
        </div>
      ) : (
        <>
          <div className="filtres">
            <Puce actif={!lieu} onClick={() => setLieu(null)}>Tout ({produits.length})</Puce>
            {(Object.keys(LIEUX) as Lieu[]).map((l) => (
              <Puce key={l} actif={lieu === l} onClick={() => setLieu(l)}>{LIEUX[l]} ({produits.filter((p) => p.lieu === l).length})</Puce>
            ))}
            {produits.length > 8 && <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher un produit" aria-label="Chercher un produit" />}
          </div>
          {visibles.length ? <Etageres produits={visibles} /> : <p className="note">Aucun produit ici.</p>}
        </>
      )}
    </>
  );
}
