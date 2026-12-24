import { ShoppingBasket } from 'lucide-react';
import { euros } from '../crochets';
import { ingredient } from '../domaine/catalogue';
import { enDate } from '../domaine/fraicheur';
import type { PromoReliee } from '../domaine/promos';
import { ajouterCourses } from '../etat';
import { useUi } from './ui';

const court = (iso: string) => enDate(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export function LignePromo({ promo: p }: { promo: PromoReliee }) {
  const { prevenir } = useUi();
  const i = ingredient(p.ref);
  return (
    <li className="promo">
      <span className="emoji" aria-hidden>{i?.emoji ?? '🏷️'}</span>
      <div>
        <a href={p.lien} target="_blank" rel="noreferrer"><strong>{p.nom}</strong></a>
        <span className="promo-detail">{[p.enseigne, p.marque === p.enseigne ? null : p.marque, p.quantite].filter(Boolean).join(' · ')}</span>
        <span className="promo-date">{p.fin ? `${p.debut && enDate(p.debut) > new Date() ? `Du ${court(p.debut)} au` : "Jusqu'au"} ${court(p.fin)}` : `Vu le ${court(p.vuLe!)}${p.ville ? ` à ${p.ville}` : ''}`}</span>
      </div>
      <div className="promo-prix">
        <b>{euros(p.prix)}</b>
        {p.prixAvant && <s>{euros(p.prixAvant)}</s>}
        {p.remise !== null && p.remise >= 5 ? <em>−{p.remise} %</em> : null}
        {p.etiquette && <small>{p.etiquette}</small>}
      </div>
      <button className="bouton-icone" aria-label={`Ajouter ${p.nom} aux courses`} onClick={() => {
        const n = ajouterCourses([{ nom: i?.nom ?? p.nom, ref: p.ref }]);
        prevenir({ texte: n ? `${i?.nom ?? p.nom} : ajouté aux courses.` : 'Déjà dans la liste.' });
      }}><ShoppingBasket aria-hidden /></button>
    </li>
  );
}
