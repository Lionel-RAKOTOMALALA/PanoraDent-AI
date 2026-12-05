/**
 * Activité du tableau de bord : forme du serveur (`services/activite.py`) et
 * modèle de l'interface. Des nombres comptés, jamais estimés.
 */

/** Portée choisie par le serveur : ses propres analyses (praticien) ou le cabinet (lecteur). */
export type ActivityScope = "moi" | "cabinet";

export interface ActivityAnalysesDto {
  ce_mois: number;
  mois_precedent: number;
  en_cours: number;
  a_relire: number;
  cloturees: number;
  echouees: number;
}

export interface ActivityDetectionsDto {
  proposees: number;
  relues: number;
}

export interface ActivityWeekDto {
  /** Lundi de la semaine, « AAAA-MM-JJ ». */
  debut: string;
  clotures?: number;
  comptes_rendus?: number;
}

/** `GET /tableau-de-bord/activite`. */
export interface ActivityDto {
  portee: ActivityScope;
  analyses: ActivityAnalysesDto;
  detections: ActivityDetectionsDto;
  /** Détections par type. */
  types: Record<string, number>;
  delai_moyen_cloture_s: number | null;
  comptes_rendus: { trente_jours: number; trente_jours_precedents: number };
  semaines: ActivityWeekDto[];
}

export interface ActivityWeek {
  start: string;
  closed: number;
  reports: number;
}

/** Activité côté interface. */
export interface Activity {
  scope: ActivityScope;
  analyses: {
    thisMonth: number;
    lastMonth: number;
    inProgress: number;
    toReview: number;
    closed: number;
    failed: number;
  };
  /** `pct` : part relue, null sans détection proposée. */
  detections: { proposed: number; reviewed: number; pending: number; pct: number | null };
  /** Par nombre décroissant. */
  types: { label: string; count: number }[];
  meanCloseSeconds: number | null;
  reports: { last30: number; previous30: number };
  weeks: ActivityWeek[];
}
