/**
 * Types du domaine « analyse » : réponses du serveur (DTO, champs en français
 * comme dans `backend/app/schemas.py` et les routes) et modèles applicatifs
 * (champs en anglais, après normalisation).
 *
 * Convention des DTO : un champ qui a une valeur par défaut côté serveur
 * (Pydantic) est marqué facultatif (`?`) — la normalisation le tolère absent
 * (ancien serveur, réponse partielle) ; un champ `X | None` sans défaut est
 * `X | null`. Les dates arrivent en chaînes ISO.
 */
import type { Box, Detection, DetectionDto } from "@/entities/detection/@x/analysis";

import type { AnalysisStatus, InferenceMode, Processing } from "./analysis";

/* ---------- Valeurs énumérées ---------- */

/** Statut de la file de traitement (serveur) : `en_file`, `en_cours`, `terminee`, `echouee`. */
export type ProcessingValue = (typeof Processing)[keyof typeof Processing];

/** Statut affiché d'une analyse (file puis relecture). */
export type AnalysisStatusValue = (typeof AnalysisStatus)[keyof typeof AnalysisStatus];

/** Mode d'inférence connu (`mock`, `real`) ; le serveur renvoie une chaîne libre. */
export type InferenceModeValue = (typeof InferenceMode)[keyof typeof InferenceMode];

/** Seuils d'exploitation par classe, en fractions (0 à 1), indexés par libellé de classe. */
export type ClassThresholds = Record<string, number>;

/* ---------- Géométrie ---------- */

/** Zone masquée (anonymisation), en fractions de l'image. */
export type Zone = Box;

/* ---------- Analyse complète (`AnalysisOut`) ---------- */

export interface IncoherenceDto {
  /** `doublon` | `ordre` | `quadrant_surcharge` | `absente_detectee`. */
  type: string;
  fdi?: number[];
  message: string;
  quadrant?: number | null;
  nombre?: number | null;
}

export interface AbsentToothDto {
  fdi: number;
  auteur_nom?: string | null;
  cree_le: string;
}

export interface ProgressDto {
  revues: number;
  total: number;
}

/** Nombre de zones masquées à l'import (et méthode de détection du texte). */
export interface MaskedZonesSummary {
  auto: number;
  manuelles: number;
  methode?: string | null;
}

export interface AnalysisDto {
  id: string;
  created_at: string;
  reference: string;
  date_examen?: string | null;
  note?: string;
  deposant_id?: string | null;
  deposant_nom?: string | null;
  zones_masquees?: MaskedZonesSummary;
  statut?: ProcessingValue;
  erreur?: string;
  tentatives?: number;
  lance_le?: string | null;
  termine_le?: string | null;
  duree_ms?: number | null;
  image_key: string;
  report_key: string | null;
  model_version: string;
  inference_mode: string;
  version_demandee?: string | null;
  origine_id?: string | null;
  width: number;
  height: number;
  detections?: DetectionDto[];
  conclusion?: string;
  cloturee?: boolean;
  cloturee_le?: string | null;
  cloturee_par_nom?: string | null;
  avancement?: ProgressDto;
  incoherences?: IncoherenceDto[];
  dents_absentes?: AbsentToothDto[];
  seuils?: ClassThresholds | null;
}

/** Signalement de numérotation (sprint 7). */
export interface Incoherence {
  type: string;
  fdi: number[];
  message: string;
}

/** Dent déclarée absente par le praticien. */
export interface AbsentTooth {
  fdi: number;
  author: string | null;
  at: string;
}

/** Analyse complète, modèle applicatif. */
export interface Analysis {
  id: string;
  ref: string;
  createdAt: string;
  examDate: string | null;
  note: string;
  depositorId: string | null;
  depositorName: string | null;
  maskedZones: MaskedZonesSummary;
  imageKey: string;
  reportKey: string | null;
  modelVersion: string;
  inferenceMode: string;
  requestedVersion: string | null;
  originId: string | null;
  width: number;
  height: number;
  detections: Detection[];
  processing: ProcessingValue;
  error: string;
  attempts: number;
  durationMs: number | null;
  conclusion: string;
  closed: boolean;
  closedAt: string | null;
  closedBy: string | null;
  progress: { reviewed: number; total: number };
  incoherences: Incoherence[];
  absentTeeth: AbsentTooth[];
  thresholds: ClassThresholds | null;
  status: AnalysisStatusValue;
}

/** Ce dont les appels de relecture ont besoin : identifiant et dimensions de l'image. */
export type AnalysisRef = Pick<Analysis, "id" | "width" | "height">;

/* ---------- Résumé (`AnalysisSummary`) ---------- */

export interface AnalysisSummaryDto {
  id: string;
  created_at: string;
  reference: string;
  date_examen?: string | null;
  deposant_id?: string | null;
  deposant_nom?: string | null;
  statut?: ProcessingValue;
  model_version: string;
  inference_mode: string;
  n_detections: number;
  labels?: string[];
  has_report?: boolean;
  cloturee?: boolean;
  a_revoir?: number;
  revues?: number;
  // Historique (sprint 8) : n° chronologique, anomalies retenues, lecteurs.
  numero?: number | null;
  anomalies_retenues?: number;
  cloturee_le?: string | null;
  lecteurs?: string[];
}

export interface AnalysisSummary {
  id: string;
  ref: string;
  createdAt: string;
  examDate: string | null;
  depositorId: string | null;
  depositorName: string | null;
  modelVersion: string;
  inferenceMode: string;
  detectionCount: number;
  labels: string[];
  hasReport: boolean;
  closed: boolean;
  toReview: number;
  reviewed: number;
  processing: ProcessingValue;
  status: AnalysisStatusValue;
}

/** Élément numéroté dans l'ordre chronologique (la plus ancienne : n° 1). */
export type Numbered<T> = T & { number: number };

/* ---------- File de traitement (`StatutOut`) ---------- */

export interface ProcessingDto {
  id: string;
  statut: ProcessingValue;
  erreur?: string;
  tentatives?: number;
  duree_ms?: number | null;
  position?: number | null;
}

export interface AnalysisProcessing {
  id: string;
  processing: ProcessingValue;
  error: string;
  attempts: number;
  durationMs: number | null;
  position: number | null;
}

/* ---------- Import (`ApercuOut`) ---------- */

export interface PreviewDto {
  largeur: number;
  hauteur: number;
  zones_auto: Zone[];
  zones_manuelles: Zone[];
  methode?: string;
  avant: string;
  apres: string;
}

export interface AnalysisPreview {
  width: number;
  height: number;
  autoZones: Zone[];
  /** « modele_texte » (détecteur OpenCV) ou « heuristique » (secours). */
  detectionMethod: string;
  manualZones: Zone[];
  /** Images en data URL (réduites). */
  before: string;
  after: string;
}

export interface PreviewOptions {
  masks?: Zone[];
  /** Avancement de l'envoi, en pourcentage entier. */
  onProgress?: (percent: number) => void;
}

export interface CreateAnalysisOptions extends PreviewOptions {
  /** AAAA-MM-JJ. */
  examDate?: string;
  note?: string;
  /** Identifiants des lecteurs à qui confier l'analyse. */
  readers?: string[];
}

/* ---------- Relecture (sprint 5) ---------- */

/** Verdict envoyé au serveur (`VerdictIn.action`). */
export type VerdictAction = "valider" | "corriger" | "rejeter";

/** Corps de `POST /analyses/{id}/detections/{det}/verdict` (`VerdictIn`). */
export interface VerdictRequest {
  action: VerdictAction;
  commentaire?: string;
  label?: string;
  fdi?: number | null;
  /** Fractions bornées à [0, 1]. */
  cadre?: Box;
}

/** Changements d'un verdict de correction (cadre en pixels). */
export interface VerdictChanges {
  comment?: string | null;
  label?: string | null;
  fdi?: number | null;
  box?: Box | null;
}

/** Détection tracée par le praticien (cadre en pixels). */
export interface NewDetection {
  label: string;
  fdi?: number | null;
  box: Box;
  comment?: string | null;
}

/** Réponse de `POST …/annuler` (`AnnulationOut`). */
export interface UndoDto {
  detection: DetectionDto | null;
  retiree_id?: string | null;
}

/* ---------- Lecteurs ---------- */

export interface ReaderDto {
  id: string;
  nom: string;
  email: string;
  confie_le?: string | null;
}

export interface Reader {
  id: string;
  name: string;
  email: string;
  assignedAt: string | null;
}

export interface AnalysisReadersDto {
  lecteurs: ReaderDto[];
  modifiable: boolean;
}

export interface AnalysisReaders {
  readers: Reader[];
  editable: boolean;
}

/* ---------- Comparaison de deux modèles ---------- */

export interface ComparisonCountsDto {
  origine: number;
  rejeu: number;
  communes: number;
  seulement_origine: number;
  seulement_rejeu: number;
}

export interface ComparisonDto {
  seuil: number;
  origine: { id: string; reference: string; model_version: string };
  rejeu: { id: string; reference: string; statut: ProcessingValue; model_version: string | null };
  /** `null` tant que le rejeu n'est pas terminé. */
  par_classe: Record<string, ComparisonCountsDto> | null;
}

export interface ComparisonCounts {
  before: number;
  after: number;
  common: number;
  onlyBefore: number;
  onlyAfter: number;
}

export interface ComparisonRow extends ComparisonCounts {
  label: string;
}

export interface Comparison {
  threshold: number;
  origin: { id: string; ref: string; modelVersion: string };
  replay: { id: string; ref: string; status: ProcessingValue; modelVersion: string | null };
  rows: ComparisonRow[] | null;
  totals: ComparisonCounts | null;
}

/** Ce que regarde `canReplay` : une analyse (ou son modèle de vue) et le modèle actif. */
export type ReplayCandidate = Pick<Analysis, "processing" | "modelVersion">;
export interface ActiveModel {
  version: string;
}

/* ---------- Historique (sprint 8, 12) ---------- */

/** Filtres de l'écran d'historique (valeurs de formulaire, chaînes vides = sans filtre). */
export interface HistoryFilters {
  q: string;
  /** "all" | "mine" | identifiant d'un déposant. */
  owner: string;
  /** "all" | "today" | "7" | "30" | "custom". */
  period: string;
  /** "all" | statut affiché (`AnalysisStatusValue`). */
  status: string;
  types: string[];
  /** AAAA-MM-JJ (période personnalisée). */
  from: string;
  to: string;
  /** Numéro FDI, en chaîne. */
  tooth: string;
  /** "" | "telecharge" | "non_telecharge". */
  report: string;
  /** Identifiant du lecteur. */
  reader: string;
  /** « recent », « ancien » ou colonnes du serveur (« -statut,date »). */
  sort: string;
}

/** Période de l'écran (bornes facultatives hors période personnalisée). */
export type PeriodSelection = Pick<HistoryFilters, "period"> & Partial<Pick<HistoryFilters, "from" | "to">>;

/** Bornes de dates envoyées au serveur. */
export interface PeriodBounds {
  du: string;
  au: string;
}

export interface HistoryPageOptions {
  /** Dernière ligne vue (pagination par clé). */
  cursor?: string;
  limit?: number | null;
}

/** Paramètres de l'adresse de la page (forme de `router.query`). */
export type HistoryQuery = Partial<Record<string, string | string[]>>;

/** Clé de tri multi-colonnes. */
export interface SortKey {
  field: string;
  desc: boolean;
}

export interface PersonRefDto {
  id: string;
  nom: string;
}

export interface PersonRef {
  id: string;
  name: string;
}

export interface HistoryPageDto {
  elements?: AnalysisSummaryDto[];
  total?: number;
  suivant?: string | null;
  deposants?: PersonRefDto[];
  types_presents?: string[];
  lecteurs?: PersonRefDto[];
}

export interface HistoryItem extends AnalysisSummary {
  number: number | null;
  retainedCount: number;
  closedAt: string | null;
  /** Noms des lecteurs à qui l'analyse est confiée. */
  readers: string[];
}

export interface HistoryPage {
  items: HistoryItem[];
  total: number;
  next: string | null;
  depositors: PersonRef[];
  typesPresent: string[];
  readers: PersonRef[];
}

export interface TimelineEventDto {
  date: string;
  action: string;
  libelle: string;
  auteur?: string | null;
  precision?: string | null;
  annule_le?: string | null;
}

export interface TimelineDto {
  reference: string;
  evenements?: TimelineEventDto[];
}

export type TimelineEventKind = "verdict" | "report" | "event";

export interface TimelineEvent {
  at: string;
  action: string;
  label: string;
  author: string | null;
  detail: string | null;
  cancelledAt: string | null;
  kind: TimelineEventKind;
}

export interface Timeline {
  ref: string;
  events: TimelineEvent[];
}

/** Filtres d'une vue enregistrée, au format du serveur. */
export interface HistoryViewFilters {
  q?: string;
  deposant?: string;
  periode?: string;
  du?: string;
  au?: string;
  etat?: string;
  types?: string[];
  dent?: number;
  compte_rendu?: string;
  lecteur?: string;
  tri?: string;
}

export interface HistoryViewDto {
  id: string;
  nom: string;
  filtres?: HistoryViewFilters | null;
  cree_le: string;
}

export interface HistoryView {
  id: string;
  name: string;
  filters: HistoryFilters;
  createdAt: string;
}

/* ---------- Modèle de la vue (visionneuse, liste, odontogramme) ---------- */

/** Dent de l'odontogramme et de la visionneuse. */
export interface ViewTooth {
  id: string;
  fdi: number;
  box: Box;
  cx: number;
  upper: boolean;
  status: string;
  doubtful: boolean;
  rank: number | null;
  /** Numéro proposé par le modèle, quand le praticien l'a corrigé. */
  proposalFdi: number;
}

/** Détection telle qu'affichée (réelle ou de démonstration). */
export interface ViewDetection {
  id: string;
  fdi: number | null;
  label: string;
  /** Pourcentage entier ; null pour un ajout du praticien. */
  confidence: number | null;
  /** Confiance exacte (fraction). */
  score?: number | null;
  status: string;
  source: string;
  /** Commentaire du verdict courant. */
  note?: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  history?: Detection["history"];
  /** Valeurs d'origine (cadre en pixels). */
  proposal?: { label: string; fdi: number | null; box: Box } | null;
  /** Type proposé quand le praticien l'a corrigé. */
  was?: string;
  box: Box;
}

/** Forme commune à l'analyse réelle et à la démonstration. */
export interface AnalysisViewModel {
  id: string | null;
  demo: boolean;
  number: string;
  ref: string;
  date: string;
  time: string;
  modelVersion: string;
  modelShort?: string;
  originId?: string | null;
  requestedVersion?: string | null;
  mockInference?: boolean;
  processing: ProcessingValue;
  error: string;
  durationMs: number | null;
  width: number;
  height: number;
  imageUrl: string | null;
  closed: boolean;
  closedAt: string | null;
  closedBy: string | null;
  conclusion: string;
  /** null : démonstration, relecture locale. */
  api: AnalysisRef | null;
  teeth: ViewTooth[];
  dets: ViewDetection[];
  incoherences: Incoherence[];
  absentTeeth: AbsentTooth[];
  thresholds: ClassThresholds | null;
}

/** Calques affichés, par classe. */
export type LayerVisibility = Record<string, boolean>;

/** Réglage du seuil : curseur (en %) ou seuils du modèle. */
export interface ThresholdSettings {
  threshold?: number | null;
  thresholds?: ClassThresholds | null;
}

/** Ordre de la liste des détections. */
export type DetectionSort = "tooth" | "conf" | "status";

/** Décompte pour l'écran de clôture. */
export interface ReviewSummary {
  total: number;
  pending: number;
  optional: number;
  retained: number;
  validated: number;
  corrected: number;
  rejected: number;
  added: number;
}

/* ---------- Espace de lecture (store Zustand) ---------- */

/** Mode d'édition de la visionneuse. */
export type ReviewMode = "draw" | "drawn" | "correct";

export interface WorkspaceUi {
  sel: string | null;
  hover: string | null;
  /** Curseur de seuil (en %) ; null : on suit `thresholds`. */
  threshold: number | null;
  thresholds: ClassThresholds | null;
  sort: DetectionSort;
  onlyPending: boolean;
  tooth: number | null;
  quadrant: number | null;
  type: string | null;
  show: LayerVisibility;
  mode: ReviewMode | null;
  /** Cadre en cours de tracé (pixels). */
  draft: Box | null;
  /** Dent la plus proche du cadre tracé. */
  nearTooth?: number;
  closed: boolean;
  busy: boolean;
  autoNext: boolean;
  hint: string;
  tab: string;
  panelClosed: boolean;
  modal: "close" | "reopen" | null;
  question: string | null;
  choosing: { toothId: string; fdi: number } | null;
}

export interface WorkspaceClosure {
  closedAt: string | null;
  closedBy: string | null;
  conclusion: string;
}

export interface WorkspaceToast {
  text: string;
  undo?: () => void;
}

/** Valeur, ou fonction de la valeur précédente. */
export type Updater<T, P = T> = T | ((precedent: P) => T);

export interface WorkspaceState {
  dets: ViewDetection[];
  ui: WorkspaceUi;
  closure: WorkspaceClosure;
  toast: WorkspaceToast | null;
  reset: () => void;
  setDets: (valeur: Updater<ViewDetection[]>) => void;
  setUi: (valeur: Updater<WorkspaceUi>) => void;
  patch: (valeur: Updater<Partial<WorkspaceUi>, WorkspaceUi>) => void;
  updateDet: (id: string, change: Partial<ViewDetection>) => void;
  setClosure: (valeur: Updater<Partial<WorkspaceClosure>, WorkspaceClosure>) => void;
  toggleLayer: (k: string) => void;
  toggleAllLayers: () => void;
  showToast: (text: string, undo?: () => void) => void;
  hideToast: () => void;
  run: (fn: () => unknown) => Promise<boolean>;
}
