import { describe, expect, it } from 'vitest';
import { ingredientSur } from '../src/domaine/catalogue';
import { ajouterJours, type Produit } from '../src/domaine/fraicheur';
import { duree, ecrireQuantite, interditsDuFoyer, lireLigne, proposer, recette, RECETTES, saisonDe, toutProposer, TYPES, type Personne } from '../src/domaine/recettes';

const J = '2026-12-24';
const p = (ref: string, dans = 10): Produit => ({ id: ref, ref, nom: ref, quantite: '', lieu: 'frigo', ajout: J, peremption: ajouterJours(J, dans) });
const personne = (x: Partial<Personne>): Personne => ({ id: '1', nom: 'A', regimes: [], allergies: [], exclus: [], present: true, ...x });
const rien = interditsDuFoyer([]);

describe('base de recettes', () => {
  it('est cohérente', () => {
    expect(RECETTES.length).toBeGreaterThanOrEqual(80);
    expect(new Set(RECETTES.map((r) => r.id)).size).toBe(RECETTES.length);
    for (const r of RECETTES) {
      expect(TYPES, r.id).toHaveProperty(r.type);
      expect(duree(r), r.id).toBeGreaterThan(0);
      expect(r.portions, r.id).toBeGreaterThan(0);
      expect(r.etapes.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.etapes.every((e) => /[.!]$/.test(e)), r.id).toBe(true);
      expect(new Set(r.lignes.map((l) => l.options[0])).size, r.id).toBe(r.lignes.length);
      for (const l of r.lignes) if (!ingredientSur(l.options[0]!).toujoursLa) expect(l.quantite, `${r.id} ${l.options[0]}`).not.toBeNull();
    }
  });

  it('refuse un ingrédient inconnu ou mal écrit', () => {
    expect(() => lireLigne('licorne 200 g')).toThrow('licorne');
    expect(() => lireLigne('200 g de riz')).toThrow('mal écrit');
    expect(lireLigne('creme/yaourt 20 cl ?')).toEqual({ options: ['creme', 'yaourt'], quantite: 20, unite: 'cl', facultatif: true });
  });
});

describe('propositions', () => {
  const omelette = recette('omelette-champignons')!;

  it('signale ce qui manque et ce qui presse', () => {
    const r = proposer(omelette, [p('oeuf'), p('champignon', 1)], rien, J)!;
    expect(r.manquants.map((l) => l.choisi.id)).toEqual(['beurre']);
    expect(r.aSauver.map((x) => x.ref)).toEqual(['champignon']);
  });

  it('remplace par ce qui est disponible', () => {
    const r = proposer(recette('gratin-courgettes')!, [p('courgette'), p('oeuf'), p('yaourt'), p('chevre'), p('ail')], rien, J)!;
    expect(r.manquants).toEqual([]);
    expect(r.lignes.find((l) => l.choisi.id === 'yaourt')?.remplace?.id).toBe('creme');
  });

  it('fait passer devant une recette qui sauve un produit', () => {
    const base = [p('oeuf', 15), p('beurre', 30), p('pates', 200), p('epinard', 0), p('chevre', 9), p('ail', 20), p('champignon', 9)];
    expect(toutProposer(base, rien, J)[0]!.recette.id).toBe('pates-epinards-chevre');
  });

  it("ne met pas en avant une recette sans son ingrédient principal", () => {
    const trois = toutProposer([p('carotte'), p('riz', 300)], rien, J).slice(0, 3);
    for (const v of trois) expect(v.lignes[0]!.dispo, v.recette.id).toBe(true);
  });

  it("n'utilise pas une viande dépassée, mais tolère un légume de la veille", () => {
    expect(proposer(recette('poulet-moutarde')!, [p('poulet', -1)], rien, J)!.utilises).toEqual([]);
    expect(proposer(omelette, [p('champignon', -1)], rien, J)!.utilises).toHaveLength(1);
  });

  it('respecte régimes et allergies de tout le foyer présent', () => {
    const non = interditsDuFoyer([personne({ regimes: ['vegetarien'] }), personne({ allergies: ['oeuf', 'coque'] }), personne({ regimes: ['vegan'], present: false })]);
    const vues = toutProposer([], non, J);
    expect(vues.length).toBeGreaterThan(15);
    for (const v of vues) for (const l of v.lignes) {
      for (const c of l.choisi.contient ?? []) expect(['viande', 'porc', 'poisson', 'crustace', 'mollusque', 'oeuf', 'coque'], `${v.recette.id} ${l.choisi.id}`).not.toContain(c);
    }
    expect(vues.some((v) => v.recette.id === 'omelette-champignons')).toBe(false);
  });

  it('laisse de quoi manger à chaque régime', () => {
    for (const r of ['vegan', 'vegetarien', 'pescetarien', 'sans-porc'] as const)
      expect(toutProposer([], interditsDuFoyer([personne({ regimes: [r] })]), J).length, r).toBeGreaterThan(12);
  });

  it('ne compte pas deux fois le même produit', () => {
    for (const v of toutProposer(['oeuf', 'courgette', 'emmental', 'tomate'].map((x) => p(x)), rien, J))
      expect(new Set(v.utilises.map((x) => x.id)).size).toBe(v.utilises.length);
  });
});

it('écrit des quantités lisibles', () => {
  const q = (t: string, f = 1) => ecrireQuantite(lireLigne(t), f);
  expect(q('riz 150 g', 2)).toBe('300 g');
  expect(q('riz 800 g', 2)).toBe('1,6 kg');
  expect(q('lait 60 cl', 2)).toBe('1,2 l');
  expect(q('citron 0.5')).toBe('½');
  expect(q('ail 1 gousse', 2)).toBe('2 gousses');
  expect(q('oeuf 3', 0.5)).toBe('1½');
});

it('connaît les saisons', () => {
  expect(['2026-01-05', '2026-04-05', '2026-07-05', '2026-10-05', '2026-12-05'].map((d) => saisonDe(new Date(`${d}T12:00`)))).toEqual(['hiver', 'printemps', 'ete', 'automne', 'hiver']);
});
