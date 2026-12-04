import { create } from "zustand";

import type { ModelVersionsState } from "./types";

/**
 * Versions du registre partagées entre les écrans (store Zustand). Module à
 * part : l'API l'invalide à l'activation d'une version sans dépendre du hook
 * (`use-model-versions.js`), qui importe lui-même l'API.
 *
 * - `versions` : null tant qu'elles ne sont pas lues ; liste vide sans accès au registre ;
 * - `lu` : date de la dernière lecture (0 : à relire) ; `enCours` : lecture en cours.
 */
export const useModelVersionsStore = create<ModelVersionsState>()(() => ({ versions: null, lu: 0, enCours: null }));

/** À relire à la prochaine demande (après l'activation d'une version). */
export function invalidateModelVersions(): void {
  useModelVersionsStore.setState({ lu: 0 });
}
