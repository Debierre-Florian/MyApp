import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { CarteRecette } from '../composants/CarteRecette';
import { Etageres } from '../composants/Etageres';
import { LignePromo } from '../composants/LignePromo';
import { useTitre, useUi } from '../composants/ui';
import { useMesPromos, usePropositions } from '../crochets';
import { jour, joursRestants } from '../domaine/fraicheur';
import { useEtat } from '../etat';

export function Accueil() {
  useTitre('Accueil');
  const { ouvrirAjout } = useUi();
  const { produits, favoris, journal, courses } = useEtat();
  const propositions = usePropositions();
  const { miennes } = useMesPromos();

  const presses = produits.filter((p) => joursRestants(p) <= 2 && joursRestants(p) >= 0);
  const recettes = propositions.filter((p) => p.utilises.length > 0 && p.manquants.length <= 2).slice(0, 3);
  const utiles = new Set([...courses.map((c) => c.ref), ...recettes.flatMap((r) => r.manquants.map((m) => m.choisi.id))]);
  const promos = miennes.filter((p) => p.ref && utiles.has(p.ref));
  const mois = jour().slice(0, 7);
  const duMois = journal.filter((s) => s.date.startsWith(mois));
  const jetes = duMois.filter((s) => s.type === 'jete').length;

  if (!produits.length) {
    return (
      <div className="vide">
        <span className="vide-emoji" aria-hidden>🥕 🥚 🧀</span>
        <h1>Votre frigo est vide</h1>
        <p>Notez ce que vous avez à la maison. Trois ou quatre produits suffisent pour trouver une recette.</p>
        <button className="bouton principal" onClick={ouvrirAjout}><Plus aria-hidden /> Ajouter des produits</button>
        <Link className="lien" to="/recettes">Parcourir les recettes</Link>
      </div>
    );
  }

  return (
    <div className="accueil">
      <header className="titre">
        <h1>{presses.length ? `${presses.length} ${presses.length > 1 ? 'produits' : 'produit'} à finir vite` : "Rien ne presse aujourd'hui"}</h1>
        {duMois.length > 0 && <p>Ce mois-ci : {duMois.length - jetes} {duMois.length - jetes > 1 ? 'mangés' : 'mangé'}, {jetes} {jetes > 1 ? 'jetés' : 'jeté'}.</p>}
      </header>

      <section className="accueil-frigo" aria-label="Mon frigo">
        <Etageres produits={produits} max={8} />
        <Link className="lien" to="/frigo">Voir tout le frigo <ArrowRight aria-hidden /></Link>
      </section>

      <section className="accueil-recettes" aria-labelledby="t-recettes">
        <h2 id="t-recettes">À cuisiner maintenant</h2>
        {recettes.length ? (
          <div className="pile">{recettes.map((p) => <CarteRecette key={p.recette.id} p={p} favori={favoris.includes(p.recette.id)} />)}</div>
        ) : <p className="note">Ajoutez encore quelques produits pour obtenir une recette presque complète.</p>}
        <Link className="lien" to="/recettes">Toutes les recettes <ArrowRight aria-hidden /></Link>
      </section>

      {promos.length > 0 && (
        <section className="accueil-promos" aria-labelledby="t-promos">
          <h2 id="t-promos">En promo, et utile pour vous</h2>
          <ul className="liste-promos">{promos.slice(0, 4).map((p) => <LignePromo key={p.id} promo={p} />)}</ul>
          <Link className="lien" to="/promos">Toutes les promos <ArrowRight aria-hidden /></Link>
        </section>
      )}
    </div>
  );
}
