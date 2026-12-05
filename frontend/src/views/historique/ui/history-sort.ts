import type { SortKey } from "@/entities/analysis";

/** Tri de l'historique : colonne et sens, dans les termes de l'écran. */
export const SORT_OPTIONS: readonly (readonly [field: string, desc: boolean, label: string])[] = [
  ["date", true, "Date d’import, récentes d’abord"],
  ["date", false, "Date d’import, anciennes d’abord"],
  ["examen", true, "Date d’examen, récentes d’abord"],
  ["examen", false, "Date d’examen, anciennes d’abord"],
  ["reference", false, "Référence, A → Z"],
  ["reference", true, "Référence, Z → A"],
  ["statut", false, "État, dans l’ordre du traitement"],
  ["statut", true, "État, ordre inverse"],
];
export const sortValue = (k: SortKey | null | undefined): string => (k ? `${k.field}:${k.desc ? "desc" : "asc"}` : "");
export const sortKey = (v: string): SortKey | null => (v ? { field: v.split(":")[0], desc: v.endsWith(":desc") } : null);
