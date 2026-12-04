import { closeAnalysis, reopenAnalysis, saveConclusion } from "@/entities/analysis";
import type { AnalysisRef, WorkspaceClosure } from "@/entities/analysis";

/** Longueur maximale de la conclusion (borne du serveur, services/revue.py). */
export const CONCLUSION_MAX = 4000;

/** Ce que la clôture regarde de l'analyse : son identifiant serveur (absent en démonstration). */
export interface ClosureTarget {
  api?: Pick<AnalysisRef, "id"> | null;
}

/** État de clôture après un geste (à reporter dans l'espace de lecture). */
export type ClosureOutcome = Partial<WorkspaceClosure> & { closed: boolean };

/** Gestes de clôture : conclusion, clôture et réouverture. */
export interface Closure {
  saveConclusion(text: string): Promise<void>;
  close(conclusion: string): Promise<ClosureOutcome>;
  reopen(motif: string): Promise<ClosureOutcome>;
}

/** Clôture d'une vraie analyse : conclusion, clôture et réouverture partent au serveur. */
function serverClosure(id: string): Closure {
  return {
    async saveConclusion(text) {
      await saveConclusion(id, text);
    },
    async close(conclusion) {
      const a = await closeAnalysis(id, conclusion);
      return { closed: a.closed, closedAt: a.closedAt, closedBy: a.closedBy, conclusion: a.conclusion };
    },
    async reopen(motif) {
      const a = await reopenAnalysis(id, motif);
      return { closed: a.closed, closedAt: null, closedBy: null, conclusion: a.conclusion };
    },
  };
}

/** Démonstration : mêmes gestes, rien n'est envoyé. */
function localClosure(reviewerName?: string): Closure {
  return {
    async saveConclusion() {},
    async close(conclusion) {
      return { closed: true, closedAt: new Date().toISOString(), closedBy: reviewerName, conclusion };
    },
    async reopen() {
      return { closed: false, closedAt: null, closedBy: null };
    },
  };
}

export function makeClosure(vm: ClosureTarget | null | undefined, reviewerName?: string): Closure {
  return vm?.api ? serverClosure(vm.api.id) : localClosure(reviewerName);
}
