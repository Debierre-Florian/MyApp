import { Clock, Heart } from 'lucide-react';
import { Link } from 'react-router';
import { duree, type Proposition } from '../domaine/recettes';
import { joursRestants, libelleReste } from '../domaine/fraicheur';

/** Les trois ingrédients qui font la recette servent d'illustration. */
export function Vignette({ p }: { p: Proposition }) {
  const vus = new Set<string>();
  const emojis = p.lignes.filter((l) => !l.choisi.toujoursLa && !l.facultatif && !vus.has(l.choisi.emoji) && vus.add(l.choisi.emoji)).slice(0, 3);
  return <span className={`vignette ${p.recette.type}`} aria-hidden>{emojis.map((l) => <i key={l.choisi.id}>{l.choisi.emoji}</i>)}</span>;
}

export function resume(p: Proposition): string {
  const n = p.manquants.length;
  if (!n) return 'Vous avez tout';
  const noms = p.manquants.slice(0, 2).map((l) => l.choisi.nom.toLowerCase()).join(', ');
  return n <= 2 ? `Il manque : ${noms}` : `Il manque ${n} ingrédients`;
}

export function CarteRecette({ p, favori }: { p: Proposition; favori?: boolean }) {
  const urgent = p.aSauver[0];
  return (
    <Link className="carte-recette" to={`/recettes/${p.recette.id}`}>
      <Vignette p={p} />
      <span className="carte-texte">
        <strong>{p.recette.nom}</strong>
        <span className="carte-infos"><Clock aria-hidden /> {duree(p.recette)} min{favori && <Heart className="plein" aria-label="Favori" />}</span>
        <span className={p.manquants.length ? 'manque' : 'complet'}>{resume(p)}</span>
        {urgent && <span className="sauve">Pour finir : {urgent.nom.toLowerCase()} ({libelleReste(joursRestants(urgent)).toLowerCase()})</span>}
      </span>
    </Link>
  );
}
