/**
 * Types du domaine « détection » : classes, présentation, relecture, boîtes,
 * DTO du serveur (`DetectionOut` de `backend/app/schemas.py`) et modèle
 * applicatif, géométrie de la panoramique simulée.
 *
 * Les unions de valeurs (`DetectionLabel`, `Urgency`, `ReviewStatus`,
 * `Verdict`) sont déclarées à côté de leurs constantes, dans `detection.ts` :
 * un même nom y désigne la constante et le type de ses valeurs.
 */
import type { DetectionLabel, ReviewStatus, Urgency } from "./detection";

/** Union des valeurs d'un objet de constantes. */
export type ValueOf<T> = T[keyof T];

/**
 * Table indexée par une classe connue, lisible aussi avec un nom quelconque
 * venu du serveur : une clé connue donne `V`, une autre `V | undefined`.
 */
export type LabelTable<K extends string, V> = Readonly<Record<K, V>> & Readonly<Partial<Record<string, V>>>;

/** Les quatre anomalies du périmètre (toute classe sauf `tooth`). */
export type AnomalyLabel = Exclude<DetectionLabel, "tooth">;

/** Forme de la marque d'un type d'anomalie (doublure de la couleur). */
export type AnomalyShape = "circle" | "square" | "diamond" | "triangle";

/** Présentation d'une classe : nom, abréviation, classe CSS de pastille, couleur. */
export interface DetectionTypeInfo {
  label: string;
  short: string;
  abbr: string;
  cls: string;
  color: string;
}

/** Degré d'urgence indicatif, tel qu'affiché. */
export interface UrgencyInfo {
  label: string;
  rank: number;
  hint: string;
}

/** Typologie d'un type d'anomalie. */
export interface AnomalyTypology {
  definition: string;
  urgency: Urgency;
  shape: AnomalyShape;
}

/** Typologie complétée du libellé de son urgence (`anomalyTypology`). */
export interface AnomalyTypologyDetail extends AnomalyTypology {
  urgencyText: string;
}

/** Ton visuel d'un statut de relecture. */
export type ReviewTone = "warning" | "success" | "info" | "danger" | "primary";

export interface ReviewStatusInfo {
  label: string;
  tone: ReviewTone;
}

/** État de relecture stocké par le serveur (`DetectionOut.etat`). */
export type ServerReviewState = "a_revoir" | "validee" | "corrigee" | "rejetee";

/** Cadre `{ x, y, w, h }` : en pixels de l'image, ou en fractions (0 à 1) côté serveur. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Point du repère de l'image. */
export interface Point {
  x: number;
  y: number;
}

/** Dimensions de l'image servant à ramener les fractions du serveur en pixels. */
export interface ImageSize {
  imageWidth?: number;
  imageHeight?: number;
}

/** `ValeursOut` : classe, numéro et cadre (fractions) d'une proposition ou d'un verdict. */
export interface DetectionValuesDto extends Box {
  label: string;
  fdi: number | null;
}

/** `VerdictOut` : un verdict de l'historique de relecture. */
export interface VerdictDto {
  action: string;
  label: string;
  fdi: number | null;
  commentaire?: string;
  auteur_nom?: string | null;
  /** Date ISO. */
  cree_le: string;
  annule_le?: string | null;
}

/**
 * `DetectionOut` : une détection telle que renvoyée par le serveur, cadre en
 * fractions de l'image. Les champs marqués facultatifs sont toujours envoyés
 * par le serveur actuel, mais le normaliseur tolère leur absence.
 */
export interface DetectionDto extends Box {
  id: string;
  label: string;
  fdi?: number | null;
  confidence?: number | null;
  /** `model` (proposition du modèle) ou `human` (`user` pour d'anciennes données). */
  source: string;
  model_version?: string;
  /** Un `ServerReviewState` ; un état inconnu est lu « à revoir ». */
  etat?: string;
  reviewed?: boolean;
  commentaire?: string;
  revu_par_nom?: string | null;
  revu_le?: string | null;
  proposition?: DetectionValuesDto | null;
  verdicts?: VerdictDto[];
  rang?: number | null;
  dent_id?: string | null;
  douteux?: boolean;
}

/** Proposition d'origine du modèle, ramenée en pixels. */
export interface DetectionProposal {
  label: string;
  fdi: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Entrée de l'historique de relecture d'une détection. */
export interface DetectionVerdict {
  action: string;
  label: string;
  fdi: number | null;
  comment: string;
  author: string | null;
  at: string;
  cancelledAt: string | null;
}

/** Origine d'une détection dans le modèle applicatif. */
export type DetectionSource = "user" | "ai";

/** Détection normalisée (`normalizeDetection`), cadre en pixels de l'image. */
export interface Detection {
  id: string;
  label: string;
  fdi: number | null;
  /** Confiance en pourcentage entier ; null pour un ajout du praticien. */
  confidence: number | null;
  /** Confiance exacte (fraction) ; null pour un ajout du praticien. */
  score: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
  modelVersion: string;
  source: DetectionSource;
  rank: number | null;
  toothId: string | null;
  doubtful: boolean;
  status: ReviewStatus;
  comment: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  proposal: DetectionProposal | null;
  history: DetectionVerdict[];
}

/** Lésion dessinée sur la panoramique simulée. */
export interface PanoLesion {
  fdi: number;
  kind: DetectionLabel;
  faint?: boolean;
}

/** Géométrie d'une dent de la panoramique simulée (repère 1200 × 600). */
export interface PanoTooth {
  fdi: number;
  /** Quadrant (1 à 4). */
  q: number;
  /** Rang dans le quadrant (1 à 8). */
  k: number;
  upper: boolean;
  cx: number;
  w: number;
  /** Hauteur de la couronne. */
  ch: number;
  /** Longueur de la racine. */
  rl: number;
  y0: number;
  dir: -1 | 1;
  impacted: boolean;
  rot: number;
  box: Box;
  crown: Box;
  apex: Point;
}

/** État partagé des classes d'anomalies de l'analyse ouverte. */
export interface AnomalyLabelsState {
  labels: readonly AnomalyLabel[];
}
