import { useEffect, useState } from "react";

import { fetchHistory, historyParams } from "@/entities/analysis";
import type { HistoryFilters } from "@/entities/analysis";

/** Statuts comptés pour les onglets de l'historique (« all » : tous). */
export const COUNTED_STATUSES = ["all", "pending", "inprogress", "closed", "queued", "running", "failed"] as const;
export type CountedStatus = (typeof COUNTED_STATUSES)[number];

/**
 * Nombre d'analyses par statut pour la sélection en cours (hors statut) : une
 * page d'une ligne par statut, dont on ne lit que le total. Relu quand la
 * sélection change ou quand `version` avance (relecture silencieuse de la page).
 * Une erreur laisse les compteurs vides : les onglets restent utilisables.
 */
export function useStatusCounts(query: HistoryFilters, version: number): Partial<Record<CountedStatus, number>> {
  const [counts, setCounts] = useState<Partial<Record<CountedStatus, number>>>({});
  const key = JSON.stringify({ ...query, status: "all", sort: "" });
  useEffect(() => {
    let cancelled = false;
    const base: HistoryFilters = JSON.parse(key);
    Promise.all(
      COUNTED_STATUSES.map((status) =>
        fetchHistory(historyParams({ ...base, status }, { limit: 1 }))
          .then((p) => [status, p.total] as const)
          .catch(() => [status, undefined] as const),
      ),
    ).then((pairs) => {
      if (!cancelled) setCounts(Object.fromEntries(pairs.filter(([, n]) => n !== undefined)));
    });
    return () => {
      cancelled = true;
    };
  }, [key, version]);
  return counts;
}
