import type { AnalyseResult } from './api';

export const RESULTAT_DEMO: AnalyseResult = {
  detectedIngredients: ['tomates', 'pâtes', 'œuf'],
  recipes: [
    {
      name: 'Spaghetti à la carbonara',
      time: '20 min',
      difficulty: 'Facile',
      emoji: '🍝',
      description: 'Un classique italien crémeux avec une sauce dorée aux lardons et parmesan.',
      ingredients: ['pâtes', 'œuf', 'lardons', 'parmesan', 'ail', 'poivre noir'],
      steps: [
        { step: 1, instruction: 'Faire cuire les pâtes dans une grande casserole d\'eau bouillante salée selon les indications du paquet.' },
        { step: 2, instruction: 'Faire revenir les lardons avec l\'ail émincé dans une poêle sans matière grasse jusqu\'à ce qu\'ils soient dorés.' },
        { step: 3, instruction: 'Dans un bol, battre les œufs avec le parmesan râpé et une généreuse pincée de poivre noir.' },
        { step: 4, instruction: 'Égoutter les pâtes en réservant une louche d\'eau de cuisson.' },
        { step: 5, instruction: 'Hors du feu, mélanger les pâtes chaudes avec les lardons puis verser le mélange œuf-parmesan en remuant rapidement. Ajouter un peu d\'eau de cuisson pour une sauce crémeuse.' },
      ],
    },
    {
      name: 'Sauce tomate à la crème',
      time: '25 min',
      difficulty: 'Très facile',
      emoji: '🍅',
      description: 'Des pâtes nappées d\'une sauce tomate onctueuse relevée à la crème fraîche et aux herbes.',
      ingredients: ['pâtes', 'tomates', 'crème fraîche', 'ail', 'huile d\'olive', 'basilic'],
      steps: [
        { step: 1, instruction: 'Faire revenir l\'ail émincé dans un filet d\'huile d\'olive à feu moyen pendant 1 minute.' },
        { step: 2, instruction: 'Ajouter les tomates coupées en dés, saler, poivrer et laisser mijoter 10 minutes à feu doux.' },
        { step: 3, instruction: 'Incorporer la crème fraîche et laisser réduire 3 minutes en remuant.' },
        { step: 4, instruction: 'Faire cuire les pâtes al dente dans une grande casserole d\'eau salée.' },
        { step: 5, instruction: 'Égoutter les pâtes, les mélanger à la sauce et garnir de basilic frais avant de servir.' },
      ],
    },
    {
      name: 'Frittata aux tomates et mozzarella',
      time: '20 min',
      difficulty: 'Facile',
      emoji: '🍳',
      description: 'Une omelette italienne épaisse et dorée, fondante avec la mozzarella et parfumée au basilic.',
      ingredients: ['œuf', 'tomates', 'mozzarella', 'basilic', 'huile d\'olive', 'sel', 'poivre'],
      steps: [
        { step: 1, instruction: 'Préchauffer le four à 180 °C. Couper les tomates en rondelles et la mozzarella en tranches.' },
        { step: 2, instruction: 'Battre les œufs dans un bol avec du sel et du poivre.' },
        { step: 3, instruction: 'Faire chauffer un filet d\'huile d\'olive dans une poêle allant au four à feu moyen.' },
        { step: 4, instruction: 'Verser les œufs battus et disposer les rondelles de tomates et les tranches de mozzarella par-dessus.' },
        { step: 5, instruction: 'Enfourner 10 minutes jusqu\'à ce que la frittata soit prise et dorée. Garnir de basilic frais et servir aussitôt.' },
      ],
    },
  ],
};

export const TICKET_DEMO = ['lait', 'beurre', 'carottes', 'pommes', 'yaourt', 'poulet', 'riz'];
