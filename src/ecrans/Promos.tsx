import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { LignePromo } from '../composants/LignePromo';
import { Puce, useTitre } from '../composants/ui';
import { useMesPromos, usePropositions } from '../crochets';
import { normaliser } from '../domaine/catalogue';
import { ENSEIGNES } from '../domaine/promos';
import { regler, useEtat } from '../etat';

export function Promos() {
  useTitre('Promos');
  const { reglages, courses } = useEtat();
  const { fichier, statut, toutes, miennes, recharger } = useMesPromos();
  const propositions = usePropositions();
  const [recherche, setRecherche] = useState('');
  const [departement, setDepartement] = useState(reglages.departement);

  const presentes = [...new Set(toutes.map((p) => p.enseigne))].sort((a, b) => a.localeCompare(b, 'fr'));
  const q = normaliser(recherche);
  const visibles = miennes
    .filter((p) => !q || normaliser(`${p.nom} ${p.marque ?? ''}`).includes(q))
    .sort((a, b) => Number(b.source === 'aldi') - Number(a.source === 'aldi') || (b.remise ?? 0) - (a.remise ?? 0));
  const besoins = new Set([
    ...courses.filter((c) => !c.fait).map((c) => c.ref),
    ...propositions.filter((p) => p.utilises.length > 0 && p.manquants.length <= 2).slice(0, 12).flatMap((p) => p.manquants.map((m) => m.choisi.id)),
  ]);
  const utiles = visibles.filter((p) => p.ref && besoins.has(p.ref));
  const autres = visibles.filter((p) => !utiles.includes(p));

  const changerDepartement = (v: string) => {
    const net = v.toUpperCase().replace(/[^0-9AB]/g, '').slice(0, 3);
    setDepartement(net);
    if (!net || /^(\d{2,3}|2[AB])$/.test(net)) regler({ departement: net });
  };
  const basculer = (nom: string) => regler({
    enseignes: reglages.enseignes.includes(nom) ? reglages.enseignes.filter((e) => e !== nom) : [...reglages.enseignes, nom],
  });

  return (
    <div className="page-promos">
      <header className="titre">
        <h1>Promos</h1>
        {fichier && <p>Mises à jour le {new Date(fichier.majLe).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}{statut === 'hors-ligne' && ' (hors connexion)'}.</p>}
      </header>
      <aside className="panneau-filtres" aria-label="Filtres">
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher une promo" aria-label="Chercher une promo" />
        <label className="champ-court">Mon département<input inputMode="numeric" value={departement} onChange={(e) => changerDepartement(e.target.value)} placeholder="Tous" /></label>
        <div className="puces" role="group" aria-label="Enseignes">
          <Puce actif={!reglages.enseignes.length} onClick={() => regler({ enseignes: [] })}>Toutes</Puce>
          {presentes.map((e) => <Puce key={e} actif={reglages.enseignes.includes(e)} onClick={() => basculer(e)}>{e}</Puce>)}
        </div>
      </aside>
      <div className="promos-resultats">
        {statut === 'chargement' && !fichier && <p role="status">Chargement des promos…</p>}
        {statut === 'hors-ligne' && !fichier && <div className="vide"><p>Les promos n'ont pas pu être chargées.</p><button className="bouton" onClick={recharger}>Réessayer</button></div>}
        {utiles.length > 0 && <section><h2>Utiles pour vos recettes et vos courses</h2><ul className="liste-promos">{utiles.map((p) => <LignePromo key={p.id} promo={p} />)}</ul></section>}
        {autres.length > 0 && <section><h2>{utiles.length ? 'Les autres promos' : 'Toutes les promos'}</h2><ul className="liste-promos">{autres.map((p) => <LignePromo key={p.id} promo={p} />)}</ul></section>}
        {fichier && !visibles.length && <div className="vide"><p>Aucune promo avec ces filtres. Les prix relevés en magasin ne couvrent pas tous les départements : essayez sans, ou ouvrez un catalogue ci-dessous.</p></div>}
        <section>
          <h2>Catalogues officiels</h2>
          <ul className="catalogues">{ENSEIGNES.map((e) => <li key={e.nom}><a href={e.catalogue} target="_blank" rel="noreferrer">{e.nom} <ExternalLink aria-hidden /></a></li>)}</ul>
        </section>
        <p className="note">Les offres « Jusqu'au » viennent du site Aldi. Celles marquées « Vu le » sont des prix relevés en magasin par les bénévoles d'<a href="https://prices.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Prices</a> (licence ODbL) : elles peuvent être terminées. Vérifiez toujours le prix en rayon. Larder n'est affilié à aucune enseigne.</p>
      </div>
    </div>
  );
}
