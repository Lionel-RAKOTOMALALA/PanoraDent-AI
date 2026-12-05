/**
 * Sélection de l'historique en cours de lecture : les filtres (la partie
 * « ?… » de l'adresse de l'historique) et l'ordre des analyses affichées.
 * L'historique l'écrit à chaque liste chargée ; l'écran d'analyse la relit
 * pour passer à l'analyse précédente ou suivante, et pour revenir à
 * l'historique avec les mêmes filtres. Gardée le temps de l'onglet
 * (sessionStorage) : un nouvel onglet repart de l'historique complet.
 */
export interface HistorySelection {
  /** Filtres de l'historique, tels que dans son adresse (« ?statut=… » ou « »). */
  search: string;
  /** Identifiants des analyses listées, dans l'ordre affiché. */
  ids: readonly string[];
}

export interface HistoryNeighbours {
  prev: string | null;
  next: string | null;
  /** Rang de l'analyse dans la sélection, à partir de 1. */
  position: number;
  total: number;
}

const KEY = "panoradent.historique.selection";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // stockage refusé (navigation privée stricte…) : pas de navigation entre analyses
  }
}

export function saveHistorySelection(selection: HistorySelection, store: Storage | null = storage()): void {
  try {
    store?.setItem(KEY, JSON.stringify({ search: selection.search, ids: [...selection.ids] }));
  } catch {
    /* quota atteint : la navigation entre analyses est un confort, pas une obligation */
  }
}

/** Sélection enregistrée, ou `null` si absente ou illisible. */
export function readHistorySelection(store: Storage | null = storage()): HistorySelection | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const { search, ids } = data as { search?: unknown; ids?: unknown };
    if (typeof search !== "string" || !Array.isArray(ids) || !ids.every((x) => typeof x === "string")) return null;
    return { search: search && !search.startsWith("?") ? `?${search}` : search, ids };
  } catch {
    return null;
  }
}

/** Analyses voisines de `id` dans la sélection, ou `null` si elle n'y figure pas. */
export function historyNeighbours(selection: HistorySelection | null, id: string | null): HistoryNeighbours | null {
  if (!selection || !id) return null;
  const i = selection.ids.indexOf(id);
  if (i < 0) return null;
  return {
    prev: i > 0 ? (selection.ids[i - 1] ?? null) : null,
    next: selection.ids[i + 1] ?? null,
    position: i + 1,
    total: selection.ids.length,
  };
}
