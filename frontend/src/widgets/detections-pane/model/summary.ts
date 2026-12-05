/**
 * Résumé des anomalies par type et par quadrant, et filtres de la liste
 * (sprint 7) : logique pure, testée par vitest.
 */
import { ANOMALY_LABELS, URGENCY, anomalyTypology } from "@/entities/detection";
import type { AnomalyLabel, AnomalyTypologyDetail } from "@/entities/detection";
import { aboveThreshold } from "@/entities/analysis";
import type { ThresholdSettings, ViewDetection } from "@/entities/analysis";

/** Quadrant FDI permanent. */
export type Quadrant = 1 | 2 | 3 | 4;

export interface QuadrantInfo {
  q: Quadrant;
  short: string;
  label: string;
}

/** Compte par quadrant. */
export type QuadrantCounts = Record<Quadrant, number>;

/** Ce que le résumé et les filtres regardent d'une détection. */
export type SummaryDetection = Pick<ViewDetection, "label" | "fdi" | "confidence" | "score" | "status">;

export interface AnomalySummaryRow {
  label: AnomalyLabel;
  counts: QuadrantCounts;
  unnumbered: number;
  total: number;
}

export interface AnomalySummaryData {
  rows: AnomalySummaryRow[];
  byQuadrant: QuadrantCounts;
  total: number;
  unnumbered: number;
  pending: number;
}

export interface AnomalySummaryOptions extends ThresholdSettings {
  /** Classes du modèle (et déjà présentes) : une ligne par type. */
  labels?: readonly string[];
}

/** Filtres de la liste (chacun facultatif). */
export interface ListFilters {
  tooth?: number | null;
  quadrant?: number | null;
  type?: string | null;
}

const isAnomalyLabel = (label: string): label is AnomalyLabel => (ANOMALY_LABELS as readonly string[]).includes(label);

/** Typologie d'une anomalie : définie pour chaque type du périmètre. */
const typologyOf = (label: AnomalyLabel): AnomalyTypologyDetail => anomalyTypology(label) as AnomalyTypologyDetail;

/**
 * Quadrants FDI, nommés du côté du PATIENT (sa droite apparaît à gauche de
 * l'image) : le praticien lit « haut droit » comme il le dicterait.
 */
export const QUADRANTS: readonly QuadrantInfo[] = [
  { q: 1, short: "Q1", label: "maxillaire droit" },
  { q: 2, short: "Q2", label: "maxillaire gauche" },
  { q: 3, short: "Q3", label: "mandibule gauche" },
  { q: 4, short: "Q4", label: "mandibule droite" },
];

/** Quadrant d'un numéro FDI permanent (1 à 4), ou null. */
export function quadrantOf(fdi: number | null | undefined): Quadrant | null {
  const q = Math.floor((fdi ?? 0) / 10);
  return q >= 1 && q <= 4 ? (q as Quadrant) : null;
}

/** Retenue : non rejetée et au-dessus du seuil affiché (curseur, ou seuils du modèle). */
const retained = (d: SummaryDetection, seuil: ThresholdSettings): boolean => d.status !== "rejected" && aboveThreshold(d, seuil);

/** Types dans l'ordre d'urgence (prioritaires d'abord), puis dans l'ordre de la maquette. */
export const TYPES_BY_URGENCY: AnomalyLabel[] = [...ANOMALY_LABELS].sort((a, b) => URGENCY[typologyOf(a).urgency].rank - URGENCY[typologyOf(b).urgency].rank);

/**
 * Tableau type × quadrant des anomalies retenues. `unnumbered` compte celles
 * sans numéro de dent valide (rattachement impossible).
 */
export function anomalySummary(
  dets: readonly SummaryDetection[],
  { threshold = null, thresholds = null, labels = ANOMALY_LABELS }: AnomalySummaryOptions = {},
): AnomalySummaryData {
  const kept = dets.filter((d) => isAnomalyLabel(d.label) && retained(d, { threshold, thresholds }));
  const empty = (): QuadrantCounts => ({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const byQuadrant = empty();
  // Une ligne par type que le modèle sait produire (ou déjà présent), jamais de ligne vide pour les autres.
  const rows = TYPES_BY_URGENCY.filter((label) => labels.includes(label)).map((label): AnomalySummaryRow => ({ label, counts: empty(), unnumbered: 0, total: 0 }));
  for (const d of kept) {
    // `labels` couvre les classes présentes : chaque anomalie retenue a sa ligne.
    const row = rows.find((r) => r.label === d.label) as AnomalySummaryRow;
    const q = quadrantOf(d.fdi);
    row.total += 1;
    if (q) {
      row.counts[q] += 1;
      byQuadrant[q] += 1;
    } else row.unnumbered += 1;
  }
  return {
    rows,
    byQuadrant,
    total: kept.length,
    unnumbered: rows.reduce((n, r) => n + r.unnumbered, 0),
    pending: kept.filter((d) => d.status === "pending").length,
  };
}

/** Filtres de la liste : dent, quadrant, type (chacun facultatif, cumulés). */
export function matchesFilters(d: Pick<ViewDetection, "fdi" | "label">, { tooth = null, quadrant = null, type = null }: ListFilters = {}): boolean {
  return (!tooth || d.fdi === tooth) && (!quadrant || quadrantOf(d.fdi) === quadrant) && (!type || d.label === type);
}

/** Libellé des filtres actifs, pour le message de liste vide. */
export function filtersText({ tooth = null, quadrant = null, type = null }: ListFilters = {}, typeText: (label: string) => string = (l) => l): string {
  const parts: string[] = [];
  if (type) parts.push(typeText(type).toLowerCase());
  if (tooth) parts.push(`dent ${tooth}`);
  else if (quadrant) parts.push(`quadrant ${quadrant} (${QUADRANTS[quadrant - 1].label})`);
  return parts.join(", ");
}
