import { ArrowRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CarteRecette } from '../composants/CarteRecette';
import { ChampIngredient } from '../composants/ChampIngredient';
import { Pot } from '../composants/Etageres';
import { Logo } from '../composants/Logo';
import { ingredient, trouverIngredient } from '../domaine/catalogue';
import { ajouterJours, jour, type Produit } from '../domaine/fraicheur';
import { RECETTES, interditsDuFoyer, toutProposer } from '../domaine/recettes';
import { useMesPromos } from '../crochets';
import { ajouterProduits, creerProduit, demarrer, useEtat } from '../etat';
import { estNatif } from '../natif/stockage';

const exemple = (ref: string, dans: number): Produit => ({
  id: ref, ref, nom: ingredient(ref)!.nom, quantite: '', lieu: 'frigo', ajout: jour(), peremption: ajouterJours(jour(), dans),
});
const EXEMPLE: { nom: string; ref: string | null }[] = ['oeuf', 'courgette', 'feta'].map((id) => ({ nom: ingredient(id)!.nom, ref: id }));
const APK = 'https://github.com/Debierre-Florian/MyApp/releases/tag/android-test';

/** Page d'accueil du site : on essaie avant de lire. Ce qui est saisi ici devient le frigo. */
export function Vitrine() {
  const { demarre } = useEtat();
  const navigate = useNavigate();
  const { toutes } = useMesPromos();
  const [choix, setChoix] = useState<{ nom: string; ref: string | null }[]>(EXEMPLE);
  // L'exemple s'efface à la première saisie et n'entre jamais dans le vrai frigo.
  const enExemple = choix === EXEMPLE;
  const propositions = useMemo(
    () => toutProposer(choix.map((c) => creerProduit(c)), interditsDuFoyer([])).filter((p) => p.utilises.length > 0).slice(0, 3),
    [choix],
  );

  const garder = () => { ajouterProduits(choix); void navigate('/'); };
  const ouvrir = () => { demarrer(); void navigate('/'); };

  return (
    <div className="vitrine">
      <header className="vitrine-barre">
        <Link to="/decouvrir" aria-label="Larder"><Logo /></Link>
        <button className="bouton" onClick={ouvrir}>{demarre ? 'Mon frigo' : "Ouvrir l'app"}</button>
      </header>
      <main id="contenu" tabIndex={-1}>
        <section className="heros">
          <div className="heros-texte">
            <h1>Qu'est-ce qu'il vous reste&nbsp;?</h1>
            <p>Dites ce qu'il y a dans le frigo, Larder trouve quoi en faire.</p>
            <ChampIngredient label="Un ingrédient que vous avez" placeholder="Courgettes, riz, jambon…" choisir={(c) => setChoix((l) => {
              const nouveaux = c.map((x) => ({ nom: x.nom, ref: x.ref ?? trouverIngredient(x.nom)?.id ?? null }));
              if (l === EXEMPLE) return nouveaux;
              return [...l, ...nouveaux.filter((n) => !l.some((x) => (n.ref ? x.ref === n.ref : x.nom === n.nom)))];
            })} />
            <ul className="heros-choix" aria-label={enExemple ? 'Exemple' : 'Vos ingrédients'}>
              {enExemple && <li className="note">Par exemple :</li>}
              {choix.map((c) => (
                <li key={c.ref ?? c.nom}><button className="puce" onClick={() => setChoix((l) => l.filter((x) => x !== c))} aria-label={`Retirer ${c.nom}`}><span aria-hidden>{ingredient(c.ref)?.emoji ?? '📦'}</span> {c.nom} <X aria-hidden /></button></li>
              ))}
            </ul>
            <button className="bouton principal grand" onClick={choix.length && !enExemple ? garder : ouvrir}>{!choix.length || enExemple ? (demarre ? 'Revenir à mon frigo' : 'Remplir mon frigo') : demarre ? 'Ajouter à mon frigo' : 'Garder ce frigo'} <ArrowRight aria-hidden /></button>
            <p className="note">Gratuit, sans compte. Vos données restent sur votre appareil.</p>
          </div>
          <div className="heros-resultats" aria-live="polite">
            <h2>{propositions.length ? 'Avec ça, vous pouvez faire' : 'Ajoutez un ingrédient pour voir des recettes'}</h2>
            {propositions.map((p) => <CarteRecette key={p.recette.id} p={p} />)}
          </div>
        </section>

        <section className="vitrine-frigo">
          <div>
            <h2>Un frigo rangé par urgence</h2>
            <p>Ce qui va se perdre passe sur l'étagère du haut. Les dates se remplissent toutes seules à l'ajout, et vous les corrigez en un geste.</p>
          </div>
          <div className="etageres" role="img" aria-label="Exemple de frigo : épinards et saumon à finir, brocoli et fraises bientôt, œufs et carottes tranquilles">
            <div className="etagere urgent"><header><h3>À finir</h3></header><div className="etagere-pots">{[exemple('epinard', 0), exemple('saumon', 1), exemple('champignon', 2)].map((p) => <Pot key={p.id} produit={p} />)}</div></div>
            <div className="etagere bientot"><header><h3>Bientôt</h3></header><div className="etagere-pots">{[exemple('brocoli', 4), exemple('poivron', 5)].map((p) => <Pot key={p.id} produit={p} />)}</div></div>
            <div className="etagere ok"><header><h3>Tranquille</h3></header><div className="etagere-pots">{[exemple('oeuf', 18), exemple('carotte', 12), exemple('comte', 22)].map((p) => <Pot key={p.id} produit={p} />)}</div></div>
          </div>
        </section>

        <section className="vitrine-faits">
          <div><h2>{RECETTES.length} recettes du quotidien</h2><p>Écrites pour finir ce qu'on a. Il manque la crème ? Larder propose un yaourt. Régimes et allergies sont pris en compte.</p></div>
          <div><h2>{toutes.length > 0 ? `${toutes.length} promos en ce moment` : 'Les promos du moment'}</h2><p>Relevées chaque matin, sans IA. Celles qui complètent vos recettes ou votre liste de courses passent devant.</p></div>
          <div><h2>Des courses qui se rangent</h2><p>La liste suit les rayons. Une fois rentré, un bouton range tout à la maison avec les bonnes dates.</p></div>
        </section>

        {!estNatif && (
          <section className="vitrine-installer">
            <h2>Sur votre téléphone</h2>
            <div>
              <div><h3>iPhone</h3><p>Ouvrez cette page dans Safari, touchez Partager, puis « Sur l'écran d'accueil ».</p></div>
              <div><h3>Android</h3><p>Dans Chrome, ouvrez le menu puis « Installer l'application ». Pour les rappels, prenez la <a href={APK}>version à télécharger</a>.</p></div>
              <div><h3>Ordinateur</h3><p>Rien à installer : ce site est l'application complète.</p></div>
            </div>
          </section>
        )}
      </main>
      <footer className="vitrine-pied">
        <Logo />
        <p>Promos : site d'Aldi et <a href="https://prices.openfoodfacts.org/">Open Prices</a> (ODbL). Produits scannés : <a href="https://fr.openfoodfacts.org/">Open Food Facts</a>. Larder n'est affilié à aucune enseigne.</p>
      </footer>
    </div>
  );
}
