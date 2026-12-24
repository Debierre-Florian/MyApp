import { Download, Trash2, Upload, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ChampIngredient } from '../composants/ChampIngredient';
import { Compteur, Fenetre, Puce, useTitre, useUi } from '../composants/ui';
import { ingredient } from '../domaine/catalogue';
import { ALLERGENES, REGIMES, type Personne, type Regime } from '../domaine/recettes';
import { importer, lireEtat, nouvellePersonne, regler, reglerFoyer, toutEffacer, useEtat } from '../etat';
import { autoriserRappels } from '../natif/rappels';
import { estNatif } from '../natif/stockage';

const basculer = <T,>(liste: T[], v: T) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

export function Reglages() {
  useTitre('Réglages');
  const { prevenir } = useUi();
  const { foyer, reglages } = useEtat();
  const [effacer, setEffacer] = useState(false);
  const [restaurer, setRestaurer] = useState(false);
  const modifier = (p: Personne) => reglerFoyer(foyer.map((x) => (x.id === p.id ? p : x)));

  const activerRappels = async () => {
    if (reglages.rappels) { regler({ rappels: false }); return; }
    if (await autoriserRappels()) regler({ rappels: true });
    else prevenir({ texte: "Autorisez les notifications de Larder dans les réglages du téléphone, puis réessayez." });
  };

  const exporter = async () => {
    const contenu = JSON.stringify(lireEtat());
    if (estNatif) {
      try {
        await navigator.clipboard.writeText(contenu);
        prevenir({ texte: 'Sauvegarde copiée. Collez-la dans un message ou une note.' });
      } catch { prevenir({ texte: 'La copie a échoué.' }); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
    a.download = 'larder-sauvegarde.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="page-reglages">
      <header className="titre"><h1>Réglages</h1></header>

      <section>
        <h2>Qui mange ici ?</h2>
        <p className="note">Les recettes respectent les régimes et allergies de toutes les personnes présentes.</p>
        {foyer.map((p) => <FichePersonne key={p.id} p={p} modifier={modifier} retirer={() => reglerFoyer(foyer.filter((x) => x.id !== p.id))} />)}
        <button className="bouton" onClick={() => reglerFoyer([...foyer, nouvellePersonne(foyer.length ? `Personne ${foyer.length + 1}` : 'Moi')])}><UserPlus aria-hidden /> Ajouter une personne</button>
      </section>

      <section>
        <h2>Cuisine</h2>
        <div className="reglage"><span>Portions par défaut</span><Compteur nom="Portions par défaut" valeur={reglages.portions} changer={(portions) => regler({ portions })} /></div>
      </section>

      <section>
        <h2>Rappels</h2>
        {estNatif ? (
          <>
            <label className="reglage"><span>Me prévenir la veille et le jour même</span><input type="checkbox" className="interrupteur" checked={reglages.rappels} onChange={() => void activerRappels()} /></label>
            {reglages.rappels && <label className="reglage"><span>À quelle heure</span><select value={reglages.heure} onChange={(e) => regler({ heure: Number(e.target.value) })}>{Array.from({ length: 17 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{h} h</option>)}</select></label>}
          </>
        ) : <p className="note">Les rappels fonctionnent dans l'application Android ou iPhone. Un site ne peut pas vous prévenir une fois fermé.</p>}
      </section>

      <section>
        <h2>Mes données</h2>
        <p className="note">Tout reste sur cet appareil, sans compte. Pour passer sur un autre, enregistrez une sauvegarde puis restaurez-la là-bas.</p>
        <div className="fiche-actions">
          <button className="bouton" onClick={() => void exporter()}><Download aria-hidden /> Sauvegarder</button>
          <button className="bouton" onClick={() => setRestaurer(true)}><Upload aria-hidden /> Restaurer</button>
          <button className="bouton danger" onClick={() => setEffacer(true)}><Trash2 aria-hidden /> Tout effacer</button>
        </div>
      </section>

      <section>
        <h2>À propos</h2>
        <p className="note">Larder {__VERSION__}. Aucune intelligence artificielle, aucune publicité, aucun suivi. Produits scannés et prix relevés : Open Food Facts et Open Prices, licence ODbL. <Link to="/decouvrir">Voir la présentation</Link></p>
      </section>

      {effacer && (
        <Fenetre titre="Tout effacer ?" fermer={() => setEffacer(false)} pied={<><button className="bouton" onClick={() => setEffacer(false)}>Garder mes données</button><button className="bouton danger" onClick={() => { toutEffacer(); setEffacer(false); prevenir({ texte: 'Toutes vos données ont été effacées.' }); }}>Tout effacer</button></>}>
          <p>Frigo, courses, favoris et réglages seront supprimés de cet appareil. Sans sauvegarde, rien ne pourra être récupéré.</p>
        </Fenetre>
      )}
      {restaurer && <Restaurer fermer={() => setRestaurer(false)} />}
    </div>
  );
}

function Restaurer({ fermer }: { fermer: () => void }) {
  const { prevenir } = useUi();
  const [texte, setTexte] = useState('');
  const [erreur, setErreur] = useState('');
  const valider = () => {
    try {
      importer(texte);
      prevenir({ texte: 'Sauvegarde restaurée.' });
      fermer();
    } catch { setErreur("Ce contenu n'est pas une sauvegarde Larder. Vos données n'ont pas changé."); }
  };
  return (
    <Fenetre titre="Restaurer une sauvegarde" fermer={fermer} pied={<button className="bouton principal large" disabled={!texte.trim()} onClick={valider}>Remplacer mes données</button>}>
      <div className="champs une">
        <label>Choisir le fichier<input type="file" accept=".json,application/json" onChange={(e) => void e.target.files?.[0]?.text().then(setTexte)} /></label>
        <label>Ou coller le texte copié<textarea rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} /></label>
      </div>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
    </Fenetre>
  );
}

function FichePersonne({ p, modifier, retirer }: { p: Personne; modifier: (p: Personne) => void; retirer: () => void }) {
  return (
    <details className="personne">
      <summary><strong>{p.nom || 'Sans nom'}</strong><span>{[...p.regimes.map((r) => REGIMES[r].nom), ...p.allergies.map((a) => `sans ${ALLERGENES[a]?.toLowerCase()}`)].join(', ') || 'Mange de tout'}</span></summary>
      <div className="champs une">
        <label>Prénom<input value={p.nom} maxLength={30} onChange={(e) => modifier({ ...p, nom: e.target.value })} /></label>
        <label className="reglage"><span>Mange à la maison en ce moment</span><input type="checkbox" className="interrupteur" checked={p.present} onChange={() => modifier({ ...p, present: !p.present })} /></label>
      </div>
      <h3>Régime</h3>
      <div className="puces">{(Object.keys(REGIMES) as Regime[]).map((r) => <Puce key={r} actif={p.regimes.includes(r)} onClick={() => modifier({ ...p, regimes: basculer(p.regimes, r) })}>{REGIMES[r].nom}</Puce>)}</div>
      <h3>Allergies</h3>
      <div className="puces">{Object.entries(ALLERGENES).map(([a, nom]) => <Puce key={a} actif={p.allergies.includes(a)} onClick={() => modifier({ ...p, allergies: basculer(p.allergies, a) })}>{nom}</Puce>)}</div>
      <h3>N'aime pas</h3>
      <div className="puces">{p.exclus.map((e) => <Puce key={e} actif onClick={() => modifier({ ...p, exclus: basculer(p.exclus, e) })}>{ingredient(e)?.nom} ✕</Puce>)}</div>
      <ChampIngredient label="Ajouter un ingrédient à éviter" choisir={(c) => modifier({ ...p, exclus: [...new Set([...p.exclus, ...c.flatMap((x) => (x.ref ? [x.ref] : []))])] })} />
      <button className="bouton danger petit" onClick={retirer}>Retirer {p.nom || 'cette personne'}</button>
    </details>
  );
}
