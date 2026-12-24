import { ArrowLeft, Check, ChefHat, Heart, ShoppingBasket, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { resume, Vignette } from '../composants/CarteRecette';
import { Compteur, Fenetre, useTitre, useUi } from '../composants/ui';
import { euros, useMesPromos } from '../crochets';
import { joursRestants, libelleReste } from '../domaine/fraicheur';
import { ALLERGENES, ecrireQuantite, interditsDuFoyer, proposer, recette, type LigneResolue } from '../domaine/recettes';
import { ajouterCourses, basculerFavori, noterCuisinee, useEtat } from '../etat';

function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return;
    let verrou: WakeLockSentinel | undefined;
    let fini = false;
    const prendre = () => {
      if (document.visibilityState !== 'visible') return;
      void navigator.wakeLock.request('screen').then((v) => { if (fini) void v.release(); else verrou = v; }).catch(() => {});
    };
    prendre();
    document.addEventListener('visibilitychange', prendre);
    return () => { fini = true; document.removeEventListener('visibilitychange', prendre); void verrou?.release(); };
  }, [actif]);
}

export function FicheRecette() {
  const { id } = useParams();
  const r = recette(id);
  const navigate = useNavigate();
  const { prevenir } = useUi();
  const { produits, foyer, favoris, reglages, cuisinees } = useEtat();
  const { miennes } = useMesPromos();
  const [portions, setPortions] = useState(reglages.portions);
  const [faites, setFaites] = useState<number[]>([]);
  const [allume, setAllume] = useState(false);
  const [bilan, setBilan] = useState(false);
  useTitre(r?.nom ?? 'Recette introuvable');
  useEcranAllume(allume);

  const adaptee = useMemo(() => r && proposer(r, produits, interditsDuFoyer(foyer)), [r, produits, foyer]);
  const p = useMemo(() => adaptee ?? (r && proposer(r, produits, interditsDuFoyer([]))), [adaptee, r, produits]);
  if (!r || !p) return <div className="vide"><h1>Recette introuvable</h1><Link className="bouton principal" to="/recettes">Voir les recettes</Link></div>;

  const facteur = portions / r.portions;
  const favori = favoris.includes(r.id);
  const allergenes = [...new Set(p.lignes.flatMap((l) => l.choisi.contient ?? []))].filter((c) => c in ALLERGENES);
  const fois = cuisinees.filter((c) => c.id === r.id).length;

  const versCourses = () => {
    const n = ajouterCourses(p.manquants.map((l) => ({ nom: l.choisi.nom, ref: l.choisi.id, quantite: l.remplace ? '' : ecrireQuantite(l, facteur) })));
    prevenir({ texte: n ? `${n} ${n > 1 ? 'articles ajoutés' : 'article ajouté'} aux courses.` : 'Tout est déjà dans votre liste.', action: { nom: 'Voir la liste', faire: () => void navigate('/courses') } });
  };

  return (
    <article className="fiche-recette">
      <Link className="lien retour" to="/recettes" onClick={(e) => { if (window.history.state?.idx > 0) { e.preventDefault(); void navigate(-1); } }}><ArrowLeft aria-hidden /> Retour</Link>
      <header className="fiche-tete">
        <Vignette p={p} />
        <div>
          <h1>{r.nom}</h1>
          <p>Préparation {r.preparation} min{r.cuisson > 0 && `, cuisson ${r.cuisson} min`}{fois > 0 && `. Déjà cuisinée ${fois} fois`}</p>
          <p className={p.manquants.length ? 'manque' : 'complet'}>{resume(p)}</p>
          <div className="fiche-actions">
            <button className="bouton principal" onClick={() => setBilan(true)}><ChefHat aria-hidden /> J'ai cuisiné</button>
            {p.manquants.length > 0 && <button className="bouton" onClick={versCourses}><ShoppingBasket aria-hidden /> Ajouter aux courses</button>}
            <button className="bouton" aria-pressed={favori} onClick={() => basculerFavori(r.id)}><Heart aria-hidden className={favori ? 'plein' : ''} /> {favori ? 'Favori' : 'Garder'}</button>
          </div>
        </div>
      </header>
      {!adaptee && <p className="alerte">Cette recette ne convient pas à tout le monde chez vous. Vérifiez les régimes et allergies dans les réglages.</p>}

      <section className="fiche-ingredients" aria-labelledby="t-ing">
        <div className="entete"><h2 id="t-ing">Ingrédients</h2><Compteur nom="Nombre de portions" valeur={portions} changer={setPortions} /></div>
        <p className="note">Pour {portions} {portions > 1 ? 'personnes' : 'personne'}</p>
        <ul>
          {p.lignes.map((l) => <Ligne key={l.options.join()} l={l} facteur={facteur} promo={!l.dispo ? miennes.find((x) => x.ref === l.choisi.id) : undefined} />)}
        </ul>
        {allergenes.length > 0 && <p className="note">Contient : {allergenes.map((a) => ALLERGENES[a]!.toLowerCase()).join(', ')}. Indication générale, vérifiez toujours les étiquettes.</p>}
      </section>

      <section className="fiche-etapes" aria-labelledby="t-et">
        <div className="entete">
          <h2 id="t-et">Préparation</h2>
          {'wakeLock' in navigator && <button className="bouton petit" aria-pressed={allume} onClick={() => setAllume(!allume)}><Sun aria-hidden /> {allume ? 'Écran allumé' : "Garder l'écran allumé"}</button>}
        </div>
        <ol>
          {r.etapes.map((e, i) => (
            <li key={i} className={faites.includes(i) ? 'fait' : ''}>
              <label><input type="checkbox" checked={faites.includes(i)} onChange={() => setFaites((f) => (f.includes(i) ? f.filter((x) => x !== i) : [...f, i]))} /><span>{e}</span></label>
            </li>
          ))}
        </ol>
      </section>
      {bilan && <Bilan lignes={p.lignes} idRecette={r.id} fermer={() => setBilan(false)} />}
    </article>
  );
}

function Ligne({ l, facteur, promo }: { l: LigneResolue; facteur: number; promo?: { enseigne: string; prix: number } }) {
  const q = ecrireQuantite(l, facteur);
  return (
    <li className={l.dispo ? 'dispo' : l.facultatif ? 'facultatif' : 'absent'}>
      <span className="emoji" aria-hidden>{l.choisi.emoji}</span>
      <span>
        <strong>{l.choisi.nom}</strong> {!l.remplace && q}
        {l.remplace && <small>Remplace : {l.remplace.nom.toLowerCase()} {q}</small>}
        {l.facultatif && <small>Facultatif</small>}
        {l.produit && joursRestants(l.produit) <= 5 && <small className="sauve">À finir : {libelleReste(joursRestants(l.produit)).toLowerCase()}</small>}
        {promo && <small className="promo-mini">En promo chez {promo.enseigne} : {euros(promo.prix)}</small>}
      </span>
      <span className="etat">{l.dispo ? <Check aria-label="Vous l'avez" /> : l.facultatif ? '' : 'À acheter'}</span>
    </li>
  );
}

/** Après la cuisine : on ne retire du frigo que ce qui est vraiment terminé. */
function Bilan({ lignes, idRecette, fermer }: { lignes: LigneResolue[]; idRecette: string; fermer: () => void }) {
  const { prevenir } = useUi();
  const utilises = lignes.flatMap((l) => (l.produit ? [l.produit] : []));
  const [finis, setFinis] = useState(() => lignes.filter((l) => l.produit && !l.facultatif && l.choisi.rayon !== 'epicerie').map((l) => l.produit!.id));
  const valider = () => {
    const annuler = noterCuisinee(idRecette, finis);
    prevenir({ texte: finis.length ? `Bon appétit ! ${finis.length} ${finis.length > 1 ? 'produits retirés' : 'produit retiré'} du frigo.` : 'Bon appétit !', action: { nom: 'Annuler', faire: annuler } });
    fermer();
  };
  return (
    <Fenetre titre="Qu'avez-vous terminé ?" fermer={fermer} pied={<button className="bouton principal large" onClick={valider}>Valider</button>}>
      {utilises.length ? (
        <>
          <p className="note">Décochez ce qu'il vous reste encore.</p>
          <ul className="cases">
            {utilises.map((p) => (
              <li key={p.id}><label><input type="checkbox" checked={finis.includes(p.id)} onChange={() => setFinis((f) => (f.includes(p.id) ? f.filter((x) => x !== p.id) : [...f, p.id]))} />{p.nom}</label></li>
            ))}
          </ul>
        </>
      ) : <p>Aucun produit de votre frigo n'est utilisé dans cette recette.</p>}
    </Fenetre>
  );
}
