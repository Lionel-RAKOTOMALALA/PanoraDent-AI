import { create } from "zustand";

import { ANOMALY_LABELS } from "./detection";
import type { AnomalyLabel, AnomalyLabelsState } from "./types";

/**
 * Anomalies proposées à l'écran pour une analyse : celles que sait produire le modèle qui l'a faite
 * (`classes`, liste du registre), plus celles déjà présentes dans ses détections (une analyse plus
 * ancienne ou corrigée à la main n'est jamais amputée). Sans liste connue (version introuvable,
 * rôle sans accès au registre), toutes : l'écran ne cache jamais une classe par défaut.
 * L'ordre est celui de la maquette.
 */
export function anomalyLabelsFor(classes: unknown, present: readonly string[] = []): AnomalyLabel[] {
  if (!Array.isArray(classes) || classes.length === 0) return [...ANOMALY_LABELS];
  const seen = new Set<string>(present);
  return ANOMALY_LABELS.filter((l) => classes.includes(l) || seen.has(l));
}

/**
 * Classes d'anomalies de l'analyse ouverte (store Zustand), lues par la visionneuse, les
 * filtres, le schéma dentaire… La page d'analyse les pose à l'ouverture et les remet à
 * toutes les classes en sortant.
 */
export const useAnomalyLabelsStore = create<AnomalyLabelsState>()(() => ({ labels: ANOMALY_LABELS }));

export const setAnomalyLabels = (labels: readonly AnomalyLabel[] | null | undefined): void => useAnomalyLabelsStore.setState({ labels: labels ?? ANOMALY_LABELS });

export const useAnomalyLabels = (): readonly AnomalyLabel[] => useAnomalyLabelsStore((s) => s.labels);
