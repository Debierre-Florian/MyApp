import { BookOpen, Check, Snowflake, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ingredient, LIEUX, type Lieu } from '../domaine/catalogue';
import { joursRestants, libelleReste, type Produit } from '../domaine/fraicheur';
import { congeler, modifierProduit, sortir } from '../etat';
import { Fenetre, useUi } from './ui';

const FRAGILES = ['viande', 'poisson', 'crustace', 'mollusque'];

export function FicheProduit({ produit: p, fermer }: { produit: Produit; fermer: () => void }) {
  const { prevenir } = useUi();
  const navigate = useNavigate();
  const [nom, setNom] = useState(p.nom);
  const i = ingredient(p.ref);
  const depasse = joursRestants(p) < 0;
  const fragile = i?.contient?.some((c) => FRAGILES.includes(c));

  const finir = (type: 'mange' | 'jete') => {
    const annuler = sortir([p.id], type);
    prevenir({ texte: type === 'mange' ? `${p.nom} : mangé, bien joué.` : `${p.nom} : jeté.`, action: { nom: 'Annuler', faire: annuler } });
    fermer();
  };

  return (
    <Fenetre titre={p.nom} fermer={fermer}>
      <p className="fiche-etat"><span className="emoji" aria-hidden>{i?.emoji ?? '📦'}</span>{p.peremption ? <>{depasse ? 'Date dépassée' : 'À finir'} : <strong>{libelleReste(joursRestants(p)).toLowerCase()}</strong></> : 'Pas de date suivie'}</p>
      {depasse && (
        <p className="alerte">{fragile
          ? 'Date dépassée pour un produit fragile : mieux vaut le jeter.'
          : "Date dépassée. Regardez l'emballage : « à consommer jusqu'au » se jette, « à consommer de préférence avant » peut encore se manger si l'aspect et l'odeur sont normaux."}</p>
      )}
      <div className="fiche-actions">
        <button className="bouton principal" onClick={() => finir('mange')}><Check aria-hidden /> Mangé</button>
        <button className="bouton" onClick={() => finir('jete')}><Trash2 aria-hidden /> Jeté</button>
        {p.lieu !== 'congelo' && !depasse && <button className="bouton" onClick={() => { congeler(p.id); prevenir({ texte: `${p.nom} est au congélateur.` }); fermer(); }}><Snowflake aria-hidden /> Congeler</button>}
        {i && !depasse && <button className="bouton" onClick={() => { fermer(); void navigate(`/recettes?avec=${i.id}`); }}><BookOpen aria-hidden /> Recettes</button>}
      </div>
      <div className="champs">
        <label>Nom<input value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} onBlur={() => { if (nom.trim()) modifierProduit(p.id, { nom: nom.trim() }); else setNom(p.nom); }} /></label>
        <label>Quantité<input value={p.quantite} maxLength={30} placeholder="Ex. 500 g" onChange={(e) => modifierProduit(p.id, { quantite: e.target.value })} /></label>
        <label>Rangé dans
          <select value={p.lieu} onChange={(e) => modifierProduit(p.id, { lieu: e.target.value as Lieu })}>
            {Object.entries(LIEUX).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </label>
        <label>À finir avant le<input type="date" value={p.peremption ?? ''} onChange={(e) => modifierProduit(p.id, { peremption: e.target.value || null })} /></label>
      </div>
    </Fenetre>
  );
}
