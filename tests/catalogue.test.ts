import { describe, expect, it } from 'vitest';
import { INGREDIENTS, LIEUX, normaliser, RAYONS, suggerer, trouverDansLibelle, trouverIngredient } from '../src/domaine/catalogue';

describe('catalogue', () => {
  it('est complet et sans doublon', () => {
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    for (const i of INGREDIENTS) {
      expect(i.id, i.id).toMatch(/^[a-z-]+$/);
      expect(RAYONS, i.id).toHaveProperty(i.rayon);
      expect(LIEUX, i.id).toHaveProperty(i.lieu);
      expect(i.nom && i.emoji && i.unite, i.id).toBeTruthy();
      expect(i.jours > 0 || i.toujoursLa, i.id).toBe(true);
    }
  });

  it('retrouve chaque ingrédient par son propre nom', () => {
    for (const i of INGREDIENTS) expect(trouverIngredient(i.nom)?.id, i.nom).toBe(i.id);
  });

  it.each([
    ['3 œufs', 'oeuf'], ['Tomates cerises', 'tomate'], ['pommes de terre', 'pomme-de-terre'], ['Pommes', 'pomme'],
    ['blanc de poulet', 'poulet'], ['lait de coco', 'lait-coco'], ['volaille', 'poulet'], ['poireaux', 'poireau'],
    ['Riz arborio', 'riz-rond'], ['noix de cajou', 'noix'], ['haricots verts', 'haricot-vert'],
  ])('comprend « %s »', (texte, id) => expect(trouverIngredient(texte)?.id).toBe(id));

  it('ne devine pas', () => {
    expect(trouverIngredient('pile électrique')).toBeUndefined();
    expect(normaliser('Bœuf HACHÉ')).toBe('boeuf hache');
  });

  it.each([
    ["2 Bavettes d'aloyau", 'steak'], ['Jambon supérieur sans nitrite', 'jambon'], ['Tomme de montagne', 'comte'],
    ["Menguy's Beurre de cacahuètes crunchy", 'cacahuete'], ['Yaourt au lait entier', 'yaourt'], ['Patates douces', 'patate-douce'],
    ['Coca-cola sans sucres', undefined], ['Sauce pommes frites', undefined], ['14 pains au chocolat', undefined],
    ['Chips saveur poulet', undefined], ['Pur Jus De Pomme', undefined], ["Jus d'orange", 'jus-orange'], ['Café grains Pérou', undefined],
  ])('lit le libellé de promo « %s »', (texte, id) => expect(trouverDansLibelle(texte)?.id).toBe(id));

  it('propose pendant la saisie', () => {
    expect(suggerer('cour').map((i) => i.id)).toEqual(expect.arrayContaining(['courge', 'courgette']));
    expect(suggerer('vinaigre')).toEqual([]);
  });
});
