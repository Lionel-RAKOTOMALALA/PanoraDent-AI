import { create } from "zustand";

import { toAppError } from "@/shared/api";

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
  // Fenêtre ouverte : "close" | "reopen" | null.
  modal: null,
  // Question envoyée à l'assistant depuis une détection.
  question: null,
  // Sprint 7 : dent dont on choisit le nouveau numéro dans le schéma ({ toothId, fdi }).
  choosing: null,
};

/** Clôture de l'analyse ouverte. */
export const CLOSURE_INITIAL = { closedAt: null, closedBy: null, conclusion: "" };

const suivant = (valeur, precedent) => (typeof valeur === "function" ? valeur(precedent) : valeur);

// Minuteur du message éphémère (un seul affiché à la fois).
let minuteur = null;

/**
 * Espace de lecture d'une analyse (store Zustand) : ses détections telles
 * qu'affichées (verdicts compris), l'état d'écran (sélection, survol, seuil,
 * filtres, tri, couches, mode d'édition, onglet, fenêtre ouverte), la clôture
 * et le message éphémère de la relecture (avec « Annuler »). Partagé par la
 * visionneuse, les panneaux, le schéma dentaire et les gestes de relecture,
 * sans le faire passer de composant en composant. La page d'analyse le remet
 * à zéro à l'ouverture et en sortant.
 */
export const useAnalysisWorkspace = create((set, get) => ({
  dets: [],
  ui: WORKSPACE_UI_INITIAL,
  closure: CLOSURE_INITIAL,
  toast: null, // { text, undo }

  reset: () => {
    clearTimeout(minuteur);
    set({ dets: [], ui: WORKSPACE_UI_INITIAL, closure: CLOSURE_INITIAL, toast: null });
  },
  setDets: (valeur) => set((s) => ({ dets: suivant(valeur, s.dets) })),
  setUi: (valeur) => set((s) => ({ ui: suivant(valeur, s.ui) })),
  /** Fusionne un changement d'état d'écran (objet, ou fonction de l'état courant). */
  patch: (valeur) => set((s) => ({ ui: { ...s.ui, ...suivant(valeur, s.ui) } })),
  /** Remplace une détection, ou en change quelques champs. */
  updateDet: (id, change) => set((s) => ({ dets: s.dets.map((d) => (d.id === id ? { ...d, ...change } : d)) })),
  setClosure: (valeur) => set((s) => ({ closure: { ...s.closure, ...suivant(valeur, s.closure) } })),

  /** Couches de la visionneuse : une seule, ou toutes (aucune si l'une est affichée). */
  toggleLayer: (k) => get().patch((u) => ({ show: { ...u.show, [k]: !u.show[k] } })),
  toggleAllLayers: () => get().patch((u) => ({ show: Object.values(u.show).some(Boolean) ? NO_LAYER : ALL_LAYERS })),

  /** Message éphémère ; avec `undo`, un bouton « Annuler » et un délai plus long. */
  showToast: (text, undo) => {
    clearTimeout(minuteur);
    set({ toast: { text, undo } });
    minuteur = setTimeout(() => set({ toast: null }), undo ? 6000 : 3000);
  },
  hideToast: () => set({ toast: null }),

  /** Exécute un geste de relecture ; une erreur du serveur s'affiche sans rien perdre. */
  run: async (fn) => {
    const { ui, patch, showToast } = get();
    if (ui.busy) return false;
    patch({ busy: true });
    try {
      await fn();
      return true;
    } catch (cause) {
      showToast(toAppError(cause).message);
      return false;
    } finally {
      get().patch({ busy: false });
    }
  },
}));

/** Détection sélectionnée de l'analyse ouverte. */
export const useCurrentDetection = () => useAnalysisWorkspace((s) => s.dets.find((d) => d.id === s.ui.sel));
