import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource-variable/figtree/index.css';
import './styles/base.css';
import './styles/ecrans.css';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { App } from './App';
import { charger } from './etat';
import { estNatif } from './natif/stockage';

await charger();
createRoot(document.getElementById('racine')!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);

if (!estNatif && import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
