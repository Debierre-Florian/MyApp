import { X } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react';

export interface Avis { texte: string; action?: { nom: string; faire: () => void } }
interface Ui { prevenir: (a: Avis) => void; ouvrirAjout: () => void }

export const ContexteUi = createContext<Ui>({ prevenir: () => {}, ouvrirAjout: () => {} });
export const useUi = () => useContext(ContexteUi);

export function useTitre(titre: string) {
  useEffect(() => { document.title = `${titre} | Larder`; }, [titre]);
}

/** Fenêtre : glisse du bas sur téléphone, centrée sur ordinateur. */
export function Fenetre({ titre, fermer, children, pied }: { titre: string; fermer: () => void; children: ReactNode; pied?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    d.querySelector<HTMLElement>('[data-focus]')?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="fenetre"
      aria-labelledby={id}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); fermer(); } }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}
    >
      <div className="fenetre-corps">
        <header>
          <h2 id={id}>{titre}</h2>
          <button className="bouton-icone" onClick={fermer} aria-label="Fermer"><X aria-hidden /></button>
        </header>
        <div className="fenetre-contenu">{children}</div>
        {pied && <footer>{pied}</footer>}
      </div>
    </dialog>
  );
}

export function Puce({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="puce" aria-pressed={actif} onClick={onClick}>{children}</button>;
}

export function Compteur({ valeur, min = 1, max = 12, nom, changer }: { valeur: number; min?: number; max?: number; nom: string; changer: (n: number) => void }) {
  return (
    <div className="compteur" role="group" aria-label={nom}>
      <button type="button" onClick={() => changer(valeur - 1)} disabled={valeur <= min} aria-label="Moins">−</button>
      <output aria-live="polite">{valeur}</output>
      <button type="button" onClick={() => changer(valeur + 1)} disabled={valeur >= max} aria-label="Plus">+</button>
    </div>
  );
}
