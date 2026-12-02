import { create } from "zustand";

/** Couches de la visionneuse : toutes affichées, ou aucune. */
export const ALL_LAYERS = { tooth: true, caries: true, deep_caries: true, periapical_lesion: true, impacted_tooth: true };
export const NO_LAYER = Object.fromEntries(Object.keys(ALL_LAYERS).map((k) => [k, false]));

/** État d'écran à l'ouverture d'une analyse. */
export const WORKSPACE_UI_INITIAL = {
  sel: null,
  hover: null,
  threshold: 50,
  // Seuils d'exploitation par classe (fractions) de l'analyse ; `threshold` null : on les suit.
  thresholds: null,
  sort: "tooth",
  onlyPending: false,
  tooth: null,
  // Filtres de la liste (sprint 7) : quadrant FDI et type d'anomalie.
  quadrant: null,
  type: null,
  show: ALL_LAYERS,
  mode: null,
  draft: null,
  closed: false,
  busy: false,
  autoNext: true,
  hint: "",
  tab: "det",
  panelClosed: false,
};

const suivant = (valeur, precedent) => (typeof valeur === "function" ? valeur(precedent) : valeur);

/**
 * Espace de lecture d'une analyse (store Zustand) : ses détections telles
 * qu'affichées (verdicts compris) et l'état d'écran (sélection, survol, seuil,
 * filtres, tri, couches, mode d'édition, onglet). Partagé par la visionneuse,
 * les panneaux et le schéma dentaire, sans le faire passer de composant en
 * composant. La page d'analyse le remet à zéro à l'ouverture et en sortant.
 */
export const useAnalysisWorkspace = create((set) => ({
  dets: [],
  ui: WORKSPACE_UI_INITIAL,
  reset: () => set({ dets: [], ui: WORKSPACE_UI_INITIAL }),
  setDets: (valeur) => set((s) => ({ dets: suivant(valeur, s.dets) })),
  setUi: (valeur) => set((s) => ({ ui: suivant(valeur, s.ui) })),
  /** Fusionne un changement d'état d'écran (objet, ou fonction de l'état courant). */
  patch: (valeur) => set((s) => ({ ui: { ...s.ui, ...suivant(valeur, s.ui) } })),
}));
