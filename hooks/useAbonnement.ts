import { creerMagasin, useMagasin } from '../services/stockage';

export type PlanId = 'gratuit' | 'essentiel' | 'premium';

export const PLAN_RANK: Record<PlanId, number> = { gratuit: 0, essentiel: 1, premium: 2 };
export const PLAN_MAX_PROFILS: Record<PlanId, number> = { gratuit: 1, essentiel: 2, premium: 5 };

const planStore = creerMagasin<PlanId>(
  '@abonnement_plan',
  'gratuit',
  (raw) => (raw in PLAN_RANK ? (raw as PlanId) : 'gratuit'),
  String
);

const savePlan = (plan: PlanId) => planStore.modifier(() => plan);

export function useAbonnement() {
  const { valeur: plan } = useMagasin(planStore);
  return { plan, savePlan, maxProfils: PLAN_MAX_PROFILS[plan] };
}
