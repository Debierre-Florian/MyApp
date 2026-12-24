import { App as AppNative } from '@capacitor/app';
import { BookOpen, House, Plus, Refrigerator, Settings, ShoppingBasket, Tag } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { Ajout } from './composants/Ajout';
import { ContexteUi, type Avis } from './composants/ui';
import { Logo } from './composants/Logo';
import { Accueil } from './ecrans/Accueil';
import { Courses } from './ecrans/Courses';
import { Frigo } from './ecrans/Frigo';
import { FicheRecette } from './ecrans/FicheRecette';
import { Promos } from './ecrans/Promos';
import { Recettes } from './ecrans/Recettes';
import { Reglages } from './ecrans/Reglages';
import { signalerErreurs, useEtat } from './etat';
import { programmerRappels } from './natif/rappels';
import { estNatif } from './natif/stockage';

const Vitrine = lazy(() => import('./ecrans/Vitrine').then((m) => ({ default: m.Vitrine })));

const NAV = [
  { vers: '/', nom: 'Accueil', Icone: House },
  { vers: '/frigo', nom: 'Frigo', Icone: Refrigerator },
  { vers: '/recettes', nom: 'Recettes', Icone: BookOpen },
  { vers: '/courses', nom: 'Courses', Icone: ShoppingBasket },
  { vers: '/promos', nom: 'Promos', Icone: Tag },
];

export function App() {
  const { demarre, produits, reglages, courses } = useEtat();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [ajout, setAjout] = useState(false);
  const [avis, setAvis] = useState<Avis | null>(null);
  const minuterie = useRef(0);

  const prevenir = useCallback((a: Avis) => {
    window.clearTimeout(minuterie.current);
    setAvis(a);
    minuterie.current = window.setTimeout(() => setAvis(null), 7000);
  }, []);
  const ui = useMemo(() => ({ prevenir, ouvrirAjout: () => setAjout(true) }), [prevenir]);

  useEffect(() => signalerErreurs((texte) => prevenir({ texte })), [prevenir]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    void programmerRappels(produits, reglages.rappels, reglages.heure).catch(() => {});
  }, [produits, reglages.rappels, reglages.heure]);

  // Bouton « retour » d'Android : ferme la fenêtre ouverte, sinon revient en arrière, sinon quitte.
  useEffect(() => {
    if (!estNatif) return;
    const ecoute = AppNative.addListener('backButton', () => {
      const ouverte = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
      if (ouverte) ouverte.dispatchEvent(new Event('cancel', { cancelable: true }));
      else if (window.location.hash.replace('#', '') in { '': 1, '/': 1 }) void AppNative.exitApp();
      else void navigate(-1);
    });
    return () => { void ecoute.then((e) => e.remove()); };
  }, [navigate]);

  const aAcheter = courses.filter((c) => !c.fait).length;
  const vitrine = pathname === '/decouvrir' || (pathname === '/' && !demarre);

  return (
    <ContexteUi value={ui}>
      <a className="evitement" href="#contenu" onClick={(e) => { e.preventDefault(); document.getElementById('contenu')?.focus(); }}>Aller au contenu</a>
      {vitrine ? (
        <Suspense fallback={null}><Vitrine /></Suspense>
      ) : (
        <div className="cadre">
          <header className="barre">
            <Link to="/" className="barre-logo" aria-label="Larder, accueil"><Logo /></Link>
            <nav className="menu" aria-label="Principal">
              {NAV.map(({ vers, nom, Icone }) => (
                <NavLink key={vers} to={vers} end={vers === '/'} className="menu-lien">
                  <Icone aria-hidden />
                  <span>{nom}</span>
                  {vers === '/courses' && aAcheter > 0 && <b className="pastille" aria-label={`${aAcheter} à acheter`}>{aAcheter}</b>}
                </NavLink>
              ))}
            </nav>
            <div className="barre-actions">
              <button className="bouton principal" onClick={() => setAjout(true)}><Plus aria-hidden /> Ajouter</button>
              <NavLink to="/reglages" className="bouton-icone" aria-label="Réglages"><Settings aria-hidden /></NavLink>
            </div>
          </header>
          <main id="contenu" tabIndex={-1}>
            <Routes>
              <Route path="/" element={<Accueil />} />
              <Route path="/frigo" element={<Frigo />} />
              <Route path="/recettes" element={<Recettes />} />
              <Route path="/recettes/:id" element={<FicheRecette />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="/promos" element={<Promos />} />
              <Route path="/reglages" element={<Reglages />} />
              <Route path="*" element={<div className="vide"><h1>Cette page n'existe pas</h1><Link className="bouton principal" to="/">Retour à l'accueil</Link></div>} />
            </Routes>
          </main>
        </div>
      )}
      {ajout && <Ajout fermer={() => setAjout(false)} />}
      <div className="avis-zone" role="status">
        {avis && (
          <div className="avis">
            <span>{avis.texte}</span>
            {avis.action && <button onClick={() => { avis.action!.faire(); setAvis(null); }}>{avis.action.nom}</button>}
          </div>
        )}
      </div>
    </ContexteUi>
  );
}
