import { createElement } from 'react';
import type { ChoixDateProps } from './ChoixDate';

const enTexte = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Champ date du navigateur. La saisie est validée en quittant le champ ou avec Entrée. */
export default function ChoixDate({ value, onChange, onClose }: ChoixDateProps) {
  const valider = (texte: string) => {
    const [a, m, j] = texte.split('-').map(Number);
    if (a >= 2000 && texte !== enTexte(value)) onChange(new Date(a, m - 1, j, 12));
    onClose();
  };
  return createElement('input', {
    type: 'date',
    autoFocus: true,
    defaultValue: enTexte(value),
    'aria-label': 'Date de péremption',
    onBlur: (e: { target: { value: string } }) => valider(e.target.value),
    onKeyDown: (e: { key: string; currentTarget: { blur: () => void } }) => {
      if (e.key === 'Enter') e.currentTarget.blur();
      if (e.key === 'Escape') onClose();
    },
    style: { fontSize: 16, padding: 6, margin: 8 },
  });
}
