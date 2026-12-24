import { Refrigerator, X } from 'lucide-react';
import { ChampIngredient } from '../composants/ChampIngredient';
import { useTitre, useUi } from '../composants/ui';
import { euros, useMesPromos } from '../crochets';
import { ingredient, RAYONS } from '../domaine/catalogue';
import { ajouterCourses, cocher, rangerCourses, retirerCourse, useEtat } from '../etat';

export function Courses() {
  useTitre('Courses');
  const { prevenir } = useUi();
  const { courses } = useEtat();
  const { miennes } = useMesPromos();
  const faits = courses.filter((c) => c.fait).length;
  const rayons = Object.entries(RAYONS)
    .map(([cle, nom]) => ({ cle, nom, articles: courses.filter((c) => (ingredient(c.ref)?.rayon ?? 'autre') === cle) }))
    .filter((r) => r.articles.length);

  return (
    <div className="page-courses">
      <header className="titre"><h1>Courses</h1>{courses.length > 0 && <p>{courses.length - faits} à prendre, {faits} dans le panier</p>}</header>
      <ChampIngredient label="Ajouter à la liste" placeholder="Lait, œufs, pommes…" choisir={(c) => {
        const n = ajouterCourses(c);
        if (n < c.length) prevenir({ texte: c.length > 1 ? 'Certains articles étaient déjà dans la liste.' : 'Déjà dans la liste.' });
      }} />
      {!courses.length && <div className="vide"><p>Votre liste est vide. Depuis une recette, un bouton y ajoute ce qu'il vous manque.</p></div>}
      <div className="rayons">
        {rayons.map((r) => (
          <section key={r.cle}>
            <h2>{r.nom}</h2>
            <ul>
              {r.articles.map((a) => {
                const promo = a.ref && !a.fait ? miennes.filter((p) => p.ref === a.ref).sort((x, y) => (y.remise ?? 0) - (x.remise ?? 0))[0] : undefined;
                return (
                  <li key={a.id} className={a.fait ? 'fait' : ''}>
                    <label>
                      <input type="checkbox" checked={a.fait} onChange={() => cocher(a.id)} />
                      <span><strong>{a.nom}</strong> {a.quantite}{promo && <small className="promo-mini">{promo.nom} en promo chez {promo.enseigne} : {euros(promo.prix)}</small>}</span>
                    </label>
                    <button className="bouton-icone" aria-label={`Retirer ${a.nom}`} onClick={() => retirerCourse(a.id)}><X aria-hidden /></button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {faits > 0 && (
        <div className="action-fixe">
          <button className="bouton principal large" onClick={() => { const n = rangerCourses(); prevenir({ texte: `${n} ${n > 1 ? 'produits rangés' : 'produit rangé'} à la maison, avec une date estimée.` }); }}>
            <Refrigerator aria-hidden /> Ranger {faits > 1 ? `les ${faits} articles cochés` : "l'article coché"}
          </button>
        </div>
      )}
    </div>
  );
}
