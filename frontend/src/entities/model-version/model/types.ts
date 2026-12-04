/**
 * Types du registre des modèles : réponses de `/model/versions` et
 * `/model/bascules` (`backend/app/routers/model.py`), version normalisée,
 * mesures publiées par `publish_model.py` et performances qui en sont lues.
 */
import type { ANOMALY_CLASSES } from "./performance";

/** Classe d'anomalie dont les performances sont lues au registre. */
export type PerformanceClass = (typeof ANOMALY_CLASSES)[number];

/** Mesures globales de détection (modèle anomalies). */
export interface DetectionScoresDto {
  precision?: number | null;
  rappel?: number | null;
  mAP50?: number | null;
  mAP50_95?: number | null;
}

/** Mesures de détection d'une classe. */
export interface ClassScoresDto extends DetectionScoresDto {
  instances?: number | null;
}

/** Mesures au niveau de l'image (présence de la classe sur le cliché). */
export interface ImageLevelScoresDto {
  sensibilite?: number | null;
  specificite?: number | null;
}

/** Matrice de confusion du jeu de test : ligne = prédit, colonne = vrai. */
export interface ConfusionDto {
  etiquettes: string[];
  matrice: number[][];
  lecture?: string | null;
}

/** Seuil d'exploitation retenu pour une classe (validation). */
export interface OperatingThresholdDto {
  seuil: number;
  rappel?: number | null;
  precision?: number | null;
  fausses_alertes_par_cliche?: number | null;
  cible?: number | null;
  atteinte?: boolean;
}

/**
 * Mesures publiées avec une version (`metrics` du registre) : JSON libre écrit
 * à la publication. Toute mesure peut manquer ; aucune n'est inventée.
 */
export interface ModelMetrics {
  map50?: number | null;
  precision?: number | null;
  recall?: number | null;
  test_images?: number | null;
  partition?: string | null;
  anomalies?: {
    detection?: {
      global?: DetectionScoresDto;
      par_classe?: Partial<Record<string, ClassScoresDto | null>>;
      confusion?: ConfusionDto | null;
    };
    niveau_image?: { par_classe?: Partial<Record<string, ImageLevelScoresDto | null>> };
  };
  externe?: { detection?: { global?: DetectionScoresDto } };
  seuils_exploitation?: {
    par_classe: Partial<Record<string, OperatingThresholdDto | null>>;
    /** Par classe : points `[seuil, rappel, précision]`. */
    courbes?: Partial<Record<string, ReadonlyArray<readonly number[]>>>;
  };
  [cle: string]: unknown;
}

/**
 * Une version du registre (`version_out`). Les champs marqués facultatifs
 * sont toujours envoyés par le serveur actuel ; le normaliseur tolère leur
 * absence.
 */
export interface ModelVersionDto {
  id?: string;
  version: string;
  dataset?: string;
  metrics?: ModelMetrics;
  /** Classes d'anomalies que sait produire la version. */
  classes_anomalies?: string[];
  notes?: string;
  /** Date ISO. */
  created_at: string;
  actif?: boolean;
  active_le?: string | null;
  servable?: boolean;
  empreinte_decoupage?: string | null;
  sha256?: { dents?: string | null; anomalies?: string | null };
  /** Seuils d'exploitation par classe, s'ils ont été publiés. */
  seuils?: Record<string, number> | null;
}

/** Version normalisée : une PAIRE de modèles (dents + anomalies). */
export interface ModelVersion {
  id: string;
  version: string;
  dataset: string;
  metrics: ModelMetrics;
  notes: string;
  createdAt: string;
  active: boolean;
  activatedAt: string | null;
  servable: boolean;
  splitHash: string | null;
  sha256: { teeth: string | null; anomalies: string | null };
  /** Classes d'anomalies de la version, ou null si la réponse ne les donne pas. */
  anomalyClasses: string[] | null;
}

/** Une bascule du journal (`GET /model/bascules`). */
export interface ModelSwitchDto {
  horodatage: string;
  version_precedente?: string | null;
  version: string;
  motif?: string;
  auteur_nom?: string | null;
}

export interface ModelSwitch {
  at: string;
  from: string | null;
  to: string;
  reason: string;
  author: string | null;
}

/** Mesures résumées d'une version (`headlineMetrics`). */
export interface HeadlineMetrics {
  map50: number;
  precision: number | null;
  recall: number | null;
  testImages: number | null;
  partition: string | null;
}

/** État partagé des versions du registre (store Zustand). */
export interface ModelVersionsState {
  /** null tant qu'elles ne sont pas lues ; liste vide sans accès au registre. */
  versions: ModelVersion[] | null;
  /** Date de la dernière lecture (0 : à relire). */
  lu: number;
  /** Lecture en cours. */
  enCours: Promise<void> | null;
}

export interface GlobalPerformance {
  map50: number;
  map5095: number | null;
  precision: number | null;
  recall: number | null;
  testImages: number | null;
  partition: string | null;
}

export interface ClassPerformance {
  cls: PerformanceClass;
  label: string;
  instances: number | null;
  precision: number | null;
  recall: number | null;
  map50: number | null;
  sensitivity: number | null;
  specificity: number | null;
}

export interface ConfusionTable {
  labels: string[];
  matrix: number[][];
  reading: string | null;
}

export interface ThresholdPoint {
  threshold: number;
  recall: number;
  precision: number;
}

export interface ClassThreshold {
  cls: PerformanceClass;
  label: string;
  chosen: {
    threshold: number;
    recall: number | null;
    precision: number | null;
    falseAlarms: number | null;
    target: number | null;
    reached: boolean;
  };
  curve: ThresholdPoint[];
}

export interface ExternalPerformance {
  map50: number | null;
  precision: number | null;
  recall: number | null;
}

/** Performances d'une version, lues au registre (`performanceOf`). */
export interface Performance {
  version: string | null;
  splitHash: string | null;
  global: GlobalPerformance | null;
  perClass: ClassPerformance[];
  confusion: ConfusionTable | null;
  thresholds: ClassThreshold[] | null;
  external: ExternalPerformance | null;
}

export interface ComparisonRow {
  label: string;
  a: number | null;
  b: number | null;
  /** Écart b − a, null si les versions ne sont pas comparables. */
  delta: number | null;
}

/** Comparaison de deux versions (`compareVersions`). */
export interface VersionComparison {
  comparable: boolean;
  rows: ComparisonRow[];
  a: Performance;
  b: Performance;
}
