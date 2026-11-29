import { createContext, useContext } from "react";

import { ANOMALY_LABELS } from "./detection";

/**
 * Anomalies proposées à l'écran pour une analyse : celles que sait produire le modèle qui l'a faite
 * (`classes`, liste du registre), plus celles déjà présentes dans ses détections (une analyse plus
 * ancienne ou corrigée à la main n'est jamais amputée). Sans liste connue (version introuvable,
 * rôle sans accès au registre), toutes : l'écran ne cache jamais une classe par défaut.
 * L'ordre est celui de la maquette.
 */
export function anomalyLabelsFor(classes, present = []) {
  if (!Array.isArray(classes) || classes.length === 0) return [...ANOMALY_LABELS];
  const seen = new Set(present);
  return ANOMALY_LABELS.filter((l) => classes.includes(l) || seen.has(l));
}

/** Classes d'anomalies de l'analyse ouverte, lues par le visualiseur, les filtres, le schéma dentaire… */
const AnomalyLabelsContext = createContext(ANOMALY_LABELS);

export const AnomalyLabelsProvider = AnomalyLabelsContext.Provider;

export const useAnomalyLabels = () => useContext(AnomalyLabelsContext);
