import { Search } from 'lucide-react';
import { useId, useState } from 'react';
import { suggerer } from '../domaine/catalogue';

interface Props {
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** ref vaut undefined si le nom a été saisi librement. */
  choisir: (choix: { nom: string; ref?: string }[]) => void;
}

/** Saisie avec propositions. « tomates, riz, 3 œufs » ajoute trois produits d'un coup. */
export function ChampIngredient({ label, placeholder, autoFocus, choisir }: Props) {
  const [texte, setTexte] = useState('');
  const [actif, setActif] = useState(-1);
  const id = useId();
  const plusieurs = /[,;\n]/.test(texte);
  const propositions = plusieurs ? [] : suggerer(texte);

  const valider = (choix: { nom: string; ref?: string }[]) => {
    const propres = choix.filter((c) => c.nom.trim());
    if (propres.length) choisir(propres);
    setTexte('');
    setActif(-1);
  };
  const validerTexte = () => valider(texte.split(/[,;\n]+/).map((nom) => ({ nom: nom.trim() })));

  return (
    <div className="champ-ingredient">
      <label htmlFor={id}>{label}</label>
      <div className="champ-ligne">
        <Search aria-hidden />
        <input
          id={id}
          value={texte}
          placeholder={placeholder}
          data-focus={autoFocus || undefined}
          autoComplete="off"
          enterKeyHint="done"
          role="combobox"
          aria-expanded={propositions.length > 0}
          aria-controls={`${id}-liste`}
          aria-activedescendant={actif >= 0 ? `${id}-${actif}` : undefined}
          onChange={(e) => { setTexte(e.target.value); setActif(-1); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && propositions.length) { e.preventDefault(); setActif((actif + 1) % propositions.length); }
            else if (e.key === 'ArrowUp' && propositions.length) { e.preventDefault(); setActif((actif <= 0 ? propositions.length : actif) - 1); }
            else if (e.key === 'Escape' && texte) { e.preventDefault(); e.stopPropagation(); setTexte(''); }
            else if (e.key === 'Enter') {
              e.preventDefault();
              const p = propositions[actif];
              if (p) valider([{ nom: p.nom, ref: p.id }]);
              else validerTexte();
            }
          }}
        />
        {texte.trim() && <button type="button" className="champ-ok" onClick={validerTexte}>Ajouter</button>}
      </div>
      {propositions.length > 0 && (
        <ul id={`${id}-liste`} role="listbox" aria-label="Propositions">
          {propositions.map((p, i) => (
            <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === actif} onMouseDown={(e) => e.preventDefault()} onClick={() => valider([{ nom: p.nom, ref: p.id }])}>
              <span aria-hidden>{p.emoji}</span> {p.nom}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
