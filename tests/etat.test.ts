// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ajouterJours, ecart, estimerPeremption, jour, libelleReste, niveau } from '../src/domaine/fraicheur';
import * as magasin from '../src/etat';
import { preparerRappels } from '../src/natif/rappels';

beforeEach(async () => { localStorage.clear(); magasin.toutEffacer(); await magasin.sauvegardeTerminee(); });

describe('dates', () => {
  it('compte en jours, même aux changements d\'heure et d\'année', () => {
    expect(ecart('2026-03-30', '2026-03-28')).toBe(2);
    expect(ecart('2026-10-26', '2026-10-24')).toBe(2);
    expect(ajouterJours('2026-12-31', 1)).toBe('2027-01-01');
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('classe et nomme', () => {
    expect([-1, 0, 2, 3, 5, 6].map(niveau)).toEqual(['perime', 'urgent', 'urgent', 'bientot', 'bientot', 'ok']);
    expect(libelleReste(1)).toBe('Demain');
  });
  it('estime selon l\'endroit', () => {
    expect(estimerPeremption('poulet', 'frigo', '2026-12-24')).toBe('2026-12-26');
    expect(estimerPeremption('poulet', 'congelo', '2026-12-24')).toBe('2027-03-24');
    expect(estimerPeremption(null, 'placard')).toBeNull();
  });
});

describe('état', () => {
  it('ajoute, sort, puis annule', () => {
    const [a] = magasin.ajouterProduits([{ nom: 'courgettes' }, { nom: '  ' }]);
    expect(magasin.lireEtat().produits).toHaveLength(1);
    expect(a).toMatchObject({ ref: 'courgette', nom: 'Courgettes', lieu: 'frigo' });
    const annuler = magasin.sortir([a!.id], 'jete');
    expect(magasin.lireEtat().journal).toEqual([{ date: jour(), nom: 'Courgettes', type: 'jete' }]);
    annuler();
    expect(magasin.lireEtat()).toMatchObject({ journal: [], produits: [{ id: a!.id }] });
  });

  it('évite les doublons de courses et range ce qui est coché', () => {
    expect(magasin.ajouterCourses([{ nom: 'Lait' }, { nom: 'lait entier' }, { nom: 'Éponge' }])).toBe(2);
    magasin.cocher(magasin.lireEtat().courses[0]!.id);
    expect(magasin.rangerCourses()).toBe(1);
    expect(magasin.lireEtat().produits[0]).toMatchObject({ ref: 'lait', peremption: ajouterJours(jour(), 4) });
    expect(magasin.lireEtat().courses.map((c) => c.nom)).toEqual(['Éponge']);
  });

  it('annule une recette cuisinée', () => {
    const [a] = magasin.ajouterProduits([{ nom: 'riz' }]);
    const annuler = magasin.noterCuisinee('risotto', [a!.id]);
    expect(magasin.lireEtat()).toMatchObject({ produits: [], cuisinees: [{ id: 'risotto' }] });
    annuler();
    expect(magasin.lireEtat().cuisinees).toEqual([]);
    expect(magasin.lireEtat().produits).toHaveLength(1);
  });

  it('enregistre dans l\'ordre et relit', async () => {
    magasin.ajouterProduits([{ nom: 'riz' }]);
    magasin.regler({ portions: 4 });
    await magasin.sauvegardeTerminee();
    const relu = magasin.relire(JSON.parse(localStorage.getItem('larder')!));
    expect(relu).toEqual(magasin.lireEtat());
  });

  it('prévient si le stockage est plein', async () => {
    const alerte = vi.fn();
    magasin.signalerErreurs(alerte);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('plein'); });
    magasin.regler({ portions: 3 });
    await magasin.sauvegardeTerminee();
    expect(alerte).toHaveBeenCalledOnce();
    magasin.signalerErreurs(() => {});
  });

  it('refuse un fichier étranger et nettoie un fichier abîmé', () => {
    expect(() => magasin.relire({ bonjour: 1 })).toThrow();
    const sale = magasin.relire({
      version: 1,
      produits: [{ id: 'a', ref: 'inconnu', nom: 'X', quantite: '', lieu: 'frigo', peremption: null }, { id: 2 }, { id: 'b', nom: 'Y', quantite: '', lieu: 'cave', peremption: null }],
      foyer: [{ id: 'z', nom: 'Z', regimes: ['carnivore'] }],
      reglages: { portions: 900, departement: '<b>' },
    });
    expect(sale.produits).toEqual([expect.objectContaining({ id: 'a', ref: null })]);
    expect(sale.foyer[0]).toMatchObject({ regimes: [], allergies: [], present: true });
    expect(sale.reglages).toMatchObject({ portions: 2, departement: '' });
  });
});

it('prépare des rappels utiles, jamais dans le passé', () => {
  const matin = new Date(2026, 11, 24, 9);
  const produit = (nom: string, peremption: string) => ({ id: nom, ref: null, nom, quantite: '', lieu: 'frigo' as const, ajout: '2026-12-20', peremption });
  const r = preparerRappels([produit('Poulet', '2026-12-25'), produit('Riz', '2027-12-25')], 18, matin);
  expect(r.map((x) => x.at.getDate())).toEqual([24, 25]);
  expect(r[0]!.body).toContain('poulet');
  expect(preparerRappels([produit('Poulet', '2026-12-24')], 18, new Date(2026, 11, 24, 19))).toEqual([]);
});
