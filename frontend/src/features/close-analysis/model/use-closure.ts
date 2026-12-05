import { useMemo } from "react";

import { useAnalysisWorkspace } from "@/entities/analysis";
import { appendToConclusion } from "@/entities/assistant";
import { AppError, ErrorCode } from "@/shared/api";

import { CONCLUSION_MAX, makeClosure } from "./closure-api";
import type { Closure, ClosureTarget } from "./closure-api";

/** Gestes de clôture de l'analyse ouverte (serveur, ou démonstration). */
export function useClosure(vm: ClosureTarget | null | undefined, reviewerName?: string): Closure {
  return useMemo(() => makeClosure(vm, reviewerName), [vm, reviewerName]);
}

/**
 * Réponse de l'assistant insérée dans la conclusion (sprint 10) : ajoutée à
 * la suite, marquée, enregistrée ; le praticien la relit et la réécrit.
 */
export function useInsertInConclusion(vm: ClosureTarget | null | undefined, reviewerName?: string): (block: string) => Promise<void> {
  const closure = useClosure(vm, reviewerName);
  return async (block: string) => {
    const { closure: current, setClosure } = useAnalysisWorkspace.getState();
    const next = appendToConclusion(current.conclusion, block);
    if (next.length > CONCLUSION_MAX) {
      throw new AppError(ErrorCode.VALIDATION, `La conclusion dépasserait ${CONCLUSION_MAX} caractères : raccourcissez-la avant d’insérer cette réponse.`);
    }
    await closure.saveConclusion(next);
    setClosure({ conclusion: next });
  };
}
