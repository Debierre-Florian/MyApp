import { useDeferredValue } from 'react';
import { useSearchParams } from 'react-router';
import { CarteRecette } from '../composants/CarteRecette';
import { Puce, useTitre } from '../composants/ui';
import { usePropositions } from '../crochets';
import { ingredient, normaliser } from '../domaine/catalogue';
import { duree, TYPES, type TypeRecette } from '../domaine/recettes';
import { useEtat } from '../etat';

const DUREES = [15, 30, 45];

export function Recettes() {
  useTitre('Recettes');
  const { favoris, foyer, produits } = useEtat();
  const propositions = usePropositions();
  // Les filtres vivent dans l'adresse : on les retrouve en revenant d'une recette.
  const [params, setParams] = useSearchParams();
  const lire = (cle: string) => params.get(cle) ?? '';
  const poser = (cle: string, valeur: string) =>
    setParams((p) => { if (valeur) p.set(cle, valeur); else p.delete(cle); return p; }, { replace: true });

  const type = lire('type') as TypeRecette | '';
  const max = Number(lire('temps')) || 0;
  const avec = ingredient(lire('avec'));
  const q = useDeferredValue(normaliser(lire('q')));

  const visibles = propositions.filter((p) =>
    (!type || p.recette.type === type) &&
    (!max || duree(p.recette) <= max) &&
    (!lire('tout') || p.manquants.length === 0) &&
    (!lire('favoris') || favoris.includes(p.recette.id)) &&
    (!avec || p.lignes.some((l) => l.choisi.id === avec.id)) &&
    (!q || normaliser(p.recette.nom).includes(q) || p.lignes.some((l) => normaliser(l.choisi.nom).includes(q))),
  );
  const presents = foyer.filter((p) => p.present && (p.regimes.length || p.allergies.length || p.exclus.length));

  return (
    <div className="page-recettes">
      <header className="titre">
        <h1>{avec ? `Recettes avec : ${avec.nom.toLowerCase()}` : 'Recettes'}</h1>
        <p>{produits.length ? "Classées selon votre frigo : d'abord ce qui presse, puis ce qui est complet." : 'Remplissez votre frigo pour voir en premier ce que vous pouvez cuisiner.'}</p>
      </header>
      <aside className="panneau-filtres" aria-label="Filtres">
        <input type="search" value={lire('q')} onChange={(e) => poser('q', e.target.value)} placeholder="Recette ou ingrédient" aria-label="Chercher une recette ou un ingrédient" />
        {avec && <Puce actif onClick={() => poser('avec', '')}>{avec.emoji} {avec.nom} ✕</Puce>}
        <div className="puces" role="group" aria-label="Disponibilité">
          <Puce actif={!!lire('tout')} onClick={() => poser('tout', lire('tout') ? '' : '1')}>J'ai tout</Puce>
          <Puce actif={!!lire('favoris')} onClick={() => poser('favoris', lire('favoris') ? '' : '1')}>Favoris</Puce>
        </div>
        <div className="puces" role="group" aria-label="Type de plat">
          {(Object.keys(TYPES) as TypeRecette[]).map((t) => <Puce key={t} actif={type === t} onClick={() => poser('type', type === t ? '' : t)}>{TYPES[t]}</Puce>)}
        </div>
        <div className="puces" role="group" aria-label="Temps total">
          {DUREES.map((d) => <Puce key={d} actif={max === d} onClick={() => poser('temps', max === d ? '' : String(d))}>{d} min max</Puce>)}
        </div>
        {presents.length > 0 && <p className="note">Adapté à {presents.map((p) => p.nom).join(', ')}.</p>}
      </aside>
      <section aria-label="Résultats">
        <p className="compte" role="status">{visibles.length} {visibles.length > 1 ? 'recettes' : 'recette'}</p>
        {visibles.length ? (
          <div className="grille-recettes">{visibles.map((p) => <CarteRecette key={p.recette.id} p={p} favori={favoris.includes(p.recette.id)} />)}</div>
        ) : (
          <div className="vide"><p>Aucune recette avec ces filtres.</p><button className="bouton" onClick={() => setParams({}, { replace: true })}>Effacer les filtres</button></div>
        )}
      </section>
    </div>
  );
}
