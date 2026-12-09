/**
 * Router state that asks the planner on the start page to begin a new plan
 * right away, as if the user had pressed "Add block" in the empty state.
 * Used by error pages so "Create plan" lands in the planner, not on the hero.
 */
export const START_PLAN_STATE = { startPlan: true } as const;

export const isStartPlanState = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && (state as { startPlan?: unknown }).startPlan === true;
