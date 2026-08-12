import type { ExtensionSettings, RoutingRule } from "../shared/types";
import { sortRulesForMatching } from "../shared/rules";
import { getRules, getSettings } from "./storage";

export interface RoutingState {
  settings: ExtensionSettings;
  rules: RoutingRule[];
}

let cachedState: RoutingState | null = null;
let loadingState: Promise<RoutingState> | null = null;
let generation = 0;

export async function getRoutingState(): Promise<RoutingState> {
  if (cachedState) {
    return cachedState;
  }

  const requestedGeneration = generation;
  const request = (loadingState ??= Promise.all([
    getSettings(),
    getRules(),
  ]).then(([settings, rules]) => ({
    settings,
    rules: sortRulesForMatching(rules),
  })));

  const state = await request;
  if (loadingState === request) loadingState = null;
  if (requestedGeneration !== generation) {
    return getRoutingState();
  }

  cachedState = state;
  return state;
}

export function invalidateRoutingState(): void {
  generation += 1;
  cachedState = null;
  loadingState = null;
}
